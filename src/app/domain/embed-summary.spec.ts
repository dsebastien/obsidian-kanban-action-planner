import { describe, expect, it } from 'bun:test'
import { summarizeBoard } from './embed-summary'
import type { Board, BoardCardBase, BoardColumn } from './board-model'
import type { ColumnDef } from './note-type'
import { splitStatusValue } from './status'

function column(statusValue: string): ColumnDef {
    const { sortKey, label } = splitStatusValue(statusValue)
    return {
        id: statusValue,
        statusValue,
        label,
        sortKey,
        color: { kind: 'palette', token: 'slate' }
    }
}

function bucket(statusValue: string, count: number): BoardColumn<BoardCardBase> {
    const cards = Array.from({ length: count }, (_, i) => ({
        key: `${statusValue}-${String(i)}`,
        statusValue,
        order: null
    }))
    return { column: column(statusValue), cards }
}

function lane(
    id: string,
    columns: BoardColumn<BoardCardBase>[]
): Board<BoardCardBase>['lanes'][number] {
    return {
        lane: { id, label: id, isUngrouped: false },
        columns,
        cardCount: columns.reduce((n, c) => n + c.cards.length, 0)
    }
}

describe('summarizeBoard', () => {
    it('counts the cards per column in board order', () => {
        const board = {
            isMultiLane: false,
            lanes: [lane('', [bucket('10 Todo', 3), bucket('20 Doing', 1), bucket('30 Done', 2)])]
        }
        expect(summarizeBoard(board, false)).toEqual({
            columns: [
                { label: 'Todo', count: 3 },
                { label: 'Doing', count: 1 },
                { label: 'Done', count: 2 }
            ],
            total: 6
        })
    })

    it('sums a column across swimlanes', () => {
        const board = {
            isMultiLane: true,
            lanes: [
                lane('work', [bucket('10 Todo', 2), bucket('20 Doing', 1)]),
                lane('home', [bucket('10 Todo', 1), bucket('20 Doing', 0)])
            ]
        }
        expect(summarizeBoard(board, true).columns).toEqual([
            { label: 'Todo', count: 3 },
            { label: 'Doing', count: 1 }
        ])
    })

    it('drops empty columns unless asked to keep them', () => {
        const board = {
            isMultiLane: false,
            lanes: [lane('', [bucket('10 Todo', 0), bucket('20 Doing', 4)])]
        }
        expect(summarizeBoard(board, false).columns).toEqual([{ label: 'Doing', count: 4 }])
        expect(summarizeBoard(board, true).columns).toEqual([
            { label: 'Todo', count: 0 },
            { label: 'Doing', count: 4 }
        ])
    })

    it('summarizes an empty board', () => {
        expect(summarizeBoard({ isMultiLane: false, lanes: [] }, true)).toEqual({
            columns: [],
            total: 0
        })
    })
})
