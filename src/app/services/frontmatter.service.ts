import type { App, TFile } from 'obsidian'
import { replaceDay } from '../domain/replace-day'
import { normalizeStatusValue } from '../domain/status'
import { formatDate, readTimeOfDay } from '../utils/momentjs'

/**
 * Frontmatter read/write.
 *
 * Reads come from the metadata cache (raw, lossless JS values); writes go
 * through `app.fileManager.processFrontMatter`. Property lookups are
 * case-insensitive, and writes reuse an existing differently-cased key so we
 * never create duplicate properties.
 */

/** Find the actual key in `obj` matching `name` case-insensitively, or null. */
export function findKeyCaseInsensitive(
    obj: Record<string, unknown> | null | undefined,
    name: string
): string | null {
    if (!obj) return null
    if (name in obj) return name
    const lower = name.toLowerCase()
    for (const key of Object.keys(obj)) {
        if (key.toLowerCase() === lower) return key
    }
    return null
}

/** Coerce a raw frontmatter value to a finite number, or null. */
export function coerceOrder(raw: unknown): number | null {
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null
    if (typeof raw === 'string' && raw.trim() !== '') {
        const n = Number(raw)
        return Number.isFinite(n) ? n : null
    }
    return null
}

/** Read a frontmatter value by property name (case-insensitive). */
export function getFrontmatterValue(
    app: { metadataCache: Pick<App['metadataCache'], 'getFileCache'> },
    file: TFile,
    propertyName: string
): unknown {
    const fm = app.metadataCache.getFileCache(file)?.frontmatter
    if (!fm) return undefined
    const key = findKeyCaseInsensitive(fm, propertyName)
    return key === null ? undefined : fm[key]
}

/**
 * In-flight frontmatter writes by file path. Two `processFrontMatter` calls
 * that overlap on the SAME file lose the earlier one: each reads the note,
 * edits, and writes back, so the later read predates the earlier write
 * (observed live — a concurrent property write reverted a card move). Every
 * write here is chained behind the previous one on its path, so the plugin's
 * own writes never overlap, whatever paths they come from (a drop while an
 * automation or a triage write on the same note is still in flight).
 */
const writeQueues = new Map<string, Promise<void>>()

/** Run `write` after every earlier queued write to `file` has finished. */
export function queueFrontmatterWrite(file: TFile, write: () => Promise<void>): Promise<void> {
    const path = file.path
    const previous = writeQueues.get(path)
    // An idle file starts writing at once (as a bare `processFrontMatter`
    // would). A failed predecessor must not poison the chain: it is
    // swallowed here (the caller that queued it still sees its own rejection).
    const next = previous ? previous.then(write, write) : write()
    writeQueues.set(path, next)
    const forget = (): void => {
        if (writeQueues.get(path) === next) writeQueues.delete(path)
    }
    next.then(forget, forget)
    return next
}

/** `processFrontMatter` serialized per file (see {@link queueFrontmatterWrite}). */
function processFrontMatter(
    app: App,
    file: TFile,
    fn: (fm: Record<string, unknown>) => void
): Promise<void> {
    return queueFrontmatterWrite(file, () => app.fileManager.processFrontMatter(file, fn))
}

/**
 * Read and write a note's frontmatter in ONE transaction, serialized per file
 * (see {@link queueFrontmatterWrite}): `fn` decides from what is on disk, so
 * a value written meanwhile by another tool is never lost.
 */
export function updateFrontmatter(
    app: App,
    file: TFile,
    fn: (fm: Record<string, unknown>) => void
): Promise<void> {
    return processFrontMatter(app, file, fn)
}

/** A frontmatter value by property name (case-insensitive) from a frontmatter object. */
export function readFrontmatterKey(fm: Record<string, unknown> | undefined, name: string): unknown {
    if (!fm) return undefined
    const key = findKeyCaseInsensitive(fm, name)
    return key === null ? undefined : fm[key]
}

/** Write `value` under `name`, reusing an existing differently-cased key. */
export function writeFrontmatterKey(
    fm: Record<string, unknown>,
    name: string,
    value: unknown
): void {
    fm[findKeyCaseInsensitive(fm, name) ?? name] = value
}

/**
 * Move the date under `name` to `day` and return the text written: the time of
 * day in `fm` is kept ({@link replaceDay}), `dateFormat` (momentjs) serves the
 * rest.
 */
export function writeFrontmatterDay(
    fm: Record<string, unknown>,
    name: string,
    day: Date,
    dateFormat: string
): string {
    const value = replaceDay(
        readFrontmatterKey(fm, name),
        day,
        (date) => formatDate(date, dateFormat),
        (text) => readTimeOfDay(text, dateFormat)
    )
    writeFrontmatterKey(fm, name, value)
    return value
}

