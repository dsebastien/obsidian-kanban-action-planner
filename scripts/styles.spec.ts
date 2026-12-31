import { beforeAll, describe, expect, test } from 'bun:test'
import { SRC, STYLES_SRC } from './build'

/**
 * Print rules of the stylesheet (issue #247). Every PDF export and every print
 * of the app gets the plugin stylesheets, and an `@page` rule cannot be limited
 * by a selector or a class. A rule with no name therefore sets the page of
 * notes that have nothing to do with the plugin. Only a named page is safe: it
 * applies where a `page` declaration asks for it, and nowhere else.
 */

const PRINTING_BODY = 'body.kap-week-printing'

let css = ''

beforeAll(async () => {
    const source = await Bun.file(STYLES_SRC).text()
    css = source.replace(/\/\*[\s\S]*?\*\//g, '')
})

/** The text between `@page` and its block, for every page rule: `kap-week`, or '' with no name. */
function pageSelectors(text: string): string[] {
    return [...text.matchAll(/@page\b([^{]*)\{/g)].map((match) => (match[1] ?? '').trim())
}

/** The page rules that also apply to a print of anything else (`@page {`, `@page :first {`). */
function unnamedPages(text: string): string[] {
    return pageSelectors(text).filter((selector) =>
        selector.split(',').some((part) => !/^[\w-]/.test(part.trim()))
    )
}

/** The declarations of every `@page kap-week` rule, with its selector (`kap-week:first` too). */
function weekPages(text: string): { selector: string; body: string }[] {
    return [...text.matchAll(/@page\s+(kap-week\b[^{]*)\{([^}]*)\}/g)].map((match) => ({
        selector: (match[1] ?? '').trim(),
        body: (match[2] ?? '').replace(/\s+/g, ' ').trim()
    }))
}

/** Selector and page name of the `page: <name>` declarations. */
function pageUses(text: string): { selector: string; page: string }[] {
    return [...text.matchAll(/([^{};]*)\{[^{}]*?(?<![\w-])page:\s*([\w-]+)[^{}]*\}/g)].map(
        (match) => ({ selector: (match[1] ?? '').trim(), page: match[2] ?? '' })
    )
}

describe('print page rules', () => {
    test('recognises a page rule that has no name', () => {
        expect(unnamedPages('@media print { @page { size: A4; } }')).toHaveLength(1)
        expect(unnamedPages('@page{size:A4}')).toHaveLength(1)
        expect(unnamedPages('@page :first { margin: 0; }')).toHaveLength(1)
        expect(unnamedPages('@page kap-week, :left { margin: 0; }')).toHaveLength(1)
        expect(unnamedPages('@page kap-week { size: A4; }')).toHaveLength(0)
        expect(unnamedPages('@page kap-week:first { size: A4; }')).toHaveLength(0)
    })

    test('no page rule applies to the print or PDF export of anything else', () => {
        expect(unnamedPages(css)).toEqual([])
    })

    test('the ideal week prints on A4 landscape with 10 mm margins', () => {
        expect(weekPages(css)).toEqual([
            { selector: 'kap-week', body: 'size: A4 landscape; margin: 10mm;' }
        ])
    })

    // On the printed copy itself the name has no effect: that element is
    // `position: absolute`, and the paper follows the elements in the flow.
    test('only the body, while the ideal week prints, asks for the named page', () => {
        const week = pageUses(css).filter((use) => use.page === 'kap-week')
        expect(week).toEqual([{ selector: PRINTING_BODY, page: 'kap-week' }])
    })

    test('every named page waits for the class of its own print', () => {
        const uses = pageUses(css)
        for (const use of uses) expect(use.selector).toMatch(/^body\.kap-[\w-]+-printing$/)
        // None is written in a form that `pageUses` does not read.
        expect(css.match(/(?<![\w-])page\s*:/gi) ?? []).toHaveLength(uses.length)
    })

    test('the week controller sets that class for its print', async () => {
        const controller = await Bun.file(`${SRC}/app/views/kanban/week-controller.ts`).text()
        expect(controller).toContain("doc.body.addClass('kap-week-printing')")
        expect(controller).toContain("doc.body.removeClass('kap-week-printing')")
    })
})
