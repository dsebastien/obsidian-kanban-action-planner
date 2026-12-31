import {
    BasesView,
    debounce,
    getAllTags,
    getFrontMatterInfo,
    Menu,
    Notice,
    parseYaml,
    Scope,
    setIcon,
    TFile
} from 'obsidian'
import { offsetTopWithin } from '../../utils/offset-top'
import { summarizeBoard } from '../../domain/embed-summary'
import type {
    BasesEntry,
    BasesPropertyId,
    Debouncer,
    HoverParent,
    HoverPopover,
    QueryController
} from 'obsidian'
import type { KanbanActionPlannerPlugin } from '../../plugin'
import type { SettingsRefreshScope } from '../../types/plugin-settings.intf'
import {
    CSS_ROOT_CLASS,
    DEFAULT_CONTEXTS_PROPERTY,
    KANBAN_VIEW_TYPE,
    UNGROUPED_LANE_ID,
    UNMAPPED_COLUMN_ID
} from '../../constants'
import type {
    ArchiveConfig,
    AutomationRule,
    ColumnDef,
    LaneGrouping,
    NoteType,
    RelationshipRole
} from '../../domain/note-type'
import { isDoneValue, resolveDoneConfig } from '../../domain/done'
import { columnArchivable } from '../../domain/column-archive'
import { ConfirmModal } from '../../ui/confirm-modal'
import type { ResolvedDoneConfig } from '../../domain/done'
import {
    dedupeRules,
    rawValuesEqual,
    rulesForArchive,
    rulesForPropertyChange,
    rulesForTransition,
    watchedProperties
} from '../../domain/automation'
import { runAutomationRules } from '../../services/automation.service'
import { archiveFolderPrefixes, isArchivedPath } from '../../domain/archive-paths'
import { graceDecision, isoDate, stampProperty } from '../../domain/archive-grace'
import { buildBoard, restrictBoardColumns, restrictBoardLanes } from '../../domain/board-model'
import { buildAgenda } from '../../domain/agenda'
import type { AgendaWindow } from '../../domain/agenda'
import { renderAgendaView } from '../../ui/agenda/agenda-view'
import { NO_TYPE_ID, groupByTypeAndStatus } from '../../domain/timeline'
import { resolvePaneGroupDrop, resolveRailStatusDrop } from '../../domain/pane-drop'
import type { EstimateConfig } from '../../domain/estimate'
import { formatDuration, readEstimate } from '../../domain/estimate'
import {
    dateFormatForType,
    datePropertiesForType,
    estimateConfigForType,
    type TypeDateProperties
} from '../../domain/type-properties'
import { declaredTypeOf, mayWrite } from '../../domain/declared-properties'
import { guardWrite } from '../../services/write-guard.service'
import type { AggregateKind } from '../../domain/column-aggregate'
import {
    computeAggregate,
    formatAggregateLabel,
    readAggregateKind,
    toAggregateNumber
} from '../../domain/column-aggregate'
import { compareTabCards, coerceSortValue } from '../../domain/calendar-tabs'
import type { SortDirection, TabSortKey, TabSortMode } from '../../domain/calendar-tabs'
import type { Board, UnmappedPosition } from '../../domain/board-model'
import {
    detectStatusProperty,
    normalizeStatusValue,
    resolveWriteStatusProperty,
    splitStatusValue
} from '../../domain/status'
import { passesFilter } from '../../domain/filtering'
import type { BlockedFilter, RelationalFilter } from '../../domain/filtering'
import type { RelationshipSet } from '../../domain/relationships'
import {
    addRelationshipLink,
    directLinkTargets,
    labelForPath,
    removeRelationshipLink,
    resolveBoardRelationships,
    toCardRelationships
} from '../../services/relationships.service'
import type { RelatedNote } from '../../services/relationships.service'
import { RELATIONSHIP_ROLES, ancestorPaths } from '../../domain/relationships'
import {
    choiceProblem,
    chosenCardinality,
    chosenProperty,
    roleLinkRules,
    roleProperties,
    selectLinkProperty
} from '../../domain/relationship-rules'
import type { LinkCardinality, RoleLinkRules } from '../../domain/relationship-rules'
import { propertyTypeLookup } from '../../services/property-types.service'
import { RelationshipTargetModal } from '../../ui/relationship-target-modal'
import {
    ORDER_STEP,
    columnNeedsNormalization,
    planColumnNormalization,
    planInsertion
} from '../../domain/ordering'
import type { NormalizeStepResult } from '../../services/order-normalizer.service'
import { collectFilterFacts, emptyFilterFacts, narrowestFolder } from '../../domain/base-filters'
import type { BaseFilterFacts } from '../../domain/base-filters'
import {
    buildNoteBasename,
    buildUniquePath,
    emptyInheritedDefaults,
    normalizeCreationFolder,
    resolveCreationConfig
} from '../../domain/note-creation'
import type { ResolvedCreationConfig } from '../../domain/note-creation'
import { resolvePlaceholders } from '../../utils/expressions'
import type { ExpressionContext } from '../../utils/expressions'
import { createNote } from '../../services/note-creation.service'
import type { CreateNoteResult } from '../../services/note-creation.service'
import { autoTemplatePathFor } from '../../services/templater.service'
import { CreateNoteModal } from '../../ui/create-note-modal'
import { formatWikiLink } from '../../domain/wikilinks'
import { parentLinkSubtitle, parentLinkUnmet, planParentLink } from '../../domain/parent-link'
import type { ParentLinkPlan, ParentMatch, ParentTerm } from '../../domain/parent-link'
import { placeParentLink, resolveParentNote } from '../../services/parent-link.service'
import type { CreateNotePreview } from '../../ui/create-note-modal'
import {
    appendToListProperty,
    coerceOrder,
    deleteProperty,
    findKeyCaseInsensitive,
    getFrontmatterValue,
    removeFromListProperty,
    setDateProperty,
    setProperty,
    setLaneProperty,
    setStatusProperty
} from '../../services/frontmatter.service'
import {
    DEFAULT_NOTE_TYPE_ID,
    columnsFromValues,
    createDefaultNoteType,
    findNoteType,
    recognizeLocalNoteType,
    recognizeNoteTypeFor,
    mirrorStarterKitTypes,
    resolveActiveNoteType,
    titleAffixesFor
} from '../../services/note-type.service'
import { NO_TITLE_AFFIXES, type CardTitleAffixes } from '../../domain/card-title'
import {
    buildCardDisplay,
    formatCountdown,
    parseProgressField
} from '../../services/card-display.service'
import { listEnumProperties } from '../../services/enum.service'
import { mergeBoardEnumProperties } from '../../domain/property-filter'
import type { BoardEnumProperty } from '../../domain/property-filter'
import { buildCardSearchRecord, stringifyForSearch } from '../../services/card-search.service'
import {
    elapsedSessionMinutes,
    formatTrackedMinutes,
    isPomodoroOnPath,
    isTrackingPath,
    liveTrackedMinutesOf,
    readTrackedMinutesOf,
    startPomodoro,
    startTimeSession,
    stopPomodoro,
    stopTimeSession,
    trackingPropertiesForType
} from '../../services/time-tracking.service'
import type { TrackingProperties } from '../../services/time-tracking.service'
import {
    recomputeTrackedTimeWithDecisions,
    saveTotalTrackedTimeWithDecision
} from '../../services/tracked-time-decision.service'
import {
    addTrackingCommand,
    hasTrackingCommand,
    removeTrackingCommand
} from '../../services/tracking-commands.service'
import {
    focusFocusView,
    removeFocusView,
    renderFocusView,
    updateFocusTimerLabel
} from '../../ui/focus/focus-view'
import type { FocusCardData, FocusRelatedGroup } from '../../ui/focus/focus-view'
import {
    focusColumnTriageView,
    removeColumnTriageView,
    renderColumnTriageView,
    spawnColumnTriageDecisionGhost
} from '../../ui/board/column-triage-view'
import type { ColumnTriageChip } from '../../ui/board/column-triage-view'
import { archiveNote, liveExpressionContext } from '../../services/archive.service'
import {
    addDays,
    parseFrontmatterDate,
    periodRange,
    startOfDay,
    toDateKey
} from '../../domain/calendar'
import type { DateDimension } from '../../domain/calendar'
import {
    RESERVED_QUALIFIER_NAMES,
    getContextTerms,
    getWindowTerm,
    getZoomTerm,
    isAvailable,
    isDeferred,
    isEmptyQuery,
    matchesFilterQuery,
    parseFilterQuery,
    removeZoomTerm,
    setContextTerms,
    setWindowTerm,
    windowLabel,
    setZoomTerm
} from '../../domain/filter-query'
import type {
    CardSearchRecord,
    FilterContext,
    FilterQuery,
    HostNote,
    ZoomTerm
} from '../../domain/filter-query'
import { resolvePendingWrite } from '../../domain/pending-write'
import type { PendingValue, PendingWrite } from '../../domain/pending-write'
import { parseEmbedParams } from '../../domain/embed-params'
import { findEmbedHost } from '../../services/embed-host.service'
import { VIEW_MODE_LABELS, modeEnabled } from '../../domain/embed-params'
import type { EmbedParams } from '../../domain/embed-params'
import { CalendarDnd } from '../../ui/calendar/calendar-dnd'
import { boardStructureWillChange, patchBoard } from '../../ui/board/board-renderer'
import { LazyImages } from '../../ui/board/lazy-images'
import {
    anchorScrollDelta,
    captureBoardScroll,
    pickScrollAnchor,
    restoreBoardScroll
} from '../../ui/scroll-preservation'
import {
    boardRenderSignature,
    cardSignature,
    composeCardsSignature,
    renderPassSignature,
    structureSignature
} from '../../ui/board/signatures'
import { applyUniformCardHeight } from '../../ui/board/card-equalize'
import {
    clearHeightCache,
    ensureCardMounted,
    releaseVirtualColumns,
    syncVirtualColumns
} from '../../ui/board/board-virtualizer'
import { BoardDnd } from '../../ui/board/dnd-controller'
import type { DropTarget } from '../../ui/board/dnd-controller'
import { ColumnDnd } from '../../ui/board/column-dnd'
import { ColumnSwitcher } from '../../ui/board/column-switcher'
import { currentPlatform, platformClasses } from '../../ui/platform'
import type { CardDisplay, KanbanCard } from '../../ui/board/types'
import { renderViewToolbar } from '../../ui/view-toolbar'
import type { ViewMode } from '../../ui/view-toolbar'
import { renderTriageView } from '../../ui/triage/triage-view'
import { burstConfetti } from '../../ui/triage/confetti'
import type {
    TriageCardData,
    TriageContextField,
    TriageEditableProp,
    TriagePaneModel
} from '../../ui/triage/triage-view'
import {
    buildTriageQueue,
    bumpEnumValue,
    isPropUnset,
    pruneProcessedTriageQueue,
    pruneTriageQueue,
    boardReviewState,
    reviewState,
    unsetCount
} from './triage'
import type { BoardReviewState, TriageRank } from './triage'
import { TriageConfigModal } from '../../ui/triage/triage-config-modal'
import type { TriageConfigData } from '../../ui/triage/triage-config-modal'
import { resolveAllowedValues } from '../../services/enum.service'
import {
    creationDefaults,
    getNoteTypeById,
    isStarterKitAvailable,
    listNoteTypes
} from '../../services/starter-kit.service'
import { FilterBar } from '../../ui/filter-bar'
import { TimelineController } from './timeline-controller'
import type { TimelineViewState } from './timeline-controller'
import { WbsController } from './wbs-controller'
import type { WbsViewState } from './wbs-controller'
import { WbsDnd } from '../../ui/wbs/wbs-dnd'
import { resolveColor } from '../../services/colors.service'
import { BoardSelection } from './board-selection'
import { buildCardMenu, buildStatusMenu, isNewTabEvent } from './card-menu'
import type { CardMenuHost } from './card-menu'
import { CalendarController } from './calendar-controller'
import { WeekController } from './week-controller'
import type { WeekViewState } from './week-controller'
import { WeekDnd } from '../../ui/week/week-dnd'
import type { WeekGridConfig } from '../../domain/week-planner'
import { activeStatusValues } from '../../domain/status-mirror'

/** The week grid used before the controller exists (a drag can't happen then; typing only). */
const DEFAULT_WEEK_GRID: WeekGridConfig = {
    gridStart: 0,
    gridEnd: 1440,
    pxPerMinute: 0.8,
    firstDayOfWeek: 1,
    workStart: 540,
    workEnd: 1020,
    workDays: [0, 1, 2, 3, 4]
}
import type { ContextLegendItem } from '../../ui/calendar/calendar-renderer'
import type { CalendarViewState } from './calendar-controller'
import {
    basesPropToName,
    EmbedAwareConfig,
    laneChangeBlockedReason,
    laneValueForLaneId,
    normalizeLaneValue,
    readCompactMode,
    readCoverLayout,
    readCardColorStyle,
    readAccentStyle,
    COVER_ASPECTS,
    readIdArray,
    readLaneGroupingOverride,
    readSortMode,
    readStringArray,
    readTriageConfig,
    resolveEffectiveLaneGrouping,
    ViewIdentity
} from './view-config'
import type { TriageConfig } from './view-config'
import { parsePropertyRef, unwrapValue } from './property-access'
import type { PropertyRef } from './property-access'
import { cssEscapeAttr } from '../../utils/css-escape'
import { DatePromptModal } from '../../ui/date-prompt-modal'
import { TextPromptModal } from '../../ui/text-prompt-modal'
import { log } from '../../../utils/log'
import { weekPropertiesForType } from '../../services/week-properties.service'
import { produce } from 'immer'
import { weekBudgetOf } from '../../services/week-budget.service'
import { linkedNotesOf, linkedTimeConfigForType } from '../../services/linked-time.service'
import type { LinkedNoteTime, LinkedTimeConfig } from '../../domain/linked-time'
import type { WeekBudget } from '../../services/week-budget.service'
import { alarmNoticeDue, formatBudgetMinutes, isoWeekKey } from '../../domain/budget'
import { parseDay } from '../../domain/lifecycle'
import type { LifecycleDates } from '../../domain/lifecycle'
import { doneDateProperties } from '../../domain/archive-grace'
import { PENDING_CREATION_TIMEOUT_MS, settlePendingCreations } from '../../domain/pending-creation'
import type { PendingCreation } from '../../domain/pending-creation'
import type { WeekProperties } from '../../services/week-properties.service'

/** The (untyped) settings controller exposed on `app.setting`. */
interface ObsidianSettings {
    open(): void
    openTabById(id: string): void
}

/**
 * A triage value that was JUST written (issue #105, finding 4.2). Obsidian's
 * metadata cache is stale until the Bases echo lands, so the immediate
 * post-write render substitutes this value for the matching property read —
 * the click shows at once, and the echo (which re-derives the identical
 * state) is absorbed by the triage signature guard instead of tearing the
 * view down.
 */
/**
 * How long quick capture keeps trying to reveal the card it just created
 * (issue #46). The note only becomes a card once Bases re-runs its query, which
 * takes a few passes — and never happens at all when a template moved the note
 * out of the view's filters, hence the bound.
 */
const REVEAL_NEW_CARD_TIMEOUT_MS = 5000

/**
 * How long after a card move's write sequence ends its written status and
 * order outrank a metadata cache still showing nothing or the old value
 * (issue #64 follow-up), before the file on disk is asked (see
 * {@link resolvePendingWrite}). Not a give-up deadline: disk still holding the
 * written value re-arms it. Long because a burst of writes with indexing
 * plugins installed delayed re-parses by 30s+ (a 5s deadline snapped cards
 * back); a write that never landed is caught earlier by the 1s verification.
 */
const PENDING_WRITE_TIMEOUT_MS = 60_000

/**
 * How long after a card move's status write before the status is verified
 * against the note on disk (see {@link KanbanView.verifyStatusWrite}). Long
 * enough for a concurrent writer that overlapped with the move (another
 * plugin's `processFrontMatter` on the same note) to have finished, so a
 * clobbered write is re-applied on top of its result rather than under it.
 */
const STATUS_WRITE_VERIFY_DELAY_MS = 1000

/** Counter giving each view instance its own normalizer job keys. */
let normalizerViews = 0

/**
 * Floor for a board sized to its Canvas node (issue #154). A node dragged
 * smaller than this keeps a usable board that scrolls inside the node instead
 * of collapsing to a sliver of toolbar.
 */
const CANVAS_MIN_EMBED_HEIGHT_PX = 160

/**
 * A captured "keep this card where it is" anchor inside one column's card list,
 * consumed by the render pass that follows a Send to top / Send to bottom.
 */
interface PendingScrollAnchor {
    laneId: string
    columnId: string
    /** The anchor card's key (never the moved card's). */
    key: string
    /** The anchor card's offset from the scroller's visible top, at capture time. */
    top: number
}

interface TriageValueOverride {
    /** The card the value was written to (card key = vault path). */
    cardKey: string
    /** The written note property's name. */
    name: string
    /** The written value (null = cleared). */
    value: string | null
}

/** One reversible column-triage decision, newest last (↑ pops). */
type ColumnTriageHistoryEntry =
    | { kind: 'keep' }
    | {
          kind: 'move'
          cardKey: string
          /** The card's status before the decision — what ↑ restores. */
          previousStatus: string | null
          /** The column that status mapped to (the restore write's target). */
          previousColumnId: string
      }

/**
 * Column triage pass state (issue #170, v2 state machine): the exact rendered
 * card keys snapshotted at start, the cursor, progress totals, the decision
 * history (↑ steps back), the completion freeze, and a generation token
 * invalidating stale async completions.
 */
interface ColumnTriagePass {
    columnId: string
    label: string
    queue: string[]
    index: number
    initialTotal: number
    completed: number
    /** Cards explicitly kept — with `completed`, drives the progress. */
    kept: number
    /** The last decision already fired its own confetti (done state). */
    celebrated: boolean
    /**
     * A card whose status write FAILED: the optimistic model may have
     * filtered it out momentarily, so pruning must not drop it before
     * the failure rebuild restores it.
     */
    pinnedKey: string | null
    /**
     * The completion-celebration freeze: decisions and overlay re-renders
     * are blocked while the final confetti plays and the pass auto-exits.
     * Decisions themselves are synchronous (optimistic advance), so this is
     * the only remaining lock. Step-back (↑) thaws it.
     */
    busy: boolean
    generation: number
    /** Decisions made this pass, newest last — the ↑ (step back) stack. */
    history: ColumnTriageHistoryEntry[]
}

/**
 * The Kanban Bases view.
 *
 * Reads the filtered notes, resolves the active note-type noteType (mirrored from
 * the Starter Kit when present), derives colored columns, renders a draggable
 * board, and persists status + manual order back to the notes. `data` is
 * replaced on every update, so it is always re-read in {@link onDataUpdated}.
 */
/**
 * Archive sweeps serialize across every open board: two views showing the same
 * note must not race to move it (the second finds it gone and skips).
 */
let archiveSweepChain: Promise<void> = Promise.resolve()

export class KanbanActionPlannerView extends BasesView implements HoverParent {
    override readonly type = KANBAN_VIEW_TYPE
    /** Set by the core "Page preview" plugin while a card hover popover is open. */
    hoverPopover: HoverPopover | null = null

    private readonly containerEl: HTMLElement
    private readonly plugin: KanbanActionPlannerPlugin
    private rootEl: HTMLElement | null = null
    private toolbarEl: HTMLElement | null = null
    private toolbarLeftEl: HTMLElement | null = null
    private toolbarRightEl: HTMLElement | null = null
    private filterEmptyEl: HTMLElement | null = null
    private filterBar: FilterBar | null = null
    private boardEl: HTMLElement | null = null
    private dnd: BoardDnd | null = null
    /** Loads card covers as they near view (see {@link LazyImages}). */
    private readonly lazyImages = new LazyImages()
    private columnDnd: ColumnDnd | null = null
    /** Phone-only column chips above the board (issue #194). */
    private columnSwitcher: ColumnSwitcher | null = null
    /** On a phone the board shows one column at a time (issue #194). */
    private readonly isPhone = currentPlatform().isPhone
    private calendarDnd: CalendarDnd | null = null
    private weekDnd: WeekDnd | null = null
    private readonly debouncedRebuild: Debouncer<[], void>
    /** Budget rings re-read after a linked note changed (batched edits refresh once). */
    private readonly debouncedBudgetRefresh: Debouncer<[], void>
    private readonly debouncedFilter: Debouncer<[], void>

    private statusProperty: string | null = null
    private orderProperty = 'manual_order'
    private dueDateProperty = 'date_due'
    private deferDateProperty = 'date_defer'
    private availableProperties: string[] = []
    private noteType: NoteType = createDefaultNoteType(DEFAULT_NOTE_TYPE_ID, 'Default', 'local')
    private noteTypeStatusValues: string[] | null = null
    private columns: ColumnDef[] = []
    /**
     * Per-lane column sets on mixed boards (note-type lanes, no per-view
     * `statuses` override): lane id (the note type NAME) → that type's own
     * column defs. Empty when the board shares one column set.
     */
    private columnsByLane = new Map<string, ColumnDef[]>()
    private laneGrouping: LaneGrouping = { kind: 'none' }
    private laneValueByPath = new Map<string, string | null>()
    // Per-file note type (Starter Kit) and the archive config it resolves to.
    private noteTypeByPath = new Map<string, { id: string; name: string } | null>()
    // Property-condition automations (edge-triggered): the last-seen value of
    // every watched property per note, and the notes whose automation actions
    // are currently executing (re-entry guard — no cascades).
    private automationSnapshot = new Map<string, Map<string, unknown>>()
    private readonly automationRunning = new Set<string>()
    private archiveByPath = new Map<string, ArchiveConfig>()
    /** Per-card note-type name decoration to filter out of card titles. */
    private titleAffixesByPath = new Map<string, CardTitleAffixes>()
    private relationshipsByPath = new Map<string, RelationshipSet>()
    private readonly collapsedLanes = new Set<string>()
    private readonly collapsedColumns = new Set<string>()
    // Collapsed lane/column ids load lazily from config once (issue #19).
    private collapseInitialized = false
    private board: Board<KanbanCard> = { lanes: [], isMultiLane: false }
    /**
     * Column aggregate labels (issue #23) for the current board, keyed by
     * {@link aggregateKey}. Recomputed with the board (before the render gate,
     * which hashes it) so the renderer only has to look one up.
     */
    private aggregateLabels = new Map<string, string>()
    /** `aggregateKey`s of the columns showing the header Archive button. */
    private archivableColumns = new Set<string>()
    private cardsByKey = new Map<string, KanbanCard>()
    // Triage (issue #53): a stable ordered queue snapshot (card keys) captured on
    // entering triage, and the cursor into it. Null = needs (re)building.
    private triageQueueKeys: string[] | null = null
    private triageCursor = 0
    // True once the cursor ran off the end of a non-empty queue: keeps the
    // "all done" celebration up even after the processed cards were pruned
    // out of the queue (which would otherwise read as a plain empty scope).
    private triageCompletedAll = false
    // Focus mode (issue #160): the spotlighted card's key (null = off) and
    // the 1s timer-label tick (running only while the overlay is mounted).
    private focusCardKey: string | null = null
    private focusTimerId: number | null = null
    // Column triage (issue #170, v2): the pass's state machine. Null = off.
    private columnTriage: ColumnTriagePass | null = null
    // Render signature of the mounted column-triage overlay (issue #170 v2):
    // identical inputs (late metadata echoes, unrelated rebuilds) skip the
    // remount so animations and focus are never torn down needlessly.
    private columnTriageSignature: string | null = null
    // Monotonic decision-token source shared across passes, so a stale
    // completion from an exited pass can never match a new pass's token.
    private columnTriageTokens = 0
    // Keymap scope pushed while a column-triage pass is active: Esc must
    // exit the pass regardless of where DOM focus wandered (menus, notices,
    // and body clicks all steal it from the overlay root). A menu or modal
    // opened above the pass pushes its own scope, so Esc closes that first.
    private columnTriageScope: Scope | null = null
    // Set by Next/Skip (and completion auto-advance) so the next render scrolls the
    // body back to the top — a new card should start at its title, not inherit the
    // scroll of the one you just left. Plain in-place writes leave it false so the
    // body keeps its position (a value selection re-renders the whole view).
    private triageResetScroll = false
    // Signature of the last triage render (card data + scope). When a write echoes
    // back through the Base (onDataUpdated → debounced rebuild), the recomputed
    // data is identical to what's already on screen — skip the teardown so the view
    // doesn't flash/lose focus for a no-op. Reset on mode switch / view recreation.
    private lastTriageSignature: string | null = null
    // Render-signature gate (issue #105): signature of the last completed
    // board/calendar/timeline render pass. When a rebuild (typically the Bases
    // echo of the plugin's own frontmatter/config write, or a body-only edit)
    // re-derives content-identical state, the pass is skipped entirely —
    // no toolbar teardown, no calendar/timeline teardown, no column-anchor
    // restore, no equalize. Null = next pass always renders (triage/WBS
    // passes and view creation reset it).
    private lastRenderSignature: string | null = null
    // Signature computed by the current pass, committed to lastRenderSignature
    // only when the pass finishes (commitRenderPass) — if a renderer throws
    // partway, the next trigger repaints over the partial DOM instead of
    // being gated away (issue #105 review).
    private pendingRenderSignature: string | null = null
    // While a multi-write sequence runs (drag renumber, bulk status/archive),
    // the data-event debounce must not fire mid-sequence: the non-resetting
    // 250ms debouncer would re-derive a PARTIAL on-disk state and visibly
    // revert the optimistic render (issue #105 review). Depth-counted so
    // sequences can nest; a swallowed event schedules one trailing rebuild,
    // which the render-signature gate absorbs when the echo matches.
    private suppressRebuildDepth = 0
    private rebuildDeferredWhileSuppressed = false
    // Left-pane group collapse (issue: triage navigation pane), keyed
    // `typeId` / `typeId::status`. In-memory; groups default EXPANDED (the pane
    // is a navigation list, so the queue is visible without clicking to expand).
    private readonly triagePaneCollapsedGroups = new Map<string, boolean>()
    // Per-note-type property-name sets (lowercased), cached per triage render so
    // gating can be type-aware on mixed boards (#53). Cleared each renderTriage.
    private readonly triageTypeProps = new Map<string, Set<string>>()
    // Allowed-values per `${noteTypeId}|${prop}`, cached per rebuild so card-field
    // heat coloring doesn't re-resolve for every card. Cleared each rebuild().
    private readonly cardFieldAllowedCache = new Map<string, string[]>()
    // Bases entries by file path, rebuilt each rebuild() so computed columns
    // (formula.*/file.*) can be read per card via getValue (issue #50). The
    // BasesQueryResult is replaced on every update, so this is never cached across one.
    private entriesByPath = new Map<string, BasesEntry>()
    // After a keyboard move/reorder rebuild, refocus this card so focus follows it.
    private refocusCardKey: string | null = null
    // Notes created from the board that have not reached the Base's results
    // yet, by path (issue #223): shown as pending cards until they do.
    private readonly pendingCreations = new Map<string, PendingCreation>()
    private pendingCreationTimer: number | null = null
    /**
     * Deadline (performance clock) until which {@link applyRefocus} keeps waiting
     * for a not-yet-rendered refocus target. 0 = drop it on the first miss (the
     * keyboard-move case); set by quick capture, whose note only reaches the board
     * after Bases re-runs its query.
     */
    private refocusUntil = 0
    /**
     * Whether {@link applyRefocus} may reveal-scroll the refocused card. False
     * for moves that must not move the viewport (Send to top / Send to bottom):
     * the card travels the length of the column, so revealing it would yank the
     * user away from what they were looking at. Reset when the key is consumed.
     */
    private refocusReveal = true
    /**
     * Column scroll anchor to re-pin after the next board render, so a Send to
     * top / Send to bottom keeps the visible cards where they are (see
     * {@link pickScrollAnchor}).
     */
    private pendingScrollAnchor: PendingScrollAnchor | null = null
    /**
     * Status writes not yet observed in the metadata cache, keyed by card path.
     * A rebuild landing in that window would otherwise re-derive the card from
     * the pre-write cache and snap it back to the column it was dragged out of
     * (see {@link resolvePendingWrite}).
     */
    private readonly pendingStatusWrites = new Map<string, PendingWrite>()
    /**
     * Manual-order writes (a move's, or the background normalizer's) not yet
     * observed in the metadata cache — without it, a lagging cache re-sorts
     * cards inside their column. Shared plugin-wide (see the plugin's map).
     */
    private get pendingOrderWrites(): Map<string, PendingWrite<number | null>> {
        return this.plugin.pendingOrderWrites
    }
    /**
     * Swimlane writes not yet observed in the metadata cache, keyed by card
     * path: the lane counterpart of {@link pendingStatusWrites}, so a rebuild
     * under a lagging cache cannot pull a card back into its source lane.
     */
    private readonly pendingLaneWrites = new Map<string, PendingWrite>()
    /** Masks of the bulk status writes in flight (see the selection host). */
    private readonly bulkStatusWrites = new Map<string, PendingWrite>()
    /** This view's id in normalizer job keys (one job per column per view). */
    private readonly normalizerId = String(++normalizerViews)
    /** False once unloaded: background normalizer steps stop. */
    private alive = true
    /** Pending writes being checked against the file (see {@link confirmPendingWrite}). */
    private readonly diskChecks = new WeakSet<PendingWrite<PendingValue>>()

    // Multi-select + bulk actions (issue #18) — owned by the BoardSelection controller.
    private selectionBarEl: HTMLElement | null = null
    private selection: BoardSelection | null = null

    // Filter bar (issue #34). `allCards`/`searchByKey` are the unfiltered set +
    // per-card search index; the parsed query filters them on each render.
    private allCards: KanbanCard[] = []
    /** The board-load archive sweep ran (once per view instance). */
    private sweptOnLoad = false
    /** Last archive sweep summary (support/debug introspection). */
    lastArchiveSweep: {
        at: string
        cards: number
        aged: number
        stamp: number
        archived: number
        stamped: number
        failed: number
        error?: string
    } | null = null
    private searchByKey = new Map<string, CardSearchRecord>()
    private filterQuery = ''
    private parsedQuery: FilterQuery = { groups: [] }
    private filterInitialized = false
    /**
     * Keys the per-view "load once" latches below (filter query, collapsed
     * lanes/columns) on the view config rather than on this instance — Bases
     * reuses one instance across every view of this type in the leaf. See
     * {@link ViewIdentity}.
     */
    private readonly viewIdentity = new ViewIdentity()

    // Markdown-note embed (issue #103). Non-null params = this instance renders
    // inside an `![[….base#View|…]]` embed and is a PROJECTION: NO interaction
    // may write to the shared view config (it would silently rewrite the view
    // for every other consumer). Detection is lazy — containerEl may still be
    // detached during onload — and cached once the root is connected
    // (embedChecked).
    private embedParams: EmbedParams | null = null
    private embedChecked = false
    // `minimized=true` embeds: the summary bar (null when the param is off) and
    // whether the reader expanded the board in place. Ephemeral like every
    // embed override: each render of the host note starts minimized again.
    private embedBarEl: HTMLElement | null = null
    private embedFoldable = false
    private embedExpanded = false
    // Re-applies alias overrides when the embed line is edited in the note
    // (Obsidian reuses the wrapper and only rewrites its `alt` attribute).
    private embedAltObserver: MutationObserver | null = null
    // The note that holds the embed (issue #239): `this` in a filter names it.
    // Obsidian renames a TFile in place, so a rename is seen at once.
    private hostFile: TFile | null = null
    // The single config read/write funnel. In embeds, EVERY set() stays in an
    // in-memory overlay (panel collapse, compact toggle, triage scope, column
    // reorder, …) so interactions still work without touching the .base file.
    // INVARIANT: no direct `this.viewConfig.set(…)` call may exist in this class —
    // always go through `this.viewConfig`.
    private readonly viewConfig = new EmbedAwareConfig(
        () => this.config,
        () => this.isEmbedded()
    )
    // Ephemeral mode override: seeded from the embed's `mode=` param and
    // updated by mode switches inside an embed. Always null when not embedded,
    // so viewMode() falls through to the persisted config flags.
    private ephemeralMode: ViewMode | null = null

    // Calendar mode (Milestone 5) — state + rendering owned by CalendarController.
    private scheduledDateProperty = 'date_scheduled'
    private calendar: CalendarController | null = null
    private week: WeekController | null = null
    // Timeline mode (issue #77) — state + rendering owned by TimelineController.
    private timeline: TimelineController | null = null
    // WBS mode (issue #76) — state + rendering owned by WbsController.
    private wbs: WbsController | null = null
    private wbsDnd: WbsDnd | null = null
    private resizeObserver: ResizeObserver | null = null
    // Canvas embed (issue #154). Inside a Canvas node the NODE is the size
    // control: `height=` is ignored and --kap-embed-height is driven from the
    // node's content box instead, so resizing the node resizes the board.
    private canvasScrollerEl: HTMLElement | null = null
    private canvasResizeObserver: ResizeObserver | null = null
    /** Last height (px) pushed to --kap-embed-height — kills observer feedback. */
    private canvasHeightPx = 0
    private readonly debouncedResize: Debouncer<[], void>
    /**
     * Board width (px) at the last equalize pass — width-unchanged resize
     * ticks skip the redundant clear→measure→set cycle (issue #105, finding
     * 5.5). -1 = never equalized.
     */
    private lastEqualizeWidth = -1
    // Height-input signature of the last equalize pass (see
    // boardHeightsSignature): the DOM pass skips the clear→measure→set cycle —
    // two full-board style/layout invalidations — when nothing that can change
    // a card's natural height changed (e.g. a pure move/reorder).
    private lastHeightsSignature: string | null = null

    constructor(
        controller: QueryController,
        containerEl: HTMLElement,
        plugin: KanbanActionPlannerPlugin
    ) {
        super(controller)
        this.containerEl = containerEl
        this.plugin = plugin
        this.debouncedRebuild = debounce(() => {
            if (this.suppressRebuildDepth > 0) {
                this.rebuildDeferredWhileSuppressed = true
                return
            }
            void this.resolveAndRebuild()
        }, 250)
        this.debouncedResize = debounce(() => this.onResize(), 120)
        this.debouncedBudgetRefresh = debounce(() => this.refreshCardDisplay(), 300, true)
        this.debouncedFilter = debounce(() => this.commitFilter(), 150)
    }

