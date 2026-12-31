import { describe, expect, it } from 'bun:test'
import { TFile } from 'obsidian'
import type { App } from 'obsidian'
import {
    appendRecordToListProperty,
    appendToListProperty,
    coerceOrder,
    emptiedValue,
    removeFromListProperty,
    withoutBlankItems,
    findKeyCaseInsensitive,
    keepListShape,
    queueFrontmatterWrite,
    replaceInListProperty,
    replaceLeadingListValue,
    setDateProperty,
    setLaneProperty,
    setProperties,
    setStatusProperty
} from './frontmatter.service'

describe('findKeyCaseInsensitive', () => {
    it('returns the exact key when present', () => {
        expect(findKeyCaseInsensitive({ status: 'x' }, 'status')).toBe('status')
    })

    it('matches a differently-cased key', () => {
        expect(findKeyCaseInsensitive({ Status: 'x' }, 'status')).toBe('Status')
        expect(findKeyCaseInsensitive({ MANUAL_ORDER: 1 }, 'manual_order')).toBe('MANUAL_ORDER')
    })

    it('returns null when absent or object is nullish', () => {
        expect(findKeyCaseInsensitive({ a: 1 }, 'status')).toBeNull()
        expect(findKeyCaseInsensitive(null, 'status')).toBeNull()
        expect(findKeyCaseInsensitive(undefined, 'status')).toBeNull()
    })
})

/** A stub App whose processFrontMatter hands the callback the given object. */
const stubApp = (fm: Record<string, unknown>): { app: App; calls: () => number } => {
    let calls = 0
    const fileManager: Pick<App['fileManager'], 'processFrontMatter'> = {
        processFrontMatter: (
            _file: TFile,
            cb: (frontmatter: Record<string, unknown>) => void
        ): Promise<void> => {
            calls += 1
            cb(fm)
            return Promise.resolve()
        }
    }
    return { app: { fileManager } as App, calls: () => calls }
}

describe('setDateProperty (issue #133)', () => {
    const file = Object.assign(new TFile(), { path: 'Notes/Card.md' })
    const day = new Date(2026, 8, 11)

    it('keeps the time of day under the existing key and returns the text written', async () => {
        const fm: Record<string, unknown> = { Date_Due: '2026-09-08T14:30:00+02:00', title: 'x' }
        const { app, calls } = stubApp(fm)
        const written = await setDateProperty(app, file, 'date_due', day, 'YYYY-MM-DD')
        expect(written).toBe('2026-09-11T14:30:00+02:00')
        expect(fm).toEqual({ Date_Due: written, title: 'x' })
        expect(calls()).toBe(1)
    })

    it('reads the time with the given format, which writes the weekday again', async () => {
        const fm: Record<string, unknown> = { date_due: '2026-09-08 Tue 14:30' }
        const { app } = stubApp(fm)
        await setDateProperty(app, file, 'date_due', day, 'YYYY-MM-DD ddd HH:mm')
        expect(fm).toEqual({ date_due: '2026-09-11 Fri 14:30' })
    })

    it('writes a new date in the given format', async () => {
        const fm: Record<string, unknown> = {}
        const { app } = stubApp(fm)
        expect(await setDateProperty(app, file, 'date_due', day, 'DD/MM/YYYY')).toBe('11/09/2026')
        expect(fm).toEqual({ date_due: '11/09/2026' })
    })
})

describe('setProperties', () => {
    const file = Object.assign(new TFile(), { path: 'Notes/Card.md' })

    it('writes every entry in ONE processFrontMatter transaction', async () => {
        const fm: Record<string, unknown> = {}
        const { app, calls } = stubApp(fm)
        await setProperties(app, file, { date_scheduled: '2026-07-14', estimate: 3 })
        expect(fm).toEqual({ date_scheduled: '2026-07-14', estimate: 3 })
        expect(calls()).toBe(1)
    })

    it('reuses an existing differently-cased key instead of duplicating', async () => {
        const fm: Record<string, unknown> = { Estimate: 5 }
        const { app } = stubApp(fm)
        await setProperties(app, file, { estimate: 2 })
        expect(fm).toEqual({ Estimate: 2 })
    })

    describe('replaceInListProperty', () => {
        it('replaces the matching entry in place, keeping its position', async () => {
            const fm: Record<string, unknown> = {
                milestones: ['2026-09-01 Beta', '2026-10-15 GA', '2026-12-01 Sunset']
            }
            const { app } = stubApp(fm)
            await replaceInListProperty(app, file, 'milestones', '2026-10-15 GA', '2026-10-22 GA')
            expect(fm['milestones']).toEqual([
                '2026-09-01 Beta',
                '2026-10-22 GA',
                '2026-12-01 Sunset'
            ])
        })

        it('replaces a scalar equal to the entry', async () => {
            const fm: Record<string, unknown> = { milestones: '2026-09-01 Beta' }
            const { app } = stubApp(fm)
            await replaceInListProperty(
                app,
                file,
                'milestones',
                '2026-09-01 Beta',
                '2026-09-08 Beta'
            )
            expect(fm['milestones']).toBe('2026-09-08 Beta')
        })

        it('is a no-op on a miss or a missing property', async () => {
            const fm: Record<string, unknown> = { milestones: ['2026-09-01 Beta'] }
            const { app } = stubApp(fm)
            await replaceInListProperty(app, file, 'milestones', 'not there', 'x')
            expect(fm['milestones']).toEqual(['2026-09-01 Beta'])
            await replaceInListProperty(app, file, 'other', '2026-09-01 Beta', 'x')
            expect(fm['other']).toBeUndefined()
        })
    })
})

