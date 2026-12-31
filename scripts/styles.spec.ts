import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { $ } from 'bun'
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

/** The at-rules and selectors around the first `needle`, from the outside in. */
function around(text: string, needle: string): string[] {
    const open: string[] = []
    for (const [, prelude = '', brace] of text
        .slice(0, Math.max(0, text.indexOf(needle)))
        .matchAll(/([^{};]*)([{};])/g)) {
        if (brace === '{') open.push(prelude.trim())
        else if (brace === '}') open.pop()
    }
    return open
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
            {
                selector: 'kap-week',
                body: 'size: A4 landscape !important; margin: 10mm !important;'
            }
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

/**
 * The same rules in the stylesheet that ships. The build tool resolves imports
 * and rewrites at-rules, so a source that looks right does not prove the result.
 */
describe('print rules of the built stylesheet', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kap-styles-'))
    let built = ''

    /** The declarations of the copy that goes to paper. */
    const printedCopy = (): string[] =>
        (/body\.kap-week-printing \.kap-week-print\{([^}]*)\}/.exec(built)?.[1] ?? '').split(';')

    beforeAll(async () => {
        const out = join(dir, 'styles.css')
        // The command of `buildStyles` for a release.
        await $`bunx @tailwindcss/cli -i ${STYLES_SRC} -o ${out} --minify`.quiet()
        built = await Bun.file(out).text()
    }, 60_000)

    afterAll(() => rmSync(dir, { recursive: true, force: true }))

    test('no page rule applies to the print or PDF export of anything else', () => {
        expect(pageSelectors(built)).toEqual(['kap-week'])
        expect(pageUses(built)).toEqual([{ selector: PRINTING_BODY, page: 'kap-week' }])
    })

    // In a layer it would lose to an `@page` rule of a theme or a snippet, which
    // is outside every layer.
    test('the paper of the ideal week is set for print, outside every layer', () => {
        expect(weekPages(built)).toEqual([
            { selector: 'kap-week', body: 'size:A4 landscape!important;margin:10mm!important' }
        ])
        expect(around(built, '@page kap-week{')).toEqual(['@media print'])
        expect(around(built, 'page:kap-week')).toEqual(['@media print', PRINTING_BODY])
    })

    // Obsidian: `@media print { body > :not(.print) { display: none !important } }`.
    test('the printed copy is shown against the print rules of Obsidian', () => {
        expect(printedCopy()).toContain('display:block!important')
    })

    // `.kap-root` is as high as its pane and cuts the rest: on paper, a page.
    test('the printed copy grows with a long week, over the next pages', () => {
        expect(printedCopy()).toEqual(
            expect.arrayContaining(['height:auto', 'overflow:visible', 'inset:0 0 auto'])
        )
    })

    test('the rest of the app is hidden only while the ideal week prints', () => {
        const rule = `${PRINTING_BODY}>:not(.kap-week-print){display:none}`
        expect(built.split(rule)).toHaveLength(2)
        expect(built.split('>:not(.kap-week-print)')).toHaveLength(2)
        expect(around(built, rule)).toEqual(['@media print'])
    })
})