    override onload(): void {
        this.rootEl = this.containerEl.createDiv({ cls: CSS_ROOT_CLASS })
        // Platform-keyed layout hooks (issue #194): `.kap-mobile` (finger-sized
        // targets), `.kap-phone` (one column at a time), `.kap-tablet`.
        this.rootEl.addClasses(platformClasses(currentPlatform()))
        // Toolbar controls are rendered in rebuild(), once `this.config` is
        // populated — reading it here (onload) would throw. The three slots are
        // created now: left (mode switch) and right (lane nav + gear) are
        // re-rendered each rebuild; the middle filter input is persistent so it
        // never loses focus mid-typing. Its initial value loads on first rebuild.
        this.toolbarEl = this.rootEl.createDiv({ cls: 'kap-toolbar' })
        this.toolbarLeftEl = this.toolbarEl.createDiv({ cls: 'kap-toolbar-left' })
        this.filterBar = new FilterBar(this.toolbarEl, '', {
            onInput: (value) => this.onFilterInput(value),
            onClear: () => this.onFilterClear(),
            onZoomDismiss: () => this.clearChildFocus(),
            onZoomOpen: (label) => this.openParentByTitle(label),
            onContextDismiss: (value) => this.dismissContext(value),
            onWindowToggle: (value) => this.toggleDateWindow(value)
        })
        this.toolbarRightEl = this.toolbarEl.createDiv({ cls: 'kap-toolbar-right' })
        this.selectionBarEl = this.rootEl.createDiv({ cls: 'kap-selection-bar kap-hidden' })
        this.selection = new BoardSelection({
            app: this.app,
            boardEl: () => this.boardEl,
            barEl: () => this.selectionBarEl,
            visibleCards: () => this.cardsByKey,
            flatCardKeys: () =>
                this.board.lanes.flatMap((l) =>
                    l.columns.flatMap((c) => c.cards.map((card) => card.key))
                ),
            columnsForSelection: (cards) => this.columnsForSelection(cards),
            statusPropertyFor: (card) => this.statusPropertyFor(card),
            archiveConfigFor: (card) => this.archiveConfigFor(card),
            onModeChanged: () => this.renderToolbar(this.board.lanes.length > 1),
            // Optimistic bulk actions (issue #105, finding 1.4): one model
            // mutation + one render up front; the write echoes re-derive the
            // same state and are absorbed by the render-signature gate.
            // Per-entry values so the failure path can revert JUST the cards
            // whose write failed (issue #105 review).
            applyBulkStatus: (entries) => {
                for (const { card, statusValue } of entries) {
                    const live = this.liveCard(card)
                    live.statusValue = statusValue
                    // When the status property is a visible card field its chip
                    // must change in the same optimistic render — recompute the
                    // display with the written value substituted (the entry and
                    // metadata cache are stale until the echo).
                    const property = this.statusPropertyFor(live)
                    if (property) {
                        live.display = this.cardDisplayFor(
                            live.file,
                            new Map<string, string | null>([[property.toLowerCase(), statusValue]])
                        )
                    }
                }
                this.applyFilterAndRender()
            },
            removeCardsFromModel: (keys) => {
                const dropped = new Set(keys)
                this.allCards = this.allCards.filter((c) => !dropped.has(c.key))
                this.applyFilterAndRender()
            },
            restoreCardsToModel: (cards) => {
                // Failed archives only: the files never moved, so the captured
                // card objects are still valid — re-adding them (instead of a
                // full rebuild from the still-stale data set, which would
                // briefly resurrect the successfully archived cards too) keeps
                // the rollback scoped to what actually failed (issue #105
                // review). buildBoard re-sorts, so append order is irrelevant.
                const have = new Set(this.allCards.map((c) => c.key))
                this.allCards = [...this.allCards, ...cards.filter((c) => !have.has(c.key))]
                this.applyFilterAndRender()
            },
            runExclusiveWrites: (writes) => this.withRebuildsSuppressed(writes),
            beginStatusWrite: (card, statusValue) => {
                const live = this.liveCard(card)
                this.bulkStatusWrites.set(
                    live.key,
                    this.beginStatusWrite(live, statusValue, live.statusValue)
                )
            },
            endStatusWrite: (card, landed) => {
                const pending = this.bulkStatusWrites.get(card.key)
                if (!pending) return
                this.bulkStatusWrites.delete(card.key)
                if (landed) pending.verified = true
                else if (this.pendingStatusWrites.get(card.key) === pending) {
                    this.pendingStatusWrites.delete(card.key)
                }
                this.endWrite(pending)
            },
            runStatusAutomations: (card, from, to) =>
                this.runStatusAutomations(card, from, to).then(() => undefined),
            runArchiveAutomations: (card) => this.runArchiveAutomations(card)
        })
        this.filterEmptyEl = this.rootEl.createDiv({
            cls: 'kap-filter-empty kap-hidden',
            text: 'No cards match the filter.'
        })
        this.boardEl = this.rootEl.createDiv({ cls: 'kap-board-host' })
        if (this.isPhone) this.columnSwitcher = new ColumnSwitcher(this.rootEl, this.boardEl)
        this.dnd = new BoardDnd(this.boardEl, {
            onDrop: (cardKey, target) => void this.handleDrop(cardKey, target),
            canDrop: (cardKey, target) => this.canDropInLane(cardKey, target.laneId),
            onRefusedDrop: () => {
                const reason = laneChangeBlockedReason(this.laneGrouping)
                if (reason) new Notice(reason)
            }
        })
        this.columnDnd = new ColumnDnd(this.boardEl, UNMAPPED_COLUMN_ID, {
            onReorder: (orderedColumnIds) => this.reorderColumns(orderedColumnIds)
        })
        this.calendar = new CalendarController({
            app: this.app,
            boardEl: () => this.boardEl,
            // UI-state-only changes re-render from the already-derived card
            // set — no re-derivation of relationships/cards/search index
            // (issue #105, finding 2.3). The render-signature gate makes the
            // state change render once and absorbs the config-persist echo.
            refresh: () => this.applyFilterAndRender(),
            isCalendarMode: () => this.calendarMode(),
            openCard: (card, newTab) => this.openCard(card, newTab),
            showCardMenu: (card, event) => this.showCardMenu(card, event),
            cardForKey: (key) => this.cardsByKey.get(key),
            scheduledProperty: (card) => this.datePropertiesFor(card).start,
            deadlineProperty: (card) => this.datePropertiesFor(card).due,
            datePropertiesSignature: () => this.datePropertiesSignature(),
            mayWrite: (card, property) => mayWrite(this.guardedTypeFor(card.key), property),
            guardWrite: (card, property) => guardWrite(this.guardedTypeFor(card.key), property),
            estimateConfigFor: (card) => this.estimateConfigFor(card),
            minutesPerDay: () => this.plugin.settings.minutesPerDay,
            noteTypeFor: (card) => this.noteTypeByPath.get(card.key) ?? null,
            dateFormatFor: (card, property) => this.dateFormatFor(card.key, property),
            firstDayOfWeek: () => this.plugin.settings.firstDayOfWeek,
            configuredRange: () => this.viewConfig.get('calendarRange'),
            sortMode: () => readSortMode(this.viewConfig.get('calendarTabSort')),
            sortValue: (card) => {
                const ref = parsePropertyRef(this.viewConfig.get('calendarSortProperty'))
                return ref ? this.readScalarProperty(card, ref) : null
            },
            restoreState: () => this.restoreCalendarState(),
            persistState: (state) => this.persistCalendarState(state),
            contextLegend: () => this.contextLegend(),
            toggleContext: (value) => this.toggleContextValue(value)
        })
        this.calendarDnd = new CalendarDnd(this.boardEl, {
            onDrop: (cardKey, target, dimension) => {
                if (target.kind === 'paneGroup') {
                    this.dropOnPaneGroup(cardKey, target.typeId, target.status)
                    return
                }
                void this.calendar?.handleDrop(cardKey, target, dimension)
            },
            // Day/panel drops keep their permissive legacy behavior (the
            // controller validates on commit); groups validate live.
            canDrop: (cardKey, target) =>
                target.kind !== 'paneGroup' ||
                this.canDropOnPaneGroup(cardKey, target.typeId, target.status)
        })
        this.week = new WeekController({
            app: this.app,
            boardEl: () => this.boardEl,
            refresh: () => this.applyFilterAndRender(),
            isWeekMode: () => this.weekMode(),
            openCard: (card, newTab) => this.openCard(card, newTab),
            showCardMenu: (card, event, extend) => this.showCardMenu(card, event, extend),
            cardForKey: (key) => this.cardsByKey.get(key),
            isActiveCard: (card) => this.isActiveCard(card),
            startPropertyFor: (card) => this.datePropertiesFor(card).start,
            duePropertyFor: (card) => this.datePropertiesFor(card).due,
            mayWrite: (card, property) => mayWrite(this.guardedTypeFor(card.key), property),
            guardWrite: (card, property) => guardWrite(this.guardedTypeFor(card.key), property),
            noteTypeFor: (card) => this.noteTypeByPath.get(card.key) ?? null,
            statusLabelFor: (card) => this.statusLabelFor(card),
            statusRankFor: (card) => {
                const index = this.cardColumns(card).findIndex(
                    (c) => c.statusValue === card.statusValue
                )
                return index < 0 ? Number.MAX_SAFE_INTEGER : index
            },
            firstDayOfWeek: () => this.plugin.settings.firstDayOfWeek,
            minutesPerDay: () => this.plugin.settings.minutesPerDay,
            weekPropertiesFor: (card) => this.weekPropertiesFor(card),
            settings: () => ({
                gridStartHour: this.plugin.settings.weekGridStartHour,
                gridEndHour: this.plugin.settings.weekGridEndHour,
                workStartMinutes: this.plugin.settings.weekWorkStartMinutes,
                workEndMinutes: this.plugin.settings.weekWorkEndMinutes,
                workDays: this.plugin.settings.weekWorkDays,
                blockMinutes: this.plugin.settings.weekBlockMinutes,
                pixelsPerHour: this.plugin.settings.weekPixelsPerHour,
                availableHours: this.plugin.settings.weekAvailableHoursPerWeek,
                dayStartMinutes: this.plugin.settings.weekDayStartMinutes,
                dayEndMinutes: this.plugin.settings.weekDayEndMinutes,
                targetFollowsPlanned: this.plugin.settings.weekTargetFollowsPlanned
            }),
            restoreState: () => this.restoreWeekState(),
            persistState: (state) => this.persistWeekState(state),
            contextLegend: () => this.contextLegend(),
            toggleContext: (value) => this.toggleContextValue(value)
        })
        this.weekDnd = new WeekDnd(this.boardEl, {
            config: () => this.week?.config() ?? DEFAULT_WEEK_GRID,
            newBlockMinutes: () => this.week?.newBlockMinutes() ?? 60,
            selectedKeys: () => this.week?.selectedKeys() ?? new Set<string>(),
            onMove: (path, from, to, copy) => void this.week?.move(path, from, to, copy),
            onResize: (path, from, to) => void this.week?.resize(path, from, to),
            onSpan: (path, from, edge, toDay) => void this.week?.span(path, from, edge, toDay),
            onCreate: (day, start) => this.week?.create(day, start),
            onRailDrop: (path, day, start) => void this.week?.createFor(path, day, start),
            onRailStatusDrop: (path, status, label) => this.dropOnRailStatus(path, status, label),
            canRailStatusDrop: (path, status, label) =>
                this.resolveRailDrop(path, status, label) !== null,
            onBlockClick: (path, newTab) => this.week?.open(path, newTab),
            onSelect: (keys) => this.week?.select(keys),
            onToggleSelect: (key) => this.week?.toggleSelect(key),
            onDeleteSelection: () => void this.week?.removeSelected(),
            onCopy: (keys) => this.week?.copy(keys),
            onPaste: (day, start) => void this.week?.paste(day, start),
            onMoveSelection: (path, from, to, copy) =>
                void this.week?.moveSelection(path, from, to, copy),
            onCreateRange: (day, start, end) => this.week?.createRange(day, start, end),
            onSelectAll: () => this.week?.selectAll(),
            onUndo: () => void this.week?.undo(),
            onRedo: () => void this.week?.redo(),
            onCellContextMenu: (day, minutes, event) => this.week?.cellMenu(day, minutes, event),
            hasClipboard: () => this.week?.hasClipboard() ?? false
        })
        this.timeline = new TimelineController({
            app: this.app,
            boardEl: () => this.boardEl,
            // Same render-from-cached-cards hook as the calendar (issue #105,
            // finding 2.4) — timeline callbacks change only view/UI state.
            refresh: () => this.applyFilterAndRender(),
            isTimelineMode: () => this.timelineMode(),
            openCard: (card, newTab) => this.openCard(card, newTab),
            showCardMenu: (card, event, extend) => this.showCardMenu(card, event, extend),
            startProperty: (card) => this.datePropertiesFor(card).start,
            estimateConfigFor: (card) => this.estimateConfigFor(card),
            minutesPerDay: () => this.plugin.settings.minutesPerDay,
            milestoneProperty: () => this.resolveTimelineMilestoneProperty(),
            scheduledProperty: (card) => this.datePropertiesFor(card).start,
            deadlineProperty: (card) => this.datePropertiesFor(card).due,
            datePropertiesSignature: () => this.datePropertiesSignature(),
            mayWrite: (card, property) => mayWrite(this.guardedTypeFor(card.key), property),
            guardWrite: (card, property) => guardWrite(this.guardedTypeFor(card.key), property),
            dateFormatFor: (card, property) => this.dateFormatFor(card.key, property),
            firstDayOfWeek: () => this.plugin.settings.firstDayOfWeek,
            noteTypeFor: (card) => this.noteTypeByPath.get(card.key) ?? null,
            configuredRange: () => this.viewConfig.get('timelineRange'),
            restoreState: () => this.restoreTimelineState(),
            persistState: (state) => this.persistTimelineState(state),
            restoreHiddenTypes: () => this.restoreTimelineHiddenTypes(),
            persistHiddenTypes: (ids) => this.persistTimelineHiddenTypes(ids),
            canDropOnPaneGroup: (cardKey, typeId, status) =>
                this.canDropOnPaneGroup(cardKey, typeId, status),
            dropOnPaneGroup: (cardKey, typeId, status) =>
                this.dropOnPaneGroup(cardKey, typeId, status),
            contextLegend: () => this.contextLegend(),
            toggleContext: (value) => this.toggleContextValue(value)
        })
        this.wbs = new WbsController({
            app: this.app,
            boardEl: () => this.boardEl,
            rebuild: () => this.rebuild(),
            refresh: () => this.applyFilterAndRender(),
            isWbsMode: () => this.wbsMode(),
            openCard: (card, newTab) => this.openCard(card, newTab),
            openPath: (path, newTab) => {
                const file = this.app.vault.getFileByPath(path)
                if (file) void this.app.workspace.getLeaf(newTab ? 'tab' : false).openFile(file)
            },
            showCardMenu: (card, event, extend) => this.showCardMenu(card, event, extend),
            showStatusMenu: (card, event) => this.showStatusMenu(card, event),
            cardForKey: (key) => this.cardsByKey.get(key),
            allCardForKey: (key) => this.allCards.find((c) => c.key === key),
            relationshipSets: () => this.relationshipsByPath,
            startProperty: (card) => this.datePropertiesFor(card).start,
            estimateConfigFor: (card) => this.estimateConfigFor(card),
            doneConfigFor: (card) => this.doneConfigFor(card),
            minutesPerDay: () => this.plugin.settings.minutesPerDay,
            firstDayOfWeek: () => this.plugin.settings.firstDayOfWeek,
            progressProperty: () => this.resolveProgressProperty(),
            trackingPropertiesFor: (card) => this.trackingPropertiesFor(card),
            trackedMinutesFor: (card) =>
                liveTrackedMinutesOf(
                    this.app,
                    this.plugin.linkedNotesIndex,
                    card.file,
                    this.trackingPropertiesFor(card),
                    this.linkedTimeConfigFor(card)
                ),
            weekBudgetFor: (card) => this.weekBudgetFor(card),
            lifecycleDatesFor: (card) => this.lifecycleDatesFor(card),
            saveTotalTracked: (card, total) =>
                saveTotalTrackedTimeWithDecision(this.plugin, card.file, total),
            recomputeTracked: (card) => recomputeTrackedTimeWithDecisions(this.plugin, [card.file]),
            linkedNotesFor: (card) => this.linkedNotesFor(card),
            scheduledProperty: (card) => this.datePropertiesFor(card).start,
            deadlineProperty: (card) => this.datePropertiesFor(card).due,
            datePropertiesSignature: () => this.datePropertiesSignature(),
            mayWrite: (card, property) => mayWrite(this.guardedTypeFor(card.key), property),
            guardWrite: (card, property) => guardWrite(this.guardedTypeFor(card.key), property),
            mayWritePath: (path, property) => mayWrite(this.guardedTypeFor(path), property),
            dueSoonDays: () => this.plugin.settings.dueSoonThresholdDays,
            // Per-path role properties: each note's OWN type decides where its
            // parent/children links live (mixed boards + context ancestors).
            parentPropertiesForPath: (path) => this.relationshipPropertiesForPath(path).parent,
            childPropertiesForPath: (path) => this.relationshipPropertiesForPath(path).child,
            parentPropertyFor: (path, parentPath) =>
                this.relationshipPropertyFor('parent', path, parentPath),
            childPropertyFor: (path, childPath) =>
                this.relationshipPropertyFor('child', path, childPath),
            parentCardinalityFor: (path, parentPath) =>
                this.relationshipCardinalityFor('parent', path, parentPath),
            childCardinalityFor: (path, childPath) =>
                this.relationshipCardinalityFor('child', path, childPath),
            dateFormatFor: (card, property) => this.dateFormatFor(card.key, property),
            noteTypeFor: (card) => this.noteTypeByPath.get(card.key) ?? null,
            statusColorFor: (card) => this.statusColorFor(card),
            statusLabelFor: (card) => this.statusLabelFor(card),
            comparator: () =>
                this.cardComparator() ?? ((a, b) => a.display.title.localeCompare(b.display.title)),
            comparatorKey: () => {
                const mode = this.cardSortMode()
                if (mode === 'order') return 'order'
                const prop =
                    mode === 'property'
                        ? JSON.stringify(this.viewConfig.get('cardSortProperty') ?? null)
                        : ''
                return `${mode}:${this.cardSortDirection()}:${prop}`
            },
            restoreState: () => this.restoreWbsState(),
            persistState: (state) => this.persistWbsState(state),
            restoreCollapsedNodes: () => this.restoreWbsCollapsedNodes(),
            persistCollapsedNodes: (paths) => this.persistWbsCollapsedNodes(paths),
            addParentRelationship: (card) => this.addRelationship(card, 'parent')
        })
        this.wbsDnd = new WbsDnd(this.boardEl, {
            canDrop: (sourceKey, sourceParentKey, target) =>
                target.kind === 'paneGroup'
                    ? this.canDropOnPaneGroup(sourceKey, target.typeId, target.status)
                    : (this.wbs?.canDrop(sourceKey, sourceParentKey, target) ?? false),
            onDrop: (sourceKey, sourceParentKey, target) => {
                if (target.kind === 'paneGroup') {
                    this.dropOnPaneGroup(sourceKey, target.typeId, target.status)
                    return
                }
                this.wbs?.handleDrop(sourceKey, sourceParentKey, target)
            },
            onHoverExpand: (targetKey) => this.wbs?.hoverExpand(targetKey)
        })
        this.resizeObserver = new ResizeObserver(() => this.debouncedResize())
        this.resizeObserver.observe(this.boardEl)
        // Refresh when a note already on the board changes in place (issue #13).
        // `onDataUpdated` only fires when the Base result set changes, so editing a
        // card's frontmatter (a blocked_by link, a due date, a displayed field)
        // would otherwise leave the card stale until reload.
        this.registerEvent(
            this.app.metadataCache.on('changed', (file) => {
                if (!this.affectsBoard(file.path)) return
                // Property-condition automations diff BEFORE the debounced
                // rebuild resets the snapshot baseline.
                void this.handlePropertyAutomations(file)
                this.debouncedRebuild()
            })
        )
        // A blocker being archived is a MOVE: it doesn't touch the blocked card's
        // own file, so refresh when a relationship target (or board note) is
        // renamed/deleted too, so the blocked card re-resolves (issue #13).
        this.registerEvent(
            this.app.vault.on('rename', (file, oldPath) => {
                // A rename of the note that embeds the view changes what
                // `this` names in its filter (issue #239).
                if (
                    this.affectsBoard(file.path) ||
                    this.affectsBoard(oldPath) ||
                    (this.hostFile !== null && file === this.hostFile)
                ) {
                    this.debouncedRebuild()
                }
            })
        )
        this.registerEvent(
            this.app.vault.on('delete', (file) => {
                if (this.affectsBoard(file.path)) this.debouncedRebuild()
            })
        )
        // The overlays (column triage #170, focus mode #160) take every
        // shortcut but Esc as a `keydown` on their root, so they depend on
        // DOM focus. Opening the current card in another tab (O / Ctrl-click)
        // and coming back re-activates this leaf with focus on <body>: the
        // pass looked intact but answered no key (a "freeze"). Re-centre
        // focus on the mounted overlay whenever this view's leaf becomes the
        // active one again.
        this.registerEvent(
            this.app.workspace.on('active-leaf-change', (leaf) => {
                if (leaf && this.rootEl && leaf.view.containerEl.contains(this.rootEl)) {
                    this.refocusOverlay()
                }
            })
        )
        // A theme, font or snippet change alters natural card heights without
        // any content or width change: forget the measured heights and
        // re-measure now, so cards come back down too (issue #111).
        this.registerEvent(
            this.app.workspace.on('css-change', () => {
                if (!this.boardEl) return
                clearHeightCache(this.boardEl)
                this.equalizeCardHeights()
            })
        )
        // Native note popover on card hover via the core "Page preview" plugin.
        this.registerDomEvent(this.boardEl, 'pointerover', (evt) => this.onCardPointerOver(evt))
        this.plugin.trackKanbanView(this)
        void this.resolveAndRebuild()
    }

    /**
     * Trigger Obsidian's "Page preview" popover for the card under the pointer, so
     * hovering a card previews its note (Ctrl/Cmd-gated by default — see the
     * registered hover-link source). The core plugin dedups by `targetEl`.
     * Matches every mode's note-backed element (issue #99): board cards,
     * calendar chips (span continuations carry no key — skipped), timeline
     * rows + undated panel cards, WBS rows (incl. context rows — the key is
     * a vault path) + pane cards.
     */
    private onCardPointerOver(evt: PointerEvent): void {
        const target = evt.target
        if (!(target instanceof HTMLElement)) return
        const cardEl = target.closest<HTMLElement>(
            '.kap-card[data-card-key], .kap-cal-card[data-card-key], .kap-tl-row[data-card-key], .kap-tl-undated-card[data-card-key], .kap-wbs-row[data-card-key], .kap-wbs-pane-card[data-card-key]'
        )
        const key = cardEl?.dataset['cardKey']
        if (!cardEl || !key) return
        this.app.workspace.trigger('hover-link', {
            event: evt,
            source: KANBAN_VIEW_TYPE,
            hoverParent: this,
            targetEl: cardEl,
            linktext: key,
            sourcePath: key
        })
    }

    /**
     * Whether a path is a note on this board OR a relationship target of one, so
     * an in-place edit, archive (move), or delete of it should refresh the board.
     */
    private affectsBoard(path: string): boolean {
        // The raw paths, not `files()`: a delete event must still match the
        // note that was just removed, or no rebuild would drop its card.
        if (this.entryPaths().includes(path)) return true
        for (const set of this.relationshipsByPath.values()) {
            if (
                set.blocked_by.includes(path) ||
                set.parent.includes(path) ||
                set.child.includes(path) ||
                set.sibling.includes(path)
            ) {
                return true
            }
        }
        return false
    }

    override onunload(): void {
        this.alive = false
        this.debouncedBudgetRefresh.cancel()
        if (this.pendingCreationTimer !== null) window.clearTimeout(this.pendingCreationTimer)
        this.lazyImages.dispose()
        if (this.boardEl) releaseVirtualColumns(this.boardEl)
        this.plugin.orderNormalizer.cancelOwner(this)
        // Pops the pushed Esc keymap scope (a leaked scope outlives the view).
        this.exitColumnTriage(false)
        this.plugin.untrackKanbanView(this)
        this.resizeObserver?.disconnect()
        this.resizeObserver = null
        this.embedAltObserver?.disconnect()
        this.embedAltObserver = null
        this.canvasResizeObserver?.disconnect()
        this.canvasResizeObserver = null
        this.canvasScrollerEl = null
        this.stopFocusTick()
        this.dnd?.destroy()
        this.dnd = null
        this.columnSwitcher?.destroy()
        this.columnSwitcher = null
        this.columnDnd?.destroy()
        this.columnDnd = null
        this.calendarDnd?.destroy()
        this.calendarDnd = null
        this.weekDnd?.destroy()
        this.weekDnd = null
        this.week = null
        this.wbsDnd?.destroy()
        this.wbsDnd = null
        this.wbs = null
        this.calendar = null
        this.filterBar?.destroy()
        this.filterBar = null
        this.selection = null
        this.rootEl?.remove()
        this.rootEl = null
        this.toolbarEl = null
        this.toolbarLeftEl = null
        this.toolbarRightEl = null
        this.filterEmptyEl = null
        this.selectionBarEl = null
        this.embedBarEl = null
        this.boardEl = null
    }

    override onDataUpdated(): void {
        this.debouncedRebuild()
    }

    /**
     * Restore DOM focus to whichever overlay is mounted (column triage sits
     * on the view root, focus mode on the board host) — one frame later, so
     * it lands after any focus move Obsidian makes while activating the leaf.
     */
    private refocusOverlay(): void {
        const root = this.rootEl
        if (!root) return
        root.win.requestAnimationFrame(() => {
            if (!root.isConnected) return
            if (focusColumnTriageView(root)) return
            if (this.boardEl) focusFocusView(this.boardEl)
        })
    }

    // ── Public command surface (issue #27) ───────────────────

    /** Toggle calendar mode (returns to board when already in calendar). */
    toggleMode(): void {
        this.setViewMode(this.calendarMode() ? 'board' : 'calendar')
    }

    /** Toggle triage mode (returns to board when already in triage). */
    toggleTriage(): void {
        this.setViewMode(this.triageMode() ? 'board' : 'triage')
    }

    /** Toggle timeline mode (returns to board when already in timeline) — issue #77. */
    toggleTimeline(): void {
        this.setViewMode(this.timelineMode() ? 'board' : 'timeline')
    }

    /** Toggle WBS mode (returns to board when already in WBS) — issue #76. */
    toggleWbs(): void {
        this.setViewMode(this.wbsMode() ? 'board' : 'wbs')
    }

    /** Toggle agenda mode (returns to board when already in agenda) — issue #39. */
    toggleAgenda(): void {
        this.setViewMode(this.agendaMode() ? 'board' : 'agenda')
    }

    toggleWeek(): void {
        this.setViewMode(this.weekMode() ? 'board' : 'week')
    }

    printIdealWeek(): void {
        this.week?.print()
    }

    /** Grid ↔ targets table of the ideal week (issue #172, phase G); enters the mode first. */
    toggleIdealWeekTargets(): void {
        if (!this.weekMode()) {
            this.setViewMode('week')
            this.week?.setSubMode('targets')
            return
        }
        this.week?.toggleTargets()
    }

    undoIdealWeek(): void {
        void this.week?.undo()
    }

    redoIdealWeek(): void {
        void this.week?.redo()
    }

    /** Import the week-planner app's export into the ideal week (issue #172, phase D). */
    importIdealWeek(): void {
        this.week?.importFromApp()
    }

    /** Export the ideal week as the week-planner app's JSON or Markdown file. */
    async exportIdealWeek(format: 'json' | 'markdown'): Promise<void> {
        await this.week?.exportToApp(format)
    }

    /**
     * Toggle focus mode (issue #160): exit the spotlight when it's open,
     * else spotlight the first card of the current (filtered) result set.
     */
    toggleFocus(): void {
        if (this.focusCardKey !== null) {
            this.exitFocus()
            return
        }
        const first = this.cardsByKey.values().next()
        if (!first.done) this.enterFocus(first.value)
    }

    /** Put the cursor in the filter box. */
    focusFilter(): void {
        this.filterBar?.focus()
    }

    /** Clear the filter query (input + state). */
    clearFilter(): void {
        this.filterBar?.setValue('')
        this.onFilterClear()
    }

    /** Scroll to the next/previous swimlane (multi-lane boards). */
    goToLane(direction: 1 | -1): void {
        this.scrollLane(direction)
    }

    // ── Build ─────────────────────────────────────────────────

    /**
     * The Bases result's notes, minus any that no longer exist in the vault.
     *
     * A Bases query result is a snapshot: when a note is deleted while this
     * leaf is not the visible one, Bases does not re-run the query, so the
     * deleted note stays in `data` — and the plugin's own `delete` handler
     * would then rebuild a GHOST card for a file that is gone (and read it,
     * raising ENOENT). The vault is the authority on existence, so every
     * consumer of the result set filters on it.
     *
     * `affectsBoard` deliberately does NOT use this — it must still recognize
     * the just-deleted path to schedule the refreshing rebuild.
     */
    private files(): TFile[] {
        const entries = this.data?.data ?? []
        return entries
            .map((e) => e.file)
            .filter((f): f is TFile => f instanceof TFile && this.fileStillExists(f))
    }

    /** Whether the vault still has a file at this note's path (see {@link files}). */
    private fileStillExists(file: TFile): boolean {
        return this.app.vault.getFileByPath(file.path) !== null
    }

    /** Every path in the raw Bases result, deleted notes included (see {@link files}). */
    private entryPaths(): string[] {
        return (this.data?.data ?? [])
            .filter((e) => e.file instanceof TFile)
            .map((e) => e.file.path)
    }

    /** Index the current Bases entries by path so computed columns can be read per card (#50). */
    private refreshEntries(): void {
        this.entriesByPath = new Map(
            (this.data?.data ?? [])
                .filter((e) => e.file instanceof TFile && this.fileStillExists(e.file))
                .map((e) => [e.file.path, e])
        )
    }

    /** Resolve the note type + lane values (may hit the async Starter Kit API), then render. */
    private async resolveAndRebuild(): Promise<void> {
        const files = this.files()
        this.refreshEntries() // computeLaneValues below may read computed columns (#50)
        const resolved = await resolveActiveNoteType(this.app, this.plugin, files)
        this.noteType = resolved.noteType
        this.noteTypeStatusValues = resolved.statusValues
        // Recognize each file's note type once (Starter Kit only) — shared by
        // swimlanes and per-type archiving. Runs with or without the Starter Kit:
        // SK recognition first, then local mapping rules (issue #31).
        this.noteTypeByPath = await this.recognizeNoteTypes(files)
        // Mixed boards: every Starter Kit type on the board gets its own stored
        // mirror (columns, status), not only the dominant one, so each
        // note-type lane shows its own statuses on first open.
        await mirrorStarterKitTypes(
            this.app,
            this.plugin,
            [...this.noteTypeByPath.values()]
                .filter((t): t is { id: string; name: string } => t !== null)
                .map((t) => t.id)
                .filter((id) => id !== this.noteType.id)
        )
        this.rebuildAutomationSnapshot(files)
        this.laneGrouping = this.resolveLaneGrouping()
        this.laneValueByPath = this.computeLaneValues(files, this.laneGrouping)
        this.archiveByPath = this.computeArchiveByPath(files)
        this.titleAffixesByPath = this.computeTitleAffixesByPath(files)
        this.rebuild()
        // Archive grace period: sweep aged done notes once per board load,
        // as soon as the Base has handed over its entries (an empty first
        // pass before `onDataUpdated` must not consume the one-shot).
        if (!this.sweptOnLoad && this.allCards.length > 0) {
            this.sweptOnLoad = true
            void this.runArchiveSweep()
        }
        // Cards without a manual order (first load, or a note created since)
        // get one in the background; the board above already rendered.
        this.scheduleMissingOrderRepair()
    }

    /** Recognize each file's note type (Starter Kit, then local mapping rules). */
    private async recognizeNoteTypes(
        files: TFile[]
    ): Promise<Map<string, { id: string; name: string } | null>> {
        const map = new Map<string, { id: string; name: string } | null>()
        for (const file of files) {
            map.set(file.path, await recognizeNoteTypeFor(this.app, this.plugin, file))
        }
        return map
    }

    /**
     * Resolve each card's archive config by its note type: a recognized type uses
     * its own note type's archive (so a mixed board files each type where it
     * belongs); untyped cards fall back to the active/default note type.
     */
    private computeArchiveByPath(files: TFile[]): Map<string, ArchiveConfig> {
        const map = new Map<string, ArchiveConfig>()
        const byType = new Map<string, ArchiveConfig>()
        const empty: ArchiveConfig = {
            archiveFolder: '',
            triggerStatuses: [],
            doneDateProperties: []
        }
        for (const file of files) {
            const type = this.noteTypeByPath.get(file.path) ?? null
            if (!type) {
                map.set(file.path, this.noteType.archive)
                continue
            }
            let config = byType.get(type.id)
            if (!config) {
                config = findNoteType(this.plugin, type.id)?.archive ?? empty
                byType.set(type.id, config)
            }
            map.set(file.path, config)
        }
        return map
    }

    /**
     * Card-title filtering per file, resolved once per board load from each
     * file's OWN note type (mixed boards decorate names differently per type).
     * Files with no recognized type follow the board's active type.
     */
    private computeTitleAffixesByPath(files: TFile[]): Map<string, CardTitleAffixes> {
        const map = new Map<string, CardTitleAffixes>()
        const byType = new Map<string, CardTitleAffixes>()
        for (const file of files) {
            const type = this.noteTypeByPath.get(file.path) ?? null
            const id = type?.id ?? this.noteType.id
            let affixes = byType.get(id)
            if (!affixes) {
                const noteType = findNoteType(this.plugin, id) ?? this.noteType
                affixes = titleAffixesFor(this.app, noteType)
                byType.set(id, affixes)
            }
            map.set(file.path, affixes)
        }
        return map
    }

    /** The archive config that applies to a card (by its note type). */
    private archiveConfigFor(card: KanbanCard): ArchiveConfig {
        return this.archiveByPath.get(card.key) ?? this.noteType.archive
    }

    /**
     * Static archive-folder prefixes across every note type, so a `blocked_by`
     * target that has been archived (moved under one of them) stops blocking,
     * whatever note type the blocker is (issue #13).
     */
    private archiveFolderPrefixes(): string[] {
        return archiveFolderPrefixes(
            this.plugin.settings.noteTypes.map((t) => t.archive.archiveFolder)
        )
    }

    /**
     * Effective swimlane grouping: a per-view override always wins (an explicit
     * 'None' disables lanes); otherwise a mixed board (more than one recognized
     * note type) whose profile grouping is `none` auto-enables note-type lanes,
     * so each type gets its own lane — and, with per-lane column sets, its own
     * status vocabulary. Else the note type's grouping.
     */
    private resolveLaneGrouping(): LaneGrouping {
        return resolveEffectiveLaneGrouping(
            readLaneGroupingOverride(this.viewConfig),
            this.noteType.laneGrouping,
            this.distinctRecognizedTypeCount()
        )
    }

    /** Distinct recognized (non-null) note type ids across the board's files. */
    private distinctRecognizedTypeCount(): number {
        const ids = new Set<string>()
        for (const type of this.noteTypeByPath.values()) if (type) ids.add(type.id)
        return ids.size
    }

    /**
     * Resolve each file's swimlane value: the recognized note-type name for
     * `note-type` grouping, or the chosen property's scalar value for `property`
     * grouping. Empty for `none`.
     */
    private computeLaneValues(files: TFile[], grouping: LaneGrouping): Map<string, string | null> {
        const map = new Map<string, string | null>()
        if (grouping.kind === 'none') return map
        if (grouping.kind === 'property') {
            const ref = parsePropertyRef(grouping.property)
            for (const file of files) {
                if (ref?.kind === 'note') {
                    // Only note properties are written by a cross-lane drag,
                    // so only they can have a lane write in flight.
                    const lane = this.settledValue(
                        this.pendingLaneWrites,
                        file,
                        normalizeLaneValue(getFrontmatterValue(this.app, file, ref.name)),
                        'swimlane',
                        () => this.laneOnDisk(file, ref.name)
                    )
                    map.set(file.path, lane)
                    continue
                }
                const raw = !ref
                    ? null
                    : unwrapValue(this.entriesByPath.get(file.path)?.getValue(ref.id) ?? null)
                map.set(file.path, normalizeLaneValue(raw))
            }
            return map
        }
        // note-type grouping reuses the recognition done in resolveAndRebuild.
        for (const file of files) {
            map.set(file.path, this.noteTypeByPath.get(file.path)?.name ?? null)
        }
        return map
    }

    private rebuild(): void {
        if (!this.boardEl) return
        const files = this.files()
        this.refreshEntries()
        this.cardFieldAllowedCache.clear() // allowed-values may have changed since last build
        this.applyChipStyle()

        this.availableProperties = this.collectPropertyNames(files)
        this.statusProperty = this.resolveStatusProperty(files)
        this.orderProperty = this.resolveOrderProperty()
        this.dueDateProperty = this.resolveDueDateProperty()
        this.scheduledDateProperty = this.resolveScheduledDateProperty()
        this.deferDateProperty = this.resolveDeferDateProperty()

        // Per-type resolution (mixed boards): each file's role properties,
        // active roles, and heuristics come from its OWN recognized type.
        this.relationshipsByPath = resolveBoardRelationships(
            this.app,
            files,
            this.noteType,
            this.archiveFolderPrefixes(),
            (path) => {
                const type = this.noteTypeByPath.get(path)
                return type ? (findNoteType(this.plugin, type.id) ?? null) : null
            }
        )
        this.detectEmbed()
        this.syncViewIdentity()
        this.loadFilterQuery()
        this.loadCollapseState()

        const filter = this.relationalFilter()
        this.allCards = files
            .map((file) => this.toCard(file))
            .filter((card) => passesFilter(this.relationshipsByPath.get(card.key), filter))
        this.allCards.push(...this.pendingCards(files))
        // Review state (issue #126): one read per card, shared by the badge
        // and the `review:` filter.
        const reviews = new Map(this.allCards.map((c) => [c.key, this.cardBoardReviewState(c)]))
        const badge = this.plugin.settings.showReviewBadge
        for (const card of this.allCards) {
            const due = badge && reviews.get(card.key)?.due === true
            if (due || card.display.reviewDue) card.display = { ...card.display, reviewDue: due }
        }
        this.searchByKey = new Map(
            this.allCards.map((c) => [
                c.key,
                buildCardSearchRecord(
                    this.app,
                    c,
                    // The card's OWN type's dates (issue #232).
                    this.datePropertiesFor(c).due,
                    // Transitive parents, climbed through the board's notes,
                    // for `ancestor:` / descendants zoom (issue #74).
                    ancestorPaths(c.key, this.relationshipsByPath).map(labelForPath),
                    // Defer date + done state back `defer:` / `is:` (issue #113).
                    this.datePropertiesFor(c).defer,
                    this.isCardDone(c),
                    // Configured-property filter aliases (issue #169):
                    // `scheduled:` / `estimate:` / `progress:` / `order:`.
                    {
                        scheduledDateProperty: this.datePropertiesFor(c).start,
                        estimateDays: this.estimateDaysFor(c),
                        progressProperty: this.resolveProgressProperty(),
                        orderProperty: this.orderProperty,
                        review: reviews.get(c.key)
                    }
                )
            ])
        )

        this.applyBudgets()
        this.applyFilterAndRender()
    }

    /**
     * Whether this instance renders inside a markdown-note embed (issue #103).
     * Forces a synchronous detection attempt first: every config-write
     * decision funnels through here, and at interaction time the DOM is
     * necessarily connected — so a click landing in the window between attach
     * and the next detection pass can never leak a write to the shared view.
     */
    private isEmbedded(): boolean {
        this.detectEmbed()
        return this.embedParams !== null
    }

    /**
     * Lazily detect a markdown-note embed and apply its alias overrides
     * (issue #103). Obsidian renders `![[….base#View|…]]` inside a wrapper
     * carrying `.internal-embed.bases-embed`, with the wikilink alias landing
     * verbatim in its `alt` attribute — the override channel. containerEl may
     * not be attached to the DOM when the view is constructed, so this
     * re-checks each rebuild (and on reveal, via onResize) until the root is
     * connected, then caches the verdict either way.
     */
    private detectEmbed(): void {
        if (this.embedChecked) return
        const rootEl = this.rootEl
        if (!rootEl?.isConnected) return // still detached — re-check next pass
        this.embedChecked = true
        const wrapper = this.containerEl.closest('.internal-embed.bases-embed')
        if (!wrapper) return
        rootEl.addClass('kap-embedded')
        this.detectCanvasHost(rootEl)
        this.hostFile = findEmbedHost(this.app, wrapper, this.plugin.hoverHosts)
        this.applyEmbedParams(parseEmbedParams(wrapper.getAttribute('alt') ?? ''))
        // Editing the embed line in the note reuses the SAME wrapper and view
        // instance — Obsidian only rewrites the `alt` attribute in place — so
        // watch it and re-apply (verified live: sameEl/sameRoot on alias edit).
        this.embedAltObserver = new MutationObserver(() => {
            const params = parseEmbedParams(wrapper.getAttribute('alt') ?? '')
            this.applyEmbedParams(params)
            this.rebuild()
        })
        this.embedAltObserver.observe(wrapper, {
            attributes: true,
            attributeFilter: ['alt']
        })
    }

    /** The note that embeds this view, as the vault names it now (issue #239). */
    private hostNote(): HostNote | null {
        const file = this.hostFile
        return file ? { basename: file.basename, path: file.path } : null
    }

    /**
     * The zoom term of the query, with `parent:this` (issue #239) resolved to
     * the host note's name; null when the term names the host and there is none.
     */
    private zoomTerm(): ZoomTerm | null {
        const term = getZoomTerm(this.filterQuery)
        if (!term?.host) return term
        const host = this.hostNote()
        return host ? { field: term.field, title: host.basename } : null
    }

    /**
     * Canvas hosts the embed inside a fixed-size node (issue #154). Unlike a
     * markdown note — where the embed has no definite height and must size to
     * content under the `height=` cap — the node IS the height, and users
     * expect resizing it to resize the board. So detect the node, ignore
     * `height=`, and drive --kap-embed-height from the node's scroll container
     * (which Canvas resizes for us). A definite height also restores the
     * full-leaf behaviour: every mode gets its own internal scroller again.
     */
    private detectCanvasHost(rootEl: HTMLElement): void {
        const nodeContentEl = this.containerEl.closest<HTMLElement>('.canvas-node-content')
        if (!nodeContentEl) return
        rootEl.addClass('kap-in-canvas')
        // The preview view is the node's scroll container AND a positioned
        // element, so it is both what Canvas resizes and a valid offsetParent
        // anchor. A `.base` file node has no preview view — the content box
        // itself is positioned there.
        this.canvasScrollerEl =
            nodeContentEl.querySelector<HTMLElement>('.markdown-preview-view') ?? nodeContentEl
        this.canvasResizeObserver = new ResizeObserver(() => {
            this.syncCanvasHeight()
        })
        this.canvasResizeObserver.observe(this.canvasScrollerEl)
        this.syncCanvasHeight()
    }

    /**
     * Push the height left inside the canvas node — its content box minus
     * whatever sits above the board (the embed wrapper's own leading content
     * and the Bases embed header). Measured through the offsetParent chain
     * rather than client rects so canvas zoom (a CSS transform on the node)
     * does not scale the number. The last value is remembered so the
     * ResizeObserver our own write triggers settles instead of looping.
     */
    private syncCanvasHeight(): void {
        const scrollerEl = this.canvasScrollerEl
        const rootEl = this.rootEl
        if (!scrollerEl || !rootEl?.isConnected) return
        const available = Math.max(
            CANVAS_MIN_EMBED_HEIGHT_PX,
            scrollerEl.clientHeight - offsetTopWithin(rootEl, scrollerEl)
        )
        if (Math.abs(available - this.canvasHeightPx) < 1) return
        this.canvasHeightPx = available
        rootEl.style.setProperty('--kap-embed-height', `${String(available)}px`)
    }

