import { moment } from 'obsidian'
import type { TimeOfDay } from '../domain/replace-day'

/**
 * Date formatting for frontmatter writes, via Obsidian's bundled moment.
 *
 * Reading/bucketing dates is pure (`domain/calendar.ts`); only *writing* a date
 * back to a note needs the user's configured momentjs format (default
 * `YYYY-MM-DD`), which this thin wrapper provides (and the time of day in a
 * text of that format, to keep it). Kept separate from the pure
 * domain so the domain stays Obsidian-free and unit-testable.
 */

/** Minimal callable view of Obsidian's `moment` (its namespace type isn't callable). */
type MomentFn = (input?: Date) => { format: (fmt: string) => string }

export function formatDate(date: Date, format: string): string {
    return (moment as unknown as MomentFn)(date).format(format)
}

/**
 * The time of day in `text`, or null unless `format` writes this very text.
 * Read in UTC, where no clock change skips a time. The clock is then put an hour
 * east of UTC: a text that names an offset, `+00:00` and `+01:00` too, comes out
 * different there, so its offset is never replaced by the one of this machine.
 */
export function readTimeOfDay(text: string, format: string): TimeOfDay | null {
    const read = moment.utc(text, format, true).utcOffset(60, true)
    return read.isValid() && read.format(format) === text
        ? [read.hours(), read.minutes(), read.seconds(), read.milliseconds()]
        : null
}
