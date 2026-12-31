/**
 * Test setup file that mocks the 'obsidian' module.
 * The obsidian package is types-only and has no runtime code,
 * so we need to provide mock implementations for tests.
 */
import { mock } from 'bun:test'

/**
 * Minimal, precise type for `bun:test`'s `mock.module`. Under some lint
 * configurations (the Obsidian community reviewer's among them) `mock` resolves
 * to `any`, which flags the call below as unsafe. Narrowing through this typed
 * handle keeps the call fully typed regardless of how `bun:test` resolves.
 */
interface BunMock {
    module(id: string, factory: () => Record<string, unknown>): void | Promise<void>
}
const bunMock = mock as unknown as BunMock

/**
 * Recording Menu/MenuItem mocks: addItem invokes the callback and keeps the
 * item so specs can assert on titles/sections and fire onClick handlers.
 */
class MenuMock {
    items: unknown[] = []
    addItem(cb: (item: unknown) => unknown): this {
        const item = new MenuItemMock()
        cb(item)
        this.items.push(item)
        return this
    }
    addSeparator(): this {
        this.items.push({ separator: true })
        return this
    }
    showAtMouseEvent(_e: MouseEvent): void {}
    showAtPosition(_p: { x: number; y: number }): void {}
}

class MenuItemMock {
    title = ''
    icon = ''
    section = ''
    checked: boolean | null = null
    clickHandler: ((evt: MouseEvent | KeyboardEvent) => unknown) | null = null
    submenu: MenuMock | null = null
    setTitle(title: string): this {
        this.title = title
        return this
    }
    setIcon(icon: string): this {
        this.icon = icon
        return this
    }
    setSection(section: string): this {
        this.section = section
        return this
    }
    setChecked(checked: boolean): this {
        this.checked = checked
        return this
    }
    onClick(cb: (evt: MouseEvent | KeyboardEvent) => unknown): this {
        this.clickHandler = cb
        return this
    }
    setSubmenu(): MenuMock {
        this.submenu = new MenuMock()
        return this.submenu
    }
}

/**
 * Vault file stand-ins with Obsidian's real hierarchy (TFile/TFolder extend
 * TAbstractFile), so specs build doubles as `Object.assign(new TFile(), {...})`
 * instead of casting plain objects, and `instanceof` narrows as in the app.
 */
class TAbstractFileMock {}
class TFileMock extends TAbstractFileMock {}
class TFolderMock extends TAbstractFileMock {}

/** The momentjs tokens the specs write and read dates with; `[text]` is copied as is. */
const MOMENT_TOKENS = /\[([^\]]*)\]|YYYY|MM|DD|ddd|HH|hh|mm|ss|SSS|A|Z/g

/** `offset`: the minutes east of UTC that `Z` shows. */
function formatMomentTokens(
    date: Date,
    format: string,
    offset = -date.getTimezoneOffset()
): string {
    const pad = (n: number, width = 2): string => String(n).padStart(width, '0')
    const east = Math.abs(offset)
    const tokens: Record<string, string> = {
        YYYY: pad(date.getFullYear(), 4),
        MM: pad(date.getMonth() + 1),
        DD: pad(date.getDate()),
        ddd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()] ?? '',
        HH: pad(date.getHours()),
        hh: pad(date.getHours() % 12 || 12),
        mm: pad(date.getMinutes()),
        ss: pad(date.getSeconds()),
        SSS: pad(date.getMilliseconds(), 3),
        A: date.getHours() < 12 ? 'AM' : 'PM',
        Z: `${offset < 0 ? '-' : '+'}${pad(Math.floor(east / 60))}:${pad(east % 60)}`
    }
    return format.replace(
        MOMENT_TOKENS,
        (token, literal?: string) => literal ?? tokens[token] ?? token
    )
}

/** `text` read strictly in UTC with `format` (24-hour tokens), or null when it has another shape. */
function parseMomentTokens(text: string, format: string): Date | null {
    const read: Record<string, number> = {}
    let at = 0
    let rest = 0
    const matches = (literal: string): boolean => {
        const same = text.startsWith(literal, at)
        at += literal.length
        return same
    }
    for (const token of format.matchAll(MOMENT_TOKENS)) {
        if (!matches(format.slice(rest, token.index))) return null
        rest = token.index + token[0].length
        if (token[1] !== undefined) {
            if (!matches(token[1])) return null
            continue
        }
        const { length } = token[0] === 'Z' ? '+00:00' : token[0]
        const part = text.slice(at, at + length)
        at += length
        if (token[0] === 'ddd') continue
        if (token[0] === 'Z') {
            if (!/^[+-]\d{2}:\d{2}$/.test(part)) return null
            const minutes = Number(part.slice(1, 3)) * 60 + Number(part.slice(4))
            read['Z'] = part.startsWith('-') ? -minutes : minutes
            continue
        }
        if (!/^\d+$/.test(part)) return null
        read[token[0]] = Number(part)
    }
    if (!matches(format.slice(rest)) || at !== text.length) return null
    const { YYYY = 0, MM = 1, DD = 1, HH = 0, mm = 0, ss = 0, SSS = 0, Z = 0 } = read
    return new Date(YYYY, MM - 1, DD, HH, mm - Z, ss, SSS)
}