    /**
     * Apply (or re-apply, on an embed-line edit) the alias overrides. The
     * `height=` param feeds the CSS cap through a scoped custom property
     * (dynamic value → inline style is the lint-legal channel); without the
     * kap-embedded containment the embed grows to full content height and
     * loops the ResizeObserver.
     */
    private applyEmbedParams(params: EmbedParams): void {
        this.embedParams = params
        this.ephemeralMode = params.mode
        const rootEl = this.rootEl
        if (rootEl) {
            if (this.canvasScrollerEl) {
                // In a Canvas the node's own size wins (issue #154).
                this.syncCanvasHeight()
            } else if (params.heightPx !== null) {
                rootEl.style.setProperty('--kap-embed-height', `${String(params.heightPx)}px`)
            } else {
                rootEl.style.removeProperty('--kap-embed-height')
            }
            this.syncEmbedBar(rootEl, params.minimized)
        }
        // Re-seed the filter through the embed-aware loader (a first rebuild
        // on a detached root may already have loaded the persisted query; an
        // edited `filter=` must replace whatever was typed since).
        this.filterInitialized = false
    }

    /**
     * Show or hide the summary bar of a `minimized=true` embed. Applying the
     * params (first detection, or an edit of the embed line) starts the embed
     * folded again; without the param the bar is hidden and the board shows.
     * The bar is created once per view and then only hidden, so edits of the
     * embed line never pile up listeners.
     */
    private syncEmbedBar(rootEl: HTMLElement, minimized: boolean): void {
        this.embedFoldable = minimized
        this.embedExpanded = false
        if (minimized && !this.embedBarEl) {
            const bar = createDiv({ cls: 'kap-embed-bar' })
            bar.setAttribute('role', 'button')
            bar.setAttribute('tabindex', '0')
            rootEl.prepend(bar)
            this.registerDomEvent(bar, 'click', () => this.toggleEmbedExpanded())
            this.registerDomEvent(bar, 'keydown', (evt: KeyboardEvent) => {
                if (evt.key !== 'Enter' && evt.key !== ' ') return
                evt.preventDefault()
                this.toggleEmbedExpanded()
            })
            this.embedBarEl = bar
        }
        this.embedBarEl?.toggleClass('kap-hidden', !minimized)
        this.updateEmbedBarState()
    }

    /** Whether the board is folded behind the summary bar right now. */
    private embedMinimized(): boolean {
        return this.embedFoldable && !this.embedExpanded
    }

    private toggleEmbedExpanded(): void {
        this.embedExpanded = !this.embedExpanded
        // Focus mode lives on the board host: folding must end it, or its
        // timer keeps ticking behind the fold.
        if (!this.embedExpanded && this.focusCardKey !== null) this.exitFocus()
        this.updateEmbedBarState()
        // The folded passes skipped the DOM render: draw the board now.
        this.lastRenderSignature = null
        this.lastHeightsSignature = null
        this.applyFilterAndRender()
    }

    private updateEmbedBarState(): void {
        this.rootEl?.toggleClass('kap-embed-minimized', this.embedMinimized())
        const bar = this.embedBarEl
        if (!bar) return
        // No aria-label: it would replace the counts, which are the bar's name.
        bar.setAttribute('aria-expanded', String(!this.embedMinimized()))
        bar.setAttribute('title', this.embedExpanded ? 'Fold the board' : 'Open the board')
    }

    /** Redraw the bar: a chevron, then each visible column with its card count. */
    private renderEmbedBar(board: Board<KanbanCard>): void {
        const bar = this.embedBarEl
        if (!bar) return
        const restricted = (this.embedParams?.columns.length ?? 0) > 0
        const summary = summarizeBoard(board, restricted)
        bar.empty()
        setIcon(
            bar.createSpan({ cls: 'kap-embed-bar-icon' }),
            this.embedExpanded ? 'chevron-down' : 'chevron-right'
        )
        if (summary.columns.length === 0) {
            bar.createSpan({ cls: 'kap-embed-bar-empty', text: 'No cards' })
            return
        }
        for (const { label, count } of summary.columns) {
            const item = bar.createSpan({ cls: 'kap-embed-bar-item' })
            item.createSpan({ cls: 'kap-embed-bar-label', text: label })
            item.createSpan({ cls: 'kap-embed-bar-count', text: String(count) })
        }
    }

    /**
     * Apply the text filter to the already-built card set and (re-)render the
     * board or calendar. Split out from {@link rebuild} so a filter keystroke
     * re-renders without re-deriving cards/relationships (and without touching
     * the persistent filter input, so focus is never stolen mid-typing).
     */
    private applyFilterAndRender(): void {
        this.applyFilterAndRenderInner()
        // Phone column chips follow the board just rendered (issue #194);
        // hidden in every other mode and under the triage/focus overlays.
        if (this.columnSwitcher && this.boardEl) {
            this.columnSwitcher.sync(
                this.boardEl,
                this.viewMode() === 'board' && !this.triageMode() && !this.columnTriage
            )
        }
        // Focus mode (issue #160): the spotlight overlay sits ON TOP of
        // whatever mode just rendered, so it must be re-mounted after every
        // pass (mode renderers may have emptied the host).
        this.renderFocusOverlay()
        // Column triage (issue #170): same overlay treatment.
        this.renderColumnTriageOverlay()
    }

    private applyFilterAndRenderInner(): void {
        if (!this.boardEl) return

        const active = !isEmptyQuery(this.parsedQuery)
        const ctx = this.filterContext()
        const cards = active
            ? this.allCards.filter((c) => {
                  const rec = this.searchByKey.get(c.key)
                  return rec ? matchesFilterQuery(rec, this.parsedQuery, ctx) : true
              })
            : this.allCards
        this.cardsByKey = new Map(cards.map((c) => [c.key, c]))
        this.filterBar?.setCount(active ? cards.length : null)
        // Zoom chip (issue #74): derived from the query's `parent:`/`ancestor:`
        // term — no separate zoom state. The empty message hints that the Base's
        // own filters may exclude the children (e.g. tasks on a projects-only view).
        const zoom = this.zoomTerm()
        this.filterBar?.setZoomChip(zoom?.title ?? null)
        // Context chips (GTD contexts): pure derived state from the managed
        // `<prop>:` term — no separate context state. Original casing comes from
        // the raw query token (getContextTerms).
        this.filterBar?.setContextChips(getContextTerms(this.filterQuery, this.contextsProperty()))
        this.filterBar?.setWindowChips(this.dateWindowChips(), getWindowTerm(this.filterQuery))
        this.filterEmptyEl?.setText(
            zoom === null
                ? 'No cards match the filter.'
                : `No cards match the filter. ${
                      zoom.field === 'ancestor' ? 'Descendants' : 'Children'
                  } of "${zoom.title}" may be excluded by this view's own Base filters.`
        )
        this.filterEmptyEl?.toggleClass('kap-hidden', !(active && cards.length === 0))

        // Compact cards apply to the board only (the calendar's scheduling panel
        // and the triage card keep their full layout).
        this.boardEl.toggleClass('kap-compact', this.compactMode() && this.viewMode() === 'board')
        // The week root needs its host as a flex column (see styles.src.css).
        this.boardEl.toggleClass('kap-board-host-week', this.weekMode())
        this.applyCardPresentation()

        // Resolve the column set BEFORE the mode branches: `cardColumns` (the
        // menu's Set-status list, the WBS status dots) reads `this.columns`,
        // which would otherwise stay stale/empty until board mode renders
        // once (e.g. a view whose .base opens straight into WBS).
        this.columns = columnsFromValues(this.resolveColumnValues(), this.noteType, true)

        // `minimized=true` embed: the bar shows the counts; while folded, no
        // mode renders (the board host is hidden), and the next unfolded pass
        // must render and measure from scratch.
        // A root not yet in the page cannot tell an embed from a full view, so
        // a `minimized=true` embed would draw its whole board before it folds.
        // Nothing detached is visible: skip the DOM pass, and let the first
        // real-dimension resize (onResize) detect the host and render.
        if (!this.embedChecked && !this.rootEl?.isConnected) {
            this.lastRenderSignature = null
            this.lastHeightsSignature = null
            return
        }

        // The visible board is built once per pass: the bar counts it, and the
        // board branch below renders the same one.
        let visibleBoard: Board<KanbanCard> | null = null
        if (this.embedFoldable) {
            visibleBoard = this.buildVisibleBoard(cards)
            this.renderEmbedBar(visibleBoard)
            if (this.embedMinimized()) {
                this.lastRenderSignature = null
                this.lastHeightsSignature = null
                return
            }
        }

        // Any non-board pass blinds the equalize gate: while the board DOM is
        // unmounted, widths/styles can change without a board measurement
        // (resize, chip-style settings), so the next board pass must always
        // re-measure (adversarial review 2026-08-28, finding 2).
        if (this.viewMode() !== 'board') {
            this.lastHeightsSignature = null
            // The other modes empty the board host: drop the long columns'
            // listeners and observers with it (issue #111).
            if (this.boardEl) releaseVirtualColumns(this.boardEl)
        }

        if (this.triageMode()) {
            // Triage keeps its own no-op guard inside renderTriage
            // (lastTriageSignature, computed from the actual triage data —
            // which reads more of the note than the card set covers). Clear
            // the pass signature so a later gated mode always renders over
            // the triage DOM.
            this.lastRenderSignature = null
            this.renderToolbar(false)
            this.renderTriage()
            return
        }

        if (this.calendarMode()) {
            if (this.skipUnchangedRenderPass('calendar', cards, ':scope > .kap-calendar-root')) {
                return
            }
            this.renderToolbar(false)
            this.calendar?.render(cards)
            this.commitRenderPass()
            return
        }

        if (this.timelineMode()) {
            if (this.skipUnchangedRenderPass('timeline', cards, ':scope > .kap-timeline')) {
                return
            }
            this.renderToolbar(false)
            this.timeline?.render(cards)
            this.commitRenderPass()
            return
        }

        if (this.wbsMode()) {
            // WBS is not gated (its render inputs — tree expansion, off-board
            // context ancestors — are not covered by the pass signature).
            this.lastRenderSignature = null
            this.renderToolbar(false)
            this.wbs?.render(cards)
            return
        }

        if (this.agendaMode()) {
            // Ungated (cheap flat render; its date reads are not covered by
            // the pass signature).
            this.lastRenderSignature = null
            this.renderToolbar(false)
            this.renderAgenda(cards)
            return
        }

        if (this.weekMode()) {
            // Ungated (issue #172): the week's inputs (anchor week, blocks,
            // status roles) are not covered by the pass signature.
            this.lastRenderSignature = null
            this.renderToolbar(false)
            this.week?.render(cards)
            return
        }

        const board = visibleBoard ?? this.buildVisibleBoard(cards)
        this.board = board
        // Before the gate below: the render signature hashes these labels, so
        // editing an aggregated property re-renders even though nothing in the
        // card signatures changed (issue #23).
        this.aggregateLabels = this.computeColumnAggregates(board)
        this.archivableColumns = this.computeArchivableColumns(board)
        this.renderBoardPass(board, cards)
    }

    /**
     * The board as this view shows it: lanes and columns bucketed, empty
     * columns dropped unless shown, and the embed's `columns=`/`lanes=`
     * restrictions applied. Pure model work, no DOM.
     */
    private buildVisibleBoard(cards: ReadonlyArray<KanbanCard>): Board<KanbanCard> {
        // Per-lane column sets (mixed boards): each note-type lane carries its
        // own type's vocabulary/colors/WIP limits. Lane ids are the type NAMES
        // (see computeLaneValues); the Ungrouped lane falls back to the board set.
        this.columnsByLane.clear()
        let columnsForLane: ((laneId: string) => ReadonlyArray<ColumnDef>) | undefined
        if (this.perLaneColumnsActive()) {
            for (const type of this.noteTypeByPath.values()) {
                if (!type || this.columnsByLane.has(type.name)) continue
                const cols = this.columnsForType(type.id)
                if (cols) this.columnsByLane.set(type.name, cols)
            }
            columnsForLane = (laneId) => this.laneColumns(laneId)
        }

        let board = buildBoard(cards, this.columns, {
            grouped: this.laneGrouping.kind !== 'none',
            unmappedPosition: this.unmappedPosition(),
            compare: this.cardComparator(),
            columnsForLane
        })
        if (!this.showEmptyColumns()) {
            board = {
                isMultiLane: board.isMultiLane,
                lanes: board.lanes.map((lane) => ({
                    ...lane,
                    columns: lane.columns.filter(
                        (c) => c.cards.length > 0 || c.column.id === UNMAPPED_COLUMN_ID
                    )
                }))
            }
        }
        // Embed column/lane restrictions (issues #128/#131): `columns=` and
        // `lanes=` alias overrides narrow the rendered board to the matching
        // columns/swimlanes only. The card menu still offers the full status
        // vocabulary (this.columns), so a card can be moved out of the
        // visible subset — it then simply leaves the embed.
        const embedColumns = this.embedParams?.columns ?? []
        if (embedColumns.length > 0) {
            board = restrictBoardColumns(board, embedColumns)
        }
        const embedLanes = this.embedParams?.lanes ?? []
        if (embedLanes.length > 0) {
            board = restrictBoardLanes(board, embedLanes)
        }
        return board
    }

    /** The board-mode DOM pass of {@link applyFilterAndRenderInner}. */
    private renderBoardPass(board: Board<KanbanCard>, cards: KanbanCard[]): void {
        if (!this.boardEl) return
        // Column triage covers the board with an OPAQUE full-pane overlay, so
        // the DOM pass below — patchBoard and its forced full-board reflows
        // (equalize, anchors, refocus) — would be invisible work on every
        // decision (measured 200–880ms per move on a 200-card column). The
        // model above stays fresh (the overlay renders from it); the DOM pass
        // is deferred to exitColumnTriage, which clears the signature so the
        // catch-up render can never be gated away.
        if (this.columnTriage) {
            this.lastRenderSignature = null
            return
        }
        // The board MODEL above is always refreshed (handlers resolve cards
        // through it and cardsByKey), but when nothing the render would draw
        // changed, the DOM pass and its side effects are skipped.
        const boardSelector = ':scope > .kap-board, :scope > .kap-lanes, :scope > .kap-empty'
        if (this.skipUnchangedRenderPass('board', cards, boardSelector)) return
        this.renderToolbar(this.board.lanes.length > 1)

        log(
            `Kanban rebuild: ${String(cards.length)}/${String(
                this.allCards.length
            )} cards, ${String(this.columns.length)} columns, ${String(
                board.lanes.length
            )} lane(s), noteType "${this.noteType.name}"`,
            'debug'
        )

        // Only a structure flip forces the full renderBoard teardown — the
        // keyed patch path reuses nodes in place and preserves scroll by
        // construction. Across that teardown, capture and pin back (same
        // task, no frame paints at scroll 0):
        // - per-lane horizontal column anchors, so a structural change
        //   (notably the Unmapped column appearing/disappearing at the left
        //   edge) doesn't shift the visible columns sideways (issue #12), and
        // - every column's and the lane stack's vertical scrollTop
        //   (issue #105, findings 3.1/3.3).
        const structureChanged = boardStructureWillChange(this.boardEl, this.board)
        const anchors = structureChanged ? this.captureColumnAnchors() : null
        const scrolls = structureChanged ? captureBoardScroll(this.boardEl) : null
        patchBoard(
            this.boardEl,
            this.board,
            {
                onOpen: (card, newTab) => this.openCard(card, newTab),
                onCardClick: (card, event) => this.onCardClick(card, event),
                onContextMenu: (card, event) => this.onCardContextMenu(card, event),
                onToggleLane: (laneId) => this.toggleLane(laneId),
                onToggleColumn: (columnId) => this.toggleColumn(columnId),
                onTriageColumn: (info) => this.startColumnTriage(info),
                onRelationship: (card, role, event) => this.showRelatedMenu(card, role, event),
                onMoveColumn: (card, direction) => this.moveCardColumn(card, direction),
                onReorderCard: (card, direction) => this.reorderCard(card, direction),
                onKeyboardMenu: (card, cardEl) => this.showCardMenuAt(card, cardEl),
                aggregateLabel: (laneId, columnId) =>
                    this.aggregateLabels.get(
                        KanbanActionPlannerView.aggregateKey(laneId, columnId)
                    ) ?? null,
                canArchiveColumn: (laneId, columnId) =>
                    this.archivableColumns.has(
                        KanbanActionPlannerView.aggregateKey(laneId, columnId)
                    ),
                onArchiveColumn: (info) => this.confirmArchiveColumn(info),
                // A long column mounting/unmounting cards as it scrolls (#111).
                onCardsMounted: (listEl, nodes) => {
                    this.lazyImages.observeList(listEl)
                    this.selection?.decorate(nodes)
                },
                onCardsUnmounted: (listEl, nodes) => this.lazyImages.forget(listEl, nodes),
                ...(this.addCardEnabled()
                    ? {
                          onAddCard: (laneId: string, columnId: string) => {
                              this.promptCreateCard(laneId, columnId)
                          },
                          onAddFirstCard: () => this.promptCreateFirstCard()
                      }
                    : {})
            },
            this.collapsedLanes,
            this.collapsedColumns
        )
        if (scrolls) {
            restoreBoardScroll(this.boardEl, scrolls)
            // Long columns re-window for the restored offsets now, not on the
            // scroll event of the next frame (issue #111).
            syncVirtualColumns(this.boardEl)
        }
        if (anchors) this.restoreColumnAnchors(anchors)
        this.lazyImages.sync(this.boardEl)
        this.selection?.refresh()

        // All cards share one height (the tallest card's). Synchronous (before
        // paint) so cards never flash at uneven heights — but ONLY when a
        // height input actually changed: the clear→measure→set cycle costs two
        // full-board style/layout invalidations, which dominate the DOM pass
        // on stylesheet-heavy vaults, and a pure move/reorder cannot change
        // any card's natural height (rule 8a, recompute trigger narrowed
        // 2026-08-28 with owner approval).
        const heightsSignature = this.boardHeightsSignature()
        if (heightsSignature !== this.lastHeightsSignature) {
            this.lastHeightsSignature = heightsSignature
            this.equalizeCardHeights()
        }
        // AFTER equalize (issue #105, finding N2): the refocus reveal-scroll
        // must be computed against the final layout — before it, equalize
        // invalidates the scroll and the focus scroll can override the
        // anchors just restored.
        this.applyRefocus()
        // Last, so nothing above can override it: a Send to top/bottom pins its
        // column back to the card the user was looking at (issue #78 follow-up).
        this.applyPendingScrollAnchor()
        this.commitRenderPass()
    }

    /**
     * The render-signature gate (issue #105): skip the render pass — and all
     * of its side effects (toolbar teardown, full calendar/timeline teardown,
     * column-anchor restore, equalize, selection refresh) — when everything
     * the pass would draw is identical to the last completed pass and the
     * mode's DOM is already mounted. This absorbs the Bases echo of the
     * plugin's own frontmatter/config writes and body-only edits as true
     * no-ops. Optimistic in-memory mutations (applyMove, relationship edits,
     * refreshCardDisplay) change the signature by construction, so their
     * immediate render always proceeds; a pending keyboard refocus also
     * always renders (applyRefocus must run).
     */
    private skipUnchangedRenderPass(
        mode: ViewMode,
        cards: KanbanCard[],
        mountedSelector: string
    ): boolean {
        const signature = this.renderPassSignature(mode, cards)
        if (signature === null) {
            this.lastRenderSignature = null
            this.pendingRenderSignature = null
            return false
        }
        const mounted = this.boardEl ? this.boardEl.querySelector(mountedSelector) !== null : false
        if (mounted && this.refocusCardKey === null && signature === this.lastRenderSignature) {
            log(`Kanban render skipped (${mode}): signature unchanged`, 'debug')
            return true
        }
        // Clear now, commit only when the pass finishes (commitRenderPass):
        // a renderer throwing partway must not record the pass as completed,
        // or the next content-identical trigger (typically the write's own
        // echo) would be gated away and the partial DOM would stick.
        this.lastRenderSignature = null
        this.pendingRenderSignature = signature
        return false
    }

    /** Record the render pass that just finished (see {@link skipUnchangedRenderPass}). */
    private commitRenderPass(): void {
        this.lastRenderSignature = this.pendingRenderSignature
    }

    /**
     * Run a multi-file write sequence with the data-event rebuild deferred to
     * its end (see {@link suppressRebuildDepth}). The trailing rebuild only
     * runs when an event was actually swallowed, and the render-signature
     * gate absorbs it when the echo re-derives the optimistic state.
     */
    private async withRebuildsSuppressed(writes: () => Promise<void>): Promise<void> {
        this.suppressRebuildDepth++
        try {
            await writes()
        } finally {
            this.suppressRebuildDepth--
            if (this.suppressRebuildDepth === 0 && this.rebuildDeferredWhileSuppressed) {
                this.rebuildDeferredWhileSuppressed = false
                this.debouncedRebuild()
            }
        }
    }

    /**
     * A cheap, deterministic signature of everything the current render pass
     * consumes, or null for ungated modes (triage guards itself inside
     * renderTriage; WBS is ungated). Keep the enumerated inputs in sync with
     * {@link applyFilterAndRender} and the mode renderers:
     *
     * - All gated modes: the view mode, the filter query (drives the card
     *   set, the match count and the zoom chip), the compact flag and the
     *   card presentation options ({@link cardPresentationKey}).
     * - Board: the grouped/sorted board model — lane/column structure,
     *   labels, counts, colors, WIP limits, lane/column collapse state, and
     *   every card's rendered content signature in position
     *   ({@link boardRenderSignature}).
     * - Calendar/timeline: the controller's render-state signature (range,
     *   anchor, tab, panel/group collapse, legend toggles, hidden types,
     *   resolved date properties, today, track width), plus — because those
     *   renderers read the note directly at render time (dates, estimates,
     *   milestones, sort values, tags) — each card's raw frontmatter, tags,
     *   note type, status, order, estimate config, panel sort value and
     *   content signature.
     */
    private renderPassSignature(mode: ViewMode, cards: KanbanCard[]): string | null {
        if (mode !== 'board' && mode !== 'calendar' && mode !== 'timeline') return null
        const common: unknown[] = [
            mode,
            this.filterQuery,
            this.compactMode(),
            this.cardPresentationKey()
        ]
        if (mode === 'board') {
            return renderPassSignature([
                ...common,
                // The quick-capture footer is chrome the board signature doesn't
                // cover, so toggling the option would otherwise be gated away.
                this.addCardEnabled(),
                // Likewise the aggregate badge: it reads a property no card
                // signature covers, so the computed labels themselves go in
                // (sorted — a Map is not JSON-serializable in a stable order).
                [...this.aggregateLabels.entries()].sort((a, b) => a[0].localeCompare(b[0])),
                // The done-column Archive button follows done/archive config.
                [...this.archivableColumns].sort(),
                boardRenderSignature(this.board, this.collapsedLanes, this.collapsedColumns)
            ])
        }
        const sortRef =
            mode === 'calendar'
                ? parsePropertyRef(this.viewConfig.get('calendarSortProperty'))
                : null
        // One JSON.stringify per card — the raw frontmatter OBJECT goes in
        // directly (escaped once). The old form nested this array inside an
        // outer stringify, re-escaping every card's frontmatter a second time
        // (issue #110, item 2). {@link composeCardsSignature} joins the
        // per-card strings without that re-escape.
        const cardsPart = cards.map((card) => {
            const cache = this.app.metadataCache.getFileCache(card.file)
            const estimate = this.estimateConfigFor(card)
            return JSON.stringify([
                card.key,
                card.statusValue,
                card.order,
                this.noteTypeByPath.get(card.key)?.id ?? '',
                // Group headers and the timeline's Types menu draw the type
                // NAME — a settings rename keeps the id, so without the name
                // here the rename would be gated away (issue #105 review).
                this.noteTypeByPath.get(card.key)?.name ?? '',
                cardSignature(card, ''),
                // The dated renderers read these straight from the note.
                cache?.frontmatter ?? null,
                cache ? (getAllTags(cache) ?? []).join(',') : '',
                estimate?.property ?? '',
                estimate?.unit ?? 'none',
                sortRef ? this.readScalarProperty(card, sortRef) : null
            ])
        })
        const modeState =
            mode === 'calendar'
                ? this.calendar?.renderStateSignature()
                : this.timeline?.renderStateSignature()
        return composeCardsSignature([...common, modeState ?? ''], cardsPart)
    }

    /**
     * Refocus the card a keyboard move/reorder acted on, so focus follows it.
     * Runs after {@link equalizeCardHeights} with the focus scroll suppressed,
     * then a scoped minimal reveal — so the browser's focus reveal never scrolls
     * ancestors against a pre-equalize layout (issue #105, finding N2).
     */
    private applyRefocus(): void {
        if (!this.refocusCardKey || !this.boardEl) return
        const reveal = this.refocusReveal
        // A long column may not have the card mounted (issue #111): mount it,
        // scrolled into its column's view or pinned in place (no reveal).
        const el =
            this.boardEl.querySelector<HTMLElement>(
                `.kap-card[data-card-key="${cssEscapeAttr(this.refocusCardKey)}"]`
            ) ?? ensureCardMounted(this.boardEl, this.refocusCardKey, reveal)
        if (!el) {
            // A keyboard move's card exists in the very next pass, so the key is
            // dropped at once. A newly CREATED note (issue #46) only reaches the
            // board once Bases re-runs its query, which takes a few passes — keep
            // the key until then, bounded so a note that never matches the view's
            // filters can't pin the render gate open forever.
            if (window.performance.now() < this.refocusUntil) return
            this.refocusCardKey = null
            this.refocusReveal = true
            return
        }
        this.refocusCardKey = null
        this.refocusUntil = 0
        this.refocusReveal = true
        el.focus({ preventScroll: true })
        // Focus still follows the card (keyboard flow, screen readers), but a
        // Send to top/bottom deliberately skips the reveal: the viewport stays
        // put instead of chasing the card to the far end of the column.
        if (reveal) el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }

    /** One column's card-list scroller in the rendered board (null when not mounted). */
    private columnCardsEl(laneId: string, columnId: string): HTMLElement | null {
        if (!this.boardEl) return null
        const colEl = this.boardEl.querySelector<HTMLElement>(
            `.kap-column[data-column-id="${cssEscapeAttr(columnId)}"][data-lane-id="${cssEscapeAttr(
                laneId
            )}"]`
        )
        return colEl?.querySelector<HTMLElement>(':scope > .kap-column-cards') ?? null
    }

    /**
     * Snapshot the anchor card that must stay put while `movedKey` is sent to
     * the top/bottom of its column. Null when the column does not scroll (there
     * is nothing to preserve) or nothing suitable is in view.
     */
    private captureCardScrollAnchor(
        laneId: string,
        columnId: string,
        movedKey: string
    ): PendingScrollAnchor | null {
        const listEl = this.columnCardsEl(laneId, columnId)
        if (!listEl || listEl.scrollHeight <= listEl.clientHeight) return null
        const listTop = listEl.getBoundingClientRect().top
        const anchor = pickScrollAnchor(
            Array.from(listEl.querySelectorAll<HTMLElement>(':scope > .kap-card')).map((el) => ({
                key: el.dataset['cardKey'] ?? '',
                top: el.getBoundingClientRect().top - listTop
            })),
            movedKey
        )
        return anchor ? { laneId, columnId, key: anchor.key, top: anchor.top } : null
    }

    /** Re-pin the captured anchor after the reorder rendered (see {@link captureCardScrollAnchor}). */
    private applyPendingScrollAnchor(): void {
        const anchor = this.pendingScrollAnchor
        if (!anchor) return
        this.pendingScrollAnchor = null
        const listEl = this.columnCardsEl(anchor.laneId, anchor.columnId)
        const el = listEl?.querySelector<HTMLElement>(
            `:scope > .kap-card[data-card-key="${cssEscapeAttr(anchor.key)}"]`
        )
        if (!listEl || !el) return
        const current = el.getBoundingClientRect().top - listEl.getBoundingClientRect().top
        const delta = anchorScrollDelta(anchor.top, current)
        if (delta !== 0) {
            listEl.scrollTop += delta
            syncVirtualColumns(listEl.parentElement ?? listEl)
        }
    }

    // ── Multi-select + bulk actions (issue #18) ───────────────

    /** Mouse click on a card: let selection mode consume it, else open the note. */
    private onCardClick(card: KanbanCard, event: MouseEvent): void {
        if (!this.selection?.handleClick(card, event)) {
            this.openCard(card, event.ctrlKey || event.metaKey)
        }
    }

    /**
     * Card context-menu: a right-click on a card belonging to a multi-card
     * selection acts on the WHOLE selection (issue #129) — the bulk menu
     * opens instead of the single-card menu, whose `Set status` would only
     * write the clicked card and read as "the selection was ignored".
     */
    private onCardContextMenu(card: KanbanCard, event: MouseEvent): void {
        if (!this.selection?.handleContextMenu(card, event)) {
            this.showCardMenu(card, event)
        }
    }

    /** The owning lane id of a lane's `.kap-board` scroller ('' on single-lane boards). */
    private laneIdForBoardScroller(scroller: HTMLElement): string {
        return scroller.closest<HTMLElement>('.kap-lane')?.dataset['laneId'] ?? ''
    }

    /**
     * Record, PER LANE, the leftmost on-screen column and its offset from
     * that lane's scroller left edge — lanes are independent horizontal
     * scrollers, so each needs its own anchor (issue #105, finding 3.1).
     * Collapsed lanes (their board measures 0×0 behind `display: none`) are
     * skipped: every rect in them is zero and would capture a bogus
     * left-edge anchor. With per-lane column sets (mixed boards) the restore
     * is best-effort — lanes lacking their anchored id are left alone.
     */
    private captureColumnAnchors(): Map<string, { id: string; offset: number }> {
        const anchors = new Map<string, { id: string; offset: number }>()
        if (!this.boardEl) return anchors
        for (const scroller of Array.from(
            this.boardEl.querySelectorAll<HTMLElement>('.kap-board')
        )) {
            if (scroller.offsetWidth === 0 && scroller.offsetHeight === 0) continue
            const sRect = scroller.getBoundingClientRect()
            const cols = Array.from(scroller.querySelectorAll<HTMLElement>(':scope > .kap-column'))
            const anchorEl =
                cols.find((c) => c.getBoundingClientRect().right > sRect.left + 1) ?? cols[0]
            const id = anchorEl?.dataset['columnId']
            if (!anchorEl || !id) continue
            anchors.set(this.laneIdForBoardScroller(scroller), {
                id,
                offset: anchorEl.getBoundingClientRect().left - sRect.left
            })
        }
        return anchors
    }

    /** Pin each lane's anchored column back to its own captured offset. */
    private restoreColumnAnchors(anchors: Map<string, { id: string; offset: number }>): void {
        if (anchors.size === 0 || !this.boardEl) return
        for (const scroller of Array.from(
            this.boardEl.querySelectorAll<HTMLElement>('.kap-board')
        )) {
            if (scroller.offsetWidth === 0 && scroller.offsetHeight === 0) continue
            const anchor = anchors.get(this.laneIdForBoardScroller(scroller))
            if (!anchor) continue
            const el = scroller.querySelector<HTMLElement>(
                `:scope > .kap-column[data-column-id="${cssEscapeAttr(anchor.id)}"]`
            )
            if (!el) continue
            const delta = el.getBoundingClientRect().left - scroller.getBoundingClientRect().left
            scroller.scrollLeft += delta - anchor.offset
        }
    }

    /**
     * Make every card the same size board-wide by sizing them to the tallest
     * card's natural height. Board mode only — the calendar has no cards.
     */
    /**
     * Signature of every input that can change a card's NATURAL height:
     * each visible card's content signature (accent excluded — color never
     * affects height; SORTED, so moves/reorders that only reposition cards
     * compare equal), the visible lane/column structure (columns flex-grow,
     * so the visible column set drives card width), the collapse state
     * (collapsed cards measure 0 and drop out of the shared max), and the
     * compact flag. Container width changes are handled separately by the
     * resize path ({@link onResize} re-equalizes on a width change), and the
     * chrome settings path calls {@link equalizeCardHeights} directly.
     */
    private boardHeightsSignature(): string {
        const board = this.board
        if (!board) return ''
        const contents: string[] = []
        for (const lane of board.lanes) {
            if (this.collapsedLanes.has(lane.lane.id)) continue
            // Card width is PER LANE (columns flex within their own lane
            // row), so a cross-lane move between lanes with different column
            // shapes re-wraps the card. Key each entry by the lane's
            // width-determining shape: rendered column count + how many of
            // them are collapsed (adversarial review 2026-08-28, finding 1).
            const collapsedInLane = lane.columns.filter((c) =>
                this.collapsedColumns.has(c.column.id)
            ).length
            const laneShape = `${String(lane.columns.length)}.${String(collapsedInLane)}`
            for (const { column, cards } of lane.columns) {
                if (this.collapsedColumns.has(column.id)) continue
                for (const card of cards) {
                    contents.push(`${laneShape}|${cardSignature(card, '')}`)
                }
            }
        }
        contents.sort()
        return [
            this.compactMode() && this.viewMode() === 'board' ? 'c' : '',
            this.cardPresentationKey(),
            structureSignature(board),
            [...this.collapsedLanes].sort().join(','),
            [...this.collapsedColumns].sort().join(','),
            contents.join('\u001e')
        ].join('\u001f')
    }

    private equalizeCardHeights(): void {
        // Board mode only: no other mode mounts `.kap-card` elements, so a
        // non-board call would measure nothing while still recording
        // lastEqualizeWidth — blinding the resize re-measure that must fire
        // when the board comes back (adversarial review 2026-08-28).
        if (!this.boardEl || this.viewMode() !== 'board') return
        // Remember the width this pass measured at, so width-unchanged resize
        // ticks can skip the clear→measure→set cycle (issue #105, finding 5.5).
        this.lastEqualizeWidth = this.boardEl.offsetWidth
        applyUniformCardHeight(this.boardEl)
    }

    private relationalFilter(): RelationalFilter {
        const value = this.viewConfig.get('blockedFilter')
        const blocked: BlockedFilter = value === 'only' || value === 'hide' ? value : 'all'
        return { blocked }
    }

    private toggleLane(laneId: string): void {
        if (this.collapsedLanes.has(laneId)) this.collapsedLanes.delete(laneId)
        else this.collapsedLanes.add(laneId)
        this.viewConfig.set('collapsedLanes', [...this.collapsedLanes])
        this.rebuild()
    }

    private toggleColumn(columnId: string): void {
        if (this.collapsedColumns.has(columnId)) this.collapsedColumns.delete(columnId)
        else this.collapsedColumns.add(columnId)
        this.viewConfig.set('collapsedColumns', [...this.collapsedColumns])
        this.rebuild()
    }

    /** Load the persisted collapsed lane/column ids on first rebuild (issue #19). */
    private loadCollapseState(): void {
        if (this.collapseInitialized) return
        this.collapseInitialized = true
        this.collapsedLanes.clear()
        for (const id of readIdArray(this.viewConfig.get('collapsedLanes')))
            this.collapsedLanes.add(id)
        this.collapsedColumns.clear()
        for (const id of readIdArray(this.viewConfig.get('collapsedColumns')))
            this.collapsedColumns.add(id)
    }

    /** Read the durable calendar UI state (defaults when unset) — issue #19. */
    private restoreCalendarState(): CalendarViewState {
        const stored = this.viewConfig.get('calendarRangeOverride')
        const range =
            stored === 'week' || stored === 'month' || stored === 'quarter' || stored === 'year'
                ? stored
                : null
        return {
            range,
            tab: this.viewConfig.get('calendarTab') === 'deadline' ? 'deadline' : 'scheduled',
            panelCollapsed: this.viewConfig.get('calendarPanelCollapsed') === true,
            showScheduled: this.viewConfig.get('calendarShowScheduled') !== false,
            showDeadlines: this.viewConfig.get('calendarShowDeadlines') !== false
        }
    }

    /** Read the persisted durable week-planner state (issue #172; the anchor week stays transient). */
    private restoreWeekState(): WeekViewState {
        const subMode = this.viewConfig.get('weekSubMode')
        const railGroupBy = this.viewConfig.get('weekRailGroupBy')
        const targetsGroupBy = this.viewConfig.get('weekTargetsGroupBy')
        return {
            panelCollapsed: this.viewConfig.get('weekPanelCollapsed') === true,
            subMode: subMode === 'targets' ? 'targets' : 'grid',
            railGroupBy:
                railGroupBy === 'area' || railGroupBy === 'context' ? railGroupBy : 'status',
            targetsGroupBy:
                targetsGroupBy === 'area' || targetsGroupBy === 'context' ? targetsGroupBy : 'none'
        }
    }

    private persistWeekState(state: WeekViewState): void {
        this.viewConfig.set('weekPanelCollapsed', state.panelCollapsed)
        this.viewConfig.set('weekSubMode', state.subMode)
        this.viewConfig.set('weekRailGroupBy', state.railGroupBy)
        this.viewConfig.set('weekTargetsGroupBy', state.targetsGroupBy)
    }

    /**
     * Whether a card belongs to the ideal week (issue #172): its status has
     * the `active` planning role in its type's mirrored status roles, or —
     * when no role is known — any non-done status. Never a literal.
     */
    private isActiveCard(card: KanbanCard): boolean {
        const typeId = this.noteTypeByPath.get(card.key)?.id
        const noteType = (typeId ? findNoteType(this.plugin, typeId) : undefined) ?? this.noteType
        const active = activeStatusValues(noteType)
        if (active.length === 0) return !this.isCardDone(card)
        return card.statusValue !== null && active.includes(card.statusValue)
    }

    /**
     * The start (scheduled), due and defer date properties of a card's OWN
     * type (issue #232): a project on a Tasks board reads and writes its own
     * `date_started`, a task on a Projects board its `date_scheduled`. A
     * per-view override (old `.base` key) still wins for every card; an
     * untyped card uses the board's resolved properties.
     */
    private datePropertiesFor(card: KanbanCard): TypeDateProperties {
        return this.datePropertiesForPath(card.key)
    }

    /**
     * The card's own stored note type, for the undeclared-property guard
     * (issue #232); undefined for an untyped card (never guarded).
     */
    private guardedTypeFor(path: string): NoteType | undefined {
        const typeId = this.noteTypeByPath.get(path)?.id
        return typeId ? findNoteType(this.plugin, typeId) : undefined
    }

    /**
     * The momentjs format a date is written into `property` on the note at
     * `path` with (issue #232): ISO from the property's type (the Starter Kit
     * declaration, else Obsidian's property type), so a FIRST date never
     * gets a time in a `date` and always does in a `datetime` (a date that
     * moves keeps what it had, issue #133); an untyped property uses the
     * card's own type's format, else the board's, else the global one.
     */
    private dateFormatFor(path: string, property: string): string {
        const own = this.guardedTypeFor(path)
        const type = declaredTypeOf(own, property) ?? propertyTypeLookup(this.app)(property)
        const fallback =
            own?.calendar.dateFormat ||
            this.noteType.calendar.dateFormat ||
            this.plugin.settings.defaultDateFormat
        return dateFormatForType(type, fallback)
    }