describe('coerceOrder', () => {
    it('passes through finite numbers', () => {
        expect(coerceOrder(1.5)).toBe(1.5)
        expect(coerceOrder(0)).toBe(0)
    })

    it('parses numeric strings', () => {
        expect(coerceOrder('12')).toBe(12)
        expect(coerceOrder('3.25')).toBe(3.25)
    })

    it('rejects non-numeric / nullish / infinite', () => {
        expect(coerceOrder('abc')).toBeNull()
        expect(coerceOrder('')).toBeNull()
        expect(coerceOrder(null)).toBeNull()
        expect(coerceOrder(undefined)).toBeNull()
        expect(coerceOrder(Infinity)).toBeNull()
    })
})

describe('queueFrontmatterWrite (per-file write serialization)', () => {
    const file = (path: string): TFile => Object.assign(new TFile(), { path })
    const deferred = (): {
        promise: Promise<void>
        resolve: () => void
        reject: (e: Error) => void
    } => {
        let resolve = (): void => undefined
        let reject = (_e: Error): void => undefined
        const promise = new Promise<void>((res, rej) => {
            resolve = res
            reject = rej
        })
        return { promise, resolve, reject }
    }

    it('runs overlapping writes to the same file one after the other', async () => {
        const order: string[] = []
        const first = deferred()
        const a = queueFrontmatterWrite(file('same.md'), async () => {
            order.push('a:start')
            await first.promise
            order.push('a:end')
        })
        const b = queueFrontmatterWrite(file('same.md'), () => {
            order.push('b:start')
            return Promise.resolve()
        })
        // a starts at once (idle file); b must wait while a is still writing.
        expect(order).toEqual(['a:start'])
        first.resolve()
        await Promise.all([a, b])
        expect(order).toEqual(['a:start', 'a:end', 'b:start'])
    })

    it('lets writes to different files overlap', async () => {
        const order: string[] = []
        const first = deferred()
        const a = queueFrontmatterWrite(file('a.md'), async () => {
            order.push('a:start')
            await first.promise
        })
        const b = queueFrontmatterWrite(file('b.md'), () => {
            order.push('b:start')
            return Promise.resolve()
        })
        await b
        expect(order).toEqual(['a:start', 'b:start'])
        first.resolve()
        await a
    })

    it('a failed write neither blocks nor fails the next one on the same file', async () => {
        const boom = new Error('boom')
        const a = queueFrontmatterWrite(file('failing.md'), () => Promise.reject(boom))
        const b = queueFrontmatterWrite(file('failing.md'), () => Promise.resolve())
        let caught: unknown = null
        await a.catch((e: unknown) => {
            caught = e
        })
        expect(caught).toBe(boom)
        await b
    })
})

describe('appendRecordToListProperty (issue #172)', () => {
    const file = Object.assign(new TFile(), { path: 'Daily/2026-09-09.md' })

    it('creates the list, drops a template placeholder, and appends the object', async () => {
        const fm: Record<string, unknown> = { pomodoros: [null] }
        await appendRecordToListProperty(stubApp(fm).app, file, 'pomodoros', {
            id: 'a',
            type: 'work'
        })
        expect(fm['pomodoros']).toEqual([{ id: 'a', type: 'work' }])
        const empty: Record<string, unknown> = {}
        await appendRecordToListProperty(stubApp(empty).app, file, 'pomodoros', { id: 'b' })
        expect(empty['pomodoros']).toEqual([{ id: 'b' }])
    })

    it('keeps existing records, reuses a differently-cased key, and dedupes via matches', async () => {
        const fm: Record<string, unknown> = { Pomodoros: [{ id: 'a' }] }
        const sameId =
            (id: string) =>
            (item: unknown): boolean =>
                (item as { id?: unknown }).id === id
        await appendRecordToListProperty(
            stubApp(fm).app,
            file,
            'pomodoros',
            { id: 'a' },
            sameId('a')
        )
        expect(fm['Pomodoros']).toEqual([{ id: 'a' }])
        expect('pomodoros' in fm).toBe(false)
        await appendRecordToListProperty(
            stubApp(fm).app,
            file,
            'pomodoros',
            { id: 'b' },
            sameId('b')
        )
        expect(fm['Pomodoros']).toEqual([{ id: 'a' }, { id: 'b' }])
    })
})