/** What `moment.utc()` gives: `read` shows the clock at `offset` minutes east of UTC. */
const momentAt = (read: Date | null, offset: number): object => ({
    isValid: () => read !== null,
    format: (format: string) => (read ? formatMomentTokens(read, format, offset) : ''),
    utcOffset: (minutes: number, keepLocalTime = false) =>
        momentAt(
            read && !keepLocalTime ? new Date(read.getTime() + (minutes - offset) * 60000) : read,
            minutes
        ),
    hours: () => read?.getHours(),
    minutes: () => read?.getMinutes(),
    seconds: () => read?.getSeconds(),
    milliseconds: () => read?.getMilliseconds()
})

// Mock the obsidian module (fire-and-forget, no need to await)
void bunMock.module('obsidian', () => ({
    Notice: class Notice {
        constructor(_message: string, _timeout?: number) {
            // No-op for tests
        }
    },
    // These are only used as types, but we provide empty implementations
    // in case they're ever accessed at runtime
    App: class App {},
    TFile: TFileMock,
    Plugin: class Plugin {},
    PluginSettingTab: class PluginSettingTab {},
    Setting: class Setting {},
    MarkdownView: class MarkdownView {},
    TAbstractFile: TAbstractFileMock,
    TFolder: TFolderMock,
    AbstractInputSuggest: class AbstractInputSuggest {},
    SearchComponent: class SearchComponent {},
    // Modal primitives — needed for ConfirmModal-style replacements
    // for the forbidden window.confirm(). See AGENTS.md.
    Modal: class Modal {
        contentEl: HTMLElement = {} as HTMLElement
        titleEl: HTMLElement = {} as HTMLElement
        open() {}
        close() {}
        onOpen() {}
        onClose() {}
    },
    SuggestModal: class SuggestModal {
        inputEl = { value: '' }
        setPlaceholder(_placeholder: string) {}
        setInstructions(_instructions: unknown[]) {}
        open() {}
        close() {}
    },
    FuzzySuggestModal: class FuzzySuggestModal {
        setPlaceholder(_placeholder: string) {}
        getItems(): unknown[] {
            return []
        }
        getItemText(_item: unknown): string {
            return ''
        }
        onChooseItem(_item: unknown) {}
        open() {}
        close() {}
    },
    // UI components commonly reached for in settings tabs
    ButtonComponent: class ButtonComponent {
        setButtonText(_text: string) {
            return this
        }
        setIcon(_icon: string) {
            return this
        }
        setTooltip(_tooltip: string) {
            return this
        }
        setCta() {
            return this
        }
        setWarning() {
            return this
        }
        setDestructive() {
            return this
        }
        onClick(_cb: () => unknown) {
            return this
        }
    },
    Menu: MenuMock,
    MenuItem: MenuItemMock,
    // Desktop by default; layout code keys off these flags (issue #194).
    Platform: {
        isDesktop: true,
        isMobile: false,
        isDesktopApp: true,
        isMobileApp: false,
        isIosApp: false,
        isAndroidApp: false,
        isPhone: false,
        isTablet: false,
        isMacOS: false,
        isWin: false,
        isLinux: true,
        isSafari: false
    },
    // Network — the obsidian-fetch adapter wraps this
    requestUrl: (_params: unknown) =>
        Promise.resolve({
            status: 200,
            headers: {},
            text: '',
            json: {},
            arrayBuffer: new ArrayBuffer(0)
        }),
    debounce: (fn: (...args: unknown[]) => unknown) => fn,
    setIcon: () => {},
    getAllTags: (_cache: unknown): string[] => [],
    // Obsidian's shape: `tags` / `tag` (any case), a list or a comma / space
    // separated string, each tag returned with one leading '#'; null if none.
    parseFrontMatterTags: (frontmatter: unknown): string[] | null => {
        if (!frontmatter || typeof frontmatter !== 'object') return null
        const tags: string[] = []
        for (const [key, value] of Object.entries(frontmatter as Record<string, unknown>)) {
            if (!/^tags?$/i.test(key)) continue
            const items: unknown[] = Array.isArray(value) ? (value as unknown[]) : [value]
            for (const item of items) {
                if (typeof item !== 'string') continue
                for (const part of item.split(/[,\s]+/)) {
                    const tag = part.replace(/^#+/, '')
                    if (tag !== '') tags.push(`#${tag}`)
                }
            }
        }
        return tags.length > 0 ? tags : null
    },
    // Reached when a spec imports plugin.ts (the default-settings freeze
    // tests): its views extend these at module load, and its services
    // import the helpers.
    View: class View {},
    ItemView: class ItemView {},
    BasesView: class BasesView {},
    Scope: class Scope {},
    MarkdownRenderer: { render: async () => {} },
    normalizePath: (path: string): string => path,
    getLinkpath: (link: string): string => link.split('#')[0] ?? link,
    parseYaml: (_yaml: string): unknown => null,
    getFrontMatterInfo: (_content: string) => ({
        exists: false,
        frontmatter: '',
        from: 0,
        to: 0,
        contentStart: 0
    }),
    moment: Object.assign(
        (input?: unknown) => ({
            isValid: () => input !== undefined && input !== null && input !== '',
            format: (format = '') =>
                input instanceof Date
                    ? formatMomentTokens(input, format)
                    : typeof input === 'string'
                      ? input
                      : ''
        }),
        {
            utc: (text: string, format: string) => momentAt(parseMomentTokens(text, format), 0)
        }
    )
}))