    private datePropertiesForPath(path: string): TypeDateProperties {
        const typeId = this.noteTypeByPath.get(path)?.id
        const noteType = typeId ? findNoteType(this.plugin, typeId) : undefined
        const own = noteType
            ? datePropertiesForType(this.plugin.settings, noteType)
            : {
                  start: this.scheduledDateProperty,
                  due: this.dueDateProperty,
                  defer: this.deferDateProperty
              }
        return {
            start: basesPropToName(this.viewConfig.get('scheduledDateProperty')) ?? own.start,
            due: basesPropToName(this.viewConfig.get('dueDateProperty')) ?? own.due,
            defer: basesPropToName(this.viewConfig.get('deferDateProperty')) ?? own.defer
        }
    }

    /**
     * Render-signature key for the per-type date properties: changes when
     * any type's (or the board's) start/due/defer property changes.
     */
    private datePropertiesSignature(): string {
        const types = [
            ...new Set([...this.noteTypeByPath.values()].flatMap((t) => (t ? [t.id] : [])))
        ].sort()
        return JSON.stringify([
            this.scheduledDateProperty,
            this.dueDateProperty,
            this.deferDateProperty,
            types.map((id) => {
                const noteType = findNoteType(this.plugin, id)
                return noteType ? datePropertiesForType(this.plugin.settings, noteType) : null
            })
        ])
    }

    /** Persist the durable calendar UI state per-view — issue #19. */
    private persistCalendarState(state: CalendarViewState): void {
        this.viewConfig.set('calendarRangeOverride', state.range)
        this.viewConfig.set('calendarTab', state.tab)
        this.viewConfig.set('calendarPanelCollapsed', state.panelCollapsed)
        this.viewConfig.set('calendarShowScheduled', state.showScheduled)
        this.viewConfig.set('calendarShowDeadlines', state.showDeadlines)
    }

    /** Read the persisted durable timeline state (issue #77; anchor stays transient). */
    private restoreTimelineState(): TimelineViewState {
        const stored = this.viewConfig.get('timelineRangeOverride')
        return {
            range:
                stored === 'week' || stored === 'month' || stored === 'quarter' || stored === 'year'
                    ? stored
                    : null,
            panelCollapsed: this.viewConfig.get('timelinePanelCollapsed') === true
        }
    }

    private persistTimelineState(state: TimelineViewState): void {
        this.viewConfig.set('timelineRangeOverride', state.range)
        this.viewConfig.set('timelinePanelCollapsed', state.panelCollapsed)
    }

    /**
     * Hidden timeline note-type IDs (estimate rework): a dedicated config key
     * with a validated string[] read — deliberately NOT part of
     * `TimelineViewState`, whose `persistState({ range })` call sites would
     * silently clobber the list.
     */
    private restoreTimelineHiddenTypes(): string[] {
        return readIdArray(this.viewConfig.get('timelineHiddenTypes'))
    }

    private persistTimelineHiddenTypes(ids: string[]): void {
        this.viewConfig.set('timelineHiddenTypes', ids)
    }

    /** Read the durable WBS UI state (defaults when unset) — issue #76. */
    private restoreWbsState(): WbsViewState {
        return { panelCollapsed: this.viewConfig.get('wbsPanelCollapsed') === true }
    }

    private persistWbsState(state: WbsViewState): void {
        this.viewConfig.set('wbsPanelCollapsed', state.panelCollapsed)
    }

    /**
     * Collapsed WBS node paths: a dedicated config key with a validated
     * string[] read — deliberately NOT part of `WbsViewState`, whose
     * `persistState({ panelCollapsed })` call sites would clobber the list
     * (the `timelineHiddenTypes` pattern).
     */
    private restoreWbsCollapsedNodes(): string[] {
        return readIdArray(this.viewConfig.get('wbsCollapsedNodes'))
    }

    private persistWbsCollapsedNodes(paths: string[]): void {
        this.viewConfig.set('wbsCollapsedNodes', paths)
    }

    /** WBS progress property, 0–100 (global plugin setting; issue #76). */
    private resolveProgressProperty(): string {
        return this.plugin.settings.defaultProgressProperty
    }

    /** The status column color for a card's own value (WBS row dot). */
    private statusColorFor(card: KanbanCard): string | null {
        if (card.statusValue === null) return null
        const column = this.cardColumns(card).find((c) => c.statusValue === card.statusValue)
        return column ? resolveColor(column.color) : null
    }

    /** The status column label for a card's own value (WBS row tooltip). */
    private statusLabelFor(card: KanbanCard): string | null {
        if (card.statusValue === null) return null
        const column = this.cardColumns(card).find((c) => c.statusValue === card.statusValue)
        return column?.label ?? splitStatusValue(card.statusValue).label
    }

    /**
     * The estimate property + unit for a card: its note type's override
     * (e.g. tasknotes-style `time_estimate` in minutes) when configured,
     * else the global default property in days. An override with an empty
     * property keeps the global name and only changes the unit.
     */
    /**
     * Per-card time-tracking properties (issue #172): the card's note type's
     * overrides, else the global defaults.
     */
    private trackingPropertiesFor(card: KanbanCard): TrackingProperties {
        const typeId = this.noteTypeByPath.get(card.key)?.id
        const noteType = typeId ? findNoteType(this.plugin, typeId) : undefined
        return trackingPropertiesForType(this.plugin.settings, noteType)
    }

    private weekPropertiesFor(card: KanbanCard): WeekProperties {
        const typeId = this.noteTypeByPath.get(card.key)?.id
        const noteType = typeId ? findNoteType(this.plugin, typeId) : undefined
        return weekPropertiesForType(this.plugin.settings, noteType)
    }

    /** Unfiltered lookup by key, rebuilt when the result set changes identity. */
    private allCardsByKeyCache: { source: KanbanCard[]; map: Map<string, KanbanCard> } | null = null

    private allCardByKey(key: string): KanbanCard | undefined {
        if (this.allCardsByKeyCache?.source !== this.allCards) {
            this.allCardsByKeyCache = {
                source: this.allCards,
                map: new Map(this.allCards.map((c) => [c.key, c]))
            }
        }
        return this.allCardsByKeyCache.map.get(key)
    }

    /** The card's weekly budget (issue #172, phase C); null when it carries none. */
    private weekBudgetFor(card: KanbanCard): WeekBudget | null {
        return weekBudgetOf(
            {
                app: this.app,
                weekPropertiesFor: (c) => this.weekPropertiesFor(c),
                trackingPropertiesFor: (c) => this.trackingPropertiesFor(c),
                cardForKey: (key) => this.allCardByKey(key),
                linkedNotesFor: (c) => this.linkedNotesFor(c)
            },
            card
        )
    }

    /** The card's type's linked-time config (null = off). */
    private linkedTimeConfigFor(card: KanbanCard): LinkedTimeConfig | null {
        const typeId = this.noteTypeByPath.get(card.key)?.id
        return linkedTimeConfigForType(typeId ? findNoteType(this.plugin, typeId) : undefined)
    }

    /** The notes giving their time to the card; empty when its type does not take any. */
    private linkedNotesFor(card: KanbanCard): LinkedNoteTime[] {
        const config = this.linkedTimeConfigFor(card)
        return config ? linkedNotesOf(this.plugin.linkedNotesIndex, card.file, config) : []
    }

    /**
     * A linked note changed (plugin-wide index): re-read the budget rings when
     * it gives (or gave) its time to a card of this board whose type takes
     * linked time.
     */
    onLinkedNotesChanged(targets: ReadonlySet<string>): void {
        if (!this.boardEl) return
        const hit = this.allCards.some(
            (card) => targets.has(card.key) && this.linkedTimeConfigFor(card) !== null
        )
        if (hit) this.debouncedBudgetRefresh()
    }

    /**
     * The card's lifecycle dates (issue #172, phase C). Started and due come
     * from the card's type (its calendar start / due properties), done is
     * the property the mirrored done status stamps (else the archive's
     * done-date property), committed is the global setting.
     */
    private lifecycleDatesFor(card: KanbanCard): LifecycleDates {
        const read = (property: string | null): Date | null =>
            property ? parseDay(getFrontmatterValue(this.app, card.file, property)) : null
        // Started / due follow the card's TYPE (its calendar config), like
        // the week grid: a project's `date_started`, a task's scheduled date.
        const dates = this.datePropertiesFor(card)
        return {
            committed: read(this.plugin.settings.committedDateProperty),
            started: read(dates.start),
            due: read(dates.due),
            done: read(this.doneDatePropertyFor(card))
        }
    }

    /** The property a done status stamps on notes of the card's type, or null. */
    private doneDatePropertyFor(card: KanbanCard): string | null {
        const typeId = this.noteTypeByPath.get(card.key)?.id
        const noteType = typeId ? findNoteType(this.plugin, typeId) : this.noteType
        if (!noteType) return null
        const done = resolveDoneConfig(noteType)
        if (done && done.values.length > 0) {
            const doneValues = new Set(done.values.map((v) => v.toLowerCase()))
            for (const rule of noteType.automations) {
                if (rule.trigger.kind !== 'status-entered') continue
                if (!rule.trigger.statuses.some((v) => doneValues.has(v.toLowerCase()))) continue
                for (const action of rule.actions) {
                    if (action.kind === 'set-property') return action.property
                }
            }
        }
        return doneDateProperties(noteType.archive)[0] ?? null
    }

    /**
     * Weekly budget rings on the cards (issue #172, phase C), plus the alarm
     * notice: once per note per ISO week, remembered in settings.
     */
    private applyBudgets(): void {
        const weekKey = isoWeekKey(new Date())
        let memo: Record<string, string> = this.plugin.settings.weekAlarmNotified
        let fired = false
        for (const card of this.allCards) {
            const budget = this.weekBudgetFor(card)
            card.display = { ...card.display, budget: budget?.ring ?? null }
            if (!budget || budget.ring.tone !== 'alarm' || budget.alarm === null) continue
            const check = alarmNoticeDue(memo, card.key, weekKey)
            memo = check.memo
            if (!check.due) continue
            fired = true
            new Notice(
                `${card.display.title}: ${formatBudgetMinutes(budget.tracked)} tracked this week, over the ${formatBudgetMinutes(budget.alarm)} alarm`
            )
        }
        if (fired) {
            // Settings are immutable (immer): replace, never assign into.
            const next = memo
            this.plugin.settings = produce(this.plugin.settings, (draft) => {
                draft.weekAlarmNotified = next
            })
            void this.plugin.saveSettings('chrome')
        }
    }

    /**
     * The card's estimate property + unit through its OWN type
     * (`estimateConfigForType`, issue #232), or null when the type has no
     * estimate (mode none, or a Starter Kit type that declares none): then no
     * estimate UI shows and nothing is written.
     */
    private estimateConfigFor(card: KanbanCard): EstimateConfig | null {
        const typeId = this.noteTypeByPath.get(card.key)?.id
        const noteType = typeId ? findNoteType(this.plugin, typeId) : undefined
        return estimateConfigForType(this.plugin.settings, noteType)
    }

    /**
     * The card's estimate resolved into DAYS through its own type's estimate
     * config (property + unit), for the `estimate:` filter alias (issue #169).
     */
    private estimateDaysFor(card: KanbanCard): number | null {
        const config = this.estimateConfigFor(card)
        if (!config) return null
        const resolved = readEstimate(
            getFrontmatterValue(this.app, card.file, config.property),
            config.unit,
            this.plugin.settings.minutesPerDay
        )
        return resolved?.days ?? null
    }

    /**
     * The done-state definition for a card (issue #56): its own note type's
     * config; untyped cards fall back to the active/default note type (the
     * archive-config pattern). Null = no done state configured.
     */
    private doneConfigFor(card: KanbanCard): ResolvedDoneConfig | null {
        const typeId = this.noteTypeByPath.get(card.key)?.id
        const noteType = typeId ? findNoteType(this.plugin, typeId) : this.noteType
        return resolveDoneConfig(noteType)
    }

    /**
     * Whether a card's note counts as done per its type's done definition
     * (issue #113: `is:done` / the done leg of `is:available`). False when
     * the type has no done config.
     */
    private isCardDone(card: KanbanCard): boolean {
        const config = this.doneConfigFor(card)
        if (!config) return false
        return isDoneValue(getFrontmatterValue(this.app, card.file, config.property), config.values)
    }

    /**
     * The automation rules for a note: its own type's; untyped notes fall
     * back to the active/default note type (the archive/done pattern).
     */
    private automationRulesForPath(path: string): ReadonlyArray<AutomationRule> {
        const typeId = this.noteTypeByPath.get(path)?.id
        const noteType = typeId ? findNoteType(this.plugin, typeId) : this.noteType
        return noteType?.automations ?? []
    }

    /**
     * Run the card's type's automation rules for a status transition
     * (post-write). Every status write path funnels here — board drops and
     * menus (applyMove), bulk multi-select, and triage/property writes — and
     * fires at most once per actual transition. Property-condition rules on
     * the STATUS property also fire here (the snapshot entry updates in the
     * same step, so the write's metadata echo can't double-fire them).
     * Actions run raw frontmatter writes/moves and never re-enter this
     * method, so rules cannot cascade.
     */
    private async runStatusAutomations(
        card: KanbanCard,
        from: string | null,
        to: string | null,
        options?: { skipMoveActions?: boolean }
    ): Promise<Set<string>> {
        const statusProperty = this.statusPropertyFor(card)
        if (!statusProperty) return new Set()
        const rules = this.automationRulesForPath(card.key)
        // Keep the snapshot in sync even when nothing matches, so the echo
        // diff of this write never re-evaluates the same transition.
        this.automationSnapshot.get(card.key)?.set(statusProperty.toLowerCase(), to)
        if (rules.length === 0) return new Set()
        let matched = [
            ...rulesForTransition(rules, { from, to }, this.doneConfigFor(card), statusProperty),
            ...rulesForPropertyChange(rules, statusProperty, from, to)
        ]
        // Auto-archive owns the final location — a rule's move on the same
        // transition would be immediately overridden (and Notice-contradicted).
        if (options?.skipMoveActions) {
            matched = matched
                .map((r) => ({
                    ...r,
                    actions: r.actions.filter((a) => a.kind !== 'move-to-folder')
                }))
                .filter((r) => r.actions.length > 0)
        }
        return this.executeAutomations(card.key, card.file, matched, card.display.title)
    }

    /** Run the note's `archived`-trigger rules, just before the move. */
    private async runArchiveAutomations(card: KanbanCard): Promise<void> {
        const matched = rulesForArchive(this.automationRulesForPath(card.key))
        await this.executeAutomations(card.key, card.file, matched, card.display.title)
    }

    /**
     * Edge-triggered property-condition rules (any edit source): diff the
     * changed file's watched properties against the snapshot, fire the rules
     * whose condition BECAME true, and advance the snapshot. Guarded while a
     * run is in flight so automation writes never cascade into more rules.
     */
    private async handlePropertyAutomations(file: TFile): Promise<void> {
        const snapshot = this.automationSnapshot.get(file.path)
        if (!snapshot || snapshot.size === 0 || this.automationRunning.has(file.path)) return
        const rules = this.automationRulesForPath(file.path)
        const matched: AutomationRule[] = []
        for (const [name, oldValue] of snapshot) {
            const newValue = getFrontmatterValue(this.app, file, name)
            if (rawValuesEqual(oldValue, newValue)) continue
            matched.push(...rulesForPropertyChange(rules, name, oldValue, newValue))
            snapshot.set(name, newValue)
        }
        const title = this.allCards.find((c) => c.key === file.path)?.display.title ?? file.basename
        await this.executeAutomations(file.path, file, dedupeRules(matched), title)
    }

    /**
     * Shared executor: re-entry guard, snapshot refresh, move Notice. Returns
     * the lowercased frontmatter properties the actions wrote (empty when
     * nothing ran), so a caller can tell what the metadata cache is about to
     * echo before it does.
     */
    private async executeAutomations(
        path: string,
        file: TFile,
        matched: ReadonlyArray<AutomationRule>,
        title: string
    ): Promise<Set<string>> {
        if (matched.length === 0 || this.automationRunning.has(path)) return new Set()
        this.automationRunning.add(path)
        try {
            const result = await runAutomationRules(this.app, file, matched)
            // Refresh the snapshot for exactly what the actions wrote, so
            // their echoes never re-trigger property rules (no cascades).
            const snapshot = this.automationSnapshot.get(path)
            if (snapshot) {
                for (const name of result.writtenProperties) {
                    if (snapshot.has(name)) {
                        snapshot.set(name, getFrontmatterValue(this.app, file, name))
                    }
                }
            }
            if (result.movedTo) {
                const folder = result.movedTo.split('/').slice(0, -1).join('/') || '/'
                new Notice(`Moved "${title}" to ${folder} (automation).`)
            }
            if (result.moveError) {
                new Notice(`Automation move failed: ${result.moveError}`)
            }
            return result.writtenProperties
        } finally {
            this.automationRunning.delete(path)
        }
    }

    /**
     * Baseline for the property-condition diffs, rebuilt with the board
     * (only notes whose type watches at least one property get an entry).
     */
    private rebuildAutomationSnapshot(files: TFile[]): void {
        const next = new Map<string, Map<string, unknown>>()
        for (const file of files) {
            const watched = watchedProperties(this.automationRulesForPath(file.path))
            if (watched.length === 0) continue
            const values = new Map<string, unknown>()
            for (const name of watched) {
                values.set(name, getFrontmatterValue(this.app, file, name))
            }
            next.set(file.path, values)
        }
        this.automationSnapshot = next
    }

    /** Milestone list property (global plugin setting). */
    private resolveTimelineMilestoneProperty(): string {
        return this.plugin.settings.defaultMilestonesProperty
    }

    /**
     * Persist a drag-reordered column order (issue #24) to the per-view `statuses`
     * list — which takes precedence over the Starter Kit / default order. The ids
     * are status values (Unmapped is excluded from dragging).
     */
    private reorderColumns(orderedColumnIds: string[]): void {
        if (orderedColumnIds.length === 0) return
        // Per-lane column sets (mixed board): persisting a single `statuses`
        // list would silently force the legacy shared set for every lane.
        if (this.perLaneColumnsActive()) {
            new Notice('On a mixed board, column order comes from each note type.')
            this.rebuild() // snap the dragged column back
            return
        }
        this.viewConfig.set('statuses', orderedColumnIds)
        this.rebuild()
    }

    private resolveStatusProperty(_files: TFile[]): string | null {
        const configured = basesPropToName(this.viewConfig.get('statusProperty'))
        if (configured) return configured
        if (this.noteType.source === 'starter-kit' && this.noteType.statusProperty) {
            return this.noteType.statusProperty
        }
        return detectStatusProperty(
            this.availableProperties,
            this.plugin.settings.defaultStatusProperty
        )
    }

    private resolveOrderProperty(): string {
        return (
            basesPropToName(this.viewConfig.get('orderProperty')) ??
            this.plugin.settings.defaultOrderProperty
        )
    }

    /**
     * The deadline property: per-view override, else the note type's calendar
     * override (EMPTY = unset, issue #201 — `??` treated the seeded snapshot as
     * an override and the global setting had no effect), else the global default.
     */
    private resolveDueDateProperty(): string {
        const perType = this.noteType.calendar.dueDateProperty.trim()
        return (
            basesPropToName(this.viewConfig.get('dueDateProperty')) ??
            (perType.length > 0 ? perType : null) ??
            this.plugin.settings.defaultDueDateProperty
        )
    }

    /** The scheduled ("planned start") property; same precedence as the deadline. */
    private resolveScheduledDateProperty(): string {
        const perType = this.noteType.calendar.scheduledDateProperty.trim()
        return (
            basesPropToName(this.viewConfig.get('scheduledDateProperty')) ??
            (perType.length > 0 ? perType : null) ??
            this.plugin.settings.defaultScheduledDateProperty
        )
    }

    /**
     * The defer ("can't start until") property (issue #113): per-view
     * override, else the note type's calendar override (empty = unset), else
     * the global default.
     */
    private resolveDeferDateProperty(): string {
        const perType = this.noteType.calendar.deferDateProperty.trim()
        return (
            basesPropToName(this.viewConfig.get('deferDateProperty')) ??
            (perType.length > 0 ? perType : null) ??
            this.plugin.settings.defaultDeferDateProperty
        )
    }

    /**
     * The column status values, from a STRONG definition only (never inferred
     * from observed values, which would create stale columns from typos):
     * the per-view `statuses` list, else the Starter Kit note type's allowed
     * values, else the global default statuses. When none are defined the board
     * has no columns and every card sits in Unmapped.
     */
    private resolveColumnValues(): string[] {
        const viewStatuses = readStringArray(this.viewConfig.get('statuses'))
        if (viewStatuses.length > 0) return viewStatuses
        if (this.noteTypeStatusValues && this.noteTypeStatusValues.length > 0) {
            return this.noteTypeStatusValues
        }
        return this.plugin.settings.defaultStatuses
    }

    // ── Per-type columns on mixed boards ──────────────────────
    // A card's own note type is authoritative for its status vocabulary and
    // every status write. On a mixed board with note-type lanes, each lane
    // carries its type's own column set; a per-view `statuses` list is the
    // legacy whole-board override and forces one shared set.

    /** Whether per-lane column sets are active (note-type lanes, no `statuses` override). */
    private perLaneColumnsActive(): boolean {
        return (
            this.laneGrouping.kind === 'note-type' &&
            readStringArray(this.viewConfig.get('statuses')).length === 0
        )
    }

    /**
     * One note type's own column defs: its defined status values (else the
     * global defaults) with its own colors and WIP limits. `null` when the type
     * is unknown (deleted config), so callers fall back to the board set.
     */
    private columnsForType(typeId: string): ColumnDef[] | null {
        const noteType = findNoteType(this.plugin, typeId)
        if (!noteType) return null
        const values = noteType.columns.map((c) => c.statusValue)
        const effective = values.length > 0 ? values : this.plugin.settings.defaultStatuses
        return columnsFromValues(effective, noteType, true)
    }

    /** A lane's column set (its type's own on mixed boards), else the board's. */
    private laneColumns(laneId: string | undefined): ReadonlyArray<ColumnDef> {
        if (laneId !== undefined) {
            const cols = this.columnsByLane.get(laneId)
            if (cols) return cols
        }
        return this.columns
    }

    /**
     * The column set that applies to one card: its own recognized type's
     * vocabulary (any view mode), unless a per-view `statuses` override forces
     * the shared set; untyped cards use the board set.
     */
    private cardColumns(card: KanbanCard): ReadonlyArray<ColumnDef> {
        if (readStringArray(this.viewConfig.get('statuses')).length > 0) return this.columns
        const type = this.noteTypeByPath.get(card.key)
        if (type) {
            const cols = this.columnsForType(type.id)
            if (cols && cols.length > 0) return cols
        }
        return this.columns
    }

    /**
     * The status property for one card: the per-view override wins for every
     * card (existing semantics), else the card's own recognized type's status
     * property, else the board-wide resolved property. Every status read and
     * write for the card goes through this.
     */
    private statusPropertyForFile(file: TFile): string | null {
        const type = this.noteTypeByPath.get(file.path)
        return resolveWriteStatusProperty({
            viewOverride: basesPropToName(this.viewConfig.get('statusProperty')),
            typeProperty: type ? findNoteType(this.plugin, type.id)?.statusProperty : null,
            isDefaultType: type?.id === DEFAULT_NOTE_TYPE_ID,
            boardProperty: this.statusProperty
        })
    }

    private statusPropertyFor(card: KanbanCard): string | null {
        return this.statusPropertyForFile(card.file)
    }

    /**
     * Shared column set for a bulk selection: only when every selected card
     * resolves to the same note type (or all untyped). `null` = mixed types,
     * so bulk set-status is unavailable (vocabularies differ).
     */
    private columnsForSelection(cards: KanbanCard[]): ReadonlyArray<ColumnDef> | null {
        const first = cards[0]
        if (!first) return null
        const ids = new Set(cards.map((c) => this.noteTypeByPath.get(c.key)?.id ?? ''))
        if (ids.size > 1) return null
        return this.cardColumns(first)
    }

    private showEmptyColumns(): boolean {
        const value = this.viewConfig.get('showEmptyColumns')
        return value === undefined ? true : value === true
    }

    private unmappedPosition(): UnmappedPosition {
        return this.viewConfig.get('unmappedPosition') === 'last' ? 'last' : 'first'
    }

    /** The per-view in-column sort mode (issue #17); `order` = manual (default). */
    private cardSortMode(): TabSortMode {
        return readSortMode(this.viewConfig.get('cardSort'))
    }

    private cardSortDirection(): SortDirection {
        return this.viewConfig.get('cardSortDirection') === 'desc' ? 'desc' : 'asc'
    }

    /**
     * In-column comparator for {@link buildBoard} (issue #17). Returns `undefined`
     * for manual order so the board keeps its default `manual_order` sort; for a
     * name/property sort it reuses the pure `compareTabCards`, caching each card's
     * sort key so the property read happens once per card, not per comparison.
     */
    private cardComparator(): ((a: KanbanCard, b: KanbanCard) => number) | undefined {
        const mode = this.cardSortMode()
        if (mode === 'order') return undefined
        const direction = this.cardSortDirection()
        const sortRef =
            mode === 'property' ? parsePropertyRef(this.viewConfig.get('cardSortProperty')) : null
        const cache = new Map<string, TabSortKey>()
        const keyOf = (card: KanbanCard): TabSortKey => {
            const cached = cache.get(card.key)
            if (cached) return cached
            const sortValue = sortRef ? this.readScalarProperty(card, sortRef) : null
            const key: TabSortKey = {
                title: card.display.title,
                order: card.order,
                sortValue,
                searchText: ''
            }
            cache.set(card.key, key)
            return key
        }
        return (a, b) => compareTabCards(keyOf(a), keyOf(b), mode, direction)
    }

    /**
     * Read a property as a sortable/groupable scalar (issue #50). A `note`
     * property comes from frontmatter (writeable); a `computed` column
     * (`formula.*`/`file.*`) is read from the card's Bases entry via `getValue`
     * and is read-only.
     */
    private readScalarProperty(card: KanbanCard, ref: PropertyRef): number | string | null {
        if (ref.kind === 'note') {
            return coerceSortValue(getFrontmatterValue(this.app, card.file, ref.name))
        }
        return unwrapValue(this.entriesByPath.get(card.key)?.getValue(ref.id) ?? null)
    }

    /** The per-view column aggregate function (issue #23). */
    private columnAggregateKind(): AggregateKind {
        return readAggregateKind(this.viewConfig.get('columnAggregate'))
    }

    /**
     * A card's contribution to the column aggregate (issue #23).
     *
     * When the picked property IS this card's own estimate property, the value
     * goes through {@link readEstimate} and comes back in **days** — otherwise a
     * board mixing a days-based type with a minutes-based one (tasknotes-style
     * `time_estimate`) would sum 3 days and 90 minutes into "93". Any other
     * property is a plain number, and non-numeric values drop out.
     */
    private aggregateValueFor(
        card: KanbanCard,
        ref: PropertyRef
    ): { value: number | null; isEstimate: boolean } {
        if (ref.kind === 'note') {
            const estimate = this.estimateConfigFor(card)
            if (estimate && estimate.property.toLowerCase() === ref.name.toLowerCase()) {
                const resolved = readEstimate(
                    getFrontmatterValue(this.app, card.file, ref.name),
                    estimate.unit,
                    this.plugin.settings.minutesPerDay
                )
                return { value: resolved?.days ?? null, isEstimate: true }
            }
        }
        return { value: toAggregateNumber(this.readScalarProperty(card, ref)), isEstimate: false }
    }

    /** Map key for a column's aggregate — lane + column, since lanes differ. */
    private static aggregateKey(laneId: string, columnId: string): string {
        return `${laneId} ${columnId}`
    }

    /**
     * Compute every column's aggregate label (issue #23). Returns an empty map
     * when the option is off or no property is picked, which is also what makes
     * the renderer drop the badge.
     */
    private computeColumnAggregates(board: Board<KanbanCard>): Map<string, string> {
        const labels = new Map<string, string>()
        const kind = this.columnAggregateKind()
        if (kind === 'none') return labels
        const ref = parsePropertyRef(this.viewConfig.get('columnAggregateProperty'))
        if (!ref) return labels

        for (const lane of board.lanes) {
            for (const { column, cards } of lane.columns) {
                const values: (number | null)[] = []
                let anyEstimate = false
                for (const card of cards) {
                    const { value, isEstimate } = this.aggregateValueFor(card, ref)
                    if (isEstimate) anyEstimate = true
                    values.push(value)
                }
                // Estimate values are days — render them through the shared
                // duration grammar ("1d 2h") rather than as decimal days.
                const label = formatAggregateLabel(
                    kind,
                    computeAggregate(values, kind),
                    anyEstimate
                        ? (days): string => formatDuration(days, this.plugin.settings.minutesPerDay)
                        : undefined
                )
                if (label !== null)
                    labels.set(KanbanActionPlannerView.aggregateKey(lane.lane.id, column.id), label)
            }
        }
        return labels
    }

    /**
     * The per-view card-title source (issue #4): a validated Bases property id
     * (`note.*` / `formula.*` / `file.*`), or null → the note name.
     */
    private titlePropertyId(): BasesPropertyId | null {
        const ref = parsePropertyRef(this.viewConfig.get('titleProperty'))
        if (!ref) return null
        return ref.kind === 'note' ? (`note.${ref.name}` as BasesPropertyId) : ref.id
    }

    /**
     * A per-view property option holding a Bases property id (`coverProperty`,
     * `cardColorProperty`, `accentProperty`): the validated id, or null → the feature is off
     * (the default).
     */
    private propertyIdOption(key: string): BasesPropertyId | null {
        const ref = parsePropertyRef(this.viewConfig.get(key))
        if (!ref) return null
        return ref.kind === 'note' ? (`note.${ref.name}` as BasesPropertyId) : ref.id
    }

    /**
     * The date the countdown badge counts down to (issue #68): the deadline by
     * default, or the scheduled date for boards that triage by when work lands.
     * Only the badge follows this — the overdue/due-today card emphasis stays on
     * the deadline.
     */
    private countdownDateProperty(path: string): string {
        const dates = this.datePropertiesForPath(path)
        return this.viewConfig.get('countdownSource') === 'scheduled' ? dates.start : dates.due
    }

    /**
     * Build a card's display from the current config + settings (issue #50/#62).
     * Extracted so a lightweight presentational refresh ({@link refreshCardDisplay})
     * can recompute just the display without re-deriving the whole card.
     */
    private cardDisplayFor(
        file: TFile,
        /** Just-written values by lowercase property name (finding 4.3). */
        overrides?: ReadonlyMap<string, string | null>
    ): CardDisplay {
        return buildCardDisplay(
            this.app,
            file,
            this.entriesByPath.get(file.path),
            this.config,
            this.titlePropertyId(),
            this.datePropertiesForPath(file.path).due,
            startOfDay(new Date()),
            {
                show: this.viewConfig.get('showDueCountdown') === true,
                soonDays: this.plugin.settings.dueSoonThresholdDays,
                placement: this.plugin.settings.dueCountdownStyle,
                property: this.countdownDateProperty(file.path)
            },
            (id) => this.allowedValuesForCardField(file, id),
            overrides,
            this.titleAffixesByPath.get(file.path) ?? NO_TITLE_AFFIXES,
            {
                cover: this.propertyIdOption('coverProperty'),
                color: this.propertyIdOption('cardColorProperty'),
                accent: this.propertyIdOption('accentProperty')
            }
        )
    }

    private toCard(file: TFile): KanbanCard {
        // The card's own type's status property (mixed boards) — per-view
        // override and board default fall out of statusPropertyForFile.
        const statusProperty = this.statusPropertyForFile(file)
        const statusValue = this.settledValue(
            this.pendingStatusWrites,
            file,
            this.cachedStatus(file, statusProperty),
            'status',
            statusProperty === null ? null : () => this.statusOnDisk(file, statusProperty)
        )
        const order = this.settledValue(
            this.pendingOrderWrites,
            file,
            coerceOrder(getFrontmatterValue(this.app, file, this.orderProperty)),
            'order',
            () => this.orderOnDisk(file)
        )
        const display = this.cardDisplayFor(file)
        const laneValue =
            this.laneGrouping.kind === 'none' ? null : (this.laneValueByPath.get(file.path) ?? null)
        const relationships = toCardRelationships(this.relationshipsByPath.get(file.path))
        const defer = parseFrontmatterDate(
            getFrontmatterValue(this.app, file, this.datePropertiesForPath(file.path).defer)
        )
        return {
            key: file.path,
            file,
            title: file.basename,
            statusValue,
            order,
            laneValue,
            display,
            relationships,
            contexts: this.contextsForFile(file),
            deferred: isDeferred(defer, startOfDay(new Date()))
        }
    }

    /** A note's status exactly as the metadata cache currently holds it. */
    private cachedStatus(file: TFile, statusProperty: string | null): string | null {
        if (statusProperty === null) return null
        return normalizeStatusValue(getFrontmatterValue(this.app, file, statusProperty))
    }

    /**
     * The value to render for a note's status or order: the cached one, unless
     * a move's write is still in flight and the cache has not caught up yet —
     * see {@link resolvePendingWrite}. A settled write is forgotten here, so
     * the override lives exactly as long as the staleness it covers. When lag
     * no longer explains the cache, the file decides
     * ({@link confirmPendingWrite}).
     */
    private settledValue<T extends PendingValue>(
        pendingWrites: Map<string, PendingWrite<T>>,
        file: TFile,
        cached: T,
        what: string,
        readDisk: (() => Promise<T>) | null
    ): T {
        const pending = pendingWrites.get(file.path)
        if (!pending) return cached
        const resolved = resolvePendingWrite(pending, cached, window.performance.now())
        pending.observed = resolved.observed
        if (resolved.settled) pendingWrites.delete(file.path)
        else if (resolved.confirmOnDisk && readDisk) {
            void this.confirmPendingWrite(pendingWrites, file, pending, what, readDisk)
        }
        return resolved.value
    }

    /**
     * Read a pending write's property from the FILE when the cache shows
     * nothing or the old value and lag no longer explains it. Disk holding the
     * written value means the cache is just slow (a write burst delays
     * re-parses by tens of seconds): keep showing it and re-arm the deadline.
     * Anything else means another writer changed the note after the move (an
     * editor undo, a sync, another plugin) or the write never landed: stop
     * masking and rebuild, rather than keep the card where disk says it is not
     * and let it jump at some unrelated later rebuild. Not re-applied: unlike
     * the clobber {@link verifyStatusWrite} repairs, a later change may be
     * deliberate.
     */
    private async confirmPendingWrite<T extends PendingValue>(
        pendingWrites: Map<string, PendingWrite<T>>,
        file: TFile,
        pending: PendingWrite<T>,
        what: string,
        readDisk: () => Promise<T>
    ): Promise<void> {
        if (this.diskChecks.has(pending)) return
        this.diskChecks.add(pending)
        let onDisk: T
        try {
            onDisk = await readDisk()
        } catch (error) {
            log(`Could not check a card's ${what} on disk.`, 'warn', error)
            return
        } finally {
            this.diskChecks.delete(pending)
        }
        if (pendingWrites.get(file.path) !== pending) return
        if (onDisk === pending.value) {
            const now = window.performance.now()
            if (now >= pending.until) pending.until = now + PENDING_WRITE_TIMEOUT_MS
            return
        }
        pendingWrites.delete(file.path)
        log(
            onDisk === pending.previous
                ? `The ${what} written to "${file.path}" was reverted by another write; showing the value on disk.`
                : `The ${what} of "${file.path}" changed on disk after the card move; showing the value on disk.`,
            'warn',
            { path: file.path, written: pending.value, previous: pending.previous, onDisk }
        )
        this.debouncedRebuild()
    }

    /** A note's GTD contexts (original casing, note order), or `[]` when unset. */
    private contextsForFile(file: TFile): string[] {
        return stringifyForSearch(getFrontmatterValue(this.app, file, this.contextsProperty()))
            .map((v) => v.trim())
            .filter((v) => v.length > 0)
    }

    private collectPropertyNames(files: TFile[]): string[] {
        const names = new Set<string>()
        for (const file of files) {
            const fm = this.app.metadataCache.getFileCache(file)?.frontmatter
            if (fm) for (const key of Object.keys(fm)) names.add(key)
        }
        return Array.from(names)
    }

    // ── Actions ───────────────────────────────────────────────

    private openCard(card: KanbanCard, newTab: boolean): void {
        void this.app.workspace.getLeaf(newTab ? 'tab' : false).openFile(card.file)
    }

    /**
     * Open the plugin settings (Note types). Note-type config — colors, cards,
     * relationships, archiving — lives centrally there, not per board, so the
     * board's gear just jumps to it.
     */
    private openSettings(): void {
        const setting = (this.app as unknown as { setting?: ObsidianSettings }).setting
        setting?.open()
        setting?.openTabById(this.plugin.manifest.id)
    }

    private async handleDrop(cardKey: string, target: DropTarget): Promise<void> {
        const card = this.cardsByKey.get(cardKey)
        if (!card) return

        // Cross-lane drag: reassign the grouping value to the target lane (for
        // property grouping) before applying the in-column move. Note-type lanes
        // cannot be safely reassigned, so a cross-lane drop there is ignored.
        // The lane write is STARTED, not awaited, before applyMove: the move
        // renders the card in its target lane and column synchronously, and
        // both writes run in the background (serialized per file).
        let laneWrite: Promise<void> | null = null
        if (this.board.isMultiLane && target.laneId !== this.laneIdOf(card)) {
            laneWrite = this.startLaneChange(card, target.laneId)
            if (!laneWrite) {
                // The drag refuses these lanes up front; reached only by a
                // drop that slipped past it (e.g. a re-render mid-drag).
                const reason = laneChangeBlockedReason(this.laneGrouping)
                if (reason) new Notice(reason)
                return
            }
        }

        // Resolve the dropped column's status from the TARGET LANE's own set
        // (per-type vocabularies on mixed boards). Cross-lane drops were
        // rejected above for note-type lanes, so this is the card's own type.
        const newStatus =
            target.columnId === UNMAPPED_COLUMN_ID
                ? null
                : (this.columnStatusValue(target.columnId, target.laneId) ?? card.statusValue)
        const move = this.applyMove(card, newStatus, target.laneId, target.columnId, target.index)
        await Promise.all([laneWrite, move])
    }

    /**
     * Whether a dragged card may land in the given lane: always its own lane,
     * another one only when the lane grouping can be written. Drives the drag
     * feedback (no insertion line, not-allowed cursor) so a drop that would
     * be ignored never looks possible.
     */
    private canDropInLane(cardKey: string, laneId: string): boolean {
        if (!this.board.isMultiLane) return true
        const card = this.cardsByKey.get(cardKey)
        if (!card || laneId === this.laneIdOf(card)) return true
        return laneChangeBlockedReason(this.laneGrouping) === null
    }

