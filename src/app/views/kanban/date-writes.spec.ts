import { beforeEach, describe, expect, it } from 'bun:test'
import { TFile } from 'obsidian'
import type { App } from 'obsidian'
import type { DateDimension } from '../../domain/calendar'
import type { GuardedType } from '../../services/write-guard.service'
import type { KanbanCard } from '../../ui/board/types'
import { CalendarController } from './calendar-controller'
import type { CalendarHost } from './calendar-controller'
import { KanbanActionPlannerView } from './kanban-view'
import { TimelineController } from './timeline-controller'
import type { TimelineHost } from './timeline-controller'
import { WbsController } from './wbs-controller'
import type { WbsHost } from './wbs-controller'

/**
 * Every place that moves a date, through the real write path, against one note
 * (issue #133). `disk` is the note's frontmatter, `cache` what the metadata
 * cache still says: the two differ just after a write.
 */
let disk: Record<string, unknown>
let cache: Record<string, unknown>
let transactions: number
let refused: string[]

const file = Object.assign(new TFile(), { path: 'Tasks/task.md' })
const card = { key: file.path, file, display: { title: 'Task' } } as KanbanCard

const fileManager: Pick<App['fileManager'], 'processFrontMatter'> = {
    processFrontMatter: (_file: TFile, fn: (fm: Record<string, unknown>) => void) => {
        transactions += 1
        fn(disk)
        return Promise.resolve()
    }
}
const metadataCache: Pick<App['metadataCache'], 'getFileCache'> = {
    getFileCache: () => ({ frontmatter: cache })
}
const app = { fileManager, metadataCache } as App

/** Property types: `start` is a datetime, `due` a date, `milestones` a list. */
const FORMATS: Record<string, string> = { start: 'YYYY-MM-DDTHH:mm', due: 'YYYY-MM-DD' }

/** What the three controllers ask of the view. */
const host = {
    app,
    cardForKey: () => card,
    scheduledProperty: () => 'start',
    startProperty: () => 'start',
    deadlineProperty: () => 'due',
    milestoneProperty: () => 'milestones',
    estimateConfigFor: () => ({ property: 'estimate', unit: 'days' as const }),
    minutesPerDay: () => 480,
    guardWrite: (_card: KanbanCard, property: string) => !refused.includes(property),
    dateFormatFor: (_card: KanbanCard, property: string) => FORMATS[property] ?? ''
}
const calendar = new CalendarController(host as Partial<CalendarHost> as CalendarHost)
const timeline = new TimelineController(host as Partial<TimelineHost> as TimelineHost)
const wbs = new WbsController(host as Partial<WbsHost> as WbsHost)

/** The view's own write (card menu and prompt), and what it then shows. */
let shown: Array<[string, string | null]>
let guardedType: GuardedType | undefined
const view = {
    app,
    datePropertiesFor: () => ({ start: 'start', due: 'due', defer: 'defer' }),
    guardedTypeFor: () => guardedType,
    dateFormatFor: (_path: string, property: string) => FORMATS[property] ?? '',
    applyCardWrite: (_card: KanbanCard, property: string, value: string | null) => {
        shown.push([property, value])
    }
}
const writeCardDate = (dimension: DateDimension, isoDate: string | null): Promise<void> =>
    KanbanActionPlannerView.prototype['writeCardDate'].call(view, card, dimension, isoDate)

const note = (frontmatter: Record<string, unknown>): void => {
    disk = { ...frontmatter }
    cache = { ...frontmatter }
}

beforeEach(() => {
    note({})
    transactions = 0
    refused = []
    shown = []
    guardedType = undefined
})

/** The week of 2026-09-07 on the timeline, and the position of a day in it. */
const WEEK = { start: new Date(2026, 8, 7), end: new Date(2026, 8, 13) }
const pctOf = (date: number): number => ((date - 7 + 0.5) / 7) * 100

const drop = (dayKey: string, dimension: string): Promise<void> =>
    calendar.handleDrop(card.key, { kind: 'day', dayKey }, dimension)