describe('keepListShape / setStatusProperty (issue #219)', () => {
    const file = Object.assign(new TFile(), { path: 'Notes/Status.md' })

    it('wraps a scalar in a list only when the current value is a list', () => {
        expect(keepListShape(['todo'], 'done')).toEqual(['done'])
        expect(keepListShape([], 'done')).toEqual(['done'])
        expect(keepListShape(['a', 'b'], 'done')).toEqual(['done'])
        expect(keepListShape('todo', 'done')).toBe('done')
        expect(keepListShape(undefined, 'done')).toBe('done')
        expect(keepListShape(null, 'done')).toBe('done')
    })

    it('keeps a list-typed status a list', async () => {
        const fm: Record<string, unknown> = { Progress: ['working-on-it'] }
        await setStatusProperty(stubApp(fm).app, file, 'progress', 'done')
        expect(fm).toEqual({ Progress: ['done'] })
    })

    it('keeps a text status text, and creates a missing one as text', async () => {
        const fm: Record<string, unknown> = { status: 'todo' }
        await setStatusProperty(stubApp(fm).app, file, 'status', 'done')
        expect(fm).toEqual({ status: 'done' })
        const empty: Record<string, unknown> = {}
        await setStatusProperty(stubApp(empty).app, file, 'status', 'done')
        expect(empty).toEqual({ status: 'done' })
    })
})

describe('replaceLeadingListValue / setLaneProperty (swimlane moves)', () => {
    const file = Object.assign(new TFile(), { path: 'Notes/Lane.md' })

    it('replaces only the entry the lane groups on, keeping the others', () => {
        expect(replaceLeadingListValue(['home', 'phone'], 'work')).toEqual(['work', 'phone'])
        expect(replaceLeadingListValue(['', null, 'home', 'phone'], 'work')).toEqual([
            '',
            null,
            'work',
            'phone'
        ])
    })

    it('drops a later copy of the target value so the list holds it once', () => {
        expect(replaceLeadingListValue(['home', 'work', 'phone'], 'work')).toEqual([
            'work',
            'phone'
        ])
    })

    it('wraps the value for an empty list and writes text over anything else', () => {
        expect(replaceLeadingListValue([], 'work')).toEqual(['work'])
        expect(replaceLeadingListValue([null], 'work')).toEqual(['work'])
        expect(replaceLeadingListValue('home', 'work')).toBe('work')
        expect(replaceLeadingListValue(undefined, 'work')).toBe('work')
    })

    it('writes through a differently-cased key', async () => {
        const fm: Record<string, unknown> = { Contexts: ['home', 'phone'] }
        await setLaneProperty(stubApp(fm).app, file, 'contexts', 'work')
        expect(fm).toEqual({ Contexts: ['work', 'phone'] })
    })
})

describe('appendToListProperty (template placeholders)', () => {
    const file = Object.assign(new TFile(), { path: 'P/Project.md' })

    it('drops null, undefined and empty-string items before appending', async () => {
        const fm: Record<string, unknown> = { milestones: [null, '', '2026-01-01 Kickoff'] }
        await appendToListProperty(stubApp(fm).app, file, 'milestones', '2026-02-01 Beta')
        expect(fm['milestones']).toEqual(['2026-01-01 Kickoff', '2026-02-01 Beta'])
    })

    it('treats a bare null value as an empty list', async () => {
        const fm: Record<string, unknown> = { milestones: null }
        await appendToListProperty(stubApp(fm).app, file, 'milestones', '2026-02-01')
        expect(fm['milestones']).toEqual(['2026-02-01'])
    })

    it('promotes a scalar and dedupes', async () => {
        const fm: Record<string, unknown> = { tags: 'a' }
        await appendToListProperty(stubApp(fm).app, file, 'tags', 'a')
        expect(fm['tags']).toEqual(['a'])
    })
})

describe('withoutBlankItems', () => {
    it('keeps every non-blank item, in order', () => {
        expect(withoutBlankItems([null, 'a', undefined, '', 0, false, 'b'])).toEqual([
            'a',
            0,
            false,
            'b'
        ])
    })
})

describe('emptiedValue (business rule 80)', () => {
    it('returns what is kept when something is left', () => {
        expect(emptiedValue(['a', 'b'], ['a'])).toEqual(['a'])
    })

    it('an emptied list becomes []', () => {
        expect(emptiedValue(['a'], [])).toEqual([])
    })

    it('an emptied scalar removes the key', () => {
        expect(emptiedValue('a', [])).toBeUndefined()
    })
})

describe('removeFromListProperty (business rule 80)', () => {
    const file = Object.assign(new TFile(), { path: 'P/Project.md' })

    it('keeps an emptied list as []', async () => {
        const fm: Record<string, unknown> = { milestones: ['2026-01-01'] }
        await removeFromListProperty(stubApp(fm).app, file, 'milestones', '2026-01-01')
        expect(fm['milestones']).toEqual([])
    })

    it('removes the key of a scalar equal to the entry', async () => {
        const fm: Record<string, unknown> = { tags: 'a' }
        await removeFromListProperty(stubApp(fm).app, file, 'tags', 'a')
        expect('tags' in fm).toBe(false)
    })

    it('leaves the value alone when nothing matches (a scalar is not promoted)', async () => {
        const fm: Record<string, unknown> = { tags: 'a' }
        await removeFromListProperty(stubApp(fm).app, file, 'tags', 'b')
        expect(fm['tags']).toBe('a')
    })
})