    /**
     * Reassign a card's swimlane by writing the grouping property to the target
     * lane's value (or clearing it for the Ungrouped lane). The model changes
     * synchronously; the returned promise is the background write. Returns null
     * when the change can't be applied (note-type / computed grouping), so the
     * caller aborts the whole move.
     */
    private startLaneChange(cardRef: KanbanCard, targetLaneId: string): Promise<void> | null {
        const card = this.liveCard(cardRef)
        if (this.laneGrouping.kind !== 'property') {
            log('Cross-lane drag is only supported for property swimlanes; ignoring.', 'warn')
            return null
        }
        // A `formula.*`/`file.*` grouping is read-only — there's no property to
        // write — so cross-lane drag is ignored, like note-type lanes (#50).
        const ref = parsePropertyRef(this.laneGrouping.property)
        if (!ref || ref.kind !== 'note') {
            log('Cross-lane drag is not supported for computed swimlanes; ignoring.', 'warn')
            return null
        }
        const property = ref.name
        // Optimistic model mutation (issue #105, finding 4.1): update the
        // card's in-memory lane value BEFORE the write, so the immediate
        // render applyMove performs draws the card in the TARGET lane (no
        // snap-back to the source lane while the write round-trips). The
        // value gets the same normalization computeLaneValues applies on the
        // echo, so the re-derived state is identical and the echo is absorbed
        // by the render-signature gate. The pending write keeps it there
        // until the cache catches up (see resolvePendingWrite): a lagging
        // cache would otherwise pull the card back at the next rebuild.
        const laneValue = laneValueForLaneId(targetLaneId, UNGROUPED_LANE_ID)
        const previousLaneValue = card.laneValue
        const previousMapped = this.laneValueByPath.get(card.key) ?? null
        const pending: PendingWrite = {
            value: laneValue,
            previous: normalizeLaneValue(getFrontmatterValue(this.app, card.file, property)),
            until: window.performance.now() + PENDING_WRITE_TIMEOUT_MS,
            activeWrites: 1,
            // Not re-verified like a status: armed for the disk check at once.
            verified: true,
            observed: false
        }
        this.pendingLaneWrites.set(card.key, pending)
        card.laneValue = laneValue
        this.laneValueByPath.set(card.key, laneValue)
        // Returned unawaited (the caller renders first); never rejects.
        return (
            this.withRebuildsSuppressed(async () => {
                if (targetLaneId === UNGROUPED_LANE_ID) {
                    await deleteProperty(this.app, card.file, property)
                } else {
                    await setLaneProperty(this.app, card.file, property, targetLaneId)
                }
            })
                .catch((error: unknown) => {
                    if (this.pendingLaneWrites.get(card.key) === pending) {
                        this.pendingLaneWrites.delete(card.key)
                    }
                    // A failed write fires no echo, and laneValueByPath is only
                    // re-derived in resolveAndRebuild — without this revert the card
                    // would render in a lane the disk does not hold indefinitely
                    // (issue #105 review). The status/order part of the move stands.
                    card.laneValue = previousLaneValue
                    this.laneValueByPath.set(card.key, previousMapped)
                    this.applyFilterAndRender()
                    log(
                        'Cross-lane write failed; reverted the optimistic lane change.',
                        'error',
                        error
                    )
                    new Notice('Failed to move the card to the target lane.')
                })
                // The mask's deadline runs from the end of the write.
                .finally(() => this.endWrite(pending))
        )
    }

    /**
     * Resolve the LIVE card object for a (possibly stale) card reference.
     * Reused DOM nodes keep handlers that close over the card from the render
     * that created them, and every rebuild recreates `allCards` — so after
     * any rebuild a captured card can be a ghost whose mutation the next
     * render would never see (issue #105 review). Every optimistic mutation
     * path must resolve through this first.
     */
    private liveCard(card: KanbanCard): KanbanCard {
        return (
            this.cardsByKey.get(card.key) ?? this.allCards.find((c) => c.key === card.key) ?? card
        )
    }

    /** The lane id a card currently sits in (`''` for single-lane boards). */
    private laneIdOf(card: KanbanCard): string {
        if (!this.board.isMultiLane) return ''
        const value = card.laneValue
        return value === null || value === undefined || value === '' ? UNGROUPED_LANE_ID : value
    }

    private columnStatusValue(columnId: string, laneId?: string): string | null {
        return this.laneColumns(laneId).find((c) => c.id === columnId)?.statusValue ?? null
    }

    /**
     * Persist a move: set the status (when changed) and the manual order. Order
     * uses a single midpoint write when possible, else rewrites the smallest run
     * of cards around the drop point (never the whole column; see planInsertion).
     */
    private async applyMove(
        cardRef: KanbanCard,
        newStatus: string | null,
        destLaneId: string,
        destColumnId: string,
        index: number
    ): Promise<boolean> {
        const card = this.liveCard(cardRef)
        // The card's own note type is authoritative for every status write:
        // the value comes from the card's lane/type column set (callers), the
        // property from its own type.
        const statusProperty = this.statusPropertyFor(card)
        const statusChanged = statusProperty !== null && newStatus !== card.statusValue

        // Status-triggered archiving is terminal — the note leaves the board and its
        // file moves — so it stays on the write-then-rebuild path (the archived note
        // must also carry the new status). No optimistic shortcut here.
        if (statusChanged && this.willAutoArchive(card, newStatus) && statusProperty) {
            const previousStatus = card.statusValue
            // Suppressed like the optimistic branch: a multi-action rule can
            // widen the write sequence arbitrarily, and the non-resetting
            // debouncer would otherwise render a torn mid-sequence state.
            await this.withRebuildsSuppressed(async () => {
                if (newStatus === null) await deleteProperty(this.app, card.file, statusProperty)
                else await setStatusProperty(this.app, card.file, statusProperty, newStatus)
                // Automations run on the note BEFORE it moves to the archive,
                // so property/tag actions land on the archived note too. The
                // archive owns the final location — rule moves are skipped.
                await this.runStatusAutomations(card, previousStatus, newStatus, {
                    skipMoveActions: true
                })
                await this.maybeAutoArchive(card, newStatus)
            })
            return true
        }

        // Manual order is only written under the default (manual) sort; a
        // name/property sort owns the in-column order (issue #17).
        const manualOrder = this.cardSortMode() === 'order'

        // Plan the order writes from the CURRENT board (before any mutation), then
        // apply status + order to the in-memory model and re-render immediately, so
        // the card lands in its new column/position at once — no snap-back while the
        // file write round-trips (issue #64). The frontmatter writes follow; the
        // rebuild they trigger re-derives the same state, so the reconciler no-ops.
        const orderWrites: Array<{
            file: TFile
            order: number
            pending: PendingWrite<number | null>
        }> = []
        if (manualOrder) {
            // A newer move in the column supersedes its background repair
            // (rescheduled from the new state once this move's writes end).
            this.plugin.orderNormalizer.cancel(this.normalizerKey(destLaneId, destColumnId))
            const destCards = this.columnCards(destLaneId, destColumnId).filter(
                (c) => c.key !== card.key
            )
            const clamped = Math.max(0, Math.min(index, destCards.length))
            const plan = planInsertion(
                destCards.map((c) => c.order),
                clamped
            )
            const arrangement = [...destCards.slice(0, clamped), card, ...destCards.slice(clamped)]
            const planned =
                plan.kind === 'single'
                    ? [{ card, order: plan.order }]
                    : plan.orders.map((order, k) => ({ card: arrangement[plan.start + k], order }))
            for (const { card: c, order } of planned) {
                if (!c || c.order === order) continue
                orderWrites.push({ file: c.file, order, pending: this.beginOrderWrite(c, order) })
            }
        }

        const previousStatus = card.statusValue
        if (statusChanged) {
            card.statusValue = newStatus
            // Outrank the metadata cache until it reports the write (issue #64
            // follow-up): the optimistic model below is recreated by every
            // rebuild from the cache, so a rebuild landing before Obsidian
            // re-parses the note would snap the card back to its old column.
            // `previous` is read from the cache, not from the model, so a
            // second move of the same card records the value it must mask.
            // When the cache is momentarily empty (a preceding write to this
            // note is still being re-parsed), the model's value is the best
            // knowledge of what the cache will come back with — recording
            // null there would let that stale echo un-mask the move.
            // `activeWrites` holds the mask (no deadline, no revert reading)
            // until this move's whole write sequence below has finished.
            this.pendingStatusWrites.set(card.key, {
                value: newStatus,
                previous: this.cachedStatus(card.file, statusProperty) ?? previousStatus,
                until: window.performance.now() + PENDING_WRITE_TIMEOUT_MS,
                activeWrites: 1,
                verified: false,
                observed: false
            })
        }
        const pendingWrite = this.pendingStatusWrites.get(card.key)
        // Only THIS move's pending write is held by its sequence (a move that
        // keeps the status can still see an earlier move's pending write).
        const ownPendingWrite = statusChanged ? pendingWrite : undefined
        this.applyFilterAndRender()

        // Persist. Each write triggers onDataUpdated → a debounced rebuild that
        // re-derives this exact state, so there is no visual change (issue #64).
        // The whole sequence runs with data rebuilds suppressed: a windowed
        // renumber writes several files, and the non-resetting 250ms debouncer would
        // otherwise fire mid-sequence and re-derive a PARTIAL on-disk state,
        // visibly reverting the optimistic render (issue #105 review).
        try {
            await this.withRebuildsSuppressed(async () => {
                if (statusChanged && statusProperty) {
                    if (newStatus === null)
                        await deleteProperty(this.app, card.file, statusProperty)
                    else await setStatusProperty(this.app, card.file, statusProperty, newStatus)
                    // Verify relative to the status write itself, not to the
                    // end of the sequence: order writes and automations run
                    // one by one after it and would push the check by seconds.
                    if (ownPendingWrite) {
                        this.scheduleStatusWriteVerification(card, statusProperty, ownPendingWrite)
                    }
                }
                for (const write of orderWrites) {
                    await setProperty(this.app, write.file, this.orderProperty, write.order)
                }
                if (statusChanged) {
                    const written = await this.runStatusAutomations(card, previousStatus, newStatus)
                    await this.stampDeferredDoneDate(card, newStatus, written)
                }
            })
            return true
        } catch (error) {
            // A failed write leaves disk behind the optimistic model, and no
            // echo will correct it — re-derive everything from the metadata
            // cache so the board shows what actually landed. Drop the pending
            // write first, or it would mask the very state being re-derived.
            this.pendingStatusWrites.delete(card.key)
            for (const write of orderWrites) {
                if (this.pendingOrderWrites.get(write.file.path) === write.pending) {
                    this.pendingOrderWrites.delete(write.file.path)
                }
            }
            log('Card move write failed; re-deriving the board state.', 'error', error)
            new Notice('Failed to save the card move.')
            void this.resolveAndRebuild()
            return false
        } finally {
            // Release the mask's hold and measure its deadline from the end
            // of the sequence, so a long sequence cannot outlive its mask.
            for (const pending of [ownPendingWrite, ...orderWrites.map((w) => w.pending)]) {
                if (pending) this.endWrite(pending)
            }
            // Tidy the destination column in the background when the drop
            // left (or found) ties, unset or too-close orders there.
            if (manualOrder) this.scheduleColumnRepair(destLaneId, destColumnId)
        }
    }

    /**
     * Record an order write in the shared pending-order mask and the model
     * (masked until the cache reports it; see {@link resolvePendingWrite}).
     * Held until {@link endWrite}. No disk verification for orders, so it is
     * armed (`verified`) from the start.
     */
    private beginOrderWrite(card: KanbanCard, order: number): PendingWrite<number | null> {
        const pending: PendingWrite<number | null> = {
            value: order,
            previous:
                coerceOrder(getFrontmatterValue(this.app, card.file, this.orderProperty)) ??
                card.order,
            until: window.performance.now() + PENDING_WRITE_TIMEOUT_MS,
            activeWrites: 1,
            verified: true,
            observed: false
        }
        this.pendingOrderWrites.set(card.key, pending)
        card.order = order
        return pending
    }

    /** Release a write sequence's hold on a pending write; its deadline runs from now. */
    private endWrite(pending: PendingWrite<PendingValue>): void {
        pending.activeWrites--
        pending.until = window.performance.now() + PENDING_WRITE_TIMEOUT_MS
    }

    // ── Background order normalization ────────────────────────

    /** A card's order as last written by the plugin (any view), else as derived. */
    private effectiveOrder(card: KanbanCard): number | null {
        const pending = this.pendingOrderWrites.get(card.key)
        return pending ? pending.value : card.order
    }

    /** The normalizer job key of one column of this view. */
    private normalizerKey(laneId: string, columnId: string): string {
        return `${this.normalizerId}\u0000${laneId}\u0000${columnId}`
    }

    /**
     * Every column of the board over ALL its cards (the text filter and embed
     * restrictions ignored), in manual-order display order. The normalizer
     * works on these: re-spacing only the visible subset of a column would
     * interleave it wrongly with the hidden cards.
     */
    private orderCells(): Array<{ laneId: string; columnId: string; cards: KanbanCard[] }> {
        const board = buildBoard(this.allCards, this.columns, {
            grouped: this.laneGrouping.kind !== 'none',
            unmappedPosition: this.unmappedPosition(),
            columnsForLane: this.perLaneColumnsActive()
                ? (laneId) => this.laneColumns(laneId)
                : undefined
        })
        return board.lanes.flatMap((lane) =>
            lane.columns.map((column) => ({
                laneId: lane.lane.id,
                columnId: column.column.id,
                cards: column.cards
            }))
        )
    }

    /** Whether order may be written: a live view on the manual sort, automatic repairs enabled. */
    private canNormalizeOrder(onDemand: boolean): boolean {
        return (
            this.alive &&
            this.cardSortMode() === 'order' &&
            (onDemand || this.plugin.settings.autoNormalizeOrder)
        )
    }

    /** Queue a background repair of each given column that needs one (deduplicated). */
    private scheduleNormalization(
        cells: ReadonlyArray<{ laneId: string; columnId: string; cards: KanbanCard[] }>
    ): void {
        const queue = this.plugin.orderNormalizer
        for (const { laneId, columnId, cards } of cells) {
            const key = this.normalizerKey(laneId, columnId)
            if (queue.has(key)) continue
            if (!columnNeedsNormalization(cards.map((c) => this.effectiveOrder(c)))) continue
            queue.schedule(key, this, () => this.normalizeStep(laneId, columnId, false))
        }
    }

    /**
     * Board load / rebuild: give every card without a manual order one, in
     * the background. Writes land in the pending-order mask, so the rebuilds
     * they trigger find nothing left to do (no write loop).
     */
    private scheduleMissingOrderRepair(): void {
        if (!this.canNormalizeOrder(false)) return
        if (!this.allCards.some((c) => this.effectiveOrder(c) === null)) return
        this.scheduleNormalization(
            this.orderCells().filter((cell) =>
                cell.cards.some((c) => this.effectiveOrder(c) === null)
            )
        )
    }

    /** After a drop: repair the destination column in the background if it needs it. */
    private scheduleColumnRepair(laneId: string, columnId: string): void {
        if (!this.canNormalizeOrder(false)) return
        this.scheduleNormalization(
            this.orderCells().filter((c) => c.laneId === laneId && c.columnId === columnId)
        )
    }

    /**
     * One normalizer step for a column: re-plan from the CURRENT state (a
     * move, a rebuild or another view may have changed it) and write the
     * first planned order, masked like a move's. Never touches a note outside
     * the board's card set; stops when the view unloads, the sort is no longer
     * manual, or automatic repairs were switched off.
     */
    private async normalizeStep(
        laneId: string,
        columnId: string,
        onDemand: boolean
    ): Promise<NormalizeStepResult> {
        if (!this.canNormalizeOrder(onDemand)) return 'stop'
        const cell = this.orderCells().find((c) => c.laneId === laneId && c.columnId === columnId)
        if (!cell) return 'idle'
        const next = planColumnNormalization(cell.cards.map((c) => this.effectiveOrder(c)))[0]
        if (!next) return 'idle'
        const card = cell.cards[next.index]
        if (!card || !this.fileStillExists(card.file)) return 'stop'
        const pending = this.beginOrderWrite(card, next.order)
        try {
            await setProperty(this.app, card.file, this.orderProperty, next.order)
        } catch (error) {
            if (this.pendingOrderWrites.get(card.key) === pending) {
                this.pendingOrderWrites.delete(card.key)
            }
            log(`Normalizing the card order failed on "${card.key}".`, 'warn', error)
            return 'stop'
        } finally {
            this.endWrite(pending)
        }
        return 'wrote'
    }

    /**
     * "Normalize card order on this board" command: repair every column's
     * manual order now (even with automatic repairs off), in the background,
     * then summarize in a Notice.
     */
    normalizeCardOrder(): void {
        if (this.cardSortMode() !== 'order') {
            new Notice('This board sorts cards by name or a property, so it has no manual order.')
            return
        }
        const cells = this.orderCells().filter((cell) =>
            columnNeedsNormalization(cell.cards.map((c) => this.effectiveOrder(c)))
        )
        if (cells.length === 0) {
            new Notice('Card order is already tidy on this board.')
            return
        }
        const columns = cells.length
        new Notice(
            `Normalizing card order in ${String(columns)} column${columns === 1 ? '' : 's'} in the background…`
        )
        let remaining = columns
        let writes = 0
        let stopped = false
        const queue = this.plugin.orderNormalizer
        for (const { laneId, columnId } of cells) {
            const key = this.normalizerKey(laneId, columnId)
            queue.cancel(key)
            queue.schedule(
                key,
                this,
                () => this.normalizeStep(laneId, columnId, true),
                (outcome) => {
                    writes += outcome.writes
                    stopped ||= outcome.cancelled
                    if (--remaining > 0) return
                    const notes = `${String(writes)} note${writes === 1 ? '' : 's'} updated`
                    new Notice(
                        stopped
                            ? `Card order normalization stopped early: ${notes}.`
                            : `Card order normalized: ${notes}.`
                    )
                }
            )
        }
    }

    /**
     * Verify a move's status write against the note ON DISK after a delay,
     * and re-apply it once when another writer clobbered it. Two
     * `processFrontMatter` calls that overlap on one note lose the earlier
     * one (each reads, edits, writes back); the plugin's own writes are
     * serialized per file, but another plugin's write (a timestamp on
     * modify, a linter) can still straddle the move — observed live: the
     * card landed, then the note came back with its old status. The delay
     * lets that writer finish so the re-apply lands on top of its result.
     * Scheduled from the status write itself, so it can run while the move's
     * order writes and automations are still in flight (they never touch the
     * status, so they cannot make it fail). A passed check arms the
     * revert detection (see {@link resolvePendingWrite}).
     * Skipped when a newer move superseded this one (its own verification
     * covers it) or the pending write was already discarded.
     */
    private scheduleStatusWriteVerification(
        card: KanbanCard,
        statusProperty: string,
        pendingWrite: PendingWrite
    ): void {
        window.setTimeout(() => {
            void this.verifyStatusWrite(card, statusProperty, pendingWrite)
        }, STATUS_WRITE_VERIFY_DELAY_MS)
    }

    private async verifyStatusWrite(
        card: KanbanCard,
        statusProperty: string,
        pendingWrite: PendingWrite,
        retried = false
    ): Promise<void> {
        if (this.pendingStatusWrites.get(card.key) !== pendingWrite) return
        if (!this.fileStillExists(card.file)) return
        let onDisk: string | null
        try {
            onDisk = await this.statusOnDisk(card.file, statusProperty)
        } catch (error) {
            log('Could not verify the card move on disk.', 'warn', error)
            return
        }
        if (onDisk === pendingWrite.value) {
            pendingWrite.verified = true
            return
        }
        if (retried) {
            log('Card move was overwritten by another write twice; giving up.', 'error', {
                path: card.key,
                expected: pendingWrite.value,
                onDisk
            })
            new Notice('Another write keeps overriding the card move — check the note.')
            // Show what disk holds rather than mask it until the deadline.
            this.pendingStatusWrites.delete(card.key)
            this.debouncedRebuild()
            return
        }
        log('Card move was overwritten by a concurrent write; re-applying.', 'warn', {
            path: card.key,
            expected: pendingWrite.value,
            onDisk
        })
        // The re-apply reopens the re-parse windows: hold the mask meanwhile.
        pendingWrite.activeWrites++
        try {
            await this.withRebuildsSuppressed(async () => {
                if (pendingWrite.value === null) {
                    await deleteProperty(this.app, card.file, statusProperty)
                } else {
                    await setStatusProperty(this.app, card.file, statusProperty, pendingWrite.value)
                }
            })
        } catch (error) {
            log('Re-applying the card move failed.', 'error', error)
            return
        } finally {
            pendingWrite.activeWrites--
            // Give the mask a fresh deadline: the re-apply reopens the
            // re-parse windows the original deadline may no longer cover.
            pendingWrite.until = window.performance.now() + PENDING_WRITE_TIMEOUT_MS
        }
        window.setTimeout(() => {
            void this.verifyStatusWrite(card, statusProperty, pendingWrite, true)
        }, STATUS_WRITE_VERIFY_DELAY_MS)
    }

    /**
     * The status the note holds ON DISK right now — read from the file, not
     * the metadata cache (which lags every write). Case-insensitive lookup
     * like {@link getFrontmatterValue}.
     */
    private async statusOnDisk(file: TFile, statusProperty: string): Promise<string | null> {
        return normalizeStatusValue(await this.propertyOnDisk(file, statusProperty))
    }

    /** A note's manual order ON DISK (see {@link statusOnDisk}). */
    private async orderOnDisk(file: TFile): Promise<number | null> {
        return coerceOrder(await this.propertyOnDisk(file, this.orderProperty))
    }

    /** A note's swimlane value ON DISK (see {@link statusOnDisk}). */
    private async laneOnDisk(file: TFile, laneProperty: string): Promise<string | null> {
        return normalizeLaneValue(await this.propertyOnDisk(file, laneProperty))
    }

    /** A raw frontmatter value read from the file, not the cache (case-insensitive). */
    private async propertyOnDisk(file: TFile, propertyName: string): Promise<unknown> {
        const content = await this.app.vault.read(file)
        const info = getFrontMatterInfo(content)
        if (!info.exists) return undefined
        const parsed: unknown = parseYaml(info.frontmatter)
        if (typeof parsed !== 'object' || parsed === null) return undefined
        const fm = parsed as Record<string, unknown>
        const key = findKeyCaseInsensitive(fm, propertyName)
        return key === null ? undefined : fm[key]
    }

    // ── Quick capture (issue #46) ─────────────────────────────

    /** Whether the per-column "Add card" affordance is rendered. Default on. */
    private addCardEnabled(): boolean {
        return this.viewConfig.get('showAddCard') !== false
    }

    /**
     * The note type whose creation config drives a column: on note-type
     * swimlanes each lane owns its own type (mixed boards), otherwise the
     * board's resolved type.
     */
    private noteTypeForLane(laneId: string): NoteType {
        if (this.laneGrouping.kind === 'note-type' && laneId !== UNGROUPED_LANE_ID) {
            const byName = this.plugin.settings.noteTypes.find((t) => t.name === laneId)
            if (byName) return byName
        }
        return this.noteType
    }

    /**
     * The Base's filter-implied facts (folder / tags / property equalities) a new
     * note must carry to show up in this view. The query object is a private
     * runtime accessor, so it is fully feature-detected: no query, no facts (the
     * note is still created, and a note that ends up outside the filters is
     * reported rather than silently vanishing).
     */
    private baseFilterFacts(): BaseFilterFacts {
        try {
            const controller = (this as unknown as { queryController?: unknown }).queryController
            const query = (
                controller as { query?: { getSerializable?: () => unknown } } | undefined
            )?.query
            if (typeof query?.getSerializable !== 'function') return emptyFilterFacts()
            const serialized = query.getSerializable() as {
                filters?: unknown
                views?: Array<{ name?: string; filters?: unknown }>
            }
            const viewFilters = serialized.views?.find((v) => v.name === this.config.name)?.filters
            return collectFilterFacts(serialized.filters, viewFilters)
        } catch (error: unknown) {
            log('Could not read the Base filters for quick capture; ignoring them.', 'warn', error)
            return emptyFilterFacts()
        }
    }

    /** Layer the note type's own creation config over the Starter Kit's + the Base's. */
    private resolvedCreationConfig(
        noteType: NoteType,
        facts: BaseFilterFacts
    ): ResolvedCreationConfig {
        const skType = getNoteTypeById(this.app, noteType.id)
        const inherited = skType ? creationDefaults(skType) : emptyInheritedDefaults()
        const fallback = this.app.fileManager.getNewFileParent(this.filePathForNewNote()).path
        return resolveCreationConfig(noteType.creation, inherited, narrowestFolder(facts), fallback)
    }

    /**
     * The source path Obsidian's "new note location" resolution keys off — the
     * .base file itself (the active file for a board), NOT one of the queried
     * notes: under "same folder as current file" an arbitrary card's folder would
     * otherwise decide where captures land.
     */
    private filePathForNewNote(): string {
        return this.app.workspace.getActiveFile()?.path ?? ''
    }