/** Each way to move one date to 2026-09-11 from 2026-09-08, by the property it writes. */
const MOVES: Array<[name: string, property: 'start' | 'due', move: () => Promise<void>]> = [
    ['calendar: scheduled chip', 'start', () => drop('2026-09-11', 'scheduled')],
    ['calendar: deadline chip', 'due', () => drop('2026-09-11', 'deadline')],
    ['card menu: schedule', 'start', () => writeCardDate('scheduled', '2026-09-11')],
    ['card menu: deadline', 'due', () => writeCardDate('deadline', '2026-09-11')],
    ['timeline: card on the track', 'start', () => timeline['scheduleAt'](card, pctOf(11), WEEK)],
    ['timeline: bar', 'start', () => timeline['moveStart'](card, 3)],
    ['timeline: left edge', 'start', () => timeline['resizeEdge'](card, 'start', 3)],
    ['timeline: prompt', 'start', () => timeline['writeStartDate'](card, 'start', '2026-09-11')],
    ['WBS: start prompt', 'start', () => wbs['writeDate'](card, 'start', '2026-09-11')],
    ['WBS: due prompt', 'due', () => wbs['writeDate'](card, 'due', '2026-09-11')]
]

describe('a date that moves keeps its time of day', () => {
    for (const [name, property, move] of MOVES) {
        describe(name, () => {
            it('keeps the time as written', async () => {
                for (const time of ['T14:30', ' 14:30', 'T14:30:05.120+02:00', 'T23:30-05:00']) {
                    note({ [property]: `2026-09-08${time}`, estimate: 5, title: 'Task' })
                    await move()
                    expect(disk[property]).toBe(`2026-09-11${time}`)
                    expect(disk['title']).toBe('Task')
                }
            })

            it('gives a date without a time none', async () => {
                note({ [property]: '2026-09-08', estimate: 5 })
                await move()
                expect(disk[property]).toBe('2026-09-11')
            })

            it('takes the time from the note, not from a cache that is behind', async () => {
                note({ [property]: '2026-09-08T14:30', estimate: 5 })
                cache[property] = '2026-09-08T09:00'
                await move()
                expect(disk[property]).toBe('2026-09-11T14:30')
            })
        })
    }

    it('writes the format of the property when there was no date', async () => {
        for (const move of [
            () => drop('2026-09-11', 'both'),
            async () => {
                await writeCardDate('scheduled', '2026-09-11')
                await writeCardDate('deadline', '2026-09-11')
            },
            async () => {
                await wbs['writeDate'](card, 'start', '2026-09-11')
                await wbs['writeDate'](card, 'due', '2026-09-11')
            }
        ]) {
            note({ start: null })
            await move()
            expect(disk).toEqual({ start: '2026-09-11T00:00', due: '2026-09-11' })
        }
        note({})
        await timeline['scheduleAt'](card, pctOf(11), WEEK)
        expect(disk).toEqual({ start: '2026-09-11T00:00' })
    })
})

describe('calendar', () => {
    it('a split chip moves both dates, each with its own time', async () => {
        note({ start: '2026-09-08T14:30', due: '2026-09-08 17:00:00Z' })
        await drop('2026-09-11', 'both')
        expect(disk).toEqual({ start: '2026-09-11T14:30', due: '2026-09-11 17:00:00Z' })
    })

    it('one drop right after another keeps the time', async () => {
        note({ start: '2026-09-08T14:30' })
        await Promise.all([drop('2026-09-11', 'scheduled'), drop('2026-09-12', 'scheduled')])
        expect(disk).toEqual({ start: '2026-09-12T14:30' })
    })

    it('a drop on the same day changes nothing', async () => {
        note({ start: '2026-09-08T14:30:00Z', due: 'September 8, 2026' })
        await drop('2026-09-08', 'both')
        expect(disk).toEqual({ start: '2026-09-08T14:30:00Z', due: 'September 8, 2026' })
    })

    it('a drop on the panel deletes the property, time and all', async () => {
        note({ start: '2026-09-08T14:30', due: '2026-09-08T17:00' })
        await calendar.handleDrop(card.key, { kind: 'panel' }, 'scheduled')
        expect(disk).toEqual({ due: '2026-09-08T17:00' })
    })

    it('a refused property stops the whole drop', async () => {
        note({ start: '2026-09-08T14:30' })
        refused = ['due']
        await drop('2026-09-11', 'both')
        expect(disk).toEqual({ start: '2026-09-08T14:30' })
        expect(transactions).toBe(0)
    })
})