/**
 * Move a date property to `day` ({@link writeFrontmatterDay}) and return the
 * text written, for a caller that shows it before the vault echoes it. The old
 * value is read inside the transaction: just after another write the metadata
 * cache still holds the value before it, and its time of day with it.
 */
export async function setDateProperty(
    app: App,
    file: TFile,
    propertyName: string,
    day: Date,
    dateFormat: string
): Promise<string> {
    let written = ''
    await processFrontMatter(app, file, (fm: Record<string, unknown>) => {
        written = writeFrontmatterDay(fm, propertyName, day, dateFormat)
    })
    return written
}

/** Set a frontmatter property, reusing an existing differently-cased key. */
export async function setProperty(
    app: App,
    file: TFile,
    propertyName: string,
    value: unknown
): Promise<void> {
    await processFrontMatter(app, file, (fm: Record<string, unknown>) => {
        const key = findKeyCaseInsensitive(fm, propertyName) ?? propertyName
        fm[key] = value
    })
}

/**
 * The value to store when writing the scalar `value` over `current`: a list
 * stays a list (`[value]`), anything else takes `value` as is. A status
 * property typed List in Obsidian (issue #219) would otherwise be rewritten
 * as text by every move, fighting the property's declared type.
 */
export function keepListShape(current: unknown, value: unknown): unknown {
    return Array.isArray(current) && !Array.isArray(value) ? [value] : value
}

/**
 * Write a STATUS value, keeping the property's current shape: a list-shaped
 * status gets `[value]`, a text one `value` (see {@link keepListShape}). The
 * shape is read inside the transaction, from what is on disk. Only status
 * writes use this (swimlanes use {@link setLaneProperty}); other properties
 * keep {@link setProperty}'s plain write.
 */
export async function setStatusProperty(
    app: App,
    file: TFile,
    propertyName: string,
    value: string
): Promise<void> {
    await processFrontMatter(app, file, (fm: Record<string, unknown>) => {
        const key = findKeyCaseInsensitive(fm, propertyName) ?? propertyName
        fm[key] = keepListShape(fm[key], value)
    })
}

/**
 * The value to store when moving a note to the swimlane `value` over the
 * grouping property's `current` value. Lanes group on the FIRST usable entry
 * of a list ({@link normalizeStatusValue}), so only that entry is replaced and
 * the others stay (a `contexts`-style list keeps its other values); a later
 * copy of `value` is dropped so the list holds it once. A list with no usable
 * entry becomes `[value]`; anything else takes `value` as is.
 */
export function replaceLeadingListValue(current: unknown, value: string): unknown {
    if (!Array.isArray(current)) return value
    const entries: unknown[] = current
    const lead = entries.findIndex(
        (entry) => !Array.isArray(entry) && normalizeStatusValue(entry) !== null
    )
    if (lead === -1) return [value]
    return entries
        .map((entry, index) => (index === lead ? value : entry))
        .filter((entry, index) => index <= lead || normalizeStatusValue(entry) !== value)
}

/**
 * Write a SWIMLANE value, keeping the grouping property's shape and its other
 * list entries (see {@link replaceLeadingListValue}). Read inside the
 * transaction, from what is on disk.
 */
export async function setLaneProperty(
    app: App,
    file: TFile,
    propertyName: string,
    value: string
): Promise<void> {
    await processFrontMatter(app, file, (fm: Record<string, unknown>) => {
        const key = findKeyCaseInsensitive(fm, propertyName) ?? propertyName
        fm[key] = replaceLeadingListValue(fm[key], value)
    })
}

/**
 * Set several frontmatter properties in ONE `processFrontMatter` transaction
 * (each reusing an existing differently-cased key). Used where two sequential
 * {@link setProperty} calls would double-rebuild the board and leave a torn
 * intermediate state on disk (the ideal week writes a note's time blocks and
 * its planned minutes together).
 */
export async function setProperties(
    app: App,
    file: TFile,
    properties: Record<string, unknown>
): Promise<void> {
    await processFrontMatter(app, file, (fm: Record<string, unknown>) => {
        for (const [name, value] of Object.entries(properties)) {
            const key = findKeyCaseInsensitive(fm, name) ?? name
            fm[key] = value
        }
    })
}

/** Delete a frontmatter property (case-insensitive); used to clear a value. */
export async function deleteProperty(app: App, file: TFile, propertyName: string): Promise<void> {
    await processFrontMatter(app, file, (fm: Record<string, unknown>) => {
        const key = findKeyCaseInsensitive(fm, propertyName)
        if (key !== null) delete fm[key]
    })
}

