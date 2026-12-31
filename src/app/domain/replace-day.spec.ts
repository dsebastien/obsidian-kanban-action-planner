import { describe, expect, it } from 'bun:test'
import { formatDate, readTimeOfDay } from '../utils/momentjs'
import { addDays } from './calendar'
import { replaceDay } from './replace-day'

/** What a `date` property, a `datetime` property and two free-text formats are written with. */
const DATE = 'YYYY-MM-DD'
const DATETIME = 'YYYY-MM-DDTHH:mm'
const CUSTOM_DATE = 'DD/MM/YYYY'
const CUSTOM_TIME = 'DD/MM/YYYY HH:mm'
const ALL_FORMATS = [DATE, DATETIME, CUSTOM_DATE, CUSTOM_TIME]

const day = (year: number, month: number, date: number): Date => new Date(year, month - 1, date)

/** Move `current` to `to`, 2026-09-11 when left out (built at call time, in the zone of the moment). */
const move = (current: unknown, format: string, to: Date = day(2026, 9, 11)): string =>
    replaceDay(
        current,
        to,
        (date) => formatDate(date, format),
        (text) => readTimeOfDay(text, format)
    )

/** Run `fn` with the machine in time zone `zone`. */
const inZone = (zone: string, fn: () => void): void => {
    const before = process.env['TZ']
    process.env['TZ'] = zone
    try {
        fn()
    } finally {
        if (before === undefined) delete process.env['TZ']
        else process.env['TZ'] = before
    }
}

