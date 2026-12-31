import { parseFrontmatterDate, startOfDay, toDateKey } from './calendar'

export type TimeOfDay = [hours: number, minutes: number, seconds: number, milliseconds: number]

/** An ISO day, a clock and maybe an offset, without a word: `2026-09-08 14:30:05+02:00`. */
const ISO_DATETIME = /^\d{4}-\d{2}-\d{2}(?:T|\s+)\d{1,2}:\d{2}[\d:.,]*\s*(?:Z|[+-]\d{2}:?\d{2})?$/i

/**
 * The ISO day of a text that goes on with a time, in a way people type it:
 * `T14`, `14:30`, `14h30`, `14h`, `14.30`, `2 PM`, `1430`, `143005` (`{{datetime}}`
 * writes `2026-09-08-143005`). Matches the day only, so a replace leaves the rest alone.
 */
const DAY_BEFORE_TIME =
    /^\d{4}-\d{2}-\d{2}(?=T\d|[^\p{L}\d]+(?:\d{1,2}(?:[:.h]\d{2}|(?:h|\s*[ap]m)\b)|\d{4}(?:\d{2})?(?:\s*(?:Z|[+-]\d{2}:?\d{2}))?$))/iu

/**
 * The same with words between the day and the time: `2026-09-08 Tue 14:30`. Never
 * past another date: in `2026-09-08/2026-09-10T16:00` the time is not of the 8th.
 * Never to an offset: in `2026-09-08 14-30 +02:00` the time is not `02:00`.
 */
const DAY_AND_WORDS_BEFORE_TIME =
    /^\d{4}-\d{2}-\d{2}(?:(?!\d{4}-\d{2}-\d{2}|\d(?:\s*\+|\s+-)\d{2}:?\d{2}$).)*?(?=\d{1,2}(?:[:h]\d{2}|\s*[ap]m\b)|\d{4}(?:\d{2})?\s*(?:Z|[+-]\d{2}:?\d{2})$)/is

/** A text that starts with an ISO day: `parseFrontmatterDate` reads nothing after it. */
const ISO_DAY = /^\d{4}-\d{2}-\d{2}/

const timeOf = (date: Date): TimeOfDay => [
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds()
]

/** The time of day of a readable value that is not ISO text, or null when it has none. */
function timeOfDay(current: unknown): TimeOfDay | null {
    if (current instanceof Date) {
        return current.getTime() === startOfDay(current).getTime() ? null : timeOf(current)
    }
    // Only a written clock counts: `new Date('2026-09')` is midnight in UTC,
    // so another hour in most time zones. `new Date()` may not read what follows
    // an ISO day at all (`2026-09-08:14`): no time then, never `NaN`.
    return typeof current === 'string' && /\d:\d{2}/.test(current) && !ISO_DAY.test(current.trim())
        ? timeOf(new Date(current))
        : null
}

/** `HH:mm`, or `HH:mm:ss` when there are seconds to keep. */
const clock = ([hours, minutes, seconds]: TimeOfDay): string =>
    (seconds === 0 ? [hours, minutes] : [hours, minutes, seconds])
        .map((part) => String(part).padStart(2, '0'))
        .join(':')

/**
 * The text to store when the date `current` moves to `day` (a local midnight).
 * Every date CHANGE goes through here, so that a move never costs the user the
 * time of day (issue #133). `format` writes a date in the property's format,
 * `readTime` finds the time in a text of that format (null: another format).
 *
 * - ISO text with a time: only the day is replaced. The rest (seconds, `Z`, an
 *   offset) stays letter for letter, whatever the format says.
 * - Text with more than that, in the property's format: written again with it,
 *   because a weekday or a week number would no longer be true. In another
 *   format, words between the day and the time are dropped for that reason.
 * - A date without a time stays without one: no `00:00` is made up.
 * - Another readable value with a time: the format writes it, or ISO text when
 *   the format has no place for a time.
 * - Nothing readable: the format decides.
 * - The same day again: the text as it was.
 */
export function replaceDay(
    current: unknown,
    day: Date,
    format: (date: Date) => string,
    readTime: (text: string) => TimeOfDay | null = () => null
): string {
    const old = parseFrontmatterDate(current)
    if (old === null) return format(day)
    const dayKey = toDateKey(day)
    const lastMoment = new Date(day)
    lastMoment.setHours(23, 59, 59, 999)
    const formatHasTime = format(day) !== format(lastMoment)

    let time = timeOfDay(current)
    if (typeof current === 'string') {
        if (toDateKey(old) === dayKey) return current
        const text = current.trim()
        const own = formatHasTime && !ISO_DATETIME.test(text) ? readTime(text) : null
        if (own === null) {
            if (DAY_BEFORE_TIME.test(text)) return text.replace(DAY_BEFORE_TIME, dayKey)
            if (DAY_AND_WORDS_BEFORE_TIME.test(text)) {
                return text.replace(DAY_AND_WORDS_BEFORE_TIME, `${dayKey} `)
            }
        }
        time = own ?? time
    }
    if (time === null) return formatHasTime ? dayKey : format(day)

    const moved = new Date(day)
    moved.setHours(...time)
    // On a day whose clocks skip that time, the format would write another one.
    return formatHasTime && clock(timeOf(moved)) === clock(time)
        ? format(moved)
        : `${dayKey}T${clock(time)}`
}
