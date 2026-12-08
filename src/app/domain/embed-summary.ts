/**
 * The one-line summary of a minimized embed (`minimized=true`): each column
 * of the visible board with its card count, summed over the swimlanes, in
 * board order. Pure, no Obsidian/DOM deps.
 */

import type { Board, BoardCardBase } from './board-model'

export interface ColumnCount {
    label: string
    count: number
}

export interface EmbedSummary {
    columns: ColumnCount[]
    total: number
}

/**
 * Sum the cards per column id across lanes. Empty columns are kept only when
 * `includeEmpty` is set (the embed names its columns with `columns=`, so a
 * zero is information); otherwise they are dropped to keep the line short.
 */
export function summarizeBoard<T extends BoardCardBase>(
    board: Board<T>,
    includeEmpty: boolean
): EmbedSummary {
    const byId = new Map<string, ColumnCount>()
    let total = 0
    for (const lane of board.lanes) {
        for (const { column, cards } of lane.columns) {
            const entry = byId.get(column.id)
            if (entry) entry.count += cards.length
            else byId.set(column.id, { label: column.label, count: cards.length })
            total += cards.length
        }
    }
    const columns = [...byId.values()].filter((c) => includeEmpty || c.count > 0)
    return { columns, total }
}