describe('replaceDay', () => {
    describe('an ISO date with a time: only the day changes, whatever the format', () => {
        const cases: Array<[string, string]> = [
            ['2026-09-08T14:30', '2026-09-11T14:30'],
            ['2026-09-08 14:30', '2026-09-11 14:30'],
            ['2026-09-08T14:30:05', '2026-09-11T14:30:05'],
            ['2026-09-08T14:30:05.120', '2026-09-11T14:30:05.120'],
            ['2026-09-08T14:30:00Z', '2026-09-11T14:30:00Z'],
            ['2026-09-08T14:30:00.000+02:00', '2026-09-11T14:30:00.000+02:00'],
            ['2026-09-08T14:30+0200', '2026-09-11T14:30+0200'],
            ['2026-09-08T00:00', '2026-09-11T00:00'],
            ['2026-09-08T14', '2026-09-11T14'],
            ['2026-09-08 2:30 PM', '2026-09-11 2:30 PM'],
            // Other ways to type a time.
            ['2026-09-08 14h30', '2026-09-11 14h30'],
            ['2026-09-08 14h', '2026-09-11 14h'],
            ['2026-09-08 14.30', '2026-09-11 14.30'],
            ['2026-09-08 1430', '2026-09-11 1430'],
            ['2026-09-08 143005', '2026-09-11 143005'],
            ['2026-09-08 1430+02:00', '2026-09-11 1430+02:00'],
            ['2026-09-08 143005 -0530', '2026-09-11 143005 -0530'],
            ['2026-09-08-1430Z', '2026-09-11-1430Z'],
            // What `{{datetime}}` of an automation rule writes.
            ['2026-09-08-143005', '2026-09-11-143005'],
            [' 2026-09-08T14:30 ', '2026-09-11T14:30'],
            ['2026-09-08 2 PM', '2026-09-11 2 PM'],
            ['2026-09-08, 2 PM', '2026-09-11, 2 PM'],
            ['2026-09-08-14:30', '2026-09-11-14:30']
        ]
        for (const [current, expected] of cases) {
            it(`${current} → ${expected}`, () => {
                for (const format of ALL_FORMATS) expect(move(current, format)).toBe(expected)
            })
        }

        it('late in the evening west of UTC: the literal day counts, in every time zone', () => {
            for (const zone of ['UTC', 'America/New_York', 'Europe/Brussels', 'Asia/Tokyo']) {
                inZone(zone, () => {
                    // The 9th in UTC, the 8th as written.
                    expect(move('2026-09-08T23:30-05:00', DATETIME)).toBe('2026-09-11T23:30-05:00')
                    expect(move('2026-09-08T23:30-05:00', DATETIME, day(2026, 9, 9))).toBe(
                        '2026-09-09T23:30-05:00'
                    )
                })
            }
        })
    })

    describe('words between the day and the time', () => {
        it('the format of the property writes them again: no false weekday', () => {
            const cases: Array<[string, string, string]> = [
                ['YYYY-MM-DD ddd HH:mm', '2026-09-08 Tue 14:30', '2026-09-11 Fri 14:30'],
                ['YYYY-MM-DD ddd HH:mm', '2026-09-08 Tue 00:00', '2026-09-11 Fri 00:00'],
                ['YYYY-MM-DD HH:mm ddd', '2026-09-08 14:30 Tue', '2026-09-11 14:30 Fri'],
                ['YYYY-MM-DD ddd HH[h]mm', '2026-09-08 Tue 14h30', '2026-09-11 Fri 14h30'],
                [
                    'YYYY-MM-DD ddd HH:mm:ss.SSS',
                    '2026-09-08 Tue 14:30:05.120',
                    '2026-09-11 Fri 14:30:05.120'
                ],
                ['YYYY-MM-DD [at] HH:mm', '2026-09-08 at 14:30', '2026-09-11 at 14:30']
            ]
            for (const [format, current, expected] of cases) {
                expect(move(current, format)).toBe(expected)
            }
        })

        it('an offset is never converted to the zone of the machine', () => {
            for (const zone of ['UTC', 'America/New_York', 'Europe/Brussels', 'Asia/Tokyo']) {
                inZone(zone, () => {
                    for (const offset of ['+00:00', '+01:00', '+02:00', '-05:00']) {
                        expect(
                            move(`2026-09-08 Tue 14:30 ${offset}`, 'YYYY-MM-DD ddd HH:mm Z')
                        ).toBe(`2026-09-11 14:30 ${offset}`)
                    }
                })
            }
        })

        it('an offset is never taken for the time', () => {
            for (const zone of ['UTC', 'America/New_York', 'Europe/Brussels']) {
                inZone(zone, () => {
                    for (const offset of ['+00:00', '+02:00', '-05:00']) {
                        const compact = move(`2026-09-08 Tue 1430${offset}`, 'YYYY-MM-DD ddd HHmmZ')
                        expect(compact).toBe(`2026-09-11 1430${offset}`)
                        for (const format of ALL_FORMATS) {
                            // No known form of a time, so no time: not the offset either.
                            const unknown = move(`2026-09-08 14-30 ${offset}`, format)
                            expect(unknown).toBe(move('2026-09-08', format))
                        }
                    }
                })
            }
        })

        it('a weekday that was wrong before is dropped too', () => {
            expect(move('2026-09-08 Wed 14:30', 'YYYY-MM-DD ddd HH:mm')).toBe('2026-09-11 14:30')
        })

        it('another format drops them and keeps the time as written', () => {
            for (const format of ALL_FORMATS) {
                expect(move('2026-09-08 Tue 14:30', format)).toBe('2026-09-11 14:30')
                expect(move('2026-09-08 W37 2:30 PM', format)).toBe('2026-09-11 2:30 PM')
                expect(move('2026-09-08 at 14:30:05Z', format)).toBe('2026-09-11 14:30:05Z')
                expect(move('2026-09-08 à 14h30', format)).toBe('2026-09-11 14h30')
                expect(move('2026-09-08 at 2 PM', format)).toBe('2026-09-11 2 PM')
                expect(move('2026-09-08 Tue\n14:30', format)).toBe('2026-09-11 14:30')
            }
        })
    })

    it('a time that only the format of the property can tell is kept', () => {
        const cases: Array<[string, string, string]> = [
            ['YYYY-MM-DD HH', '2026-09-08 14', '2026-09-11 14'],
            ['YYYY-MM-DD HH-mm', '2026-09-08 14-30', '2026-09-11 14-30']
        ]
        for (const [format, current, expected] of cases) {
            expect(move(current, format)).toBe(expected)
            // With another format it is no time.
            expect(move(current, DATE)).toBe('2026-09-11')
        }
    })

    describe('a date without a time stays without one', () => {
        it('on a date, a datetime and an untyped property', () => {
            expect(move('2026-09-08', DATE)).toBe('2026-09-11')
            expect(move('2026-09-08', DATETIME)).toBe('2026-09-11')
            expect(move('2026-09-08', CUSTOM_DATE)).toBe('11/09/2026')
            expect(move('2026-09-08', CUSTOM_TIME)).toBe('2026-09-11')
        })

        it('text after the day that is not a time is no time', () => {
            expect(move('2026-09-08 W37', DATE)).toBe('2026-09-11')
            expect(move('2026-09-08 Tue', DATETIME)).toBe('2026-09-11')
            expect(move('2026-09-08 Tue', 'YYYY-MM-DD ddd')).toBe('2026-09-11 Fri')
            expect(move('2026-09-08 2026-09-10', DATE)).toBe('2026-09-11')
        })

        it('a clock that nobody can read is no time, and never NaN', () => {
            for (const current of ['2026-09-08:14', '2026-09-08:14 call', ' 2026-09-08:14']) {
                expect(move(current, DATE)).toBe('2026-09-11')
                expect(move(current, DATETIME)).toBe('2026-09-11')
            }
        })

        it('the time of another date in the text is not the time of this one', () => {
            for (const current of [
                '2026-09-08/2026-09-10T16:00',
                '2026-09-08 - 2026-09-10 16:00',
                '2026-09-08 (was 2026-09-01 14:30)'
            ]) {
                expect(move(current, DATE)).toBe('2026-09-11')
                expect(move(current, DATETIME)).toBe('2026-09-11')
            }
        })

        it('a number that only looks like the start of a date does not hide the time', () => {
            for (const current of [
                '2026-09-08 (sprint 2026-09) 14:30',
                '2026-09-08 ref 1234-56 14:30'
            ]) {
                expect(move(current, DATE)).toBe('2026-09-11 14:30')
                expect(move(current, DATETIME)).toBe('2026-09-11 14:30')
            }
        })

        it('a date in words has none either', () => {
            expect(move('September 8, 2026', DATETIME)).toBe('2026-09-11')
            expect(move('September 8, 2026', CUSTOM_DATE)).toBe('11/09/2026')
        })

        it('a year and month, which `new Date()` reads as UTC, gets no time from the zone', () => {
            inZone('Europe/Brussels', () => {
                expect(move('2026-09', DATETIME)).toBe('2026-09-11')
            })
        })
    })

    describe('nothing to keep: the format decides', () => {
        for (const current of [
            undefined,
            null,
            '',
            '   ',
            'soon',
            42,
            true,
            ['2026-09-08T14:30']
        ]) {
            it(JSON.stringify(current) ?? 'undefined', () => {
                expect(move(current, DATE)).toBe('2026-09-11')
                expect(move(current, DATETIME)).toBe('2026-09-11T00:00')
                expect(move(current, CUSTOM_DATE)).toBe('11/09/2026')
                expect(move(current, CUSTOM_TIME)).toBe('11/09/2026 00:00')
            })
        }
    })

    describe('a time that is not ISO text goes through the format', () => {
        it('text that `new Date()` reads', () => {
            expect(move('September 8, 2026 14:30', DATETIME)).toBe('2026-09-11T14:30')
            expect(move('September 8, 2026 2:30 PM', CUSTOM_TIME)).toBe('11/09/2026 14:30')
            expect(move('2026/09/08 14:30:05', 'YYYY/MM/DD HH:mm:ss')).toBe('2026/09/11 14:30:05')
            expect(move('September 8, 2026 14:30', 'DD/MM/YYYY hh:mm A')).toBe(
                '11/09/2026 02:30 PM'
            )
        })

        it('a format without a time cannot hold it: ISO text does', () => {
            expect(move('September 8, 2026 14:30', DATE)).toBe('2026-09-11T14:30')
            expect(move('September 8, 2026 09:05', CUSTOM_DATE)).toBe('2026-09-11T09:05')
            expect(move('September 8, 2026 14:30:45', DATE)).toBe('2026-09-11T14:30:45')
            expect(move('2026/09/08 14:30:05', CUSTOM_DATE)).toBe('2026-09-11T14:30:05')
        })

        it('a Date object', () => {
            const at = new Date(2026, 8, 8, 14, 30)
            expect(move(at, DATETIME)).toBe('2026-09-11T14:30')
            expect(move(at, DATE)).toBe('2026-09-11T14:30')
            expect(move(at, CUSTOM_TIME)).toBe('11/09/2026 14:30')
        })

        it('seconds stay when the format has a place for them', () => {
            const format = 'DD/MM/YYYY HH:mm:ss'
            expect(move('September 8, 2026 14:30:45', format)).toBe('11/09/2026 14:30:45')
            expect(move(new Date(2026, 8, 8, 14, 30, 45), format)).toBe('11/09/2026 14:30:45')
        })

        it('a Date object at midnight is a date without a time', () => {
            expect(move(day(2026, 9, 8), DATETIME)).toBe('2026-09-11')
            expect(move(day(2026, 9, 8), DATE)).toBe('2026-09-11')
        })

        it('an invalid Date object is not a date', () => {
            expect(move(new Date(Number.NaN), DATETIME)).toBe('2026-09-11T00:00')
        })
    })

    describe('the same day again keeps the value as it was', () => {
        for (const current of [
            '2026-09-11T14:30:05+02:00',
            '2026-09-11 14:30',
            '2026-09-11',
            'September 11, 2026 14:30',
            'September 11, 2026'
        ]) {
            it(current, () => {
                for (const format of ALL_FORMATS) expect(move(current, format)).toBe(current)
            })
        }

        it('a Date object keeps its time', () => {
            expect(move(new Date(2026, 8, 11, 14, 30), DATETIME)).toBe('2026-09-11T14:30')
        })
    })

    describe('day arithmetic', () => {
        it('month end, year end, leap day', () => {
            const shifted = (current: string, by: number): string => {
                const [y = 0, m = 0, d = 0] = current.slice(0, 10).split('-').map(Number)
                return move(current, DATETIME, addDays(day(y, m, d), by))
            }
            expect(shifted('2026-09-30T14:30', 1)).toBe('2026-10-01T14:30')
            expect(shifted('2026-12-31T23:59', 1)).toBe('2027-01-01T23:59')
            expect(shifted('2027-01-01T00:15', -1)).toBe('2026-12-31T00:15')
            expect(shifted('2028-02-28T14:30', 1)).toBe('2028-02-29T14:30')
            expect(shifted('2028-02-29T14:30', 1)).toBe('2028-03-01T14:30')
            expect(shifted('2027-02-28T14:30', 1)).toBe('2027-03-01T14:30')
        })

        it('the days the clock changes', () => {
            inZone('Europe/Brussels', () => {
                // 2026-03-29 has no 02:30, 2026-10-25 has it twice.
                const spring = day(2026, 3, 29)
                const autumn = day(2026, 10, 25)
                expect(move('2026-03-28T02:30', DATETIME, spring)).toBe('2026-03-29T02:30')
                expect(move('2026-10-24T02:30+02:00', DATETIME, autumn)).toBe(
                    '2026-10-25T02:30+02:00'
                )
                expect(move('2026-03-28 02:30:05', 'YYYY-MM-DD HH:mm:ss', spring)).toBe(
                    '2026-03-29 02:30:05'
                )
                expect(move('2026-03-28', DATETIME, spring)).toBe('2026-03-29')
                expect(move('March 28, 2026 14:30', CUSTOM_TIME, spring)).toBe('29/03/2026 14:30')
                expect(move('October 24, 2026 02:30', CUSTOM_TIME, autumn)).toBe('25/10/2026 02:30')
                // The format would print 03:30 here.
                expect(move('2026-03-28 Sat 02:30', 'YYYY-MM-DD ddd HH:mm', spring)).toBe(
                    '2026-03-29T02:30'
                )
                expect(move('March 28, 2026 02:30', CUSTOM_TIME, spring)).toBe('2026-03-29T02:30')
                expect(move('2026/03/28 02:30:15', 'YYYY/MM/DD HH:mm:ss', spring)).toBe(
                    '2026-03-29T02:30:15'
                )
            })
        })
    })
})