describe('card menu', () => {
    it('shows exactly what it wrote', async () => {
        note({ start: '2026-09-08T09:00', due: '2026-09-08T17:00' })
        disk['start'] = '2026-09-08T14:30:05'
        await writeCardDate('scheduled', '2026-09-11')
        await writeCardDate('deadline', '2026-09-12')
        expect(shown).toEqual([
            ['start', '2026-09-11T14:30:05'],
            ['due', '2026-09-12T17:00']
        ])
        expect(disk).toEqual({ start: '2026-09-11T14:30:05', due: '2026-09-12T17:00' })
    })

    it('clearing deletes the property', async () => {
        note({ start: '2026-09-08T14:30', due: '2026-09-08T17:00' })
        await writeCardDate('scheduled', null)
        expect(disk).toEqual({ due: '2026-09-08T17:00' })
        expect(shown).toEqual([['start', null]])
    })

    it('a property that the note type does not declare is not written', async () => {
        guardedType = { name: 'Task', declaredProperties: [{ name: 'due', type: 'date' }] }
        await writeCardDate('scheduled', '2026-09-11')
        expect(disk).toEqual({})
        expect(transactions).toBe(0)
        expect(shown).toEqual([])
        await writeCardDate('deadline', '2026-09-11')
        expect(disk).toEqual({ due: '2026-09-11' })
    })
})

describe('timeline', () => {
    it('a refused start is not written when a card drops on the track', async () => {
        refused = ['start']
        await timeline['scheduleAt'](card, pctOf(11), WEEK)
        expect(disk).toEqual({})
        expect(transactions).toBe(0)
    })

    it('the left edge writes start and estimate in one transaction', async () => {
        note({ Start: '2026-09-08T14:30+02:00', estimate: 5 })
        await timeline['resizeEdge'](card, 'start', 3)
        expect(disk).toEqual({ Start: '2026-09-11T14:30+02:00', estimate: 2 })
        expect(transactions).toBe(1)
    })

    it('the right edge leaves the start alone', async () => {
        note({ start: '2026-09-08T14:30', estimate: 5 })
        await timeline['resizeEdge'](card, 'end', 2)
        expect(disk).toEqual({ start: '2026-09-08T14:30', estimate: 7 })
    })

    it('Clear start date and the prompt delete the property', async () => {
        note({ start: '2026-09-08T14:30', estimate: 5 })
        await timeline['unschedule'](card)
        expect(disk).toEqual({ estimate: 5 })
        note({ start: '2026-09-08T14:30', estimate: 5 })
        await timeline['writeStartDate'](card, 'start', null)
        expect(disk).toEqual({ estimate: 5 })
    })

    it('a milestone keeps its time, label and place in the list', async () => {
        const moved = async (entry: string): Promise<unknown> => {
            note({ milestones: ['2026-08-01 Beta', entry, '2026-12-01'] })
            await timeline['moveMilestone'](card, entry, 3)
            const list = disk['milestones']
            expect(list).toHaveLength(3)
            return Array.isArray(list) ? list[1] : undefined
        }
        expect(await moved('2026-09-08T14:30 Launch')).toBe('2026-09-11T14:30 Launch')
        expect(await moved('2026-09-08T14:30:05Z')).toBe('2026-09-11T14:30:05Z')
        expect(await moved('2026-09-08 14:30 Launch')).toBe('2026-09-11 14:30 Launch')
        expect(await moved('[[2026-09-08]] Launch')).toBe('2026-09-11 Launch')
        expect(await moved('2026-09-08 Launch')).toBe('2026-09-11 Launch')
    })
})

describe('WBS', () => {
    it('clearing deletes the property', async () => {
        note({ start: '2026-09-08T14:30', due: '2026-09-08T17:00' })
        await wbs['writeDate'](card, 'due', null)
        expect(disk).toEqual({ start: '2026-09-08T14:30' })
    })

    it('a refused property is not written', async () => {
        refused = ['due']
        await wbs['writeDate'](card, 'due', '2026-09-11')
        expect(disk).toEqual({})
    })
})