/**
 * The items of a list value without a template's empty placeholders
 * (`null`, `undefined`, `''`): a `- ` line in a template reads as `[null]`,
 * and appending after it would keep the blank item in front of the real one.
 * Same rule as quick capture's `mergeList`.
 */
export function withoutBlankItems(list: readonly unknown[]): unknown[] {
    return list.filter((item) => item !== null && item !== undefined && item !== '')
}

/**
 * The value to store when a removal leaves `kept` (business rule 80): a list
 * that empties is written as `[]` (an empty list is `[]`, never a bare `-`
 * item, and the key stays so the note keeps its declared shape); a scalar
 * that was removed has no list shape to keep, so the key goes (`undefined`).
 */
export function emptiedValue(current: unknown, kept: unknown[]): unknown[] | undefined {
    if (kept.length > 0) return kept
    return Array.isArray(current) ? [] : undefined
}

/**
 * Append one entry to a list property (scalar values are promoted to a list;
 * the entry is deduped; a template's blank placeholders are dropped, see
 * {@link withoutBlankItems}). Used by the timeline's milestone creation (issue
 * #77). `matches` overrides the dedupe equality (default: exact) — tags dedupe
 * case-insensitively via it.
 */
export async function appendToListProperty(
    app: App,
    file: TFile,
    propertyName: string,
    entry: string,
    matches: (item: unknown) => boolean = (item) => item === entry
): Promise<void> {
    await processFrontMatter(app, file, (fm: Record<string, unknown>) => {
        const key = findKeyCaseInsensitive(fm, propertyName) ?? propertyName
        const raw = fm[key]
        const list = withoutBlankItems(Array.isArray(raw) ? raw : [raw])
        if (!list.some(matches)) list.push(entry)
        fm[key] = list
    })
}

/**
 * Append one OBJECT record to a list property (issue #172: pomodoro records
 * in the daily note). Scalars are promoted to a list; a template's empty
 * placeholder (`- ` → `[null]`) is dropped; `matches` dedupes (by id).
 */
export async function appendRecordToListProperty(
    app: App,
    file: TFile,
    propertyName: string,
    record: Record<string, unknown>,
    matches: (item: unknown) => boolean = () => false
): Promise<void> {
    await processFrontMatter(app, file, (fm: Record<string, unknown>) => {
        const key = findKeyCaseInsensitive(fm, propertyName) ?? propertyName
        const raw = fm[key]
        const list = withoutBlankItems(Array.isArray(raw) ? raw : [raw])
        if (!list.some(matches)) list.push(record)
        fm[key] = list
    })
}

/**
 * Replace one entry (exact match) of a list property IN PLACE — the entry
 * keeps its position, unlike a remove + append round-trip. Scalars equal to
 * `entry` are replaced the same way. A miss is a no-op (the entry may have
 * been edited externally mid-gesture). Used by milestone drags.
 */
export async function replaceInListProperty(
    app: App,
    file: TFile,
    propertyName: string,
    entry: string,
    replacement: string
): Promise<void> {
    await processFrontMatter(app, file, (fm: Record<string, unknown>) => {
        const key = findKeyCaseInsensitive(fm, propertyName)
        if (key === null) return
        const raw = fm[key]
        if (Array.isArray(raw)) {
            const index = raw.indexOf(entry)
            if (index >= 0) raw[index] = replacement
            return
        }
        if (raw === entry) fm[key] = replacement
    })
}

/**
 * Remove one entry (exact match by default; override via `matches`) from a
 * list property; a list that empties is kept as `[]`, a scalar equal to
 * `entry` is removed with its key ({@link emptiedValue}, business rule 80). A missing/empty (`null`) property is a
 * no-op — promoting it to `[null]` would corrupt it.
 */
export async function removeFromListProperty(
    app: App,
    file: TFile,
    propertyName: string,
    entry: string,
    matches: (item: unknown) => boolean = (item) => item === entry
): Promise<void> {
    await processFrontMatter(app, file, (fm: Record<string, unknown>) => {
        const key = findKeyCaseInsensitive(fm, propertyName)
        if (key === null) return
        const raw = fm[key]
        if (raw === null || raw === undefined) return
        const list = Array.isArray(raw) ? raw : [raw]
        const kept = list.filter((item) => !matches(item))
        if (kept.length === list.length) return
        const next = emptiedValue(raw, kept)
        if (next === undefined) delete fm[key]
        else fm[key] = next
    })
}