    /**
     * Every tag the new note needs: the type's tag recognition rules + the Base's
     * filter tags. Deliberately NOT the Starter Kit type's full `tags` list (nor
     * its required-property defaults): the Starter Kit makes auto-adding those an
     * explicit opt-in ("adding tags automatically can be unexpected"), and a note
     * type's template already supplies them. Only what the card needs to be
     * recognized and to match the view is written here.
     */
    private creationTags(noteType: NoteType, facts: BaseFilterFacts): string[] {
        const tags = noteType.typeRecognition.mappings
            .filter((m) => m.enabled && m.type === 'tag')
            .map((m) => m.value.trim().replace(/^#+/, ''))
            .filter((value) => value.length > 0)
        for (const tag of facts.tags) if (!tags.includes(tag)) tags.push(tag)
        return tags
    }

    /**
     * Ask for a title, then create the note (issue #46). The properties that make
     * it land in the clicked column are computed HERE and written by the creation
     * service AFTER the template, so a template's own status prompt can never win
     * over the column the user clicked.
     */
    private promptCreateCard(laneId: string, columnId: string): void {
        const noteType = this.noteTypeForLane(laneId)
        const facts = this.baseFilterFacts()
        const config = this.resolvedCreationConfig(noteType, facts)
        // ONE context for the subtitle, the live preview, and the creation itself:
        // `{{uuid}}` (and `{{date}}` across midnight) would otherwise resolve to
        // different values, so the previewed path would not be the created one.
        const ctx = liveExpressionContext()
        const open = (parentLink: ParentLinkPlan): void => {
            new CreateNoteModal(
                this.app,
                `New ${noteType.name === 'Default' ? 'note' : noteType.name}`,
                this.createNoteSubtitle(laneId, columnId, config, ctx, parentLink),
                (title) => this.previewCreatedNote(title, config, ctx),
                (title) => {
                    void this.createCard(
                        title,
                        laneId,
                        columnId,
                        noteType,
                        facts,
                        config,
                        ctx,
                        parentLink
                    )
                }
            ).open()
        }
        // The search box (or the embed's `filter=`) may name a parent: the new
        // card is then linked to it, or the modal says why it can not be.
        // The dialog opens at once; it only waits when the parent's type can be
        // recognized by the Starter Kit alone.
        const term = this.zoomTerm()
        if (term === null) {
            open({ kind: 'none' })
            return
        }
        const resolved =
            term.field === 'parent'
                ? resolveParentNote(this.app, term.title, this.filePathForNewNote())
                : { match: { kind: 'missing' } as const, file: null }
        const plan = (typeId: string | null): ParentLinkPlan =>
            this.planNewCardParentLink(noteType, term, resolved, typeId)
        const typeId = resolved.file ? this.targetTypeIdSync(resolved.file.path) : null
        if (resolved.file === null || typeId !== null || !isStarterKitAvailable(this.app)) {
            open(plan(typeId))
        } else {
            void this.targetTypeId(resolved.file).then((id) => open(plan(id)))
        }
    }

    /**
     * Quick capture on a board with no columns (issue #123): no column supplies
     * the status, so the dialog asks for it (suggesting the type's known values)
     * and offers to save it as the board's first column, through `viewConfig`
     * so an embed never rewrites the shared `.base` (rule 42). Everything else
     * is the column flow: same type, filter facts, template and single write.
     */
    private promptCreateFirstCard(): void {
        const noteType = this.noteType
        const facts = this.baseFilterFacts()
        const config = this.resolvedCreationConfig(noteType, facts)
        const ctx = liveExpressionContext()
        const statusProperty = this.newCardStatusProperty(noteType)
        const suggestions = statusProperty
            ? resolveAllowedValues(this.app, this.plugin, noteType.id, statusProperty)
            : []
        const folder = normalizeCreationFolder(resolvePlaceholders(config.folder, ctx))
        new CreateNoteModal(
            this.app,
            `New ${noteType.name === 'Default' ? 'note' : noteType.name}`,
            `The note is created in ${
                folder.length > 0 ? `“${folder}”` : 'the vault root'
            }. This board has no columns yet: give it a status to start one.`,
            (title) => this.previewCreatedNote(title, config, ctx),
            (title, choice) => {
                if (choice?.addColumn && choice.status !== null) {
                    this.viewConfig.set('statuses', [choice.status])
                }
                void this.createCard(
                    title,
                    UNGROUPED_LANE_ID,
                    '',
                    noteType,
                    facts,
                    config,
                    ctx,
                    { kind: 'none' },
                    choice?.status ?? null
                )
            },
            { suggestions, offerColumn: statusProperty !== null }
        ).open()
    }

    /**
     * What a new card does about the active `parent:` / `ancestor:` search term
     * (rule 72): given the ONE note the term resolved to and its type, pick the
     * property by the NEW card's parent rules. The same
     * plan feeds the modal sentence, the single post-template write and the
     * "does not appear here" notice.
     */
    private planNewCardParentLink(
        noteType: NoteType,
        term: ParentTerm,
        resolved: { match: ParentMatch; file: TFile | null },
        parentTypeId: string | null
    ): ParentLinkPlan {
        return planParentLink({
            term,
            match: resolved.match,
            parentTypeId,
            rules: roleLinkRules(noteType, propertyTypeLookup(this.app)).parent,
            link: resolved.file
                ? formatWikiLink(this.app.metadataCache.fileToLinktext(resolved.file, ''))
                : ''
        })
    }

    /** The modal's subtitle: which column (and lane) the note will land in. */
    private createNoteSubtitle(
        laneId: string,
        columnId: string,
        config: ResolvedCreationConfig,
        ctx: ExpressionContext,
        parentLink: ParentLinkPlan = { kind: 'none' }
    ): string {
        const column = this.laneColumns(laneId).find((c) => c.id === columnId)
        const where = column ? `“${column.label}”` : 'this column'
        const lane =
            this.board.isMultiLane && laneId !== UNGROUPED_LANE_ID && laneId.length > 0
                ? ` in the “${laneId}” swimlane`
                : ''
        const folder = normalizeCreationFolder(resolvePlaceholders(config.folder, ctx))
        const parent = parentLinkSubtitle(parentLink)
        return `The note is created in ${
            folder.length > 0 ? `“${folder}”` : 'the vault root'
        } and lands in ${where}${lane}.${parent.length > 0 ? ` ${parent}` : ''}`
    }

    /** Live preview for the modal: the exact path + template that will be used. */
    private previewCreatedNote(
        title: string,
        config: ResolvedCreationConfig,
        ctx: ExpressionContext
    ): CreateNotePreview {
        const basename = buildNoteBasename(title, config, ctx)
        const folder = normalizeCreationFolder(resolvePlaceholders(config.folder, ctx))
        const path = buildUniquePath(
            folder,
            basename,
            (candidate) => this.app.vault.getAbstractFileByPath(candidate) !== null
        )
        const configured = config.templatePath.trim()
        return {
            path,
            templatePath: configured.length > 0 ? configured : autoTemplatePathFor(this.app, path)
        }
    }

    /**
     * Create the note and reveal it. Rebuilds are suppressed for the whole
     * sequence so the Bases echo of the creation write can't re-derive a partial
     * state mid-flight (same discipline as {@link applyMove}).
     */
    private async createCard(
        title: string,
        laneId: string,
        columnId: string,
        noteType: NoteType,
        facts: BaseFilterFacts,
        config: ResolvedCreationConfig,
        ctx: ExpressionContext,
        parentLink: ParentLinkPlan = { kind: 'none' },
        /** The status typed in the dialog when no column supplies one (issue #123). */
        statusOverride?: string | null
    ): Promise<void> {
        const properties: Record<string, unknown> = { ...facts.properties }
        // The parent link joins the Base's facts (a list property's values, or a
        // single-link property's scalar) and is written in the same single
        // post-template transaction (rule 44), over whatever the template put there.
        const listProperties: Record<string, string[]> = { ...facts.listProperties }
        placeParentLink(properties, listProperties, parentLink)

        // The status the card must end up with, resolved exactly like every other
        // status write (`statusPropertyForFile`): the per-view override wins, then
        // the TARGET TYPE's own property (a mixed board writes each lane's type's
        // property), then the board-wide one. Blank names fall through — an empty
        // configured property must not become a `''` frontmatter key.
        const statusValue =
            statusOverride === undefined ? this.columnStatusValue(columnId, laneId) : statusOverride
        const statusProperty = this.newCardStatusProperty(noteType)
        if (statusValue !== null && statusProperty) properties[statusProperty] = statusValue

        const laneValue = this.laneValueForNewCard(laneId)
        if (laneValue) properties[laneValue.property] = laneValue.value

        // Manual order only: a name/property sort owns the in-column order, and
        // quick capture must never renumber (rewrite) the column's other notes.
        if (this.cardSortMode() === 'order') {
            const order = this.appendOrderFor(laneId, columnId)
            if (order !== null) properties[this.orderProperty] = order
        }

        // Boxed so the assignment inside the closure stays visible to the type
        // narrower (a plain `let` narrows to `never` here).
        // The pending card (issue #223) shows as soon as the empty note exists:
        // opening and templating the note can take seconds.
        const order = properties[this.orderProperty]
        const pendingCard = {
            statusValue: normalizeStatusValue(statusValue),
            order: typeof order === 'number' ? order : null,
            laneValue: laneId === UNGROUPED_LANE_ID || laneId.length === 0 ? null : laneId
        }
        let pendingPath: string | null = null
        const outcome: { value: CreateNoteResult | null } = { value: null }
        await this.withRebuildsSuppressed(async () => {
            outcome.value = await createNote(
                this.app,
                {
                    config,
                    title,
                    properties,
                    tags: this.creationTags(noteType, facts),
                    listProperties,
                    onFileCreated: (file) => {
                        pendingPath = file.path
                        this.addPendingCreation({
                            path: file.path,
                            ...pendingCard,
                            until: Date.now() + PENDING_CREATION_TIMEOUT_MS
                        })
                        this.rebuild()
                    }
                },
                ctx
            )
        })

        const created = outcome.value
        if (pendingPath !== null) this.pendingCreations.delete(pendingPath)
        if (!created || !created.ok) {
            new Notice(
                created?.reason === 'empty-title'
                    ? 'Enter a name for the new note.'
                    : 'Could not create the note.'
            )
            if (pendingPath !== null) this.rebuild()
            return
        }

        // The note is opened by the creation service (BEFORE templating, so
        // `tp.file.cursor()` resolves) — nothing to open here. Revealing the card
        // is only right when the note did NOT open: focusing it would otherwise
        // steal focus from the editor the user was just sent to.
        const file = created.file
        if (!config.openAfterCreate) {
            this.refocusCardKey = file.path
            this.refocusUntil = window.performance.now() + REVEAL_NEW_CARD_TIMEOUT_MS
        }
        // The card may not be able to appear here: a template can move the note out
        // of a filtered folder, and a Base filtered on the very property the columns
        // write (`status == "Todo"` with a Done column) is contradictory by
        // construction. Say so instead of leaving the user hunting for a card that
        // never appears.
        const unmet = this.unmetFilterFacts(file, facts, properties)
        const unlinked = parentLinkUnmet(parentLink)
        if (unlinked !== null) unmet.push(unlinked)
        // Expected here: keep the pending card until the Base returns the note,
        // under its final path (a template may have moved it), with the
        // deadline counted from the end of the write (#223).
        if (unmet.length === 0) {
            this.addPendingCreation({
                path: file.path,
                ...pendingCard,
                until: Date.now() + PENDING_CREATION_TIMEOUT_MS
            })
        }
        if (unmet.length > 0) {
            new Notice(
                `Created “${file.basename}” in “${
                    file.parent?.path ?? '/'
                }”, but this view filters on ${unmet.join(', ')} — the card does not appear here.`,
                8000
            )
        }
        void this.resolveAndRebuild()
    }

    /** The status property a new note of `noteType` is written with (null = none). */
    private writeStatusPropertyFor(noteType: NoteType): string | null {
        return (
            resolveWriteStatusProperty({
                viewOverride: basesPropToName(this.viewConfig.get('statusProperty')),
                typeProperty: noteType.statusProperty,
                isDefaultType: noteType.id === DEFAULT_NOTE_TYPE_ID,
                boardProperty: this.statusProperty
            }) || null
        )
    }

    /**
     * The status property a new card is written with: the write property when
     * one resolves, else the global default. A board with no notes yet has
     * nothing to detect the property from (issues #123, #223), and the first
     * note is what introduces it.
     */
    private newCardStatusProperty(noteType: NoteType): string | null {
        return (
            this.writeStatusPropertyFor(noteType) ??
            (this.plugin.settings.defaultStatusProperty.trim() || null)
        )
    }

    /** Track a created note until the Base returns it, and re-check at its deadline. */
    private addPendingCreation(creation: PendingCreation): void {
        this.pendingCreations.set(creation.path, creation)
        this.schedulePendingCreationCheck()
    }

    /** One timer, at the earliest deadline: an expired creation must leave the board. */
    private schedulePendingCreationCheck(): void {
        if (this.pendingCreationTimer !== null) window.clearTimeout(this.pendingCreationTimer)
        this.pendingCreationTimer = null
        if (this.pendingCreations.size === 0) return
        const next = Math.min(...[...this.pendingCreations.values()].map((c) => c.until))
        this.pendingCreationTimer = window.setTimeout(
            () => {
                this.pendingCreationTimer = null
                if (this.alive) this.rebuild()
            },
            Math.max(0, next - Date.now())
        )
    }

    /**
     * The pending cards of this rebuild (issue #223): every created note the
     * Base does not return yet, as a card in the column, lane and position
     * it was written for. A note the Base now returns is dropped from the
     * pending set (its real card has the same key, so it replaces the pending
     * one in place). One that never arrived is dropped at its deadline with a
     * notice: it was created, but this view's filters leave it out.
     */
    private pendingCards(files: TFile[]): KanbanCard[] {
        if (this.pendingCreations.size === 0) return []
        // Bases does not update a view in a background tab (quick capture
        // opens the new note in front), so the deadline only runs while the
        // board is shown: a note never misses it for lack of a refresh.
        if (!this.rootEl?.isShown()) {
            const until = Date.now() + PENDING_CREATION_TIMEOUT_MS
            for (const [path, creation] of this.pendingCreations) {
                this.pendingCreations.set(path, { ...creation, until })
            }
        }
        const settled = settlePendingCreations(
            [...this.pendingCreations.values()],
            new Set(files.map((f) => f.path)),
            Date.now()
        )
        for (const creation of [...settled.arrived, ...settled.expired]) {
            this.pendingCreations.delete(creation.path)
        }
        for (const creation of settled.expired) this.noticeFilteredOut(creation.path)
        this.schedulePendingCreationCheck()
        const cards: KanbanCard[] = []
        for (const creation of settled.waiting) {
            const file = this.app.vault.getFileByPath(creation.path)
            if (!file) {
                this.pendingCreations.delete(creation.path)
                continue
            }
            cards.push({
                ...this.toCard(file),
                statusValue: creation.statusValue,
                order: creation.order,
                laneValue: creation.laneValue,
                pending: true
            })
        }
        return cards
    }

    /** A created note that never reached this view: say so, with a way to open it. */
    private noticeFilteredOut(path: string): void {
        const file = this.app.vault.getFileByPath(path)
        if (!file) return
        const message = createFragment((frag) => {
            frag.appendText(
                `Created “${file.basename}”, but it has not appeared in this view: its filters may leave it out. `
            )
            const link = frag.createEl('a', { text: 'Open it', href: '#' })
            link.addEventListener('click', (event) => {
                event.preventDefault()
                void this.app.workspace.getLeaf('tab').openFile(file)
            })
        })
        new Notice(message, 10000)
    }

    /** The swimlane property + value a new card needs to land in `laneId`. */
    private laneValueForNewCard(laneId: string): { property: string; value: string } | null {
        if (this.laneGrouping.kind !== 'property') return null
        if (laneId === UNGROUPED_LANE_ID || laneId.length === 0) return null
        const ref = parsePropertyRef(this.laneGrouping.property)
        // Computed swimlanes (`formula.*` / `file.*`) are read-only (rule 26).
        if (!ref || ref.kind !== 'note') return null
        return { property: ref.name, value: laneId }
    }

    /**
     * The manual order placing a new card at the END of its column: one step past
     * the largest existing order. `null` when the column holds cards with NO order
     * — those sort last (rule: unset order goes to the bottom), so any number
     * would place the new card ABOVE them, and fixing that would mean renumbering
     * the column. Quick capture writes exactly one file, so it writes nothing here
     * and the new card joins the unordered group instead.
     */
    private appendOrderFor(laneId: string, columnId: string): number | null {
        const cards = this.columnCards(laneId, columnId)
        if (cards.some((c) => c.order === null)) return null
        const orders = cards.map((c) => c.order).filter((order): order is number => order !== null)
        return orders.length === 0 ? ORDER_STEP : Math.max(...orders) + ORDER_STEP
    }

    /**
     * The view's filter facts the created note does NOT satisfy — a folder a
     * template moved it out of, or a property/tag the card's own column, swimlane
     * or template overwrote. Purely for reporting: the note is never rewritten to
     * force a match (the clicked column stays authoritative).
     */
    private unmetFilterFacts(
        file: TFile,
        facts: BaseFilterFacts,
        written: Record<string, unknown>
    ): string[] {
        const unmet: string[] = []
        for (const folder of facts.folders) {
            if (folder.length === 0) continue
            if (file.path === folder || file.path.startsWith(`${folder}/`)) continue
            unmet.push(`folder “${folder}”`)
        }
        for (const [name, value] of Object.entries(facts.properties)) {
            const key = findKeyCaseInsensitive(written, name)
            if (key === null || written[key] === value) continue
            unmet.push(`${name} = ${JSON.stringify(value)}`)
        }
        return unmet
    }

    private columnCards(laneId: string, columnId: string): KanbanCard[] {
        const lane = this.board.lanes.find((l) => l.lane.id === laneId) ?? this.board.lanes[0]
        return lane?.columns.find((c) => c.column.id === columnId)?.cards ?? []
    }

    private showCardMenu(card: KanbanCard, event: MouseEvent, extend?: (menu: Menu) => void): void {
        // liveCard: the menu displays current status/relationships, and its
        // handlers must mutate the live model, not a pre-rebuild ghost.
        buildCardMenu(this.liveCard(card), this.cardMenuHost, extend).showAtMouseEvent(event)
    }

    /**
     * Keyboard-triggered card menu, anchored just below the card (issue #20).
     * Like the pointer path, a card belonging to a multi-card selection gets
     * the bulk menu instead (issue #130).
     */
    private showCardMenuAt(card: KanbanCard, cardEl: HTMLElement): void {
        if (this.selection?.handleContextMenuAt(card, cardEl)) return
        const rect = cardEl.getBoundingClientRect()
        buildCardMenu(this.liveCard(card), this.cardMenuHost).showAtPosition({
            x: rect.left,
            y: rect.bottom
        })
    }

    /** Status-only quick menu (WBS status dot, issue #98) — same write path. */
    private showStatusMenu(card: KanbanCard, event: MouseEvent): void {
        const menu = buildStatusMenu(this.liveCard(card), this.cardMenuHost)
        // Keyboard activation synthesizes a click at (0,0) — anchor to the dot.
        const dot = event.currentTarget as Node | null
        if (event.detail === 0 && dot?.instanceOf(HTMLElement)) {
            const rect = dot.getBoundingClientRect()
            menu.showAtPosition({ x: rect.left, y: rect.bottom })
        } else {
            menu.showAtMouseEvent(event)
        }
    }

    // ── Focus mode (issue #160) ───────────────────────────────

    /** Spotlight one card full-pane (issue #160). */
    enterFocus(card: KanbanCard): void {
        this.focusCardKey = card.key
        this.renderFocusOverlay()
    }

    /** Leave focus mode: remove the overlay and stop the timer tick. */
    exitFocus(): void {
        this.focusCardKey = null
        this.stopFocusTick()
        if (this.boardEl) removeFocusView(this.boardEl)
    }

    /** Advance to the next card in the current filtered order (wraps around). */
    private focusNext(): void {
        if (this.focusCardKey === null) return
        const keys = [...this.cardsByKey.keys()]
        if (keys.length === 0) {
            this.exitFocus()
            return
        }
        const index = keys.indexOf(this.focusCardKey)
        const next = keys[(index + 1) % keys.length]
        if (next === undefined) {
            this.exitFocus()
            return
        }
        this.focusCardKey = next
        this.renderFocusOverlay()
    }

    /**
     * Mark the focused card done (its type's done definition) and advance.
     * A done-state column writes through {@link setCardStatus} — the same
     * path the board uses, so automations fire exactly once; a non-status
     * done property is written directly (the property-condition automation
     * diff picks it up like any other write path).
     */
    private async focusDone(cardRef: KanbanCard): Promise<void> {
        const card = this.liveCard(cardRef)
        const config = this.doneConfigFor(card)
        if (!config) return
        this.focusNext()
        const doneColumn = this.cardColumns(card).find(
            (col) => col.statusValue !== null && isDoneValue(col.statusValue, config.values)
        )
        if (doneColumn) {
            await this.setCardStatus(card, doneColumn.statusValue, doneColumn.id)
        } else {
            await setProperty(this.app, card.file, config.property, config.values[0] ?? true)
        }
    }

    /** Start/stop the time-tracking session for the focused card (issue #119). */
    private async focusToggleTimer(card: KanbanCard): Promise<void> {
        if (isTrackingPath(this.plugin, card.key)) await stopTimeSession(this.plugin)
        else await startTimeSession(this.plugin, card.key)
        this.renderFocusOverlay()
    }

    /** The focused card's tracked (live session included) + estimate labels. */
    private focusTimerLabels(card: KanbanCard): {
        trackedLabel: string | null
        estimateLabel: string | null
    } {
        const perDay = this.plugin.settings.minutesPerDay
        let minutes =
            readTrackedMinutesOf(this.app, card.file, this.trackingPropertiesFor(card)) ?? 0
        const session = this.plugin.settings.activeTimeSession
        if (session && session.path === card.key) {
            minutes += elapsedSessionMinutes(session.startedAt, Date.now())
        }
        const config = this.estimateConfigFor(card)
        const estimate = config
            ? readEstimate(
                  getFrontmatterValue(this.app, card.file, config.property),
                  config.unit,
                  perDay
              )
            : null
        return {
            trackedLabel: minutes > 0 ? formatTrackedMinutes(minutes, perDay) : null,
            estimateLabel: estimate?.label ?? null
        }
    }

    /** Build the focus overlay's render data for a card. */
    private buildFocusData(card: KanbanCard): FocusCardData {
        const keys = [...this.cardsByKey.keys()]
        const index = keys.indexOf(card.key)
        const doneOf = (key: string): boolean => {
            const child = this.cardsByKey.get(key) ?? this.allCards.find((c) => c.key === key)
            return child ? this.isCardDone(child) : false
        }
        const related: FocusRelatedGroup[] = [
            { label: 'Blocked by', icon: 'ban', items: card.relationships.blocked_by },
            { label: 'Parent', icon: 'corner-left-up', items: card.relationships.parent },
            { label: 'Sibling', icon: 'arrow-left-right', items: card.relationships.sibling }
        ]
            .map((group) => ({
                ...group,
                items: group.items.map((note) => ({ key: note.key, label: note.label }))
            }))
            .filter((group) => group.items.length > 0)
        const { trackedLabel, estimateLabel } = this.focusTimerLabels(card)
        return {
            title: card.display.title,
            statusLabel: this.statusLabelFor(card),
            fields: card.display.fields,
            subtasks: card.relationships.child.map((note) => ({
                key: note.key,
                title: note.label,
                done: doneOf(note.key)
            })),
            related,
            tracking: isTrackingPath(this.plugin, card.key),
            trackedLabel,
            estimateLabel,
            canMarkDone: this.doneConfigFor(card) !== null && !this.isCardDone(card),
            position: index >= 0 ? index + 1 : 1,
            total: Math.max(keys.length, 1)
        }
    }

    /** Mount (or re-mount) the focus overlay; called after every render pass. */
    private renderFocusOverlay(): void {
        if (!this.boardEl) return
        if (this.focusCardKey === null) {
            removeFocusView(this.boardEl)
            this.stopFocusTick()
            return
        }
        const card =
            this.cardsByKey.get(this.focusCardKey) ??
            this.allCards.find((c) => c.key === this.focusCardKey)
        if (!card) {
            this.exitFocus()
            return
        }
        renderFocusView(this.boardEl, this.buildFocusData(card), {
            onExit: () => this.exitFocus(),
            onOpen: (newTab) => this.openCard(card, newTab),
            onNext: () => this.focusNext(),
            onDone: () => void this.focusDone(card),
            onToggleTimer: () => void this.focusToggleTimer(card),
            onOpenNote: (key, newTab) => {
                const file = this.app.vault.getFileByPath(key)
                if (file) void this.app.workspace.getLeaf(newTab ? 'tab' : false).openFile(file)
            },
            onMenu: (event) => this.showCardMenu(card, event)
        })
        this.startFocusTick()
    }

    // ── Column triage (issue #170, v2 state machine) ───────────

    /**
     * Start a one-card pass over ONE rendered board column: the header
     * button passes the exact lane + card keys it rendered, so per-type
     * lanes can never mix unrelated definitions into the queue.
     */
    /**
     * Columns offering the header Archive button: the lane's note type has a
     * status-based done definition listing the column's status, and an
     * archive folder (`domain/column-archive.ts`).
     */
    private computeArchivableColumns(board: Board<KanbanCard>): Set<string> {
        const result = new Set<string>()
        for (const lane of board.lanes) {
            const noteType = this.noteTypeForLane(lane.lane.id)
            const done = resolveDoneConfig(noteType)
            for (const { column } of lane.columns) {
                const statusValue = this.columnStatusValue(column.id, lane.lane.id)
                if (
                    columnArchivable(
                        statusValue,
                        done,
                        noteType.statusProperty,
                        noteType.archive.archiveFolder
                    )
                ) {
                    result.add(KanbanActionPlannerView.aggregateKey(lane.lane.id, column.id))
                }
            }
        }
        return result
    }

    /**
     * Header Archive button: confirm, then archive every card rendered in the
     * column through the bulk-archive path (each card by its own type's
     * archive config; cards without a folder are skipped). Filtered-out
     * cards are not rendered, so they are not archived.
     */
    private confirmArchiveColumn(info: {
        columnId: string
        laneId: string
        label: string
        cardKeys: string[]
    }): void {
        const cards = info.cardKeys
            .map((key) => this.cardsByKey.get(key))
            .filter((card): card is KanbanCard => card !== undefined)
        if (cards.length === 0) {
            new Notice(`Nothing to archive in ${info.label}.`)
            return
        }
        new ConfirmModal(this.app, {
            title: `Archive ${info.label}`,
            message: `Archive all ${String(cards.length)} card(s) shown in the ${info.label} column? Their notes move to the archive folder.`,
            confirmText: 'Archive',
            onConfirm: () => void this.selection?.archiveCards(cards)
        }).open()
    }

    private startColumnTriage(info: {
        columnId: string
        laneId: string
        label: string
        cardKeys: string[]
    }): void {
        if (info.cardKeys.length === 0) {
            new Notice(`Nothing to triage in ${info.label}.`)
            return
        }
        this.columnTriage = {
            columnId: info.columnId,
            label: info.label,
            queue: [...info.cardKeys],
            index: 0,
            initialTotal: info.cardKeys.length,
            completed: 0,
            kept: 0,
            celebrated: false,
            pinnedKey: null,
            busy: false,
            generation: ++this.columnTriageTokens,
            history: []
        }
        this.columnTriageSignature = null
        if (!this.columnTriageScope) {
            // Inherit the app scope so global hotkeys keep working mid-pass.
            const scope = new Scope(this.app.scope)
            scope.register([], 'Escape', () => {
                this.exitColumnTriage()
                return false
            })
            this.app.keymap.pushScope(scope)
            this.columnTriageScope = scope
        }
        this.renderColumnTriageOverlay()
    }

    /**
     * Leave column triage: drop the pass, its overlay, and its Esc scope, then
     * catch the board DOM up — every board DOM pass was skipped while the
     * opaque overlay covered it (see the gate in applyFilterAndRenderInner).
     * `renderBoard=false` only on unload, where a render would be dead work.
     */
    private exitColumnTriage(renderBoard = true): void {
        const wasActive = this.columnTriage !== null
        if (this.columnTriage) this.columnTriage.generation = ++this.columnTriageTokens
        this.columnTriage = null
        this.columnTriageSignature = null
        if (this.columnTriageScope) {
            this.app.keymap.popScope(this.columnTriageScope)
            this.columnTriageScope = null
        }
        if (this.rootEl) removeColumnTriageView(this.rootEl)
        if (wasActive && renderBoard) {
            this.lastRenderSignature = null
            this.applyFilterAndRender()
        }
    }

    /**
     * The carousel neighbours for a card: its OWN type's column vocabulary
     * (mixed boards), wrapped at both ends. Null when the card has fewer
     * than two real columns to move between.
     */
    private columnTriageNeighbours(card: KanbanCard): {
        previous: ColumnDef | null
        next: ColumnDef | null
    } {
        const columns = this.cardColumns(card).filter((c) => c.id !== UNMAPPED_COLUMN_ID)
        if (columns.length < 2) return { previous: null, next: null }
        const index = columns.findIndex((c) => c.statusValue === card.statusValue)
        const at = index < 0 ? 0 : index
        return {
            previous: columns[(at - 1 + columns.length) % columns.length] ?? null,
            next: columns[(at + 1) % columns.length] ?? null
        }
    }

    /**
     * Whether moving to `target` puts the card in its type's DONE state:
     * true only when the done definition watches the card's resolved STATUS
     * property (a done state on another property cannot be inferred from a
     * status move) and the target status is a done value.
     */
    private isDoneStatusFor(card: KanbanCard, target: ColumnDef): boolean {
        const config = this.doneConfigFor(card)
        if (!config) return false
        const statusProperty = this.statusPropertyFor(card)
        // Frontmatter property names compare case-insensitively everywhere
        // else in the plugin — the done definition is no exception.
        if (!statusProperty || statusProperty.toLowerCase() !== config.property.toLowerCase()) {
            return false
        }
        return isDoneValue(target.statusValue, config.values)
    }

    /**
     * THE decision gate (v2 review F5): every input path — chip, rail, keep,
     * key, swipe, drop — funnels through here. Fully OPTIMISTIC (issue #64
     * semantics applied to the pass): the queue advances and the next card
     * renders synchronously, the stamp + fly-out play on a detached ghost of
     * the decided face, and the status write runs in the background — its
     * Bases echo re-derives the exact state already on screen, so the
     * signature gate absorbs it as a no-op. A write failure reconciles the
     * pass after the fact ({@link reconcileColumnTriageFailedMove}). No
     * `busy` lock: decisions mutate state before any await, so rapid inputs
     * each act on the card they were issued against.
     */
    private columnTriageDecide(
        card: KanbanCard,
        decision:
            { kind: 'move'; target: ColumnDef; direction: 'left' | 'right' } | { kind: 'keep' }
    ): void {
        const state = this.columnTriage
        if (!state || state.busy || !this.rootEl) return
        const host = this.rootEl
        if (decision.kind === 'keep') {
            spawnColumnTriageDecisionGhost(host, {
                direction: 'keep',
                stampLabel: 'Kept',
                stampColor: null
            })
            state.index += 1
            state.kept += 1
            state.celebrated = false
            state.history.push({ kind: 'keep' })
            this.columnTriageSignature = null
        } else {
            // Resolved BEFORE the write: a status-triggered auto-archive
            // moves the file and can drop the per-type mapping this check
            // needs (v2 final review).
            const celebrate = this.isDoneStatusFor(card, decision.target)
            spawnColumnTriageDecisionGhost(host, {
                direction: decision.direction,
                stampLabel: decision.target.label,
                stampColor: resolveColor(decision.target.color)
            })
            // Captured BEFORE the optimistic mutation: what ↑ must restore.
            state.history.push({
                kind: 'move',
                cardKey: card.key,
                previousStatus: card.statusValue,
                previousColumnId:
                    this.cardColumns(card).find((c) => c.statusValue === card.statusValue)?.id ??
                    state.columnId
            })
            // Optimistic bookkeeping: the card leaves the pass NOW; the
            // background write's failure path puts it back.
            state.queue = state.queue.filter((k) => k !== card.key)
            state.completed += 1
            state.pinnedKey = null
            if (celebrate) {
                // Burst on the STABLE host, not the overlay — the re-render
                // right after this remounts the overlay and would destroy
                // the canvas mid-burst (v2 review F5).
                burstConfetti(host)
                state.celebrated = true
            } else {
                state.celebrated = false
            }
            // Cleared BEFORE the write kick: applyMove renders synchronously
            // (board + overlay) before its first await, and that pass must
            // see the advanced state as new — the trailing render below is
            // then absorbed by the gate instead of remounting a second time.
            this.columnTriageSignature = null
            void (async (): Promise<boolean> => {
                try {
                    // setCardStatus reports persistence failures as `false`
                    // (it swallows the exception internally and re-derives
                    // the board — v2 review F1).
                    return await this.setCardStatus(
                        card,
                        decision.target.statusValue,
                        decision.target.id
                    )
                } catch {
                    return false
                }
            })().then((ok) => {
                if (!ok) this.reconcileColumnTriageFailedMove(state, card.key)
            })
        }
        // Absorbed by the gate when the write kick already rendered the
        // advanced state; does the work itself on the keep path.
        this.renderColumnTriageOverlay()
    }

    /**
     * A background status write failed AFTER the pass optimistically advanced
     * past the card: put it back at the cursor, roll the progress back, and
     * pin it so queue pruning cannot drop it while the failure rebuild
     * restores the on-disk state (applyMove already notified the user and
     * kicked that rebuild off). A pass frozen in its completion celebration
     * is thawed — the generation bump cancels the scheduled auto-exit.
     */
    private reconcileColumnTriageFailedMove(state: ColumnTriagePass, cardKey: string): void {
        if (this.columnTriage !== state) return
        if (!state.queue.includes(cardKey)) {
            state.queue.splice(Math.min(state.index, state.queue.length), 0, cardKey)
            state.completed = Math.max(0, state.completed - 1)
        }
        // The decision never landed — it must not be steppable-back either.
        for (let i = state.history.length - 1; i >= 0; i--) {
            const entry = state.history[i]
            if (entry && entry.kind === 'move' && entry.cardKey === cardKey) {
                state.history.splice(i, 1)
                break
            }
        }
        state.pinnedKey = cardKey
        state.celebrated = false
        if (state.busy) {
            // Only the completion freeze holds `busy`; no decision can be in
            // flight behind it, so bumping the generation is safe here.
            state.busy = false
            state.generation = ++this.columnTriageTokens
        }
        this.columnTriageSignature = null
        this.renderColumnTriageOverlay()
    }

    /**
     * ↑ — step back to the previously decided card, CANCELLING that decision
     * (issue #170 follow-up): a keep rewinds the cursor; a move reinserts the
     * card at the cursor and writes its pre-decision status back under the
     * same optimistic contract as the decision itself — the restored card
     * renders immediately, the write settles in the background, and a failure
     * reconciles after the fact. A pass frozen in its completion celebration
     * is thawed (the generation bump cancels the scheduled auto-exit), so the
     * final decision stays reversible until the pass actually exits.
     */
    private columnTriageStepBack(): void {
        const state = this.columnTriage
        if (!state || !this.rootEl) return
        const entry = state.history.pop()
        if (!entry) return
        if (state.busy) {
            state.busy = false
            state.generation = ++this.columnTriageTokens
        }
        if (entry.kind === 'keep') {
            state.index = Math.max(0, state.index - 1)
            state.kept = Math.max(0, state.kept - 1)
            state.celebrated = false
            this.columnTriageSignature = null
        } else {
            const card = this.cardsByKey.get(entry.cardKey)
            if (!card) {
                // The moved card left the board entirely (auto-archived,
                // deleted) — there is nothing to restore or re-decide.
                new Notice('Cannot step back — the card left the board.')
                this.columnTriageSignature = null
            } else {
                if (!state.queue.includes(entry.cardKey)) {
                    state.queue.splice(Math.min(state.index, state.queue.length), 0, entry.cardKey)
                    state.completed = Math.max(0, state.completed - 1)
                }
                state.celebrated = false
                this.columnTriageSignature = null
                void (async (): Promise<boolean> => {
                    try {
                        return await this.setCardStatus(
                            card,
                            entry.previousStatus,
                            entry.previousColumnId
                        )
                    } catch {
                        return false
                    }
                })().then((ok) => {
                    if (!ok) this.reconcileColumnTriageFailedStepBack(state, entry.cardKey)
                })
            }
        }
        this.renderColumnTriageOverlay()
    }

    /**
     * The step-back's restore write failed: the card is still in its moved-to
     * column on disk, so it leaves the pass again and counts as completed
     * again (applyMove already notified and re-derived the board).
     */
    private reconcileColumnTriageFailedStepBack(state: ColumnTriagePass, cardKey: string): void {
        if (this.columnTriage !== state) return
        if (state.queue.includes(cardKey)) {
            state.queue = state.queue.filter((k) => k !== cardKey)
            state.completed += 1
        }
        state.celebrated = false
        this.columnTriageSignature = null
        this.renderColumnTriageOverlay()
    }

    /**
     * Mount (or re-mount) the column-triage overlay in the STABLE view root
     * (rootEl survives every board re-render). Gated by a render signature
     * so board rebuilds and late metadata echoes with identical inputs are
     * no-ops (v2 review F1/F2), and by `busy` so the completion celebration
     * is never torn down. Decision animations play on a detached ghost, so
     * remounts can't interrupt them.
     */
    private renderColumnTriageOverlay(): void {
        const host = this.rootEl
        if (!host) return
        const state = this.columnTriage
        if (!state) {
            removeColumnTriageView(host)
            return
        }
        if (state.busy) return
        // Cards can leave the result set mid-pass (filter change, deletion,
        // an automation archiving the note) — prune WITHOUT skipping cards:
        // removals before the cursor pull it back in step (v2 review F4). A
        // pinned card (failed write mid-rollback) is never pruned.
        if (state.pinnedKey !== null && this.cardsByKey.has(state.pinnedKey)) {
            state.pinnedKey = null
        }
        const pruned = pruneTriageQueue(
            state.queue,
            state.index,
            (k) => this.cardsByKey.has(k) || k === state.pinnedKey
        )
        state.queue = pruned.queue
        state.index = pruned.index
        if (state.index >= state.queue.length) {
            // Completion: celebrate (on the stable host, so nothing tears the
            // canvas down) unless the final decision already burst its own
            // done-state confetti — one celebration, not two (v2 review F5).
            if (!state.celebrated) burstConfetti(host)
            new Notice(`Column triage complete — ${state.label}.`)
            const generation = state.generation
            const reduced = host.win.matchMedia('(prefers-reduced-motion: reduce)').matches
            host.win.setTimeout(
                () => {
                    if (this.columnTriage === state && state.generation === generation) {
                        this.exitColumnTriage()
                    }
                },
                // Long enough for the confetti to finish; immediate when
                // reduced motion skips it anyway (v2 review F8).
                reduced ? 0 : 1900
            )
            // Freeze the pass while the celebration plays (blocks re-entry).
            state.busy = true
            return
        }
        const key = state.queue[state.index]
        const card = key ? this.cardsByKey.get(key) : undefined
        if (!card) {
            // The pinned card is mid-restore (failure rebuild in flight):
            // wait for the next render pass instead of abandoning the pass.
            if (key !== undefined && key === state.pinnedKey) return
            this.exitColumnTriage()
            return
        }
        const { previous, next } = this.columnTriageNeighbours(card)
        const chips = this.columnTriageChips(card)
        const stackTitles = state.queue
            .slice(state.index + 1, state.index + 3)
            .map((k) => this.cardsByKey.get(k)?.display.title ?? '')
        // EVERY rendered input participates, or a change to it would be
        // gated away as a no-op (v2 review F6).
        const signature = [
            card.key,
            String(state.index),
            String(state.completed),
            String(state.kept),
            String(state.queue.length),
            card.statusValue ?? '',
            card.display.title,
            card.display.fields.map((f) => `${f.label ?? ''}=${f.text}`).join('\u001f'),
            chips
                .map((c) => `${c.id}:${c.label}:${c.cssColor}:${String(c.current)}`)
                .join('\u001f'),
            stackTitles.join('\u001f')
        ].join('\u001e')
        if (
            signature === this.columnTriageSignature &&
            host.querySelector(':scope > .kap-coltriage') !== null
        ) {
            return
        }
        const currentLabel = chips.find((c) => c.current)?.label ?? card.statusValue ?? state.label
        renderColumnTriageView(
            host,
            {
                columnLabel: state.label,
                cardKey: card.key,
                title: card.display.title,
                fields: card.display.fields,
                chips,
                previousLabel: previous?.label ?? null,
                nextLabel: next?.label ?? null,
                keepLabel: `Keep in ${currentLabel}`,
                stackTitles,
                done: state.completed + state.kept,
                total: state.initialTotal
            },
            {
                onExit: () => this.exitColumnTriage(),
                onOpen: (newTab) => this.openCard(card, newTab),
                onMove: (direction) => {
                    const target = direction === -1 ? previous : next
                    if (!target) return
                    this.columnTriageDecide(card, {
                        kind: 'move',
                        target,
                        direction: direction === -1 ? 'left' : 'right'
                    })
                },
                onChooseChip: (chipId) => {
                    const columns = this.cardColumns(card)
                    const target = columns.find((c) => c.id === chipId)
                    if (!target) return
                    const currentIndex = columns.findIndex(
                        (c) => c.statusValue === card.statusValue
                    )
                    const targetIndex = columns.findIndex((c) => c.id === chipId)
                    this.columnTriageDecide(card, {
                        kind: 'move',
                        target,
                        direction: targetIndex < currentIndex ? 'left' : 'right'
                    })
                },
                onKeep: () => {
                    this.columnTriageDecide(card, { kind: 'keep' })
                },
                onStepBack: () => {
                    this.columnTriageStepBack()
                },
                onMenu: (event) => this.showCardMenu(card, event)
            }
        )
        // Sealed only after the render completed — an exception above must
        // not freeze a partial DOM behind an already-recorded signature.
        this.columnTriageSignature = signature
    }

    /** The card's own type's status columns as tray chips (v2 layout). */
    private columnTriageChips(card: KanbanCard): ColumnTriageChip[] {
        const columns = this.cardColumns(card).filter((c) => c.id !== UNMAPPED_COLUMN_ID)
        return columns.map((column, index) => ({
            id: column.id,
            label: column.label,
            cssColor: resolveColor(column.color),
            current: column.statusValue === card.statusValue,
            ordinal: index < 9 ? index + 1 : null
        }))
    }

    /** 1s tick updating just the timer label while a session runs. */
    private startFocusTick(): void {
        if (this.focusTimerId !== null) return
        this.focusTimerId = window.setInterval(() => {
            if (!this.boardEl || this.focusCardKey === null) return
            const card =
                this.cardsByKey.get(this.focusCardKey) ??
                this.allCards.find((c) => c.key === this.focusCardKey)
            if (!card) return
            const { trackedLabel, estimateLabel } = this.focusTimerLabels(card)
            updateFocusTimerLabel(this.boardEl, trackedLabel, estimateLabel)
        }, 1000)
    }

    private stopFocusTick(): void {
        if (this.focusTimerId !== null) {
            window.clearInterval(this.focusTimerId)
            this.focusTimerId = null
        }
    }

    /** Closures over the card actions the {@link buildCardMenu} builder triggers. */
    private get cardMenuHost(): CardMenuHost {
        return {
            openCard: (card, newTab) => this.openCard(card, newTab),
            columnsFor: (card) => this.cardColumns(card),
            setCardStatus: async (card, statusValue, columnId) => {
                await this.setCardStatus(card, statusValue, columnId)
            },
            enumPropertiesFor: (card) => this.enumPropertiesFor(card),
            setCardProperty: (card, propertyName, value) =>
                this.setCardPropertyFromMenu(card, propertyName, value),
            contextValuesFor: (card) => this.contextValuesFor(card),
            toggleCardContext: (card, value, present) =>
                this.toggleCardContext(card, value, present),
            promptNewContext: (card) => this.promptNewContext(card),
            archivingConfigured: (card) => this.archivingConfigured(card),
            archiveCard: (card) => this.archiveCard(card),
            cardDate: (card, dimension) => this.cardDate(card, dimension),
            writeCardDate: (card, dimension, iso) => this.writeCardDate(card, dimension, iso),
            promptDate: (card, dimension, current) => this.promptDate(card, dimension, current),
            enterFocus: (card) => this.enterFocus(card),
            // Time tracking (issue #119): one global session in the settings.
            isTrackingCard: (card) => isTrackingPath(this.plugin, card.key),
            startTracking: (card) => startTimeSession(this.plugin, card.key),
            stopTracking: () => stopTimeSession(this.plugin),
            hasTrackingCommand: (card) => hasTrackingCommand(this.plugin, card.key),
            toggleTrackingCommand: (card) =>
                hasTrackingCommand(this.plugin, card.key)
                    ? removeTrackingCommand(this.plugin, card.key)
                    : addTrackingCommand(this.plugin, card.key),
            // Pomodoro mode (issue #172): a work pomodoro on the card.
            isPomodoroCard: (card) => isPomodoroOnPath(this.plugin, card.key),
            startPomodoro: (card) => startPomodoro(this.plugin, card.key, 'work'),
            stopPomodoro: () => stopPomodoro(this.plugin),
            openRelated: (note, newTab) => this.openRelated(note, newTab),
            focusOnChildren: (card) => this.focusOnChildren(card),
            focusOnDescendants: (card) => this.focusOnDescendants(card.display.title),
            canReorderCards: () => this.cardSortMode() === 'order',
            sendCardToEdge: (card, edge) => this.sendCardToEdge(card, edge),
            todayKey: () => toDateKey(startOfDay(new Date())),
            tomorrowKey: () => toDateKey(addDays(startOfDay(new Date()), 1)),
            addableRelationshipRoles: (card) => this.addableRelationshipRoles(card),
            directRelationships: (card) => this.directRelationships(card),
            addRelationship: (card, role) => this.addRelationship(card, role),
            removeRelationship: (card, role, targetPath) =>
                this.removeRelationship(card, role, targetPath)
        }
    }

    // ── Relationship editing (issue #14) ──────────────────────

    /**
     * The stored note type governing a vault path, resolved from the note's OWN
     * recognized type so reads and writes agree per card on mixed boards
     * (issue #14 + per-type resolution). Board files use the recognition map;
     * off-board paths (WBS context ancestors) recognize on demand; both fall
     * back to the active note type.
     */
    private relationshipTypeForPath(path: string): NoteType {
        let type = this.noteTypeByPath.get(path) ?? null
        if (type === null && !this.noteTypeByPath.has(path)) {
            const file = this.app.vault.getFileByPath(path)
            type = file ? recognizeLocalNoteType(this.app, this.plugin, file) : null
        }
        const noteType = type ? findNoteType(this.plugin, type.id) : undefined
        return noteType ?? this.noteType
    }

    /** The role -> link rules (property + target type scope) for a vault path's own type. */
    private relationshipRulesForPath(path: string): RoleLinkRules {
        return roleLinkRules(this.relationshipTypeForPath(path), propertyTypeLookup(this.app))
    }

    /** The role -> distinct link properties for a vault path's own type (reads union them). */
    private relationshipPropertiesForPath(path: string): Record<RelationshipRole, string[]> {
        return roleProperties(this.relationshipTypeForPath(path))
    }

    /**
     * The recognized note type id of a link target, synchronously: the board's
     * recognition map, else the local rules (mirrored Starter Kit mappings
     * included). null = unrecognized (or recognizable only by the Starter Kit).
     */
    private targetTypeIdSync(path: string): string | null {
        const known = this.noteTypeByPath.get(path)
        if (known) return known.id
        if (this.noteTypeByPath.has(path)) return null
        const file = this.app.vault.getFileByPath(path)
        return file ? (recognizeLocalNoteType(this.app, this.plugin, file)?.id ?? null) : null
    }

    /** {@link targetTypeIdSync}, falling back to the Starter Kit's recognition. */
    private async targetTypeId(file: TFile): Promise<string | null> {
        const sync = this.targetTypeIdSync(file.path)
        if (sync !== null || !isStarterKitAvailable(this.app)) return sync
        return (await recognizeNoteTypeFor(this.app, this.plugin, file))?.id ?? null
    }

    /**
     * The property to write a `role` link on `ownerPath` towards `targetPath`
     * (by the TARGET's type, rule 71); '' when none fits or several do. The
     * WBS drag path: synchronous, so it only sees types the plugin can
     * recognize locally.
     */
    private relationshipPropertyFor(
        role: RelationshipRole,
        ownerPath: string,
        targetPath: string
    ): string {
        const rules = this.relationshipRulesForPath(ownerPath)[role]
        return chosenProperty(selectLinkProperty(rules, this.targetTypeIdSync(targetPath)))
    }

    /** The cardinality of the property {@link relationshipPropertyFor} picks ('many' when none). */
    private relationshipCardinalityFor(
        role: RelationshipRole,
        ownerPath: string,
        targetPath: string
    ): LinkCardinality {
        const rules = this.relationshipRulesForPath(ownerPath)[role]
        return chosenCardinality(selectLinkProperty(rules, this.targetTypeIdSync(targetPath)))
    }

    /** Roles that have at least one link property for THIS card's own type. */
    private addableRelationshipRoles(card: KanbanCard): ReadonlySet<RelationshipRole> {
        const props = this.relationshipPropertiesForPath(card.key)
        const roles = new Set<RelationshipRole>()
        for (const role of RELATIONSHIP_ROLES) {
            if (props[role].length > 0) roles.add(role)
        }
        return roles
    }

    /** Removable direct links currently stored on the card, per role (one entry per target). */
    private directRelationships(
        card: KanbanCard
    ): Array<{ role: RelationshipRole; target: { path: string; label: string } }> {
        const props = this.relationshipPropertiesForPath(card.key)
        const out: Array<{ role: RelationshipRole; target: { path: string; label: string } }> = []
        for (const role of RELATIONSHIP_ROLES) {
            const seen = new Set<string>()
            for (const property of props[role]) {
                for (const target of directLinkTargets(this.app, card.file, property)) {
                    if (seen.has(target.path)) continue
                    seen.add(target.path)
                    out.push({ role, target })
                }
            }
        }
        return out
    }

    /** Open a note picker and link the chosen note in the `role` property that fits its type. */
    private addRelationship(cardRef: KanbanCard, role: RelationshipRole): void {
        const properties = this.relationshipPropertiesForPath(cardRef.key)[role]
        if (properties.length === 0) return
        const exclude = new Set<string>([cardRef.file.path])
        for (const property of properties) {
            for (const target of directLinkTargets(this.app, cardRef.file, property)) {
                exclude.add(target.path)
            }
        }
        new RelationshipTargetModal(this.app, role, exclude, (target) => {
            void this.linkRelationship(cardRef, role, target)
        }).open()
    }

    /**
     * Link `target` in the property rule 71 picks for its type: exactly one
     * candidate writes, none or several refuse with a Notice that says why.
     * The type resolves synchronously when the plugin can recognize it; only
     * an unrecognized target asks the Starter Kit first.
     */
    private async linkRelationship(
        cardRef: KanbanCard,
        role: RelationshipRole,
        target: TFile
    ): Promise<void> {
        const rules = this.relationshipRulesForPath(cardRef.key)[role]
        const typeId = await this.targetTypeId(target)
        const choice = selectLinkProperty(rules, typeId)
        const property = chosenProperty(choice)
        const cardinality = chosenCardinality(choice)
        if (property.length === 0) {
            new Notice(`Not linked: ${choiceProblem(choice, role, `"${target.basename}"`)}.`, 8000)
            return
        }
        // Resolve the live card at COMMIT time: a rebuild can land while the
        // picker is open, orphaning the captured object (issue #105 review).
        // Optimistic: show the new badge at once, then write (issue #64).
        const card = this.liveCard(cardRef)
        // An undeclared link property is not created (issue #232).
        if (!guardWrite(this.guardedTypeFor(card.key), property)) return
        // A single-link property is REPLACED (rule 73): the links it held stop
        // being badges, links held by the role's other properties stay.
        const replaced =
            cardinality === 'one'
                ? new Set(
                      directLinkTargets(this.app, card.file, property)
                          .map((t) => t.path)
                          .filter((path) => path !== target.path)
                  )
                : new Set<string>()
        const hasBadge = card.relationships[role].some((r) => r.key === target.path)
        if (!hasBadge || replaced.size > 0) {
            card.relationships[role] = [
                ...card.relationships[role].filter((r) => !replaced.has(r.key)),
                ...(hasBadge ? [] : [{ key: target.path, label: target.basename }])
            ]
            this.applyFilterAndRender()
        }
        const added = await addRelationshipLink(this.app, card.file, property, target, cardinality)
        new Notice(
            added
                ? `Linked "${target.basename}" as ${role.replace('_', ' ')} (${property}).`
                : `"${target.basename}" is already linked.`
        )
    }

    /** Remove the link to `targetPath` from every `role` property that holds it. */
    private async removeRelationship(
        cardRef: KanbanCard,
        role: RelationshipRole,
        targetPath: string
    ): Promise<void> {
        const card = this.liveCard(cardRef)
        const properties = this.relationshipPropertiesForPath(card.key)[role]
        if (properties.length === 0) return
        // Optimistic: drop the badge immediately, then write (issue #64).
        const before = card.relationships[role]
        card.relationships[role] = before.filter((r) => r.key !== targetPath)
        if (card.relationships[role].length !== before.length) this.applyFilterAndRender()
        for (const property of properties) {
            const holds = directLinkTargets(this.app, card.file, property).some(
                (t) => t.path === targetPath
            )
            if (holds) await removeRelationshipLink(this.app, card.file, property, targetPath)
        }
    }

    // ── Keyboard move & reorder (issue #20) ───────────────────

    /** Locate a card within the current board (lane, column index, card index). */
    private cardLocation(card: KanbanCard): {
        laneId: string
        columns: Board<KanbanCard>['lanes'][number]['columns']
        colIndex: number
        cardIndex: number
    } | null {
        for (const lane of this.board.lanes) {
            for (let colIndex = 0; colIndex < lane.columns.length; colIndex++) {
                const column = lane.columns[colIndex]
                if (!column) continue
                const cardIndex = column.cards.findIndex((c) => c.key === card.key)
                if (cardIndex >= 0) {
                    return { laneId: lane.lane.id, columns: lane.columns, colIndex, cardIndex }
                }
            }
        }
        return null
    }

    /** Keyboard: move a card to the adjacent column (writes status; focus follows). */
    private moveCardColumn(cardRef: KanbanCard, direction: 1 | -1): void {
        const card = this.liveCard(cardRef)
        const loc = this.cardLocation(card)
        if (!loc) return
        const target = loc.columns[loc.colIndex + direction]
        if (!target) return // at the first/last column
        const newStatus = target.column.id === UNMAPPED_COLUMN_ID ? null : target.column.statusValue
        this.refocusCardKey = card.key
        void this.applyMove(card, newStatus, loc.laneId, target.column.id, target.cards.length)
    }

    /** Keyboard: reorder a card up/down within its column (writes manual order). */
    private reorderCard(cardRef: KanbanCard, direction: 1 | -1): void {
        if (this.cardSortMode() !== 'order') return // manual reorder is off under a sort (#17)
        const card = this.liveCard(cardRef)
        const loc = this.cardLocation(card)
        if (!loc) return
        const column = loc.columns[loc.colIndex]
        if (!column) return
        const target = loc.cardIndex + direction
        if (target < 0 || target >= column.cards.length) return // at the top/bottom
        this.refocusCardKey = card.key
        void this.applyMove(card, card.statusValue, loc.laneId, column.column.id, target)
    }

    /** Menu: send a card to the top or bottom of its column (writes manual order; issue #78). */
    private sendCardToEdge(cardRef: KanbanCard, edge: 'top' | 'bottom'): void {
        if (this.cardSortMode() !== 'order') return // manual reorder is off under a sort (#17)
        const card = this.liveCard(cardRef)
        const loc = this.cardLocation(card)
        if (!loc) return
        const column = loc.columns[loc.colIndex]
        if (!column) return
        const target = edge === 'top' ? 0 : column.cards.length
        const atEdge =
            edge === 'top' ? loc.cardIndex === 0 : loc.cardIndex === column.cards.length - 1
        if (atEdge) return
        // The card travels the whole column, so neither the reveal-scroll nor the
        // raw scrollTop keeps the user in place: anchor the column to a card that
        // stays visible, and let the rest close the gap the card left behind.
        this.pendingScrollAnchor = this.captureCardScrollAnchor(
            loc.laneId,
            column.column.id,
            card.key
        )
        this.refocusCardKey = card.key
        this.refocusReveal = false
        void this.applyMove(card, card.statusValue, loc.laneId, column.column.id, target)
    }

    /**
     * A settings change landed (from the settings tab). `scope` keeps cosmetic
     * changes off the heavy rebuild path so they apply instantly (issue #67):
     * - `chrome` — toggle the chip-style class only (no re-render).
     * - `cards` — recompute each card's display + re-render (due countdown,
     *   "soon" threshold); reuses relationships/order/lanes already resolved.
     * - `full` — re-resolve everything (property names, note types, swimlanes),
     *   debounced so rapid edits (e.g. typing a property name) coalesce.
     */
    onSettingsChanged(scope: SettingsRefreshScope = 'full'): void {
        if (scope === 'chrome') {
            this.applyChipStyle()
            // The date-window chip set is a chrome setting too (issue #145).
            this.filterBar?.setWindowChips(this.dateWindowChips(), getWindowTerm(this.filterQuery))
            // Chip styles have different geometry, so natural card heights
            // change immediately — re-equalize NOW so the board-wide height
            // shift lands with its cause instead of riding along with the
            // next unrelated rebuild (issue #105, finding 5.6).
            this.equalizeCardHeights()
            return
        }
        if (scope === 'cards') {
            this.refreshCardDisplay()
            return
        }
        this.debouncedRebuild()
    }

    /**
     * Lightweight presentational refresh (issue #67): recompute only each card's
     * **due countdown** (the sole card-display output the `cards`-scope settings —
     * position + "soon" threshold — affect) and re-render. The chips/heat/cover
     * are untouched, and relationships, the search index, note-type recognition,
     * and ordering are all reused — so it applies at once even on large boards,
     * where the full {@link rebuild} is ~seconds with thousands of cards.
     */
    private refreshCardDisplay(): void {
        if (!this.boardEl) return
        const show = this.viewConfig.get('showDueCountdown') === true
        const soonDays = this.plugin.settings.dueSoonThresholdDays
        const placement = this.plugin.settings.dueCountdownStyle
        const today = startOfDay(new Date())
        for (const card of this.allCards) {
            const countdown = show
                ? formatCountdown(
                      parseFrontmatterDate(
                          getFrontmatterValue(
                              this.app,
                              card.file,
                              this.countdownDateProperty(card.key)
                          )
                      ),
                      today,
                      soonDays,
                      placement
                  )
                : null
            card.display = { ...card.display, countdown }
        }
        this.applyBudgets()
        this.applyFilterAndRender()
    }

    /** Read a card's scheduled/deadline date (null when unset). */
    private cardDate(card: KanbanCard, dimension: DateDimension): Date | null {
        const dates = this.datePropertiesFor(card)
        const property = dimension === 'scheduled' ? dates.start : dates.due
        return parseFrontmatterDate(getFrontmatterValue(this.app, card.file, property))
    }

    /** Open the date picker for a card's scheduled date or deadline. */
    private promptDate(card: KanbanCard, dimension: DateDimension, current: Date | null): void {
        const heading = dimension === 'scheduled' ? 'Schedule date' : 'Deadline'
        new DatePromptModal(
            this.app,
            heading,
            current ? toDateKey(current) : '',
            (iso) => {
                void this.writeCardDate(card, dimension, iso)
            },
            this.plugin.settings.firstDayOfWeek
        ).open()
    }

    /**
     * Write (or clear, when `isoDate` is null) a card's scheduled date or
     * deadline, then refresh the card optimistically (issue #105, finding
     * 4.3) — the due state/countdown recompute from the EXACT string written,
     * so the echo re-derives the identical display and is absorbed.
     */
    private async writeCardDate(
        card: KanbanCard,
        dimension: DateDimension,
        isoDate: string | null
    ): Promise<void> {
        const dates = this.datePropertiesFor(card)
        const property = dimension === 'scheduled' ? dates.start : dates.due
        if (isoDate === null) {
            await deleteProperty(this.app, card.file, property)
            this.applyCardWrite(card, property, null)
            return
        }
        const date = parseFrontmatterDate(isoDate)
        if (!date) return
        if (!guardWrite(this.guardedTypeFor(card.key), property)) return
        const format = this.dateFormatFor(card.key, property)
        const written = await setDateProperty(this.app, card.file, property, date, format)
        this.applyCardWrite(card, property, written)
    }

    /**
     * Navigate from a relationship badge: open the single related note, or list
     * them. Ctrl/Cmd-click (on the badge, or on a menu item) opens in a new tab.
     */
    private showRelatedMenu(card: KanbanCard, role: RelationshipRole, event: MouseEvent): void {
        const related = card.relationships[role]
        if (related.length === 0) return
        const newTab = isNewTabEvent(event)
        // The ▼ children and ▲ parents badges always open a menu so the zoom
        // actions (issue #74) are reachable; other roles keep the
        // open-directly shortcut.
        if (role !== 'child' && role !== 'parent' && related.length === 1 && related[0]) {
            this.openRelated(related[0], newTab)
            return
        }
        const menu = new Menu()
        if (role === 'child') {
            menu.addItem((item) =>
                item
                    .setTitle('Focus on children on this board')
                    .setIcon('zoom-in')
                    .onClick(() => this.focusOnChildren(card))
            )
            menu.addItem((item) =>
                item
                    .setTitle('Focus on all descendants on this board')
                    .setIcon('zoom-in')
                    .onClick(() => this.focusOnDescendants(card.display.title))
            )
            menu.addSeparator()
        }
        if (role === 'parent') {
            // Zoom up-and-across: focus a parent's children (this card and its
            // siblings) or its whole subtree (issue #74 follow-up).
            for (const note of related) {
                menu.addItem((item) =>
                    item
                        .setTitle(`Focus on children of ${note.label}`)
                        .setIcon('zoom-in')
                        .onClick(() => this.focusOnParent(note.label))
                )
                menu.addItem((item) =>
                    item
                        .setTitle(`Focus on all descendants of ${note.label}`)
                        .setIcon('zoom-in')
                        .onClick(() => this.focusOnDescendants(note.label))
                )
            }
            menu.addSeparator()
        }
        for (const note of related) {
            menu.addItem((item) =>
                item
                    .setTitle(note.label)
                    .setIcon('file')
                    .onClick((evt) => this.openRelated(note, newTab || isNewTabEvent(evt)))
            )
        }
        menu.showAtMouseEvent(event)
    }

    private openRelated(note: RelatedNote, newTab: boolean): void {
        const file = this.app.vault.getFileByPath(note.key)
        if (file) void this.app.workspace.getLeaf(newTab ? 'tab' : false).openFile(file)
    }

    private async setCardStatus(
        cardRef: KanbanCard,
        statusValue: string | null,
        columnId: string
    ): Promise<boolean> {
        const card = this.liveCard(cardRef)
        const laneId = this.laneIdOf(card)
        const destCards = this.columnCards(laneId, columnId).filter((c) => c.key !== card.key)
        return this.applyMove(card, statusValue, laneId, columnId, destCards.length)
    }

    // ── Pane-group DnD (drag between the scheduling panels' status groups) ──

    /**
     * Whether dropping a pane card onto another status group commits, and to
     * what — same-type only, resolved against the card's own column set, the
     * "No status" group clearing the status (the Set-status menu semantics).
     */
    private resolvePaneDrop(
        cardKey: string,
        typeId: string,
        status: string
    ): { card: KanbanCard; statusValue: string | null; columnId: string } | null {
        const card = this.cardsByKey.get(cardKey)
        if (!card) return null
        const resolved = resolvePaneGroupDrop(
            {
                typeId: this.noteTypeByPath.get(card.key)?.id ?? NO_TYPE_ID,
                statusValue: card.statusValue
            },
            { typeId, status },
            this.cardColumns(card)
        )
        return resolved ? { card, ...resolved } : null
    }

    /**
     * Whether dragging a rail entry onto a status group commits, and to what
     * (issue #185). The ideal week's rail has no note-type level, so the group
     * is resolved against the DRAGGED note's own columns — by raw value, else
     * by displayed label.
     */
    private resolveRailDrop(
        path: string,
        status: string,
        label: string
    ): { card: KanbanCard; statusValue: string | null; columnId: string } | null {
        const card = this.cardsByKey.get(path)
        if (!card) return null
        const resolved = resolveRailStatusDrop(
            { statusValue: card.statusValue },
            { statusValue: status, label },
            this.cardColumns(card)
        )
        return resolved ? { card, ...resolved } : null
    }

    private dropOnRailStatus(path: string, status: string, label: string): void {
        const resolved = this.resolveRailDrop(path, status, label)
        if (resolved)
            void this.setCardStatus(resolved.card, resolved.statusValue, resolved.columnId)
    }

    private canDropOnPaneGroup(cardKey: string, typeId: string, status: string): boolean {
        return this.resolvePaneDrop(cardKey, typeId, status) !== null
    }

    private dropOnPaneGroup(cardKey: string, typeId: string, status: string): void {
        const resolved = this.resolvePaneDrop(cardKey, typeId, status)
        if (resolved)
            void this.setCardStatus(resolved.card, resolved.statusValue, resolved.columnId)
    }

    // ── Enum quick-set (issue #52) ────────────────────────────

    /** The note type id a card resolved to (its own type, else the active type). */
    private noteTypeIdFor(card: KanbanCard): string {
        return this.noteTypeByPath.get(card.file.path)?.id ?? this.noteType.id
    }

    /**
     * Enum properties offered in the card's "Set <property>" menu (issue #52):
     * the card's note type's known enums, minus the status property (it has its
     * own menu), each with the card's current value.
     */
    private enumPropertiesFor(card: KanbanCard): Array<{
        name: string
        displayName: string
        values: string[]
        current: string | null
    }> {
        const statusName = this.statusPropertyFor(card)?.toLowerCase() ?? ''
        const defs = listEnumProperties(this.app, this.plugin, this.noteTypeIdFor(card))
        return defs
            .filter((def) => def.name.toLowerCase() !== statusName)
            .map((def) => {
                const raw = getFrontmatterValue(this.app, card.file, def.name)
                const current =
                    typeof raw === 'string'
                        ? raw
                        : typeof raw === 'number' || typeof raw === 'boolean'
                          ? String(raw)
                          : null
                return {
                    name: def.name,
                    displayName: def.displayName,
                    values: def.values,
                    current: current === '' ? null : current
                }
            })
    }

    /**
     * Write (or clear) an enum property on a card's note (issue #52). A write
     * that targets the card's STATUS property (triage allows it) is a status
     * transition like any other: the in-model status updates and the type's
     * automation rules run, so triage edits behave like board moves.
     */
    private async setCardProperty(
        card: KanbanCard,
        propertyName: string,
        value: string | null
    ): Promise<void> {
        const live = this.liveCard(card)
        const statusProperty = this.statusPropertyFor(live)
        const isStatusWrite =
            statusProperty !== null && propertyName.toLowerCase() === statusProperty.toLowerCase()
        const previousStatus = live.statusValue
        const transition = isStatusWrite && value !== previousStatus
        // Optimistic: the model (and the status mask, so a lagging cache
        // cannot snap the card back) change synchronously, before the write;
        // callers render before awaiting.
        const pending = transition ? this.beginStatusWrite(live, value, previousStatus) : null
        try {
            try {
                if (value === null) await deleteProperty(this.app, live.file, propertyName)
                else if (isStatusWrite) {
                    await setStatusProperty(this.app, live.file, propertyName, value)
                } else await setProperty(this.app, live.file, propertyName, value)
            } catch (error) {
                if (pending) this.dropStatusWrite(live, pending, previousStatus)
                throw error
            }
            // Landed: arms revert detection (this path does not re-apply).
            if (pending) pending.verified = true
            if (transition) await this.runStatusAutomations(live, previousStatus, value)
        } finally {
            if (pending) this.endWrite(pending)
        }
    }

    /**
     * Mask a status write outside {@link applyMove} (menu, triage, bulk): the
     * model takes the value now, the mask holds until {@link endWrite}.
     */
    private beginStatusWrite(
        card: KanbanCard,
        value: string | null,
        previousStatus: string | null
    ): PendingWrite {
        const statusProperty = this.statusPropertyFor(card)
        const pending: PendingWrite = {
            value,
            previous: this.cachedStatus(card.file, statusProperty) ?? previousStatus,
            until: window.performance.now() + PENDING_WRITE_TIMEOUT_MS,
            activeWrites: 1,
            verified: false,
            observed: false
        }
        this.pendingStatusWrites.set(card.key, pending)
        card.statusValue = value
        return pending
    }

    /** A masked status write failed: forget the mask and restore the model. */
    private dropStatusWrite(
        card: KanbanCard,
        pending: PendingWrite,
        previousStatus: string | null
    ): void {
        if (this.pendingStatusWrites.get(card.key) === pending) {
            this.pendingStatusWrites.delete(card.key)
        }
        card.statusValue = previousStatus
    }

    /**
     * Card-menu enum write: persist, then refresh optimistically (issue #105,
     * finding 4.3). Triage has its own optimistic path over the raw
     * {@link setCardProperty}, so the refresh lives on the menu boundary.
     */
    private async setCardPropertyFromMenu(
        card: KanbanCard,
        propertyName: string,
        value: string | null
    ): Promise<void> {
        // Start the write (its model change is synchronous), render, THEN wait.
        const write = this.setCardProperty(card, propertyName, value)
        this.applyCardWrite(card, propertyName, value)
        try {
            await write
        } catch (error) {
            log('Card property write failed; re-deriving the board state.', 'error', error)
            new Notice('Failed to save the change.')
            void this.resolveAndRebuild()
        }
    }

    /**
     * Optimistic refresh after a card-menu frontmatter write (issue #105,
     * finding 4.3): recompute the card's display with the just-written value
     * substituted (the Bases entry and metadata cache are stale until the
     * echo) and render immediately, so the chip/countdown updates at once
     * instead of landing on the echo as a node swap. In board mode the card
     * is also re-focused, so the keyboard path keeps focus on the node the
     * reconciler replaces. When the echo re-derives the identical display it
     * is absorbed by the render-signature gate; a differing derivation
     * simply renders once more, exactly as before this shortcut existed.
     */
    private applyCardWrite(card: KanbanCard, propertyName: string, value: string | null): void {
        const live = this.liveCard(card)
        live.display = this.cardDisplayFor(
            live.file,
            new Map<string, string | null>([[propertyName.toLowerCase(), value]])
        )
        // refocusCardKey is consumed by the board patch path only — setting it
        // in other modes would linger and defeat the render-signature gate.
        if (this.viewMode() === 'board') this.refocusCardKey = live.key
        this.applyFilterAndRender()
    }

    // ── Calendar mode ─────────────────────────────────────────

    private calendarMode(): boolean {
        return this.viewMode() === 'calendar'
    }

    private triageMode(): boolean {
        return this.viewMode() === 'triage'
    }

    private timelineMode(): boolean {
        return this.viewMode() === 'timeline'
    }

    private wbsMode(): boolean {
        return this.viewMode() === 'wbs'
    }

    private agendaMode(): boolean {
        return this.viewMode() === 'agenda'
    }

    private weekMode(): boolean {
        return this.viewMode() === 'week'
    }

    /** The active view mode (triage wins, else calendar, timeline, WBS, board). */
    private viewMode(): ViewMode {
        const mode = this.rememberedMode()
        // A mode switched off in the settings (phase G) falls back to the board.
        return modeEnabled(mode, this.plugin.settings.disabledModes) ? mode : 'board'
    }

    private rememberedMode(): ViewMode {
        // Embed override (issue #103): ephemeral, independent of the flags
        // saved in the shared .base view config.
        if (this.ephemeralMode !== null) return this.ephemeralMode
        if (this.viewConfig.get('triageMode') === true) return 'triage'
        if (this.viewConfig.get('calendarMode') === true) return 'calendar'
        if (this.viewConfig.get('timelineMode') === true) return 'timeline'
        if (this.viewConfig.get('wbsMode') === true) return 'wbs'
        if (this.viewConfig.get('agendaMode') === true) return 'agenda'
        if (this.viewConfig.get('weekMode') === true) return 'week'
        return 'board'
    }

    /** Switch the view mode, persisting the mode flags and rebuilding. */
    private setViewMode(mode: ViewMode): void {
        if (!modeEnabled(mode, this.plugin.settings.disabledModes)) {
            new Notice(`${VIEW_MODE_LABELS[mode]} mode is switched off in the plugin settings.`)
            mode = 'board'
        }
        if (this.viewMode() === mode) return
        // Selection is board-only: leaving board mode must end the select
        // session, or the reserved bar (issue #105, finding 5.4) would sit
        // stuck over calendar/timeline/triage/WBS with no toggle to close it.
        if (mode !== 'board') this.selection?.exitMode()
        if (this.isEmbedded()) {
            // Embeds are projections (issue #103): persisting the flags would
            // silently rewrite the shared view for every other consumer.
            this.ephemeralMode = mode
        } else {
            this.viewConfig.set('calendarMode', mode === 'calendar')
            this.viewConfig.set('triageMode', mode === 'triage')
            this.viewConfig.set('timelineMode', mode === 'timeline')
            this.viewConfig.set('wbsMode', mode === 'wbs')
            this.viewConfig.set('agendaMode', mode === 'agenda')
            this.viewConfig.set('weekMode', mode === 'week')
        }
        if (mode === 'triage') {
            // Fresh queue snapshot each time triage is (re)entered.
            this.triageQueueKeys = null
            this.triageCursor = 0
        }
        this.rebuild()
        if (mode === 'calendar') {
            this.calendar?.resetNarrow()
            this.calendar?.evaluatePanelAutoCollapse()
        }
        if (mode === 'timeline') {
            this.timeline?.resetNarrow()
            this.timeline?.evaluatePanelAutoCollapse()
        }
        if (mode === 'wbs') {
            this.wbs?.resetNarrow()
            this.wbs?.evaluatePanelAutoCollapse()
        }
    }

    /**
     * Board-wide card presentation classes from the view options (cover fit and
     * shape, card color style, accent style). Applied as classes on the board host, so the CSS does the layout:
     * no per-card inline styles, and a change needs no card rebuild. Their
     * values also go into the render and height signatures, so the pass that
     * follows a change re-measures the uniform card height.
     */
    private applyCardPresentation(): void {
        const el = this.boardEl
        if (!el) return
        const cover = readCoverLayout(this.viewConfig)
        el.toggleClass('kap-cover-fit-contain', cover.fit === 'contain')
        for (const aspect of COVER_ASPECTS) {
            el.toggleClass(`kap-cover-ratio-${aspect}`, cover.aspect === aspect)
        }
        const colorStyle = readCardColorStyle(this.viewConfig)
        el.toggleClass('kap-card-color-tint', colorStyle === 'tint')
        el.toggleClass('kap-card-color-border', colorStyle === 'border')
        const accentStyle = readAccentStyle(this.viewConfig)
        el.toggleClass('kap-accent-stripe', accentStyle === 'stripe')
        el.toggleClass('kap-accent-dot', accentStyle === 'dot')
    }

    /** The presentation inputs {@link applyCardPresentation} reads, for the signatures. */
    private cardPresentationKey(): string {
        const cover = readCoverLayout(this.viewConfig)
        return [
            cover.fit,
            cover.aspect,
            readCardColorStyle(this.viewConfig),
            readAccentStyle(this.viewConfig)
        ].join('|')
    }

    /** Whether compact cards (title only) are active (board mode). */
    private compactMode(): boolean {
        return readCompactMode(this.viewConfig)
    }

    /** Toggle compact cards, persisting the flag (same mechanism as the mode flags). */
    private toggleCompactMode(): void {
        this.viewConfig.set('compactMode', !this.compactMode())
        this.rebuild()
    }

    // ── Agenda mode (issue #39) ───────────────────────────────

    /** The agenda look-ahead window, persisted per view (embed-safe overlay). */
    private agendaWindow(): AgendaWindow {
        return this.viewConfig.get('agendaWindow') === 'today' ? 'today' : 'week'
    }

    /** Whether the agenda hides unavailable cards (issue #113); default on. */
    private agendaAvailableOnly(): boolean {
        return this.viewConfig.get('agendaAvailableOnly') !== false
    }

    /**
     * Render agenda mode (issue #39): a flat, prioritized Overdue / Today /
     * Upcoming list over the SAME (already filtered) card set as the board.
     * Availability (issue #113) comes from the search records so the two
     * features share one definition.
     */
    private renderAgenda(cards: KanbanCard[]): void {
        if (!this.boardEl) return
        const today = startOfDay(new Date())
        const inputs = cards.map((card) => {
            const rec = this.searchByKey.get(card.key)
            return {
                ...card,
                title: card.display.title,
                due: rec?.due ?? null,
                scheduled: parseFrontmatterDate(
                    getFrontmatterValue(this.app, card.file, this.datePropertiesFor(card).start)
                ),
                available: rec ? isAvailable(rec, today) : true
            }
        })
        const model = buildAgenda(inputs, today, this.agendaWindow(), this.agendaAvailableOnly())
        renderAgendaView(
            this.boardEl,
            model,
            { window: this.agendaWindow(), availableOnly: this.agendaAvailableOnly(), today },
            {
                onOpen: (card, newTab) => this.openCard(card, newTab),
                onContextMenu: (card, event) => this.showCardMenu(card, event),
                onSetWindow: (window) => {
                    this.viewConfig.set('agendaWindow', window)
                    this.rebuild()
                },
                onToggleAvailableOnly: () => {
                    this.viewConfig.set('agendaAvailableOnly', !this.agendaAvailableOnly())
                    this.rebuild()
                }
            }
        )
    }

    // ── Triage mode (issue #53) ───────────────────────────────

    /**
     * Render the triage queue into the board host from a stable snapshot.
     * `override` carries a just-written value (the metadata cache is stale
     * until the echo) so the immediate render reflects the click — finding 4.2.
     */
    private renderTriage(override?: TriageValueOverride): void {
        if (!this.boardEl) return
        this.triageTypeProps.clear() // rebuild per-type property sets for this render
        const cfg = readTriageConfig(this.viewConfig)
        // Build the snapshot when there's none yet — OR when the current one is
        // empty. Opening a view straight into triage renders once before the Bases
        // query has resolved (`cardsByKey` empty), which would otherwise freeze an
        // empty `[]` snapshot that never refills (the `else` branch only drops
        // cards, never adds) — so the queue stayed empty until you bounced through
        // board mode (which resets it to null). An empty snapshot is never a valid
        // "done" state (advancing keeps the keys), so rebuilding it is safe.
        if (
            this.triageQueueKeys === null ||
            (this.triageQueueKeys.length === 0 && !this.triageCompletedAll)
        ) {
            // Fall back to a stable no-op order when the view sort is manual.
            const compare = this.cardComparator() ?? ((): number => 0)
            const queue = buildTriageQueue(
                [...this.cardsByKey.values()],
                (card) => this.triageRank(card, cfg),
                compare
            )
            this.triageQueueKeys = queue.map((c) => c.key)
            this.triageCursor = 0
            this.triageCompletedAll = false
        } else {
            // Drop cards no longer in the result set (filtered out / deleted) AND
            // cards that no longer need triage in this scope (processed — their
            // write echoed back through the cache). The card under the cursor is
            // kept until you move on, so it never vanishes mid-edit. Removals
            // before the cursor pull it back in step (no card gets skipped).
            const pruned = pruneProcessedTriageQueue(
                this.triageQueueKeys,
                this.triageCursor,
                (k) => this.cardsByKey.has(k),
                (k) => this.triageRankByKey(k, cfg, override).include
            )
            this.triageQueueKeys = pruned.queue
            this.triageCursor = pruned.index
        }
        if (this.triageCursor < 0) this.triageCursor = 0
        if (this.triageQueueKeys.length > 0 && this.triageCursor >= this.triageQueueKeys.length) {
            this.triageCompletedAll = true
        }
        const currentKey = this.triageQueueKeys[this.triageCursor]
        const current = currentKey ? this.cardsByKey.get(currentKey) : undefined
        const data = current
            ? this.buildTriageData(
                  current,
                  cfg,
                  this.triageCursor + 1,
                  this.triageQueueKeys.length,
                  override && override.cardKey === current.key ? override : undefined
              )
            : null
        const pane = this.buildTriagePane(cfg, currentKey ?? null, override)
        // Skip an identical re-render (optimistic UI): if the rendered card data,
        // scope and pane match what's already mounted, there's nothing to change on
        // screen — re-tearing it down would only flash and steal focus. The
        // DOM-presence check forces a render when the host shows something else.
        const signature = JSON.stringify({ data, scope: cfg.scope, pane })
        const mounted = this.boardEl.querySelector('.kap-triage-body') !== null
        if (mounted && signature === this.lastTriageSignature) return
        this.lastTriageSignature = signature
        // A null card with a non-empty queue means the cursor ran off the end —
        // i.e. the user worked through every card. Distinguish that "all done"
        // celebration from a scope that simply had nothing to triage (empty queue).
        const completedAll = data === null && this.triageCompletedAll
        const scrollToTop = this.triageResetScroll
        this.triageResetScroll = false
        renderTriageView(
            this.boardEl,
            data,
            cfg.scope,
            pane,
            {
                onSetProperty: (name, value) => void this.triageSetProperty(current, name, value),
                onNext: () => this.triageAdvance(),
                onSkip: () => this.triageAdvance(),
                onMarkReviewed: () => void this.triageMarkReviewed(current),
                onOpen: (newTab) => {
                    if (current) this.openCard(current, newTab)
                },
                onExit: () => this.setViewMode('board'),
                onRefresh: () => {
                    this.triageQueueKeys = null
                    this.renderTriage()
                },
                onConfigure: () => this.openTriageConfig(),
                onScopeChange: (scope) => this.setTriageScope(scope),
                onSelect: (key) => this.triageSelect(key),
                onTogglePane: () => {
                    this.viewConfig.set('triagePaneCollapsed', !this.triagePaneCollapsed())
                    this.renderTriage()
                },
                onTogglePaneGroup: (key) => {
                    this.triagePaneCollapsedGroups.set(
                        key,
                        !(this.triagePaneCollapsedGroups.get(key) ?? false)
                    )
                    this.renderTriage()
                },
                // Quick actions (issue #122): keyboard + swipe triage.
                onQuickStatus: (index) => void this.triageQuickStatus(current, index),
                onBumpProperty: (delta) => void this.triageBumpProperty(current, delta),
                onSendEdge: (edge) => {
                    if (current && this.cardSortMode() === 'order') {
                        this.sendCardToEdge(current, edge)
                    }
                }
            },
            { scrollToTop, completedAll }
        )
    }

    /** Quick-set the triage card's status to its own type's nth column (issue #122). */
    private async triageQuickStatus(card: KanbanCard | undefined, index: number): Promise<void> {
        if (!card) return
        const column = this.cardColumns(card)[index - 1]
        if (!column) return
        await this.setCardStatus(card, column.statusValue, column.id)
    }

    /**
     * Bump the triage card's priority-like enum one step (issue #122): the
     * first configured enum whose name contains "priority", else "urgency",
     * else the first enum. −1 steps toward the list's start (the order the
     * triage buttons render in), +1 toward its end.
     */
    private async triageBumpProperty(card: KanbanCard | undefined, delta: -1 | 1): Promise<void> {
        if (!card) return
        const props = this.enumPropertiesFor(card)
        const prop =
            props.find((p) => p.name.toLowerCase().includes('priority')) ??
            props.find((p) => p.name.toLowerCase().includes('urgency')) ??
            props[0]
        if (!prop) return
        const next = bumpEnumValue(prop.values, prop.current, delta)
        if (next === null || next === prop.current) return
        await this.triageSetProperty(card, prop.name, next)
    }

    /** Whether the triage queue pane is collapsed (persisted per view). */
    private triagePaneCollapsed(): boolean {
        return this.viewConfig.get('triagePaneCollapsed') === true
    }

    /** Left-pane click: show the queue card `key` on the right (move the cursor). */
    private triageSelect(key: string): void {
        if (this.triageQueueKeys === null) return
        const index = this.triageQueueKeys.indexOf(key)
        if (index < 0) return
        this.triageCursor = index
        this.triageResetScroll = true
        this.renderTriage()
    }

    /**
     * The left navigation pane: the whole queue grouped by note type → status,
     * the current card marked selected and any card that no longer needs triage
     * in this scope muted. Type headers only on multi-type boards; group
     * collapse lives on the instance (default expanded — it's a nav list).
     */
    private buildTriagePane(
        cfg: TriageConfig,
        currentKey: string | null,
        override?: TriageValueOverride
    ): TriagePaneModel {
        const collapsed = this.triagePaneCollapsed()
        const keys = this.triageQueueKeys ?? []
        const cards = keys.map((k) => this.cardsByKey.get(k)).filter((c): c is KanbanCard => !!c)
        const grouped =
            new Set(cards.map((c) => this.noteTypeByPath.get(c.key)?.id ?? '∅')).size > 1
        const groups = groupByTypeAndStatus(
            cards,
            (card) => this.noteTypeByPath.get(card.key) ?? null,
            (card) => card.statusValue
        ).map((typeGroup) => ({
            key: typeGroup.typeId,
            label: typeGroup.typeName,
            count: typeGroup.groups.reduce((sum, g) => sum + g.items.length, 0),
            collapsed: this.triagePaneCollapsedGroups.get(typeGroup.typeId) ?? false,
            groups: typeGroup.groups.map((statusGroup) => {
                const groupKey = `${typeGroup.typeId}::${statusGroup.status}`
                return {
                    key: groupKey,
                    label: statusGroup.label,
                    collapsed: this.triagePaneCollapsedGroups.get(groupKey) ?? false,
                    items: statusGroup.items.map((card) => ({
                        key: card.key,
                        title: card.display.title,
                        selected: card.key === currentKey,
                        needsTriage: this.triageRank(
                            card,
                            cfg,
                            override && override.cardKey === card.key ? override : undefined
                        ).include
                    }))
                }
            })
        }))
        return { collapsed, grouped, groups, total: cards.length }
    }

    /**
     * Advance the triage cursor (Next/Skip); past the end shows the done state.
     * `override` propagates a just-written value into the render so the LEFT
     * pane reflects the completed card despite the stale cache (finding 4.2).
     */
    private triageAdvance(override?: TriageValueOverride): void {
        this.triageCursor += 1
        // A new card starts at the top — don't inherit the scroll of the last one.
        this.triageResetScroll = true
        this.renderTriage(override)
    }

    /** Persist the triage scope, reset the queue snapshot, and re-render. */
    private setTriageScope(scope: TriageConfig['scope']): void {
        this.viewConfig.set('triageScope', scope)
        this.triageQueueKeys = null
        this.triageCursor = 0
        this.renderTriage()
    }

    /**
     * Property options for the triage config modal. **Note** properties come from
     * the **note types** present in this view (Starter Kit definitions + local
     * `enumProperties`) — never the raw dataset, no fallback. **Formulas** come
     * from the **base** (the `formula.*` columns). Labels use the base's display
     * names so they match the rest of the UI.
     */
    private triagePropertyOptions(): Array<{
        id: string
        label: string
        kind: 'note' | 'computed'
    }> {
        const out: Array<{ id: string; label: string; kind: 'note' | 'computed' }> = []
        const seen = new Set<string>()
        const add = (id: string, kind: 'note' | 'computed'): void => {
            if (seen.has(id)) return
            seen.add(id)
            out.push({ id, label: this.config.getDisplayName(id as BasesPropertyId), kind })
        }

        // Note properties: the note types shown on this board (active + per-card).
        const typeIds = new Set<string>([this.noteType.id])
        for (const value of this.noteTypeByPath.values()) if (value) typeIds.add(value.id)
        const skById = new Map(listNoteTypes(this.app).map((t) => [t.id, t]))
        for (const typeId of typeIds) {
            for (const prop of skById.get(typeId)?.properties ?? [])
                add(`note.${prop.name}`, 'note')
            const local = findNoteType(this.plugin, typeId)
            if (local) {
                for (const name of Object.keys(local.enumProperties)) add(`note.${name}`, 'note')
            }
        }

        // Formulas: the base's computed columns (already evaluated in the dataset).
        for (const id of this.allProperties) {
            if (id.startsWith('formula.')) add(String(id), 'computed')
        }
        return out
    }

    /** Open the "Configure triage" modal — real property pickers over `this.config`. */
    openTriageConfig(): void {
        const toBasesId = (id: string): string => {
            const ref = parsePropertyRef(id)
            if (!ref) return id
            return ref.kind === 'note' ? `note.${ref.name}` : ref.id
        }
        new TriageConfigModal(this.app, {
            properties: () => this.triagePropertyOptions(),
            current: (): TriageConfigData => ({
                scope: readTriageConfig(this.viewConfig).scope,
                editable: readIdArray(this.viewConfig.get('triageUpdateProps')).map(toBasesId),
                gating: readIdArray(this.viewConfig.get('triageGateProps')).map(toBasesId),
                context: readIdArray(this.viewConfig.get('triageSeeProps')).map(toBasesId),
                tokens: readStringArray(this.viewConfig.get('triageTokens'))
            }),
            save: (data: TriageConfigData): void => {
                this.viewConfig.set('triageScope', data.scope)
                this.viewConfig.set('triageUpdateProps', data.editable)
                this.viewConfig.set('triageGateProps', data.gating)
                this.viewConfig.set('triageSeeProps', data.context)
                this.viewConfig.set('triageTokens', data.tokens)
                this.triageQueueKeys = null
                if (this.triageMode()) this.renderTriage()
            }
        }).open()
    }

    /**
     * Write a triage enum value. While the card still has unset gating props, the
     * view re-renders in place (so you can keep filling fields). The moment the last
     * one is filled, celebrate and auto-advance to the next card — or the "all done"
     * state when this was the last card in the queue.
     */
    private async triageSetProperty(
        card: KanbanCard | undefined,
        name: string,
        value: string | null
    ): Promise<void> {
        if (!card) return
        // Detect the moment a note's triage completes (last gating prop filled) so
        // we can celebrate it. Read before/after the write; the metadata cache is
        // fresh once the write resolves (same read the re-render below relies on).
        const cfg = readTriageConfig(this.viewConfig)
        const wasComplete = this.cardUnsetCount(card, cfg) === 0
        // Started, not awaited: the triage view renders the new value first.
        const write = this.setCardProperty(card, name, value)
        // Use the value being written everywhere below — the metadata cache
        // hasn't reparsed yet, so re-reading it here would still see the old
        // value. Without the override the immediate render recomputes data
        // identical to the pre-write screen, the signature guard skips it, and
        // the visible change lands only on the echo teardown (finding 4.2).
        const override: TriageValueOverride = { cardKey: card.key, name, value }
        const nowComplete = this.cardUnsetCount(card, cfg, override) === 0
        if (!wasComplete && nowComplete) {
            // Card fully clarified — celebrate, then jump to the next card (or the
            // done state when this was the last one).
            this.celebrateTriageComplete()
            this.triageAdvance(override)
        } else {
            this.renderTriage(override)
        }
        try {
            await write
        } catch (error) {
            log('Triage write failed; re-deriving the triage view.', 'error', error)
            new Notice('Failed to save the change.')
            this.renderTriage()
        }
    }

    /** Play the triage-complete confetti burst, when enabled in settings. */
    private celebrateTriageComplete(): void {
        if (!this.plugin.settings.triageCelebrateOnComplete) return
        if (this.rootEl) burstConfetti(this.rootEl)
    }

    /** Resolve a stored triage property id into a ref + Bases id + display label. */
    private triageRef(
        id: string
    ): { ref: PropertyRef; basesId: BasesPropertyId; label: string } | null {
        const ref = parsePropertyRef(id)
        if (!ref) return null
        const basesId: BasesPropertyId = ref.kind === 'note' ? `note.${ref.name}` : ref.id
        return { ref, basesId, label: this.config.getDisplayName(basesId) }
    }

    /** Known allowed values for a property ref (note props only; computed → []). */
    private allowedValuesForRef(card: KanbanCard, ref: PropertyRef): string[] {
        if (ref.kind !== 'note') return []
        return resolveAllowedValues(this.app, this.plugin, this.noteTypeIdFor(card), ref.name)
    }

    /** Toggle the chip-style modifier class (Settings → Card chip style) on the root. */
    private applyChipStyle(): void {
        if (!this.rootEl) return
        const style = this.plugin.settings.cardChipStyle
        this.rootEl.classList.toggle('kap-chips-minimal', style === 'minimal')
        this.rootEl.classList.toggle('kap-chips-tinted', style === 'tinted')
        this.rootEl.classList.toggle('kap-chips-rail', style === 'rail')
    }

    /**
     * Allowed values for a card field's property id, for heat coloring (cached per
     * rebuild). **Note** props → the note type's allowed values. **Formula** props
     * → the distinct values observed on the board (so a formula enum like a
     * horizon/bucket still gets a heat color). `file.*` → none.
     */
    private allowedValuesForCardField(file: TFile, id: BasesPropertyId): string[] {
        const ref = parsePropertyRef(id)
        if (!ref) return []
        if (ref.kind === 'note') {
            const typeId = this.noteTypeByPath.get(file.path)?.id ?? this.noteType.id
            const cacheKey = `${typeId}|${ref.name.toLowerCase()}`
            const cached = this.cardFieldAllowedCache.get(cacheKey)
            if (cached) return cached
            const values = resolveAllowedValues(this.app, this.plugin, typeId, ref.name)
            this.cardFieldAllowedCache.set(cacheKey, values)
            return values
        }
        if (!ref.id.startsWith('formula.')) return []
        const cacheKey = `computed|${ref.id}`
        const cached = this.cardFieldAllowedCache.get(cacheKey)
        if (cached) return cached
        const set = new Set<string>()
        for (const entry of this.entriesByPath.values()) {
            const v = entry.getValue(ref.id)
            const s = v == null ? '' : v.toString().trim()
            if (s && s !== 'null') set.add(s)
        }
        const values = [...set]
        this.cardFieldAllowedCache.set(cacheKey, values)
        return values
    }

    /**
     * Lowercased property names a note type defines (Starter Kit `.properties` +
     * local `enumProperties`), cached per render. Empty when the type is unknown
     * — callers then treat all props as applicable (no false skips).
     */
    private noteTypePropertyNames(noteTypeId: string): Set<string> {
        const cached = this.triageTypeProps.get(noteTypeId)
        if (cached) return cached
        const names = new Set<string>()
        const sk = listNoteTypes(this.app).find((t) => t.id === noteTypeId)
        for (const prop of sk?.properties ?? []) names.add(prop.name.toLowerCase())
        const local = findNoteType(this.plugin, noteTypeId)
        if (local)
            for (const name of Object.keys(local.enumProperties)) names.add(name.toLowerCase())
        this.triageTypeProps.set(noteTypeId, names)
        return names
    }

    /**
     * Count a card's unset gating properties (#53). **Type-aware (mixed boards):**
     * a `note.*` gating prop that the card's note type doesn't define is skipped
     * (not counted as unset), so a goal-only prop never flags a task. The skip
     * only applies when the type's properties are known; an unknown type counts
     * every gating prop (preserves single-type behavior).
     */
    private cardUnsetCount(
        card: KanbanCard,
        cfg: TriageConfig,
        /**
         * Optional just-written value for one note property. Obsidian's metadata
         * cache is stale right after `processFrontMatter` resolves, so a caller
         * detecting completion immediately after a write supplies the new value
         * here for the matching gate instead of re-reading the (stale) cache. The
         * other gates didn't change, so reading them from cache stays correct.
         */
        override?: { name: string; value: string | null }
    ): number {
        const typeProps = this.noteTypePropertyNames(this.noteTypeIdFor(card))
        const gates: Array<{ value: string | number | null; allowedValues: string[] | null }> = []
        for (const id of cfg.gateProps) {
            const parsed = this.triageRef(id)
            if (!parsed) continue
            if (
                parsed.ref.kind === 'note' &&
                typeProps.size > 0 &&
                !typeProps.has(parsed.ref.name.toLowerCase())
            ) {
                continue // prop not defined by this card's type — irrelevant
            }
            const allowed =
                parsed.ref.kind === 'note' ? this.allowedValuesForRef(card, parsed.ref) : []
            const isOverridden =
                override !== undefined &&
                parsed.ref.kind === 'note' &&
                parsed.ref.name.toLowerCase() === override.name.toLowerCase()
            gates.push({
                value: isOverridden ? override.value : this.readScalarProperty(card, parsed.ref),
                allowedValues: allowed.length > 0 ? allowed : null
            })
        }
        return unsetCount(gates, cfg.tokens)
    }

    /** Rank a card for the active scope: membership + worst-first weight. */
    /** {@link triageRank} by card key, applying `override` only to its own card. */
    private triageRankByKey(
        key: string,
        cfg: TriageConfig,
        override?: TriageValueOverride
    ): TriageRank {
        const card = this.cardsByKey.get(key)
        if (!card) return { include: false, weight: 0 }
        return this.triageRank(
            card,
            cfg,
            override && override.cardKey === key ? override : undefined
        )
    }

    private triageRank(
        card: KanbanCard,
        cfg: TriageConfig,
        /** Just-written value for one gate (stale cache — see {@link cardUnsetCount}). */
        override?: { name: string; value: string | null }
    ): TriageRank {
        if (cfg.scope === 'review') {
            const state = this.cardReviewState(card)
            return { include: state.due, weight: state.weight }
        }
        const n = this.cardUnsetCount(card, cfg, override)
        return { include: cfg.scope === 'all' ? true : n > 0, weight: n }
    }

    /** A card's review due-state from its review properties (issue #57). */
    private cardReviewState(card: KanbanCard): { due: boolean; weight: number } {
        const s = this.plugin.settings
        const last = parseFrontmatterDate(
            getFrontmatterValue(this.app, card.file, s.reviewedDateProperty)
        )
        const interval =
            coerceOrder(getFrontmatterValue(this.app, card.file, s.reviewIntervalProperty)) ??
            s.defaultReviewIntervalDays
        return reviewState(last, interval, startOfDay(new Date()))
    }

    /** A card's review state on the board: the `review:` filter and badge (issue #126). */
    private cardBoardReviewState(card: KanbanCard): BoardReviewState {
        const s = this.plugin.settings
        return boardReviewState(
            parseFrontmatterDate(getFrontmatterValue(this.app, card.file, s.reviewedDateProperty)),
            coerceOrder(getFrontmatterValue(this.app, card.file, s.reviewIntervalProperty)),
            s.defaultReviewIntervalDays,
            startOfDay(new Date())
        )
    }

    /** Stamp `last_reviewed` = today and increment `review_count`, then advance. */
    private async triageMarkReviewed(card: KanbanCard | undefined): Promise<void> {
        if (!card) return
        const s = this.plugin.settings
        const count = coerceOrder(getFrontmatterValue(this.app, card.file, s.reviewCountProperty))
        await setProperty(
            this.app,
            card.file,
            s.reviewedDateProperty,
            toDateKey(startOfDay(new Date()))
        )
        await setProperty(this.app, card.file, s.reviewCountProperty, (count ?? 0) + 1)
        // Marking a note reviewed completes its triage for this scope — celebrate.
        this.celebrateTriageComplete()
        this.triageAdvance()
    }

    /** Read-only review context fields (Last reviewed / Reviews / Due) for review scope. */
    private reviewContextFields(card: KanbanCard): TriageContextField[] {
        const s = this.plugin.settings
        const last = parseFrontmatterDate(
            getFrontmatterValue(this.app, card.file, s.reviewedDateProperty)
        )
        const count = coerceOrder(getFrontmatterValue(this.app, card.file, s.reviewCountProperty))
        const { weight, due } = this.cardReviewState(card)
        const dueText = !last
            ? 'never reviewed'
            : due
              ? `overdue ${String(weight)}d`
              : `in ${String(-weight)}d`
        return [
            { label: 'Last reviewed', text: last ? toDateKey(last) : 'never', progress: null },
            { label: 'Reviews', text: String(count ?? 0), progress: null },
            { label: 'Due', text: dueText, progress: null }
        ]
    }

    /**
     * Read a card scalar, substituting a just-written value for the matching
     * note property (finding 4.2). The override goes through the SAME
     * coercion the echo's re-read applies ({@link coerceSortValue} on the
     * frontmatter value), so the post-write render and the echo derive
     * identical data and the echo is absorbed by the signature guard.
     */
    private readScalarWithOverride(
        card: KanbanCard,
        ref: PropertyRef,
        override?: { name: string; value: string | null }
    ): number | string | null {
        if (
            override &&
            ref.kind === 'note' &&
            ref.name.toLowerCase() === override.name.toLowerCase()
        ) {
            return coerceSortValue(override.value)
        }
        return this.readScalarProperty(card, ref)
    }

    /** Assemble the render data for one triage card. */
    private buildTriageData(
        card: KanbanCard,
        cfg: TriageConfig,
        position: number,
        total: number,
        /** Just-written value substituted for the matching property (stale cache). */
        override?: { name: string; value: string | null }
    ): TriageCardData {
        const baseContext: TriageContextField[] =
            cfg.seeProps.length > 0
                ? cfg.seeProps
                      .map((id) => this.triageContextField(card, id, override))
                      .filter((f): f is TriageContextField => f !== null)
                : card.display.fields.map((f) => ({
                      label: f.label ?? '',
                      text: f.text,
                      progress: f.progress
                  }))
        // Review scope leads with the review status (last reviewed / count / due).
        const context =
            cfg.scope === 'review'
                ? [...this.reviewContextFields(card), ...baseContext]
                : baseContext

        const editable: TriageEditableProp[] = []
        for (const id of cfg.updateProps) {
            const parsed = this.triageRef(id)
            if (!parsed || parsed.ref.kind !== 'note') continue
            const values = this.allowedValuesForRef(card, parsed.ref)
            if (values.length === 0) continue
            const raw = this.readScalarWithOverride(card, parsed.ref, override)
            const current = raw === null || raw === '' ? null : String(raw)
            editable.push({
                name: parsed.ref.name,
                displayName: parsed.label,
                values,
                current,
                needsTriage: isPropUnset(current, cfg.tokens, values)
            })
        }

        return { title: card.display.title, context, editable, position, total, scope: cfg.scope }
    }

    /** Build one read-only context field from a stored property id, or null. */
    private triageContextField(
        card: KanbanCard,
        id: string,
        override?: { name: string; value: string | null }
    ): TriageContextField | null {
        const parsed = this.triageRef(id)
        if (!parsed) return null
        const scalar = this.readScalarWithOverride(card, parsed.ref, override)
        if (scalar === null || scalar === '') return null
        const text = String(scalar)
        return { label: parsed.label, text, progress: parseProgressField(parsed.label, text) }
    }

    /** (Re)render the toolbar's mode + action slots (the filter slot is persistent). */
    private renderToolbar(showLaneNav: boolean): void {
        if (!this.toolbarLeftEl || !this.toolbarRightEl) return
        renderViewToolbar(
            this.toolbarLeftEl,
            this.toolbarRightEl,
            {
                mode: this.viewMode(),
                showLaneNav,
                selectionMode: this.selection?.active ?? false,
                compactMode: this.compactMode(),
                contextsAvailable: this.hasAnyContextValue(),
                contextCount: getContextTerms(this.filterQuery, this.contextsProperty()).length,
                ...this.propertyPickerState(),
                disabledModes: this.plugin.settings.disabledModes
            },
            {
                onSetMode: (mode) => this.setViewMode(mode),
                onConfigure: () => this.openSettings(),
                onLanePrev: () => this.scrollLane(-1),
                onLaneNext: () => this.scrollLane(1),
                onToggleSelectionMode: () => this.selection?.toggleMode(),
                onToggleCompactMode: () => this.toggleCompactMode(),
                onOpenContextMenu: (anchorEl) => this.openContextMenu(anchorEl),
                onOpenPropertyMenu: (anchorEl) => this.openPropertyMenu(anchorEl),
                collapsedWindows: () => this.filterBar?.collapsedWindowChips() ?? null,
                onWindowToggle: (value) => this.toggleDateWindow(value)
            }
        )
    }

    // ── Per-view state latches ──────────────────────────

    /**
     * Re-arm the "load once" latches whenever Bases points this instance at a
     * different view config (see {@link ViewIdentity}), so the filter query and
     * the collapsed lanes/columns are re-read from the view being rendered now
     * instead of carrying over from the previous one.
     */
    private syncViewIdentity(): void {
        if (!this.viewIdentity.changed(this.config)) return
        // A keystroke still in flight belongs to the view we just left; letting
        // it land would write that text into THIS view's `.base` entry.
        this.debouncedFilter.cancel()
        this.filterInitialized = false
        this.collapseInitialized = false
    }

    // ── Filter bar (issue #34) ────────────────────────────────

    /** Load the persisted filter query on first rebuild and sync the input. */
    private loadFilterQuery(): void {
        if (this.filterInitialized) return
        this.filterInitialized = true
        // An embed's `filter=` param (issue #103) seeds the bar instead of the
        // persisted query; it rides the normal parse path so the match count
        // shows in the toolbar, and later edits stay ephemeral (the viewConfig
        // funnel keeps every embed write in memory). This only runs before any
        // in-embed edit: filterInitialized is only re-armed by an embed-line
        // edit (applyEmbedParams) or a view switch (syncViewIdentity).
        const stored = this.embedParams?.filter ?? this.viewConfig.get('filterQuery')
        let query = typeof stored === 'string' ? stored : ''
        // An embed's `context=` param (fast-follow) pins contexts by folding a
        // managed `<prop>:` term into the SAME query — no separate machinery,
        // ephemeral like `filter=` (this never calls this.config.set).
        const embedContexts = this.embedParams?.contexts ?? []
        if (embedContexts.length > 0) {
            query = setContextTerms(query, this.contextsProperty(), embedContexts)
        }
        this.filterQuery = query
        this.parsedQuery = parseFilterQuery(this.filterQuery)
        this.filterBar?.setValue(this.filterQuery)
    }

    /** Keystroke in the filter input: parse now, persist + re-render debounced. */
    private onFilterInput(value: string): void {
        this.filterQuery = value
        this.parsedQuery = parseFilterQuery(value)
        this.debouncedFilter()
    }

    /** Clear button / Esc: reset and re-render immediately. */
    private onFilterClear(): void {
        this.filterQuery = ''
        this.parsedQuery = parseFilterQuery('')
        this.viewConfig.set('filterQuery', '')
        this.applyFilterAndRender()
    }

    /** Persist the current query and re-render (debounced target). */
    private commitFilter(): void {
        // In embeds the funnel keeps this ephemeral (issue #103): filter edits
        // (incl. zoom, which rides setFilterQuery → here) never touch the
        // shared view config.
        this.viewConfig.set('filterQuery', this.filterQuery)
        this.applyFilterAndRender()
    }

    // ── Date-window chips (issue #145) ────────────────────────

    /** The configured chips, keeping only the keywords a chip can carry. */
    private dateWindowChips(): Array<{ value: string; label: string }> {
        return this.plugin.settings.dateWindowChips.flatMap((value) => {
            const label = windowLabel(value)
            return label === null ? [] : [{ value: value.toLowerCase(), label }]
        })
    }

    /** A chip click: switch to that window, or off when it is the active one. */
    private toggleDateWindow(value: string): void {
        const active = getWindowTerm(this.filterQuery)
        this.setFilterQuery(setWindowTerm(this.filterQuery, active === value ? null : value))
    }

    // ── Zoom / focus on children (issue #74) ──────────────────

    /** Set the query (zoom set/swap/dismiss) through the normal filter path. */
    private setFilterQuery(query: string): void {
        this.filterQuery = query
        this.parsedQuery = parseFilterQuery(query)
        this.filterBar?.setValue(query)
        this.commitFilter()
    }

    /**
     * Zoom into `card`: re-filter the board to the notes whose parent it is, by
     * writing a `parent:="Title"` exact term into the filter query (swapping
     * any previous one, so repeated zooms drill down one level at a time).
     */
    private focusOnChildren(card: KanbanCard): void {
        this.focusOnParent(card.display.title)
    }

    /**
     * Zoom to the direct children of the note titled `title` (from a card's ▲
     * parents badge: the card and its siblings under that parent). Same
     * mechanism as {@link focusOnChildren} — only the source of the title differs.
     */
    private focusOnParent(title: string): void {
        this.setFilterQuery(setZoomTerm(this.filterQuery, title, 'parent'))
    }

    /**
     * Zoom to ALL descendants of the note titled `title` (`ancestor:=` — the
     * whole subtree: children, grandchildren, …, climbed through the board's
     * notes), from the card's own zoom or a ▲ parents badge.
     */
    private focusOnDescendants(title: string): void {
        this.setFilterQuery(setZoomTerm(this.filterQuery, title, 'ancestor'))
    }

    /** Chip ✕: remove only the zoom term; the rest of the query survives. */
    private clearChildFocus(): void {
        this.setFilterQuery(removeZoomTerm(this.filterQuery))
    }

    /** Chip label click: best-effort resolve the focused parent note by title. */
    private openParentByTitle(title: string): void {
        const file = this.app.metadataCache.getFirstLinkpathDest(title, '')
        if (file) void this.app.workspace.getLeaf(false).openFile(file)
    }

    // ── GTD contexts (filter-only) ────────────────────────────

    /** The global contexts property name (default-on-missing to the constant). */
    private contextsProperty(): string {
        return this.plugin.settings.defaultContextsProperty || DEFAULT_CONTEXTS_PROPERTY
    }

    /**
     * The union of GTD context values across the built card set, de-duped
     * case-insensitively with original casing preserved. Read lazily (on menu
     * open) from the already-built `allCards` — never triggers a rebuild. Values
     * come from the raw frontmatter (original casing), not the lowercased search
     * index, so the menu/chips display `@Work` as typed.
     */
    private availableContextValues(): string[] {
        const byLower = new Map<string, string>()
        for (const card of this.allCards) {
            for (const value of card.contexts) {
                const key = value.toLowerCase()
                if (!byLower.has(key)) byLower.set(key, value)
            }
        }
        return Array.from(byLower.values()).sort((a, b) =>
            a.localeCompare(b, undefined, { sensitivity: 'base' })
        )
    }

    /** Whether any built card carries a GTD context (drives the switcher's empty state). */
    private hasAnyContextValue(): boolean {
        return this.allCards.some((card) => card.contexts.length > 0)
    }

    // ── Property picker ───────────────────────────────────────

    /**
     * The enum properties the board's note types define (the board's type and
     * every type recognized on its cards), merged by name. The status and
     * contexts properties and reserved qualifier names are left out: they have
     * their own controls or a built-in meaning.
     */
    private boardEnumProperties(): BoardEnumProperty[] {
        const types = new Map<string, string>([[this.noteType.id, this.noteType.name]])
        for (const type of this.noteTypeByPath.values()) {
            if (type) types.set(type.id, type.name)
        }
        const excluded = new Set<string>([
            ...RESERVED_QUALIFIER_NAMES,
            'context',
            this.contextsProperty().toLowerCase()
        ])
        if (this.statusProperty) excluded.add(this.statusProperty.toLowerCase())
        return mergeBoardEnumProperties(
            [...types].map(([id, name]) => ({
                type: name,
                properties: listEnumProperties(this.app, this.plugin, id)
            })),
            excluded
        )
    }

    /** Whether the picker shows, and how many of its properties the query filters on. */
    private propertyPickerState(): { propertiesAvailable: boolean; propertyFilterCount: number } {
        const properties = this.boardEnumProperties()
        return {
            propertiesAvailable: properties.length > 0,
            propertyFilterCount: properties.filter(
                (p) => getContextTerms(this.filterQuery, p.name).length > 0
            ).length
        }
    }

    /**
     * The property picker, step one: the board's enum properties. On a mixed
     * board each entry names the note types defining it, since a property
     * term hides the cards that lack the property.
     */
    private openPropertyMenu(anchorEl: HTMLElement): void {
        const properties = this.boardEnumProperties()
        const mixed = new Set(properties.flatMap((p) => p.types)).size > 1
        const menu = new Menu()
        for (const property of properties) {
            const selected = getContextTerms(this.filterQuery, property.name).length
            const types = mixed ? ` · ${property.types.join(', ')}` : ''
            const count = selected > 0 ? ` (${String(selected)})` : ''
            menu.addItem((item) => {
                item.setTitle(`${property.displayName}${count}${types}`)
                    .setChecked(selected > 0)
                    .onClick(() => this.openPropertyValueMenu(anchorEl, property))
            })
        }
        const rect = anchorEl.getBoundingClientRect()
        menu.showAtPosition({ x: rect.left, y: rect.bottom })
    }

    /**
     * Step two: the property's allowed values as checkboxes (labels without
     * their sort prefix). Picks live as ONE managed `<prop>:="v1","v2"` term in
     * the query, the same helpers as the context term, so they OR together,
     * combine with the typed query, show in the box and are saved with the view.
     */
    private openPropertyValueMenu(anchorEl: HTMLElement, property: BoardEnumProperty): void {
        const selected = getContextTerms(this.filterQuery, property.name)
        const selectedLower = new Set(selected.map((v) => v.toLowerCase()))
        const menu = new Menu()
        menu.addItem((item) => item.setTitle(property.displayName).setIsLabel(true))
        for (const value of property.values) {
            menu.addItem((item) => {
                item.setTitle(splitStatusValue(value).label)
                    .setChecked(selectedLower.has(value.toLowerCase()))
                    .onClick(() => this.togglePropertyValue(property.name, value))
            })
        }
        if (selected.length > 0) {
            menu.addSeparator()
            menu.addItem((item) =>
                item
                    .setTitle(`Clear ${property.displayName}`)
                    .setIcon('x')
                    .onClick(() =>
                        this.setFilterQuery(setContextTerms(this.filterQuery, property.name, []))
                    )
            )
        }
        const rect = anchorEl.getBoundingClientRect()
        menu.showAtPosition({ x: rect.left, y: rect.bottom })
    }

    /** Add or remove one value of a property in its managed filter term. */
    private togglePropertyValue(name: string, value: string): void {
        const current = getContextTerms(this.filterQuery, name)
        const lower = value.toLowerCase()
        const next = current.some((v) => v.toLowerCase() === lower)
            ? current.filter((v) => v.toLowerCase() !== lower)
            : [...current, value]
        this.setFilterQuery(setContextTerms(this.filterQuery, name, next))
    }

    /**
     * Open the context switcher: an Obsidian `Menu` of checkboxes, one per
     * available context value. Toggling recomputes the selected set (matched
     * case-insensitively against the raw available values) and routes it through
     * `setFilterQuery` (the single funnel), so the change persists per-view and
     * re-renders like any filter change. No note-frontmatter is written.
     */
    private openContextMenu(anchorEl: HTMLElement): void {
        const prop = this.contextsProperty()
        const available = this.availableContextValues()
        const selected = getContextTerms(this.filterQuery, prop)
        const selectedLower = new Set(selected.map((v) => v.toLowerCase()))
        const menu = new Menu()
        for (const value of available) {
            const isSelected = selectedLower.has(value.toLowerCase())
            menu.addItem((item) => {
                item.setTitle(value)
                    .setChecked(isSelected)
                    .onClick(() => this.toggleContextValue(value))
            })
        }
        const rect = anchorEl.getBoundingClientRect()
        menu.showAtPosition({ x: rect.left, y: rect.bottom })
    }

    /**
     * Toggle one context value in the managed filter term. Recomputes the full
     * selected set from the raw query (preserving original casing) and writes it
     * back through `setFilterQuery` as ONE OR-ed token.
     */
    private toggleContextValue(value: string): void {
        const prop = this.contextsProperty()
        const current = getContextTerms(this.filterQuery, prop)
        const lower = value.toLowerCase()
        const next = current.some((v) => v.toLowerCase() === lower)
            ? current.filter((v) => v.toLowerCase() !== lower)
            : [...current, value]
        this.setFilterQuery(setContextTerms(this.filterQuery, prop, next))
    }

    /** Chip ✕: remove only that context value; the rest of the query survives. */
    private dismissContext(value: string): void {
        const prop = this.contextsProperty()
        const lower = value.toLowerCase()
        const remaining = getContextTerms(this.filterQuery, prop).filter(
            (v) => v.toLowerCase() !== lower
        )
        this.setFilterQuery(setContextTerms(this.filterQuery, prop, remaining))
    }

    /**
     * The context legend for calendar/timeline: every context on the board
     * (unfiltered), with `active` = currently pinned in the filter. Drives the
     * color key + click-to-filter. Empty when the board has no contexts.
     */
    private contextLegend(): ContextLegendItem[] {
        const active = new Set(
            getContextTerms(this.filterQuery, this.contextsProperty()).map((v) => v.toLowerCase())
        )
        return this.availableContextValues().map((value) => ({
            value,
            active: active.has(value.toLowerCase())
        }))
    }

    // ── Card-menu context writes (list add/remove) ────────────

    /** The card-menu "Contexts" submenu payload: board values + the card's own. */
    private contextValuesFor(card: KanbanCard): { values: string[]; current: string[] } | null {
        return { values: this.availableContextValues(), current: this.liveCard(card).contexts }
    }

    /**
     * Toggle one context on a card's note: optimistic (mutate `card.contexts`
     * and re-render before the write), then a LIST add/remove — never a scalar
     * overwrite — with case-insensitive dedupe. On failure, restore and re-render.
     */
    private async toggleCardContext(
        cardRef: KanbanCard,
        value: string,
        present: boolean
    ): Promise<void> {
        const card = this.liveCard(cardRef)
        const prop = this.contextsProperty()
        const lower = value.toLowerCase()
        const before = card.contexts
        card.contexts = present
            ? before.filter((v) => v.toLowerCase() !== lower)
            : [...before, value]
        this.applyFilterAndRender()
        const matches = (item: unknown): boolean =>
            typeof item === 'string' && item.toLowerCase() === lower
        try {
            if (present) await removeFromListProperty(this.app, card.file, prop, value, matches)
            else await appendToListProperty(this.app, card.file, prop, value, matches)
        } catch (error) {
            card.contexts = before
            this.applyFilterAndRender()
            log('Failed to update contexts', 'error', error)
        }
    }

    /** Prompt for a brand-new context and add it to the card (skips a duplicate). */
    private promptNewContext(cardRef: KanbanCard): void {
        const card = this.liveCard(cardRef)
        new TextPromptModal(this.app, 'Add context', 'e.g. @work', 'Add', (value) => {
            const exists = card.contexts.some((v) => v.toLowerCase() === value.toLowerCase())
            if (exists) return
            void this.toggleCardContext(card, value, false)
        }).open()
    }

    /** The `due:` evaluation context (today + calendar period ranges). */
    private filterContext(): FilterContext {
        const today = startOfDay(new Date())
        const firstDay = this.plugin.settings.firstDayOfWeek
        return {
            today,
            // `context:` / `contexts:` aliases resolve to the configured
            // contexts property (issue #166).
            contextsProp: this.contextsProperty().toLowerCase(),
            // Unit-suffixed `estimate:` values convert through the global
            // minutes-per-day setting (issue #169).
            minutesPerDay: this.plugin.settings.minutesPerDay,
            // `this` in a filter names the note that embeds the view (issue #239).
            hostNote: this.hostNote(),
            periods: {
                week: periodRange('week', today, firstDay),
                month: periodRange('month', today, firstDay),
                quarter: periodRange('quarter', today, firstDay),
                year: periodRange('year', today, firstDay)
            }
        }
    }

    /** Smooth-scroll the swimlane container to the previous/next lane. */
    private scrollLane(direction: number): void {
        const lanesEl = this.boardEl?.querySelector<HTMLElement>(':scope > .kap-lanes')
        if (!lanesEl) return
        const lanes = Array.from(lanesEl.querySelectorAll<HTMLElement>(':scope > .kap-lane'))
        if (lanes.length === 0) return
        const containerTop = lanesEl.getBoundingClientRect().top
        const tops = lanes.map(
            (l) => l.getBoundingClientRect().top - containerTop + lanesEl.scrollTop
        )
        const current = tops.reduce((acc, top, i) => (top <= lanesEl.scrollTop + 4 ? i : acc), 0)
        const target = Math.max(0, Math.min(lanes.length - 1, current + direction))
        const targetTop = tops[target]
        if (targetTop === undefined) return
        // Obsidian's Electron build doesn't honor smooth scrollTo on overflow
        // containers, so jump instantly.
        lanesEl.scrollTo({ top: targetTop, behavior: 'auto' })
    }

    /** Persist the board/calendar mode and re-render in place (rebuild() re-renders the toolbar). */

    /**
     * Container resized: re-evaluate both panels' auto-collapse and re-equalize
     * card heights (a narrower column rewraps titles, changing the tallest card).
     * The timeline re-renders outright — its px width gates (resize handles,
     * duration tag) are decided at render time and go stale as bars re-flow
     * (issue #80); this also covers a hidden→visible leaf, which measures 0
     * while hidden and fires the ResizeObserver when revealed. That re-render
     * goes through {@link applyFilterAndRender}, NOT the full rebuild — a
     * resize never changes the card set (issue #105, finding 2.4), and the
     * render-signature gate (which includes the track width) turns
     * width-unchanged ticks into no-ops. The timeline panel evaluation runs
     * BEFORE it — it only re-renders itself on a width-CATEGORY change
     * (memoized), so the resize render storm never fights it.
     */
    private onResize(): void {
        // A hidden leaf measures 0×0: every card/track would read 0, so any
        // work here is wasted or destructive (issue #105, finding 5.5). The
        // reveal fires the observer again with real dimensions.
        const boardEl = this.boardEl
        if (!boardEl || (boardEl.offsetWidth === 0 && boardEl.offsetHeight === 0)) return
        // Revealed or resized: covers that now sit near view can load.
        this.lazyImages.sync(boardEl)
        // Embed detection (issue #103) may have been skipped while the root
        // was detached; a real-dimension tick means it is attached now. A
        // just-detected embed rebuilds so mode/filter overrides apply.
        if (!this.embedChecked) {
            this.detectEmbed()
            if (this.isEmbedded()) {
                this.rebuild()
                return
            }
            // Not an embed: the passes that ran while the root was detached
            // drew nothing (applyFilterAndRenderInner), so draw now.
            if (this.embedChecked) this.applyFilterAndRender()
        }
        this.calendar?.evaluatePanelAutoCollapse()
        this.timeline?.evaluatePanelAutoCollapse()
        this.wbs?.evaluatePanelAutoCollapse()
        // Ideal week: the day window re-fits the pane height (phase G).
        this.week?.onResize()
        // Height-only resizes (selection bar, empty-state toggles) cannot
        // change card wrapping — re-equalize only when the width changed
        // since the last pass (finding 5.5).
        if (boardEl.offsetWidth !== this.lastEqualizeWidth) this.equalizeCardHeights()
        // Timeline: %-geometry reflows in pure CSS — re-render only when the
        // new width flips a px-gated affordance (finding N1).
        if (this.timelineMode() && (this.timeline?.resizeNeedsRender() ?? true)) {
            this.applyFilterAndRender()
        }
    }

    // ── Archiving ─────────────────────────────────────────────

    /** Whether the card's note type has a (non-blank) archive folder configured. */
    private archivingConfigured(card: KanbanCard): boolean {
        return this.archiveConfigFor(card).archiveFolder.trim().length > 0
    }

    /**
     * Auto-archive when a card transitions INTO its note type's trigger status.
     * Returns true when the note was archived (caller then skips order writes).
     * Opt-in: no trigger status, no archive folder, or a non-transition is a no-op.
     */
    /**
     * Whether moving `card` to `newStatus` would trigger auto-archiving (a
     * transition INTO a configured trigger status, with an archive folder set).
     * Pure predicate, so {@link applyMove} can keep that case off the optimistic
     * path (the note leaves the board).
     */
    private willAutoArchive(card: KanbanCard, newStatus: string | null): boolean {
        if (newStatus === null || card.statusValue === newStatus) return false
        // With a grace period and a done-date clock source the transition
        // does not archive: the card stays until the board-load sweep finds
        // its done date old enough (`runArchiveSweep`).
        return this.graceDecisionFor(card, newStatus, new Date()).kind === 'immediate'
    }

    /** The archive-grace decision for `card` sitting in (or entering) `status`. */
    private graceDecisionFor(
        card: KanbanCard,
        status: string | null,
        today: Date
    ): ReturnType<typeof graceDecision> {
        const archive = this.archiveConfigFor(card)
        return graceDecision({
            archive,
            status,
            // A Starter Kit–mirrored type carries its own delay; the global
            // grace period applies to plugin-owned types.
            graceDays: archive.graceDays ?? this.plugin.settings.archiveGraceDays,
            read: (name) => getFrontmatterValue(this.app, card.file, name),
            today
        })
    }

    /**
     * A transition into a trigger status whose archive is deferred by the
     * grace period must leave a done date behind, or the sweep could never
     * age the note: when the type's automations did not just write one of
     * the done-date properties (`written` — the cache has not echoed them
     * yet) and none is set, stamp the first with today.
     */
    private async stampDeferredDoneDate(
        card: KanbanCard,
        newStatus: string | null,
        written: ReadonlySet<string>
    ): Promise<void> {
        const now = new Date()
        const decision = this.graceDecisionFor(card, newStatus, now)
        if (decision.kind !== 'stamp') return
        const archive = this.archiveConfigFor(card)
        if (archive.doneDateProperties.some((p) => written.has(p.trim().toLowerCase()))) return
        const property = this.stampPropertyFor(card, newStatus)
        if (property) await this.stampDoneDate(card, property, now)
    }

    /**
     * The done-date property to stamp for `card` in `status`: what its type's
     * automations would write on that transition, else the first listed.
     */
    private stampPropertyFor(card: KanbanCard, status: string | null): string {
        return (
            stampProperty(
                this.archiveConfigFor(card),
                status,
                this.automationRulesForPath(card.key),
                this.doneConfigFor(card)
            ) ?? ''
        )
    }

    /** Write `property: YYYY-MM-DD` and keep the automation snapshot in step. */
    private async stampDoneDate(card: KanbanCard, property: string, now: Date): Promise<void> {
        const value = isoDate(now)
        await setProperty(this.app, card.file, property, value)
        const snapshot = this.automationSnapshot.get(card.key)
        const name = property.toLowerCase()
        if (snapshot?.has(name)) snapshot.set(name, value)
    }

    /**
     * Archive grace sweep (board load + the "Archive aged done notes"
     * command): every card in an auto-archive status whose done date is at
     * least `archiveGraceDays` old is archived; a card there with no done
     * date gets one stamped (today) so its clock starts. Sweeps serialize
     * across views, and a card is re-checked against the vault before its
     * move so a note another board (or anything else) already archived is
     * simply skipped. Optimistic like bulk archive: the aged cards leave the
     * model up front, failed moves come back.
     */
    async runArchiveSweep(): Promise<void> {
        const anyTypeDelay = this.plugin.settings.noteTypes.some(
            (t) => (t.archive.graceDays ?? 0) > 0
        )
        if (this.plugin.settings.archiveGraceDays <= 0 && !anyTypeDelay) return
        // A failed sweep must not poison the chain for every later one.
        archiveSweepChain = archiveSweepChain.then(() =>
            this.sweepAgedNotes().catch((error: unknown) => {
                log('Archive sweep failed.', 'error', error)
                if (this.lastArchiveSweep) {
                    this.lastArchiveSweep.error =
                        error instanceof Error ? error.message : String(error)
                }
            })
        )
        return archiveSweepChain
    }

    private async sweepAgedNotes(): Promise<void> {
        const now = new Date()
        const prefixes = this.archiveFolderPrefixes()
        const aged: KanbanCard[] = []
        const stamp: Array<{ card: KanbanCard; property: string }> = []
        for (const card of this.allCards) {
            if (isArchivedPath(card.key, prefixes)) continue
            const decision = this.graceDecisionFor(card, card.statusValue, now)
            if (decision.kind === 'aged') aged.push(card)
            else if (decision.kind === 'stamp') {
                stamp.push({ card, property: this.stampPropertyFor(card, card.statusValue) })
            }
        }
        this.lastArchiveSweep = {
            at: now.toISOString(),
            cards: this.allCards.length,
            aged: aged.length,
            stamp: stamp.length,
            archived: 0,
            stamped: 0,
            failed: 0
        }
        if (aged.length === 0 && stamp.length === 0) return
        const live = (card: KanbanCard): boolean =>
            this.app.vault.getAbstractFileByPath(card.key) === card.file
        const dropped = new Set(aged.map((c) => c.key))
        this.allCards = this.allCards.filter((c) => !dropped.has(c.key))
        this.applyFilterAndRender()
        let archived = 0
        let stamped = 0
        const failed: KanbanCard[] = []
        await this.withRebuildsSuppressed(async () => {
            for (const { card, property } of stamp) {
                if (!property || !live(card)) continue
                try {
                    await this.stampDoneDate(card, property, now)
                    stamped++
                } catch (error: unknown) {
                    log(`Sweep: stamping ${property} failed for "${card.key}".`, 'error', error)
                }
            }
            for (const card of aged) {
                if (!live(card)) continue // archived out of band meanwhile
                try {
                    await this.runArchiveAutomations(card)
                } catch (error: unknown) {
                    log('Archive automations failed; archiving anyway.', 'error', error)
                }
                const result = await archiveNote(this.app, card.file, this.archiveConfigFor(card))
                if (result.ok) archived++
                else failed.push(card)
            }
        })
        if (failed.length > 0) {
            const have = new Set(this.allCards.map((c) => c.key))
            this.allCards = [...this.allCards, ...failed.filter((c) => !have.has(c.key))]
            this.applyFilterAndRender()
        }
        Object.assign(this.lastArchiveSweep, { archived, stamped, failed: failed.length })
        if (archived === 0 && stamped === 0 && failed.length === 0) return
        const parts: string[] = []
        if (archived > 0) parts.push(`archived ${String(archived)} aged note(s)`)
        if (stamped > 0) parts.push(`stamped ${String(stamped)} done date(s)`)
        if (failed.length > 0) parts.push(`${String(failed.length)} failed`)
        const summary = parts.join(', ')
        new Notice(`Archive sweep: ${summary.charAt(0).toUpperCase()}${summary.slice(1)}.`)
    }

    private async maybeAutoArchive(card: KanbanCard, newStatus: string | null): Promise<boolean> {
        if (!this.willAutoArchive(card, newStatus)) return false
        const archive = this.archiveConfigFor(card)
        await this.runArchiveAutomations(card)
        const result = await archiveNote(this.app, card.file, archive)
        if (result.ok) {
            new Notice(`Archived "${card.title}" to ${result.destPath}`)
            return true
        }
        if (result.reason === 'error') {
            new Notice(`Archive failed: ${result.message ?? 'unknown error'}`)
        }
        return false
    }

    /** Manual archive (context menu). Warns about active relationships, then moves. */
    private async archiveCard(card: KanbanCard): Promise<void> {
        const archive = this.archiveConfigFor(card)
        if (archive.archiveFolder.trim().length === 0) {
            new Notice(
                'No archive folder configured for this note type. Set one in Configure board → Archiving.'
            )
            return
        }
        this.warnActiveRelationships(card)
        await this.runArchiveAutomations(card)
        const result = await archiveNote(this.app, card.file, archive)
        if (result.ok) new Notice(`Archived "${card.title}" to ${result.destPath}`)
        else if (result.reason === 'error') {
            new Notice(`Archive failed: ${result.message ?? 'unknown error'}`)
        }
        // The moved note no longer matches the Base filter → onDataUpdated rebuilds.
    }

    /** Non-blocking heads-up when archiving a note with active children/blockers. */
    private warnActiveRelationships(card: KanbanCard): void {
        const children = card.relationships.child.length
        const blockers = card.relationships.blocked_by.length
        if (children === 0 && blockers === 0) return
        const parts: string[] = []
        if (children > 0) parts.push(`${String(children)} child note(s)`)
        if (blockers > 0) parts.push(`${String(blockers)} blocker(s)`)
        new Notice(
            `Archiving "${card.title}" — it still has ${parts.join(' and ')}. Links are kept.`
        )
    }
}
