import { parseFrontmatterDate, startOfDay, toDateKey } from './calendar'

/**
 * The `YYYY-MM-DD` of a text whose rest holds a time: `T14…`, a clock anywhere
 * (`14:30`), or the forms free-text formats write (`14h30`, `14.30`, `2 PM`,
 * `1430`). Matches the day only, so a replace leaves the rest alone.
 */
const ISO_DAY_BEFORE_TIME =
    /^\d{4}-\d{2}-\d{2}(?=T\d|.*\d:\d{2}|\s+\d{1,2}(?:[.h]\d{2}|\s*[ap]m)|\s+\d{4}$)/is

/** The time of day of a readable value that is not ISO text, or null when it has none. */
function timeOfDay(current: unknown): Date | null {
    if (current instanceof Date) {
        return current.getTime() === startOfDay(current).getTime() ? null : current
    }
    // Only a written clock counts: `new Date('2026-09')` is midnight in UTC,
    // so another hour in most time zones.
    return typeof current === 'string' && /\d:\d{2}/.test(current) ? new Date(current) : null
}

/** `date`'s time of day as `HH:mm`. */
function clock(date: Date): string {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

/**
 * The text to store when the date `current` moves to `day` (a local midnight).
 * Every date CHANGE goes through here, so that a move never costs the user the
 * time of day (issue #133); `format` writes a date in the property's format.
 *
 * - ISO text with a time: only the day is replaced. The rest (seconds, `Z`, an
 *   offset) stays letter for letter, whatever the format says.
 * - A date without a time stays without one: no `00:00` is made up.
 * - Another readable value with a time: the format writes it, or ISO text when
 *   the format has no place for a time.
 * - Nothing readable: the format decides.
 * - The same day again: the text as it was.
 */
export function replaceDay(current: unknown, day: Date, format: (date: Date) => string): string {
    const old = parseFrontmatterDate(current)
    if (old === null) return format(day)
    const dayKey = toDateKey(day)
    if (typeof current === 'string') {
        if (toDateKey(old) === dayKey) return current
        const text = current.trim()
        if (ISO_DAY_BEFORE_TIME.test(text)) return text.replace(ISO_DAY_BEFORE_TIME, dayKey)
    }

    const lastMoment = new Date(day)
    lastMoment.setHours(23, 59, 59, 999)
    const formatHasTime = format(day) !== format(lastMoment)
    const time = timeOfDay(current)
    if (time === null) return formatHasTime ? dayKey : format(day)

    const moved = new Date(day)
    moved.setHours(time.getHours(), time.getMinutes(), time.getSeconds(), time.getMilliseconds())
    // On a day whose clocks skip that time, the format would write another one.
    return formatHasTime && clock(moved) === clock(time)
        ? format(moved)
        : `${dayKey}T${clock(time)}`
}
