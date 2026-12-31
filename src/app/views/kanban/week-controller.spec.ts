import { beforeEach, describe, expect, it } from 'bun:test'
import type { WeekViewModel } from '../../ui/week/week-renderer'
import { WeekController } from './week-controller'
import type { WeekHost } from './week-controller'

/**
 * The state of the document around the print of the ideal week (issue #247).
 * The class on the body selects the paper and hides the rest of the app, and
 * Obsidian copies it to the window of a PDF export: it has to be there during
 * the print, and gone after it, whatever the print did.
 */

/** As much of an element as the print copy asks for. */
class FakeElement {
    readonly children: FakeElement[] = []
    readonly classes = new Set<string>()
    readonly dataset: Record<string, string> = {}
    readonly style = { setProperty: (): void => undefined }
    title = ''
    constructor(private readonly parent: FakeElement | null = null) {}

    createDiv(options: { cls?: string } = {}): FakeElement {
        const child = new FakeElement(this)
        for (const cls of (options.cls ?? '').split(' ')) child.classes.add(cls)
        this.children.push(child)
        return child
    }
    createSpan(options: { cls?: string } = {}): FakeElement {
        return this.createDiv(options)
    }
    addClass(cls: string): void {
        this.classes.add(cls)
    }
    removeClass(cls: string): void {
        this.classes.delete(cls)
    }
    remove(): void {
        this.parent?.children.splice(this.parent.children.indexOf(this), 1)
    }
    setAttribute(): void {}
    addEventListener(): void {}
    querySelectorAll(): FakeElement[] {
        return []
    }
}

let body: FakeElement
let timers: { run: () => void; ms: number }[]
let listeners: (() => void)[]
/** The document at the moment the system prints it. */
let printed: string[]
let onPrint: () => void

const state = (): string => {
    const copies = body.children.filter((child) => child.classes.has('kap-week-print')).length
    return `class: ${body.classes.has('kap-week-printing') ? 'yes' : 'no'}, copies: ${String(copies)}`
}

const win = {
    addEventListener: (_type: 'afterprint', listener: () => void) => listeners.push(listener),
    removeEventListener: (_type: 'afterprint', listener: () => void) => {
        listeners = listeners.filter((other) => other !== listener)
    },
    setTimeout: (run: () => void, ms: number) => timers.push({ run, ms }),
    print: () => {
        printed.push(state())
        onPrint()
    }
}
const afterprint = (): void => {
    for (const listener of [...listeners]) listener()
}
/** Run the timers that wait at most `ms`; one that they start waits for the next call. */
const pass = (ms: number): void => {
    const due = timers.filter((timer) => timer.ms <= ms)
    timers = timers.filter((timer) => timer.ms > ms)
    for (const timer of due) timer.run()
}

const slot = { day: 0, start: 540, end: 600 }
const model: Partial<WeekViewModel> = {
    cfg: {
        gridStart: 0,
        gridEnd: 1440,
        pxPerMinute: 1,
        firstDayOfWeek: 1,
        workStart: 540,
        workEnd: 1020,
        workDays: [0]
    },
    columnDays: [0, 1, 2, 3, 4, 5, 6],
    pieces: [
        {
            key: 'a',
            path: 'a.md',
            title: 'A',
            color: null,
            contextLabel: '',
            inactive: false,
            slot,
            ...slot,
            top: 540,
            height: 60,
            continuation: false,
            clippedTop: false,
            clippedBottom: false
        }
    ],
    selectedKeys: new Set<string>()
}

function startPrint(): void {
    const host: Record<string, unknown> = {
        boardEl: () => ({ ownerDocument: { body, defaultView: win } }),
        restoreState: () => ({})
    }
    const controller = new WeekController(host as Partial<WeekHost> as WeekHost)
    controller['lastModel'] = model as WeekViewModel
    controller.print()
}

beforeEach(() => {
    body = new FakeElement()
    timers = []
    listeners = []
    printed = []
    onPrint = () => undefined
})

describe('print the ideal week', () => {
    it('prints with the class on the body and one copy, and cleans up after it', () => {
        startPrint()
        pass(1000)
        expect(printed).toEqual(['class: yes, copies: 1'])
        expect(state()).toBe('class: yes, copies: 1')

        afterprint()
        expect(state()).toBe('class: no, copies: 0')
        expect(listeners).toHaveLength(0)
    })

    it('cleans up when the print fails, and the error stays visible', () => {
        onPrint = () => {
            throw new Error('no printer')
        }
        startPrint()
        expect(() => pass(1000)).toThrow('no printer')
        expect(state()).toBe('class: no, copies: 0')
        expect(listeners).toHaveLength(0)
    })

    it('cleans up after a minute when nothing tells the end of the print', () => {
        startPrint()
        pass(1000)
        pass(59_000)
        expect(state()).toBe('class: yes, copies: 1')
        pass(60_000)
        expect(state()).toBe('class: no, copies: 0')
    })
})
