# Business Rules

This document defines the core business rules. These rules MUST be respected in all implementations unless explicitly approved otherwise.

---

## Documentation Guidelines

When a new business rule is mentioned:

1. Add it to this document immediately
2. Use a concise format (single line or brief paragraph)
3. Maintain precision - do not lose important details for brevity
4. Include rationale where it adds clarity

---

## Product Invariants (Kanban Action Planner)

1. **Bases-native view.** The plugin's core is a custom Obsidian Bases view registered via
   `registerBasesView`; a Base may host `0..n` Kanban views, and the Base's own filters
   select the notes. Notes are read from `this.data.data`; per-view state lives in
   `this.config`; frontmatter is written via `app.fileManager.processFrontMatter`.
2. **Status drives columns; columns come from a strong definition, never observed values.**
   The status property is auto-detected: the configured name, else a field literally named
   `status`, else none; never a guess from another field (same rule as the Starter Kit, whose
   explicit status declaration wins when present; a stale guess mirrored by an older version
   is dropped). The column **set** is defined
   explicitly — precedence: per-view `statuses` list (a **whole-board override** that forces one
   shared set on every lane) → the note type's allowed values → global `defaultStatuses`. On a
   **mixed board with note-type lanes**, the set is resolved **per lane**: each lane carries its
   own type's vocabulary, colors, and WIP limits (Ungrouped lane = the board set; every
   Starter Kit type on the board is mirrored when the board loads, so a lane never borrows
   another type's columns because its own type was never a board's dominant type); column
   **drag-reorder is disabled** there (a Notice explains; order comes from each type). Columns
   are NEVER created from values observed in notes (avoids stale columns from typos/invalid
   data). With no definition, all notes sit in a single **Unmapped** column; notes with
   missing/undefined status also go there. **Unmapped is hidden when empty** and sits **first**
   (left) by default — flow Unmapped → … → Done; a per-view `unmappedPosition` option can move
   it last. "Show empty columns" controls visibility of defined-but-empty columns.
   **A card's own recognized note type is authoritative for every status write** (owner-approved):
   a card is never assigned a status outside its own type's vocabulary, and every status
   read/write uses the card's own type's status property (per-view `statusProperty` override
   still wins for all cards). The shared **Default** note type is never authoritative: its stored
   `statusProperty` is a stale snapshot of the global default, so unrecognized notes (and cards
   created in a Default lane) use the board's detected property (issue #188, `resolveWriteStatusProperty`).
   In the UI the status property is labelled **Column property** (values: **Column values**); the
   stored keys (`statusProperty`, `statuses`, `defaultStatusProperty`, `defaultStatuses`) are
   unchanged for backward compatibility. A **List-typed status property** (`status: [Doing]`,
   issue #219) reads as its first non-empty entry (later entries ignored); every status write
   keeps the property's shape (`[value]` for a list, `setStatusProperty`). Consequences: the card menu's Set status lists the card's own
   type's values; bulk multi-select Set status requires a single-type selection (mixed
   selections get a Notice); drops resolve the value from the target lane's own column set.
3. **No state machine (for now).** All status transitions are allowed (drag or right-click).
   The data model stays open to add an allowed-transitions layer later, but none is built.
4. **Order persisted to the note, not plugin data.** Manual order is written to a
   configurable property (default `manual_order`) using **fractional float midpoints**
   (one note write per move). Orders the plugin ASSIGNS (new cards, rebalanced runs, the
   normalizer) are spaced `ORDER_STEP` = 1024 apart; values are rounded to the fewest decimals
   that keep `MIN_ORDER_GAP` (1e-6) between neighbours (no float tails), and a gap below it counts
   as no room. When no midpoint exists (duplicate/unset orders, float-precision
   exhaustion) only the **smallest run of cards around the drop point** is rewritten
   (`planInsertion`), never the whole column: a full renumber of a large column flooded the
   metadata cache (re-parses ~30s late) and snapped cards back. Unordered cards sort last; a drop
   below more than `MAX_NUMBERED_UNORDERED` (20) of them lands at the top of the unordered group
   instead of numbering them all. Ordering scope is per-column. See rule 66 for the background
   normalizer.
5. **Note types + Starter Kit.** Config uses reusable note types. When the Obsidian
   Starter Kit plugin (`obsidian-starter-kit`) is present, its note-type config is the
   **read-only source of truth**, but always **mirrored into a local snapshot** so note types
   survive SK being disabled/removed and support local overrides. When SK is absent,
   note types are fully local read/write. SK is feature-detected (no API versioning): every
   SK capability, `getNoteTypeRelationships` (rule 71) included, is used by **method presence**
   only, never by version check.
6. **Kanban-owned presentation.** Colors (theme-aware palette + custom hex; column bg =
   translucent shade of card color), calendar mappings, and swimlane grouping are owned by
   this plugin (SK does not define them). **Relationships are plugin-owned until the Starter
   Kit declares them** (`getNoteTypeRelationships`, rule 71): a type whose SK declares
   relationships mirrors them read-only; otherwise the local rules apply and are editable; the
   tag heuristic ("Detect children by tag") is always plugin-owned. Card _field_ content is
   **not** owned — it comes from the Bases view's own property selection (rule 8).
7. **Configurable swimlanes (issue #2).** Lanes are grouped by a configurable key: none /
   note type / an arbitrary property; an **Ungrouped** lane collects missing values and is
   hidden when empty. **Mixed-board auto-grouping** (owner-approved): with no per-view override
   and a `none` profile grouping, a board showing **more than one recognized note type**
   auto-groups lanes **by note type** (`resolveEffectiveLaneGrouping`, pure) — each type gets
   its own lane and, per rule 2, its own column set. An explicit per-view **None** keeps the
   flat board. A **List-typed** grouping property groups on its first usable entry
   (`normalizeLaneValue` = `normalizeStatusValue`); a cross-lane drag replaces only that entry
   and keeps the rest (`setLaneProperty` / `replaceLeadingListValue`), and its lane value is held
   by a pending-write mask (`pendingLaneWrites`, same `resolvePendingWrite` rules as status moves) so
   a lagging cache cannot pull the card back into its source lane.
8. **Cards show the Bases view's properties (issue #50).** Each card renders the view's
   configured properties (`config.getOrder()` — the standard Bases **Properties** selection),
   one labelled field per property, in order, read per card via `BasesEntry.getValue` and
   labelled by `getDisplayName`. Works uniformly for `note.*` / `formula.*` / `file.*` columns,
   so a base **formula** (e.g. a `priority_score`) shows on the card with no special handling.
   The `file.name` property is the card **title** (never a field); empty/unset values
   (including `NullValue` → `"null"`) are skipped. Clicking a card opens the note. The note's
   **red due-date** still shows regardless of the property selection. Changing the view's
   properties re-renders cards through the normal Bases update. Relationships are rendered
   **separately** from `KanbanCard.relationships`, not as view-property fields. (The old
   per-note-type card-presentation config — title source, body fields, cover image, value
   wrapping — was removed with #50 part 3; no back-compat.)
   8c. **Scannable field rendering (`card-display.service.ts`, pure helpers).** Enum values are
   **heat-colored** by rank: `heatLevel(value, allowedValues)` ranks by the numeric `NN -` prefix
   (robust to allowed-list order; highest prefix = coolest, e.g. a `99 - TBD` sentinel) into
   buckets 0 (warm) … 4 (cool) → `kap-card-field-heat-N` (Obsidian `--color-*` tints, theme-aware).
   The `NN -` prefix is **stripped** for display (`stripEnumPrefix`, requires whitespace before the
   dash so ISO dates are untouched). A **numeric formula** value → a filled accent **badge**
   (`kap-card-field-badge`). Percentages → progress bar. Ranking scale: **note** props use the note
   type's allowed values; **formula** props use the distinct values observed on the board (so a
   formula enum isn't arbitrarily neutral) — resolved per card and cached per rebuild
   (`cardFieldAllowedCache`); no rankable scale ⇒ neutral. The field tone/heat is part of the card
   signature so reconciliation re-renders on change.
   8d. **Chip style is a global setting (`cardChipStyle`).** One look-and-feel preference for all
   boards: `minimal` (default — no fills, a faint label + heat-colored value as a vertical stat
   list), `tinted` (flat color-filled pills), or `rail` (neutral pills + a colored left edge). The
   data classes are identical; the view toggles a `.kap-chips-{style}` modifier on `.kap-root`
   (`applyChipStyle`) and the stylesheet does the rest. Set in the plugin settings tab; **not** a
   per-view option.
   8a. **Uniform card size.** All cards are the same height board-wide, sized to the
   content-tallest card's natural height (recomputed on container resize and whenever a
   height input changes — visible card content, visible column structure, collapse state,
   compact flag — via `boardHeightsSignature`; a pure move/reorder skips the re-measure,
   its two full-board style invalidations being the DOM pass's dominant cost — approved
   2026-08-28. Published as the `--kap-card-height` CSS var, applied as `min-height`). No card
   content is ever clipped, except the title, which clamps to three lines with an ellipsis (full
   title as tooltip) so one long note name can't inflate every card (issue #207). Cards keep their natural height (`flex: none` so the
   height-constrained column scrolls instead of shrinking cards); sparser cards get matching
   whitespace. **Under column virtualization (rule 69)** the max is taken over the cards that can
   be measured: mounted cards, a few probe cards per long column (longest titles, richest bodies,
   covered cards) and the heights measured earlier in the session for unchanged cards at the same
   width. A card mounted later that is still taller raises the height board-wide, with each long
   column re-anchored on the card at its top; it never shrinks while scrolling (decision of issue
   #111: keep ONE board-wide height, not per-window heights).
9. **Relationships.** Roles parent/sibling/child/`blocked_by` detected via explicit
   link-properties (primary) and a tag+link heuristic (secondary); inverses via reverse
   lookup. Non-empty `blocked_by` flags the card and enables navigate-to-blockers + filter;
   no auto-transition. **A role configured as "None"** (empty link-property and no heuristic)
   is fully off: it gets **no** related notes from any source — not direct, not inverse of an
   active opposite role, not heuristic — so its badge never appears for that note type.
   **Blockers may be off-board; archived blockers drop (issue #13).** A `blocked_by` link counts
   even when the blocker is on **another board** (a task blocked by a project) — direct links are
   resolved against the whole vault, not the board. A blocker stops counting only when it is
   **archived**: the service drops any `blocked_by` target whose note lives under a configured
   archive folder (matched by the folder template's static prefix, before the first `{{` —
   `domain/archive-paths.ts`; prefixes gathered across all note types). Navigational roles
   (parent/child/sibling) are not archive-filtered. **Live refresh:** because relationships are
   read-only and resolved from the metadata cache, the view also rebuilds on
   `metadataCache.on('changed')` for any note currently on the board — so editing a `blocked_by`
   link (or any frontmatter) in place updates the card without a reload, even when the Base result
   set is unchanged (`onDataUpdated` alone would miss it). **The vault is the authority on
   existence:** a Bases result is a snapshot, and Bases does not re-run its query while the leaf is
   hidden, so every consumer of the result (`files()`, `entriesByPath`) drops entries whose file no
   longer exists — otherwise deleting a note from elsewhere in Obsidian leaves a ghost card on the
   board (and the plugin reads a missing file). The `delete`/`rename` listeners still match against
   the RAW result paths (`entryPaths()`), or the just-deleted note would schedule no rebuild.
   **Editable from the board (issue #14, supersedes the former read-only rule).** A card's
   right-click **Relationships** submenu can **add** (per role with a non-empty link-property — "None"
   roles are not addable) and **remove** a relationship. Writes manage **direct** links only — the
   wikilinks physically stored in _this note's own_ role link-property — using the card's own
   type's `roleProperties` so writes and reads agree. Inverse-derived and heuristic relations stay
   read-only (they live on the other note / are computed). Adds store the canonical `[[wikilink]]`
   form and dedup by resolved path; removes keep an emptied list as `[]` and drop a removed scalar link with its key (rule 80). The metadata-cache
   refresh above re-renders badges/blocked state live after a write.
   **Per-type resolution on mixed boards (owner, supersedes the former dominant-type rule).**
   Every file's role link-properties, active roles, and heuristics come from its **OWN
   recognized note type** (`resolveBoardRelationships` with a `noteTypeForPath` resolver): on
   one board a task reads/writes its parent in `related_projects` while a project uses
   `related_goals` — so cross-type chains (goal ← project ← task) resolve fully in-board.
   Unrecognized files fall back to the active note type. Inverse relations land on the
   receiver only when the role is active **for the receiver's own type** (per-record
   `activeRoles`); heuristic rules are collected from every type present and scoped to
   **targets of their owning type** (`HeuristicRule.targetTypeId`). Every relationship
   WRITE (menus, WBS re-parent/detach, Set parent…) targets the owning note's own role
   property (`relationshipPropertiesForPath`); the WBS host exposes
   `parentPropertiesForPath`/`childPropertiesForPath` (every property of the role: reads and
   removals) and `parentPropertyFor`/`childPropertyFor` (the ONE property a new link goes to,
   rule 71), each per the note's own type. **A role may have several link properties, each
   scoped to target note types: rules 70-71.**
10. **Calendar mode.** A toggle adds a collapsible "Scheduling" panel (Unplanned /
    No-Deadline tabs; title always visible, vertical when collapsed; each tab's backlog is
    **grouped by note type → status** via `groupByTypeAndStatus`, type headers only on
    multi-type boards, all groups collapsed by default with collapse state on the controller
    instance) + a week/month/quarter/
    year calendar. Dragging a card to a day sets the relevant date property (momentjs format,
    default `YYYY-MM-DD`); dragging back clears it. **Multi-day spans (issue #86):** a
    scheduled card with an estimate also renders a dimmed, dashed-edge continuation chip on
    every covered day (offsets 1…estimate−1, tooltip `— day i of N`); continuation chips carry
    no `cardKey`/`dimension` dataset so the calendar DnD ignores them — only the start-day
    chip moves the span.
11. **Archiving (issue #7).** A card's note can be archived by **moving** it to a
    configurable archive folder that supports Starter-Kit-style placeholders (`{{year}}`,
    `{{month}}`, `{{week}}`, `{{quarter}}`, `{{day}}`, `{{date}}`, `{{datetime}}`,
    `{{now}}`, `{{uuid}}`; `{{datetime}}` is `YYYY-MM-DD-HHmmss` for names and folders, `{{now}}`
    the ISO `YYYY-MM-DDTHH:mm` for date & time property values, issue #232). Archiving is manual (context menu) plus an **optional, opt-in** per-note type
    status trigger (auto-archive when a card transitions into **any of one or more** chosen
    statuses — issue #32; stored as `triggerStatuses`, migrated from the legacy single
    `triggerStatus`). File moves preserve links; auto-archiving is guarded against accidental
    mass-archiving and logged. **Namesake folders move whole:** a note that is its folder's
    namesake (`Foo/Foo.md`, or `Foo/Foo (Project).md` — one parenthesised suffix allowed;
    `isNamesake`) is archived by renaming the folder into
    the destination, siblings included (`planMove` in `services/archive.service.ts`; the folder,
    not the note, is what collides). A collision at the destination refuses the move with a logged reason — never a numeric suffix, same contract as the Starter Kit's automation moves. Same for automation `move-to-folder` actions.
    **Archive grace period:** a global `archiveGraceDays` (default 0 = archive on the trigger
    transition, as before) plus a per-type `archive.doneDateProperties` list (first present
    property wins; empty = no clock source → immediate) defer status-triggered archiving: the
    card stays on the board and the **board-load sweep** (`runArchiveSweep`, once per view
    instance once the Base has entries; also the "Archive aged done notes" command) archives
    every trigger-status card whose done date is at least the grace period old. A trigger-status
    card with **no** done date gets a property **stamped with today** — the one the type's
    own `status-entered`/`done-entered` rule would `set-property` on that transition, else the
    first listed (`stampProperty`) — (on the deferred
    transition when the type's automations did not just write one, and by the sweep for notes
    marked done outside the board), which starts its clock; an unparseable done date waits. Pure
    decision in `domain/archive-grace.ts`. Sweeps serialize across views and re-check each note
    against the vault before moving it, so a note archived out of band meanwhile is skipped.
    **Column Archive button:** a column header shows an **Archive** button iff the lane's note
    type (`noteTypeForLane`) has a status-based done definition (`doneIsStatusBased`) listing the
    column's status AND a non-empty archive folder (`domain/column-archive.ts`
    `columnArchivable`; never on Unmapped). Click → confirm modal → archives every card rendered
    in the column (DOM keys; filtered-out cards untouched) via `BoardSelection.archiveCards` (the
    bulk path: per-card archive config, no-folder cards skipped, `archived` automations, optimistic
    drop + precise rollback). Eligible columns are part of the board render signature.
12. **Responsiveness (hard invariant).** Every UI works on large desktop, small/narrow
    desktop, and mobile; layouts adapt and never break/overflow. One Pointer-event DnD path
    serves mouse/trackpad/touch, with a non-drag fallback. `isDesktopOnly` stays `false`.
    Deliberate mobile **graceful degradation** is allowed but must be intentional and
    documented per feature ("mobile posture"). Respect `prefers-reduced-motion` everywhere.
    12a. **Mobile-first board (issue #194).** Layouts key off Obsidian's `Platform` flags
    (`.kap-mobile` / `.kap-phone` / `.kap-tablet` on `.kap-root`, `ui/platform.ts`); width
    queries only drive finer breakpoints. **Touch drag on the board is a long press**
    (`LONG_PRESS_MS`): cards are `touch-action: pan-x pan-y`, so every swipe scrolls and a finger
    that moves before the press completes is never a drag (replaces the issue-#109
    sideways-swipe card drag on the board; calendar/WBS keep it). Lift without moving = the card
    menu (dispatched as `contextmenu`; the native long-press menu is swallowed during a touch
    press). While dragging, edge auto-scroll moves the board, card list or lane stack
    (`auto-scroll.ts`), snapping suspended. **Phone: one column at a time**: expanded columns
    are board-wide (still equal widths), the board snaps per column, and a column-switcher
    chip strip (label + count across lanes; tap scrolls every lane) sits above the board in
    board mode only. Mobile targets: board icon buttons and mode buttons ≥ 36px; week/timeline
    resize handles always faintly visible with finger-wide zones (week side zone
    `SIDE_EDGE_TOUCH_PX`, timeline handle gate `BAR_HANDLES_MIN_PX_MOBILE`). Mobile posture:
    no ideal-week print (command hidden); file import relies on the OS picker, paste always
    works. Remaining mobile work is tracked in `documentation/plans/mobile-first.md`.
    12b. **Narrow toolbar (issue #236).** The toolbar adapts to the view's own width (container
    query on `.kap-toolbar`, never a viewport media query). The filter box keeps priority: the
    date-window chips, then the icon buttons and the inactive modes, collapse into the **More**
    menu and the active mode's menu before the filter box is squeezed; the count, clear and help
    buttons always stay inside the box. Every collapsed control stays reachable from a menu, and
    a hidden control that is on shows on the More button.
13. **Documentation is a first-class, per-milestone deliverable.** Every user-visible change
    updates end-user docs in `docs/` and technical docs in `documentation/` (Architecture,
    Domain Model, Configuration, Business Rules) — not as a follow-up.
14. **Tech baseline.** Vanilla DOM + native Pointer events + CSS grid; **zero UI
    dependencies**; Tailwind v4 for styling, **hardened for plugin isolation like
    `../obsidian-journal-base`**: no preflight, **plugin-prefixed cascade layers**
    (`kap-theme/base/components/utilities`), `@import 'tailwindcss/theme' … theme(reference)`
    so **no global `:root` theme block is emitted**, and **all styles scoped** under
    `.kap-root` with a `kap-` prefix inside `@layer kap-components` (colors via Obsidian CSS
    vars only). Edit only `src/styles.src.css`. Immer for state; Zod for validating stored
    config. (Full how-to: plan's "Styling: Tailwind + isolation" hard rule.)
15. **Big-bang delivery.** No public release between milestones; a single `1.0.0` cut after
    all milestones pass (version stays `0.0.0` until then). UI behavior is never claimed from
    a green build alone — it is flagged for manual verification in Obsidian.
16. **Filter bar (issue #34).** A toolbar search box (after the Board/Calendar switch) narrows
    the visible cards in **both** modes via a "JQL-lite" query: whitespace = AND, `OR`/`|`
    between groups (AND binds tighter, no parentheses), `-`/`NOT` negation, `property:value`
    qualifiers with comma-as-OR and quoting, all case-insensitive substring. Reserved names
    (`title`, `status` [value or column label], `parent`/`child`/`sibling`/`blocked`, `tag`,
    `due`) win over same-named frontmatter; any other name is a frontmatter property. `due:`
    alone has operators (`< > <= >=`, exact day) and keywords (`today`, `overdue`, `none`,
    `week`/`month`/`quarter`/`year` = the calendar period containing today). Bare words search
    title + relationship names + tags + all frontmatter values (never note body). The query
    persists per-view in `this.config.filterQuery`; it ANDs with the blocked filter and keeps
    existing column/lane visibility rules. Parsing is best-effort (never throws). This subsumes
    and replaces the old per-view `calendarFilter` option.
    16a. **Host note: `this` (issue #239).** An UNQUOTED `this` as a qualifier value names the
    note that holds the embed (the markdown view containing the embed wrapper), read live so a
    rename is followed. It matches a link to that note (wikilink with alias or heading, vault
    path with or without `.md`, basename), whole value only, with `:` and `:=` alike. Quoted
    (`"this"`) it is the literal word; a bare `this` stays a word search. With no host (full
    view, canvas, hover preview) it matches nothing. A `parent:this` zoom term resolves to the
    host's name for the chip and for quick capture's parent link. The host is the note the board
    shows in: its tab, the inner note of a transclusion, the hovered link's note in a hover
    preview, the note of a Canvas file card (`services/embed-host.service.ts`).
17. **WIP limits (issue #16).** Soft per-status work-in-progress limits live on the note-type
    note type (`wipLimits`: status value → positive integer), edited in Configure board → **WIP
    limits**. A column with a limit shows `count / limit` in its header and turns the count red
    when over; the limit is **advisory only** and never blocks a drop. `columnsFromValues`
    attaches the limit to each `ColumnDef`. Per-view overrides are out of scope (Bases flat
    options can't express per-status limits).
18. **Overdue emphasis (issue #22).** The card display carries a pure `dueState`
    (`overdue`/`today`/`none`) computed from the configured due-date property vs. today. Overdue
    cards get a red background wash, due-today an amber wash. This uses the **background**
    channel so it stays distinct from a blocked card's red **left accent** — both can show at
    once (blocked owns the accent, overdue owns the wash). Recomputed on every rebuild.
19. **Command palette (issue #27).** Plugin commands act on the **active** Kanban view, found by
    reading the active Bases leaf's current sub-view (`controller.view`) and `instanceof`-checking
    — so background Kanban leaves never match. Each uses `checkCallback` (no-op + hidden when no
    Kanban view is focused) and is hotkey-bindable: toggle board/calendar, focus filter, clear
    filter, next/previous swimlane.
20. **Drag to reorder columns (issue #24).** Dragging a status column's header (pointer DnD,
    `ColumnDnd`) reorders the columns and persists the new order to the per-view `statuses`
    list (which overrides the Starter Kit / default order). The Unmapped column is not
    draggable — its side is the `unmappedPosition` option. Reordering writes only the column
    order, not the notes.
21. **Keyboard move & reorder (issue #20, a11y).** A focused card supports `Ctrl/Cmd+←/→` to
    move to the adjacent column (writes status), `Alt+↑/↓` to reorder within its column (writes
    manual order), and the menu key / `Shift+F10` to open its context menu — all via the same
    `applyMove` path as drag-and-drop. Focus follows the card after the rebuild
    (`refocusCardKey`). Honors reduced-motion (no new animation; the board's reduced-motion
    rules apply). The context menu also offers **Send to top / Send to bottom** (issue #78) —
    same `applyMove` path (index `0` / column length), no-op when the card is already at that
    edge, and hidden while a non-manual sort owns the order (rule 25). Send to top/bottom keeps
    the viewport put: focus follows the card but the reveal-scroll is suppressed
    (`refocusReveal`), and the column is re-pinned to the first card at/below its visible top
    edge (`pickScrollAnchor`) so the remaining cards just close the gap the card left behind.
22. **Multi-select + bulk actions (issue #18).** A toolbar **Select** toggle enters select mode:
    click toggles a card's selection, Shift-click selects a range (board order). An action bar
    (shown when ≥1 selected) offers bulk **Set status** (per-column menu, incl. clear),
    **Archive**, **Open** (new tabs), and **Clear**. Writes are sequential with a summary notice
    (no true cross-file atomicity is possible; failures are surfaced, never silent). Bulk
    set-status does **not** auto-archive (guards against accidental mass-archiving). Selections
    drop automatically when a card leaves the board (archived/filtered).
23. **Local note types (issue #31).** Note types can be **created without the Starter Kit**:
    Settings → Note types → **Add note type** makes a local note type; its **Note type** section
    edits the name + **recognition rules** (`typeRecognition.mappings`: tag [nested-aware],
    folder [incl. subfolders], or path regex — any match wins). Recognition is pure
    (`domain/note-type-recognition.ts`); the service prefers Starter Kit recognition (when
    present) then falls back to local rules (`recognizeNoteTypeFor` / `recognizeLocalNoteType`),
    so per-file type resolution (swimlanes, archive, card display) and the dominant-type note type
    work with or without the Starter Kit — and orphaned SK types keep recognizing from their
    mirrored mappings. Deleting a type removes only its config (notes untouched), via a themed
    confirm modal. Default note type is never a recognition candidate.
24. **Persisted view state (issue #19).** Durable per-view UI state is saved to `this.config`
    (the same flat-key mechanism as `filterQuery`/`calendarMode`; no options-schema change) and
    restored on reload/reopen: `calendarRangeOverride` (toolbar range, layered over the configured
    `calendarRange` default), `calendarTab`, `calendarPanelCollapsed`, `calendarShowScheduled`,
    `calendarShowDeadlines`, `collapsedLanes`, `collapsedColumns`, `compactMode`. **Transient** bits are
    deliberately NOT persisted (reset on reload): the calendar **anchor** (→ today) and **focused
    day** (→ none), plus the auto-collapse runtime memo. Reads default-on-missing (backward
    compatible: a view with no stored keys behaves as before). The `CalendarController` loads its
    durable fields lazily on first render (config is unavailable at construction) and writes on each
    change; lane/column collapse loads once in `rebuild()` and writes on toggle. **Compact mode**
    (`compactMode`, board toolbar toggle next to Select): off by default; when on, board cards show
    only the title (CSS `kap-compact` on the board host hides the full cover, fields, badges,
    relationship chips; the card color and the accent stripe / dot stay, rules 67-68; a cover shows
    as a 2rem `.kap-card-thumb` before the title, same ratio and fit, rendered always and hidden by
    CSS outside compact mode so the toggle needs no rebuild); board mode only (calendar
    panel and triage keep full cards).
25. **In-column sort (issue #17).** A per-view **Card sort** option orders each column's cards by
    `order` (manual, default) / `name` / `property`, with a `cardSortDirection` (`asc`/`desc`) and a
    `cardSortProperty`. The pure `compareTabCards` (shared with the calendar panel,
    `domain/calendar-tabs.ts`) does the comparison; direction flips only the value compare —
    **missing values always sort last** and the title tie-break stays ascending. `buildBoard` takes
    an optional `compare` comparator (default = manual `compareCards`), so the default board is
    byte-identical to before. While a non-manual sort is active, **`manual_order` writes are
    suppressed** — in-column drag and the keyboard reorder are no-ops (status changes via
    cross-column drag still work); switching back to Manual order restores `manual_order` ordering
    and re-enables reordering.
26. **Computed columns are read-only inputs (issue #50).** The view can **sort** and **group** by a
    base's computed columns (`formula.*` / `file.*`), not just frontmatter (`note.*`) — read per card
    via `BasesEntry.getValue` (the `BasesQueryResult` already has formulas evaluated; the plugin
    stores/maintains nothing). `views/kanban/property-access.ts` (`parsePropertyRef` note=writeable
    vs computed=read-only, `unwrapValue` `Value`→scalar) + a per-rebuild `entriesByPath` map back
    this. Computed columns are **read-only everywhere**: a `formula.*`/`file.*` swimlane grouping
    ignores cross-lane drag (no property to write), and **writeable** settings (status, manual order,
    drag-grouping) stay `note.*`-only — their pickers reject computed columns. The plugin depends on
    the Bases _formula feature_, never on any specific base's formulas (defined at base level). Card
    **display** of computed columns works the same way via the view's property selection (rule 8).
27. **Enum allowed-values + quick-set (issue #52).** Any property can have **known allowed values**,
    resolved per the card's note type with precedence **manual note-type `enumProperties` →
    Starter Kit `allowedValues` → none** (`services/enum.service.ts`). The card menu offers a
    generic **Set <property>** submenu (values, current checked, Clear) for every known enum,
    generalizing "Set status" (which keeps its own path and is excluded from the generic list).
    Writes go through `setProperty`/`deleteProperty`; the #13 metadata listener re-renders live.
    Manual values are defined per note type (Configure board → **Enums**) and are the only source
    for **local** types; a property with no known values is free-text (no quick-set). The plugin
    never hardcodes specific value conventions.
28. **Triage mode (issue #53).** A third view mode (Board / Calendar / **Triage**) renders a
    focused **one-card-at-a-time queue**. Config is **per-view** (the `.base`, via `this.config`) so
    it can reference note props **and** base formulas: **editable** props (writeable enums),
    **gating** props (decide "unclarified"; empty ⇒ defaults to editable), **context** props
    (read-only, formulas allowed; empty ⇒ the view's displayed properties), **needs-triage tokens**,
    and a **scope**. The property lists + tokens are edited in the **Configure triage** modal
    (`ui/triage/triage-config-modal.ts`; gear in the triage header or the `configure-triage` command)
    with real property pickers: **note** properties come from the **note types** on the board (Starter
    Kit `.properties` + local `enumProperties`, scoped to active + per-card types — no dataset
    fallback), **formulas** from the **base** (`formula.*`); file columns are not offered. Labels use
    the base display names. The scope also has a Bases-panel dropdown. A gating prop is **unset**
    (convention-agnostic) when empty/absent, OR its value
    contains a needs-triage token, OR — when allowed values are known — it isn't among them
    (`views/kanban/triage.ts`, pure). Queue order is **worst-first** (most unset props), tie-broken by
    the view's card comparator, held as a **stable per-session snapshot** (cursor by card key) so a
    write doesn't reshuffle it. **Scopes:** `clarify` (only unclarified cards; a card drops as it's
    completed), `all` (every card, re-prioritize), or `review` (#57; see rule 29). A write **re-renders
    in place** (recomputed score stays visible, body scroll preserved) **while the card still has
    unset gating props**; the moment the **last** one is filled the card is fully clarified, so it
    **celebrates and auto-advances** to the next card — or the **"All done" state** when it was the
    last in the queue. **Skip/Next** advance explicitly and **scroll the body back to the top** (a new
    card starts at its title). The empty state distinguishes **"All done"** (finished the whole queue,
    celebratory) from **"All clear"** (the scope had nothing to triage). Editing reuses the #52
    allowed-values + frontmatter writes. **Mixed-type** boards resolve props + allowed values **per
    card** via its recognized note type, and gating is **type-aware**: a `note.*` gating prop only
    counts against a card when that card's type **defines** it (so a task-only prop never flags goals,
    and vice-versa); the skip applies only when the type's properties are known, leaving single-type
    boards unchanged. **Left queue pane:** a collapsible panel (the shared
    `kap-scheduling-panel` shell) lists the whole queue snapshot grouped by note type → status
    (`groupByTypeAndStatus`; type headers only on multi-type boards); clicking a card moves the
    cursor to it (`onSelect` → index in the snapshot) and shows it on the right, the current
    card highlighted and any card no longer needing triage in the scope muted. Groups default
    **expanded** (it's a navigation list, unlike the calendar/timeline drag-backlogs); group
    collapse is in-memory, the whole-pane collapse persists per view (`triagePaneCollapsed`).
    The render-skip signature includes the pane, so a group/pane toggle re-renders. Command:
    `toggle-triage-mode`.
29. **Reviews / spaced repetition (issue #57).** The triage `review` scope queues cards **due for
    review**: due when `last_reviewed + review_interval` ≤ today, or **never reviewed** (sorts first);
    ordered **most-overdue first** (`reviewState` in `views/kanban/triage.ts`, pure). The card shows
    its review status (last reviewed / count / overdue) on top; **Reviewed** stamps `last_reviewed` =
    today (ISO) and **increments** `review_count`, then advances. The three property names are
    **global plugin settings** (`reviewedDateProperty` / `reviewIntervalProperty` /
    `reviewCountProperty`) defaulting to `last_reviewed` / `review_interval` / `review_count`, plus a
    `defaultReviewIntervalDays` (30) fallback for notes without their own interval. Review needs **no
    per-view config** — it works on any Kanban view via the scope switch.
30. **Due countdown (issue #62).** The card display carries an optional pure `countdown`
    (`{ text, tone, placement }`) from `formatCountdown(due, today, soonDays, placement)` (in
    `card-display.service.ts`, unit-tested): `Today` / `In 3d` / `2d overdue` / `In 2w` / `In 3mo` —
    **auto granularity** (days under 2 weeks, then weeks under ~2 months, then months). `tone`
    extends the #22 `dueState` scale — `overdue` (red) / `today` (amber) / `soon` (orange, within the
    threshold) / `future` (muted) — and drives **color, not visibility**. Reuses the already-resolved
    date properties (no new property config): the **source is per-view** (`countdownSource`,
    `deadline` [default] / `scheduled` — issue #68), so a board that triages by when work lands can
    count down to `scheduledDateProperty` instead. **`dueState` always follows the deadline
    regardless of the countdown source** — overdue/due-today emphasis is about what is owed, not
    about when you planned to start — and a card with no value for the chosen source shows no badge
    while keeping its due state. **Visibility is per-view** (`showDueCountdown`
    toggle, default **off**). **Position and color threshold are global plugin settings**:
    `dueCountdownStyle` (`title` right-aligned title-row pill [default] / `chip` field chip / `corner`
    absolute top-right / `footer` full-width row) and `dueSoonThresholdDays` (default **7**). Rendered
    in `card-renderer.ts` and part of the card signature (re-renders on change); the title-row
    placement is the only one kept out of the height-affecting bottom chips.
31. **Scoped settings refresh (issue #67).** `saveSettings(scope)` notifies open boards **before**
    the async disk write and passes a refresh **scope** so a cosmetic change applies at once instead
    of running the full (~seconds on large boards) re-derivation: `chrome` → toggle the chip-style
    class only (`applyChipStyle`, O(1)); `cards` → recompute just each card's **due countdown** and
    re-render (`refreshCardDisplay`), reusing relationships/search/note-type/order; `full` (default)
    → debounced `resolveAndRebuild` (property names, note types, statuses, swimlanes). The settings
    tab picks the scope: chip style = `chrome`, due-countdown position / soon-threshold = `cards`,
    everything else = `full`. `full` stays debounced so per-keystroke text edits coalesce.
32. **Optimistic UI updates (issue #64).** Board mutations apply to the in-memory model and
    re-render **before** the frontmatter write, so the card reflects the change at once (no
    snap-back / round-trip lag). The frontmatter write follows; the `onDataUpdated`→debounced
    rebuild it triggers re-derives the **same** state, so the reconciler no-ops (positions live in
    the board structure, not the card signature, so a reused node simply moves). Covered:
    **status + manual order** (`applyMove` — the single chokepoint for drag, keyboard move/reorder,
    and the menu set-status) mutates `card.statusValue`/`card.order` then `applyFilterAndRender()`;
    **relationship add/remove** mutates `card.relationships[role]` then re-renders. **Excluded:**
    status-triggered **auto-archive** transitions stay on the write-then-rebuild path (terminal —
    the note leaves the board and its file moves; the archived note must carry the new status).
    Property-chip and triage-value edits are optimistic too (issue #105): `applyCardWrite`
    recomputes the card's display with the just-written value substituted, and triage feeds the
    written value as an override into `buildTriageData`. Every optimistic mutation path resolves
    its card through `liveCard()` first — reused DOM nodes keep handlers that close over
    pre-rebuild card objects. Failed writes roll back precisely (lane value revert; bulk paths
    revert/restore only the failed cards) — optimistic state never outlives a write that didn't
    land. **Pending status writes** (`domain/pending-write.ts`): the optimistic model is recreated
    from the metadata cache by every rebuild, and Obsidian re-parses a written note on its own
    schedule — so a rebuild landing in that window used to re-derive the OLD status and snap the
    card back to the column it was dragged out of. `applyMove` records a `PendingWrite` per card
    (status) and per order write (`manual_order` of the moved card and any rewritten neighbour);
    `toCard` prefers the written value while the cache holds nothing or exactly the superseded
    value, and settles at once on any OTHER value (an edit made elsewhere is never masked). While
    the move's own write sequence runs (`activeWrites`), the mask holds unconditionally. The
    deadline (60s from sequence end) does not give up blindly: past it, or once the cache has shown
    the written value (`observed`) and the 1s on-disk verification passed (`verified`), a
    null/previous cached value is checked against the FILE: disk = written value → cache lag, keep
    showing it (re-arm); else another writer reverted/changed the note → settle, rebuild, log a
    warning naming the note (not re-applied: a later change may be deliberate). The 1s
    verification is scheduled from the status write itself, not the end of the sequence. A failed
    write, or a verification that gives up, clears the record before re-deriving. Every status
    write path masks the same way (card menu / triage `setCardProperty`, bulk Set status via the
    selection host's `beginStatusWrite`/`endStatusWrite`); the pending-ORDER map is plugin-wide
    (`plugin.pendingOrderWrites`) so every open view of a Base sees an order another view wrote.
    **Render first (hard rule):** each user action mutates the model and renders synchronously,
    before awaiting any I/O; writes, verification and normalization run after. Cross-lane drops
    start the lane write unawaited (`startLaneChange`) so `applyMove` renders in the same tick; menu
    and triage enum writes render before awaiting the write (failure → Notice + re-derive).
    Documented exceptions: status-triggered auto-archive (write-then-rebuild, above) and quick
    capture (the card appears when the created note enters the Base's results).
33. **Card title source (issue #4).** The card heading is the **note name by default**, or a
    **per-view `titleProperty`** (Configure view → Cards; any `note.*`/`formula.*`/`file.*` id,
    read-only) when set. Resolution is `resolveCardTitle` in `card-display.service.ts`
    (unit-tested): the property's value when non-empty, else **always fall back to the note name**
    (a card never renders blank). The chosen property is **excluded from the body fields** (it's
    already the heading), like `file.name`. The title flows through `CardDisplay.title`, so board,
    calendar chips/panel, triage heading, search, and name-sort all use the same resolved value.
    Originally shipped in M2b (per note type), dropped by the #50 refactor, reintroduced per-view.
34. **Zoom into a card's children / descendants (issue #74).** "Focus on children" re-filters the
    board to the notes whose **parent** is the focused card; "Focus on all descendants" to its
    **whole subtree**. Zoom is **not separate state**: the action writes a `parent:="Title"`
    (children) or `ancestor:="Title"` (descendants) term into the per-view `filterQuery` and rides
    the normal filter path (AND-appended to whatever the user typed; an existing non-negated zoom
    term — of either field — is **swapped**, so repeated zooms drill down/re-scope instead of
    stacking; persistence comes free). The **`:=` exact operator** (all qualifiers; for `due:` the
    `=` maps to the existing same-day compare) matches the **whole** value case-insensitively —
    zoom emits it so "App" never captures children of "App Backend"; plain `:` keeps substring
    semantics. The **`ancestor:` reserved qualifier** matches a card's **transitive parents**
    (`CardSearchRecord.ancestors`, BFS via `ancestorPaths` over the resolved board relationships,
    cycle-safe; an off-board parent is included but not climbed through; deliberately NOT in the
    bare-term haystack). Zoom filters **within the Base's result set** (children excluded by the
    Base's own filters stay hidden — the empty state says so). Entry points: card context menu
    **Focus on children** / **Focus on all descendants** (only when the card has children), the
    ▼ children badge menu (both, on top), and — zooming up from a child — the ▲ parents badge menu
    **Focus on children of X** / **Focus on all descendants of X** (per parent). The ▼ and ▲
    badges therefore always open a menu, even for a single related note. A dismissible **chip**
    (`▼ Title ✕`) next to the filter box is **derived** from the query's zoom term: ✕ removes only
    that term, label click best-effort opens the focused note by title. The focused card itself is
    not shown. Breadcrumb history: out of scope (follow-up).
35. **Timeline mode (issues #77, #80 + estimate rework).** A fourth view mode (Board / Calendar /
    **Timeline** / Triage; `timelineMode` config flag, `toggle-timeline-mode` command): one row
    per card, placed by **start date + estimate** on a shared week/month/quarter/year axis (the
    calendar's range vocabulary; per-view `timelineRange` default + persisted
    `timelineRangeOverride`; the anchor is transient → today). The timeline's properties are **not
    per-view options** (owner decision; stale per-view keys in old `.base` files are ignored):
    the start is each card's OWN type's **scheduled date property** (rule 82), the estimate a
    **number of days** in `defaultEstimateProperty` (`estimate`), the milestones list in
    `defaultMilestonesProperty` (`milestones`). **There is no
    end-date property.** `parseEstimate` accepts numbers or numeric strings, `Math.ceil`s, and
    yields ≥ 1 or null; estimates are always **written as numbers**; derived end =
    start + estimate − 1 (inclusive). Start without estimate → **square**; start + estimate →
    **rectangle** (no title inside the bar — the row label names the card; only the duration
    tag renders, given ≥ 32px); **squares are never overdue**, rectangles get the overdue wash when the
    derived end < today. **Deadline line (issue #85):** each row also renders its resolved due-date property as a vertical red line in its own lane (`kap-tl-deadline`, pointer-inert, above the bar), omitted when the date is unset or outside the window; the row tooltip carries `· due <date>` either way. **Milestones** come from the global milestones **list property**; each entry is
    `"<date> [label…]"` (wikilink brackets tolerated, `parseFrontmatterDate` semantics,
    non-parseable entries skipped) → diamond markers on the row. Bars crossing the window edge
    are clamped with a dashed clipped edge; dates all outside the window → "Out of view" hint;
    cards with an estimate but no start are **unplanned**. **Unplanned panel** (named like the
    calendar's Unplanned tab): a calendar-style
    **collapsible left side panel** (same shell/behavior as the calendar's Scheduling panel:
    **«** toggle in the header, collapses to a slim vertical bar, **auto-collapses on narrow
    panes** with manual choice taking precedence, collapse **persisted per view**) holding
    **uniform fixed-size cards** grouped by **note type, then status** (`groupByTypeAndStatus`:
    types alphabetical, no-type bucket last; statuses via `compareStatusValues`, no-status
    last; single-type boards skip the type level), **all groups collapsed by default**; group
    collapse state lives on the controller instance (survives rebuilds, not persisted); the
    panel scrolls itself so it never squeezes out the rows. **Scheduling from the
    timeline:** dragging an unplanned card anywhere over the chart writes the **start date** property for
    the day under the pointer (`dayOffsetAtPct`) and **nothing else** (issue #232): no
    estimate is seeded, because a seeded day is effort nobody entered and skews actual vs
    estimate reports. A card without an estimate lands as a square (**Set estimate…** gives
    it a span); any present estimate is never touched. **Live feedback:** every drag, resize, and
    drop shows the **to-be-written date** (right resize: `Nd → ends <date>`) via a body-level
    floating label (in a `.kap-root` wrapper) plus a day guide line; drop targets highlight;
    scheduling from the panel shows a striped **New entry** lane stuck to the top of the row
    body (the drop creates a new row — never "into" an existing card's line; the guide renders
    inside the lane); the drag ghost's width is capped; while resizing, the date also renders inside the bar at the dragged edge (larger; only when the previewed width fits, else the floating label takes over); each gesture's label uses the same
    rounding as its commit path. **Milestone
    editing:** double-click a row's track → modal (pre-filled editable date + optional label) →
    appends `"<date> [label]"` to the milestone list property (`appendToListProperty`, dedup,
    scalar promoted to list); dragging a diamond shifts its date by the snapped whole-day delta — the entry is rewritten
    IN PLACE via `replaceInListProperty` (position, time of day + label kept; unparseable raw = no-op);
    right-click a diamond removes its entry (keyed by the raw list
    entry; an emptied list stays `[]`, rule 80). **Drag a square/rectangle horizontally** to
    shift it by the snapped whole-day delta — the commit writes **only the start date** (the
    estimate is intrinsic, so the span follows). Rows sort by start (then milestone/title);
    the toolbar filter and #74 zoom apply as in every mode. Pure math in `domain/timeline.ts`
    (geometry in % of the window, inclusive days); DOM in `ui/timeline/timeline-renderer.ts`;
    state/writes in `views/kanban/timeline-controller.ts` (mirrors `CalendarController`).
    **Resize:** left handle changes the **start** while the derived end stays **anchored** —
    `resizeFromStart` clamps the **shared** delta once (`min(dayDelta, estimate − 1)`) and
    derives start-delta + estimate from it, committed as start + estimate in **one** frontmatter
    transaction (`updateFrontmatter`); right handle writes **only the estimate**
    (`resizeEstimate` = `max(1, estimate + dayDelta)`, never < 1 day); handles are not rendered
    on a clipped side or on bars rendered narrower than 24px — those use the context menu;
    squares get no handles. **Unschedule:** dragging a square/rectangle onto the Unplanned panel,
    or the menu item **Clear start date**, deletes **only** the start property — the **estimate
    and milestones are kept** (the row survives if milestones remain); by default that property
    is the shared scheduled date, so the card also leaves the calendar (the menu label says
    what it clears). **Wheel zoom (#80):** requires Ctrl/Cmd (plain wheel scrolls); steps one
    range kind (week↔month↔quarter↔year) per ±50 accumulated `deltaY`, anchors on the date
    under the cursor, persists via `timelineRangeOverride` exactly like the range buttons, and
    is **inert while a drag is in progress**. **Type grouping + visibility:** when the
    timeline's cards span more than one distinct note type (counted **before hiding**), rows are
    grouped by type — collapsible header rows (name + count, expanded by default, state on the
    controller instance), types alphabetical with the **No type** bucket (sentinel id
    `__none__`) last, the date sort applied within each group. A **Types** toolbar button
    (checkable menu, built from the **unfiltered** type set so hiding everything never strands
    the user) shows/hides types; hiding a type removes its rows **and** its unplanned cards;
    hidden types persist **by type id** in the dedicated `timelineHiddenTypes` config key
    (validated string[], not part of `TimelineViewState`). **Context-menu extras
    (**`kap-timeline` **section):** **Add milestone…**; **Set estimate…** (number input, days,
    min 1; Clear deletes the property); **Clear start date** (only when a start exists);
    **Set start date…** only when the resolved timeline property differs from the scheduled
    property (the standard Schedule items already cover the shared case). **Duration:**
    rectangles show the estimate as an inclusive day count (`5d`) — always in the tooltip, the
    in-bar span skipped on narrow bars. Out of scope (follow-ups):
    dependency arrows, hierarchy indentation, milestone notes.
36. **WBS mode (issue #76).** A fifth view mode (Board / Calendar / Timeline / Triage /
    **WBS**; `wbsMode` config flag, `toggle-wbs-mode` command) renders the resolved
    parent/child hierarchy as a collapsible tree: roots are notes with at least one in-set
    child and no in-set parent; leaf notes appear only nested (never as standalone rows);
    multi-parent notes appear under **each** parent (⧉ marker); cycles stop where a branch
    would re-enter itself; the tree respects the Base result set (rule 1) and renders the
    already-filtered cards, so the toolbar filter and #74 zoom apply for free. **One rollup
    model for estimates and progress (owner): a note's OWN value wins; a note without one
    derives its value from its direct children, recursively** — so plans work **top-down,
    bottom-up, or mixed**, and persisting a rollup to the parent never double-counts (an own
    value replaces its subtree's contribution, never adds to it). Estimates follow rule 35
    semantics (days, written as numbers); a node with an own estimate also shows the
    children's rollup (`Σ Nd`) when it differs. **Progress** is a **0–100 number** in the
    global `defaultProgressProperty` (`progress`): every row shows a progress bar; a card
    matching its type's done definition reads as 100% (rule 39, beats a stale progress
    number), else own > 0
    wins, else the weighted combination of the children's effective progress — any child with
    an EXPLICIT progress (including 0) counts as signal, so all-0% children derive a 0%
    parent, never a blank (weights = effective estimates when every child has one, equal
    otherwise); derived values render dimmed/italic, distinctly from own values. **Rollups are display-only by default and
    persisted on demand**: context-menu **Save rolled-up estimate/progress** writes the
    derived value, and the estimate/progress modals pre-fill it. **Distribute estimate to
    children** splits the own estimate's remainder equally over children whose subtree has no
    estimate (≥ 1 whole day each; existing values never touched). A parent without its own
    start date shows the **derived date span** its subtree covers. **Left "Needs planning"
    panel**: the shared `kap-scheduling-panel` shell listing cards missing a start date or an
    estimate, grouped note type → status (`groupByTypeAndStatus`, groups collapsed by
    default, group collapse in-memory, pane collapse persisted `wbsPanelCollapsed`,
    narrow-pane auto-collapse). **DnD re-parenting**: dragging a tree row onto another row
    re-parents it; dragging a pane card onto a row sets its parent — the #14 write path
    (child-owned `parent` link moves on the child; parent-owned `children` link moves across
    the parents; a heuristic edge only gains the new link, with a Notice), optimistic per
    rule 32 (in-memory relationship sets + badges mutate and re-render before the writes);
    guards reject self, existing parents, and the node's own subtree (live red highlight).
    A redundant both-sides edge is removed from BOTH sides (a survivor would resurrect the
    old parent through the inverse pass on the echo rebuild). **Un-parent by drag (owner):**
    dropping a tree row on the panel detaches it from its context parent (edge removed
    wherever stored; heuristic edges aren't detachable and highlight invalid); a "Drop here
    to detach from parent" hint appears while a row drags. Non-drag fallback: the
    Relationships submenu + **Set parent…** menu item. **Drag ergonomics:** the tree
    auto-scrolls when the pointer nears its top/bottom edge (rAF loop), and lingering over a
    collapsed branch expands it in place so drops can land deeper; the drag survives mid-drag
    re-renders (source re-resolved by key). **Sibling order (owner): planned (start) dates
    win** — dated siblings sort chronologically ahead of undated ones; the rest follow the
    view's card sort (title fallback). The panel sorts inside each status group by the same
    card sort. Row meta (progress bar / dates / due / estimate) sits in **fixed-width
    right-aligned columns** so values align across rows (scannability, owner priority);
    container queries shed the dates, then due, then progress-track columns on narrow
    splits. **Due dates are first-class (owner):** every row shows a due chip on the #62
    countdown tone ramp, click-editable like the start-date and estimate chips.
    **Expand all / collapse all** buttons sit above the tree (collapse-all targets every
    branch, incl. ones hidden inside collapsed subtrees). Node collapse persists per view
    under the dedicated `wbsCollapsedNodes` key (string[], `readIdArray`).
    Estimate/start/due/progress are editable per node (chip click → modal; menu items), and
    **status is writable from the tree** via the standard context-menu Set-status items AND
    the row's **status dot** (#98): clicking the dot opens a status-only quick menu — the
    card's own type's values with the current one checked, plus Clear — on the same write
    path (rule 2 semantics; the dot updates optimistically). Context rows keep a plain
    non-interactive dot. **Reconciled rendering (owner: no
    needless re-renders):** the WBS never tears down on refresh — the panel re-renders only
    when its content signature changes, and tree rows reconcile via the board's pure
    `planReconcile` over per-instance keys (`parentKey::path`) + content signatures, so
    unchanged rows keep their exact DOM node (scroll, focus, in-flight drags survive) and
    the echo rebuild after an optimistic write no-ops. The view never creates notes.

    **APPROVED EXCEPTION (owner, 2026-07-14) — single-type / filtered views stay usable.**
    The root/scope sentence above ("roots are notes with at least one in-set child and no
    in-set parent; leaf notes appear only nested") is relaxed in two ways, so a Base filtered
    to one note type (or with no links yet) still gets a working WBS. The original rule text
    is kept for history; this exception governs. **(a) Loose rows:** roots are now ALL notes
    with no in-set parent — a note with no relationships renders as a childless depth-0 row
    (visible, draggable, full menu) instead of disappearing; the empty state only shows when
    the filtered set itself is empty. **(b) Context ancestors:** parents that exist in the
    vault but are excluded by the Base's filters render as **context rows**
    (`collectContextAncestors`): muted/italic, dashed border, "outside view" badge, no
    chips/menu/drag — but they ARE drop targets (the edge is written on the in-set child's
    parent property) and show derived rollups (estimate/progress/dates) computed from their
    in-set descendants only. Ancestor chains climb via each out-of-set note's OWN recognized
    type's parent property (`parentPropertyForPath` — e.g. a task board climbs task →
    project via `related_projects`, then project → goal via `related_goals`). Dangling
    links (target missing) are skipped — the subtree roots itself as before. Out-of-set
    CHILDREN are intentionally NOT rendered (owner: deferred). The math scope is unchanged:
    persisted numbers (save-rollup, distribute, prefills) still compute over the Base result
    set only.

37. **Pane-group drag (owner).** In every scheduling panel that groups cards by note type →
    status (calendar Unplanned / No-deadline, timeline Unplanned, WBS Needs planning),
    dragging a pane card onto ANOTHER status group — its header or its card area
    (`data-pane-drop-type` / `data-pane-drop-status` contract) — sets that status: the exact
    Set-status menu semantics via `resolvePaneGroupDrop` (pure, `domain/pane-drop.ts`) +
    `setCardStatus`/`applyMove` (optimistic, rule 32; manual order appended like a board
    drop). **Same-type only** — each type has its own status vocabulary, so cross-type drops
    highlight invalid and never commit; the "No status" group clears the status (Unmapped
    semantics); a raw unmapped status value is not a valid destination. Only PANE-sourced
    cards get group targets: a WBS tree row dropped on the panel still detaches (rule 36),
    a calendar day-chip dropped on the panel still clears its date, and timeline bars still
    unschedule — group targets never hijack those gestures.

38. **Estimate property + unit resolve per card (owner).** The global
    `defaultEstimateProperty` (days) is the default for every note type; a note type may
    override BOTH the property and the unit (`days` | `minutes`) via its `estimate` config
    (`estimateConfigSchema`, plugin-owned like colors — editable for Starter Kit–mirrored
    types, untouched by the SK mirror; empty property = global name, unit still applies).
    All rollup/weighting math runs in **days** (`domain/estimate.ts`: `readEstimate` →
    `ResolvedEstimate`); minute values convert via the global **`minutesPerDay`** setting
    (default 480 = an 8-hour workday). Date **geometry** (timeline bars, calendar #86 spans,
    WBS date spans) uses the whole-day `spanDays` = max(1, ceil(days)); **day values keep
    fractions** (issue #232: `time_estimate_days` is focused work-days, fractions allowed) in
    reads, writes and roll-ups, two decimals, minimum 0.01; only geometry rounds up, and the
    timeline span is calendar days. Distribute-to-children splits whole days only. **Displays share ONE composite grammar** (`formatDuration`):
    every estimate renders as `d / h / m` ("3d", "1h 30m", "Σ 5h 30m") — never decimal days —
    capped at the two most significant units (day-present values round to hour resolution,
    "1d 1h 30m" → "1d 2h") for chip alignment and scannability. **The WBS estimate chip
    renders fixed unit SLOTS** (`durationParts` → `[Σ signal][d][h][m]` grid on an inner div —
    Obsidian's unlayered `button{display:inline-flex}` beats layered display on the button):
    days, hours, and minutes each align vertically across rows; the primary value is the own
    estimate (else the derived rollup, Σ-marked + dimmed), the leading slot carries the full
    "Σ …" rollup only on budget-mismatch rows, and unset shows a plain "–" dash (the old
    "–d" placeholder is gone).
    **Writes are always unit-native**: the estimate modal edits raw minutes/days, save-rollup
    and distribute-to-children convert day amounts into each TARGET note's own unit
    (`daysToUnit`: days two decimals, minutes ≥ 1), timeline resizes write the card's unit
    (a drop writes no estimate, rule 35). **The estimate modal accepts a
    generic duration syntax** (`parseEstimateInput`): a bare number is taken in the card's
    own unit (days keep two decimals), while `d`/`h`/`m` suffixes convert to it — `2h` on a
    minute task writes 120, `0.5d` writes `minutesPerDay`/2, `4h` on a day note writes 0.5; tokens combine (`1d 4h`, `1h30m`), `.` and `,` decimals both parse, and a live
    hint previews the exact value Set will write (invalid input renders red and never
    submits). Older stored note types have no
    `estimate` block and degrade to the global default (no backfill). **Estimate mode `none`
    (issue #232):** `estimateConfigForType` resolves an explicit override first (`mode: 'none'` =
    no estimate); without one, a type whose Starter Kit declarations are known (rule 81) uses
    `time_estimate` (minutes), else `time_estimate_days` (days), else the global property when
    declared, else **none**; unknown declarations (local type, untyped card) keep the global
    property in days. With none, `estimateConfigFor` is null: no Set estimate / Distribute / Save
    rolled-up estimate items, the WBS chip shows the children's rollup read-only, the calendar
    draws no span, a Distribute skips such children, and nothing writes an estimate.

39. **Per-type done state (issue #56).** A note type may declare a **done definition** via
    its plugin-owned `done` config (`doneConfigSchema`: `enabled` + `property` + `values`;
    Configure board → **Done state**; editable for Starter Kit–mirrored types **unless the
    Starter Kit declares the type's status explicitly** — then `done` is mirrored from
    `getNoteTypeStatus` (`mirrored: true`, read-only in the UI, re-synced on every
    `resolveActiveNoteType`; `domain/status-mirror.ts` `reconcileDone`), and the status
    property + column values follow the Starter Kit resolution instead of the historical
    `findStatusProperty` detection; a Starter Kit that stops declaring it hands the values
    back editable): a note is **done** when the configured frontmatter property matches any
    configured value (trimmed, case-insensitive; list properties match on ANY element). An
    empty property falls back to the type's **status property** (the UI then offers
    per-status toggles instead of free-text values); an empty values list means **checkbox
    semantics** (boolean `true` / `"yes"` counts as done). Older stored note types have no
    `done` block and degrade to "no done state" (no backfill). Untyped cards fall back to
    the active/default note type's done config (the archive-config pattern, rule 11).
    Consumers: the **WBS progress rollup** (rule 36) reads a done card as **100%** — the
    done signal is the card's OWN value and beats a stale `progress` number — so a goal
    with 2 of 4 done children derives 50% without per-task progress numbers.

    The same hand-off applies to **archiving** (Starter Kit ≥ 1.19): when `getNoteTypeArchive`
    returns a configuration, the type's `archive` is **mirrored** from it (`mirrored: true`,
    read-only in Configure board → Archiving, re-synced on every `resolveActiveNoteType`;
    `domain/status-mirror.ts` `reconcileArchive`): the Starter Kit's folder template is the
    `archiveFolder`, its archiving statuses the `triggerStatuses`, the dates those statuses
    stamp the `doneDateProperties`, and its per-type delay the `graceDays`, which **overrides the
    global `archiveGraceDays`** for that type (`graceDecisionFor`; the sweep also runs when any
    mirrored type carries a delay). A Starter Kit that stops declaring it hands back a blank,
    editable config. Unlike stamps there is no exactly-one-executor rule: both plugins may
    archive the same type, because a move is a no-op for a note already under the archive
    folder on both sides. **Archive tag (Starter Kit ≥ 1.50, Archive Tag Rule):** when the
    Starter Kit's archive names a `tag`, the mirror carries it (`archive.tag`, trimmed, without
    `#`; one with white space inside is ignored) and `archiveNote` adds it to the note's `tags`
    (deduped case- and `#`-insensitively, through the per-file frontmatter queue) right before
    the move, as the Starter Kit's own archive rule does (add-tag, then move), on every archive
    path (card menu, bulk and column Archive, auto-archive, sweep), once the move is known to go
    ahead (`moveNoteToFolder`'s `beforeMove`): no destination folder or a refused move
    (collision) leaves the note untagged, so its card stays visible; a note already in the
    destination gets the tag (nothing moves); a failed tag write is logged and the note still
    moves. **Archive date (Starter Kit ≥ 1.54, Archive Date Rule, issue #240):** when the
    Starter Kit's archive names a `dateProperty`, the mirror carries it (`archive.dateProperty`,
    trimmed; mirrored configs only) and `archiveNote` writes the archive day (`YYYY-MM-DD`, from
    the same `ExpressionContext.now` as the folder placeholders, so the stamp and the folder never
    differ across midnight) in the SAME frontmatter write as the tag, after it, before the move,
    with the tag's guards (no folder or a collision: nothing written; a failed write is logged and
    the note still moves). A moving note gets the day whatever the property held (a note archived
    again gets the new date, as in the Starter Kit); a note already in the destination
    (`beforeMove(false)`) keeps a date it has, only a missing one is written. A file appearing at the destination during the tag write, or a failed folder creation
    or rename, leaves the note tagged and in place, reported (`reason: 'error'`, a Notice). Tag
    normalization as the Starter Kit's `normalizeArchiveTag`. Only mirrored configs
    carry a tag: types the planner owns have none, even by a hand edit (decision 2026-11-09);
    no tag declared = exactly the behaviour and stored config of before.

40. **Per-type automation rules (owner).** A note type carries an ordered list of
    **automation rules** (`automations`, plugin-owned `automationRuleSchema`; Configure
    board → **Automations**; survives the SK mirror): each rule = enabled flag + trigger +
    ordered actions. **Triggers:** `status-entered` / `status-left` (any of the type's
    status values), `done-entered` (enters any rule-39 done value from a non-done one;
    requires a STATUS-BASED done definition — `doneIsStatusBased`), `archived` (fires just
    before the note moves, from ALL archive paths: manual menu, bulk, status-triggered),
    and `property-condition` (`property <op> value`, ops `= ≠ > ≥ < ≤ / is set / is unset`; numbers compare numerically, else trimmed case-insensitive strings; missing
    values only match `unset` — never `not-equals`). **Actions:** set property
    (placeholder-expanded value — the archive `{{year}}`/`{{date}}`/… vocabulary — then
    coerced: CANONICAL numeric strings → numbers, true/false → booleans, else trimmed
    string; optional `onlyIfEmpty` skips the write when the property holds a non-empty
    value, list or string — a set date is never overwritten), remove property, add/remove tag (frontmatter `tags` list only,
    case-insensitive `#`-agnostic matching), move to folder (the archive machinery:
    placeholders, mkdir-p, collision = refused + logged, `renameFile`; self-move is a no-op).
    **Firing:** status/done triggers fire from EVERY plugin status-write path — applyMove
    (incl. the auto-archive branch, now fully inside `withRebuildsSuppressed`), bulk
    multi-select, triage/property writes — exactly once per ACTUAL transition (from ≠
    to). `property-condition` is EDGE-triggered (condition false→true) off metadata-change
    diffs against a per-note snapshot of watched properties, so it also catches edits made
    outside the plugin — but only while a board showing the note is open (the plugin is a
    Bases view, no background daemon). **No cascades:** automation writes never re-trigger
    rules — the runner guards re-entry per note and refreshes the snapshot for exactly the
    properties it wrote; a rule's write CAN however be observed by the rollups/board like
    any other frontmatter change. When a transition both auto-archives and matches rules,
    property/tag actions run BEFORE the archive move (they land on the archived note) and
    the rule's `move-to-folder` actions are SKIPPED — the archive owns the final location.
    An automation failure after a landed write is logged, never counted as a write failure
    (bulk accounting/rollback reflects write outcomes only). Storage: `automations`
    defaults to `[]` (older data.json degrades, no backfill); rules are parsed
    ITEM-tolerantly — an unknown trigger/action kind (from a newer version) drops that
    rule instead of failing the whole settings parse.
    **Mirrored stamping rules:** when the Starter Kit declares a type's status explicitly,
    one rule per value with a stamped date is regenerated on every board resolution —
    `status-entered [value] → set-property <stampsDate> = {{date}}` with `onlyIfEmpty` per the
    Starter Kit's `stampOnlyIfEmpty` — under ids prefixed `sk-stamp:` (`domain/status-mirror.ts`
    `mirroredStampRules` / `mergeMirroredRules`: user rules keep their order, stale mirrored
    rules are replaced in place, and a mirrored rule is **skipped when an enabled user rule
    already stamps the same property on the same `status-entered` status** — `userRuleCovers`
    — so hand-written stamps keep precedence and never get doubled). They render read-only in
    the Automations section and are edited in the Starter Kit. **One executor per rule:** when
    the Starter Kit itself runs automation rules (`starterKitRunsAutomations`: its
    `globalSettings.enableAutomations` is on, Starter Kit ≥ 1.15), `mirroredStampRules` yields
    nothing and the merge drops the stale `sk-stamp:*` rules — the Starter Kit stamps from every
    edit source, so mirroring would write the same date twice on the same transition. The
    done-state and role mirrors are unaffected.
41. **Render-performance invariants (issue #105).** Three fixed constraints govern every render
    change: (a) **optimistic updates stay** — nothing may wait for the Bases echo for visible
    feedback; (b) **visual stability** — content must not move, resize, or lose scroll position
    without a user-visible reason; (c) **snappiness** — no added debounces or deferral on
    user-initiated actions; stability comes from doing LESS redundant work, never from doing the
    same work later. Mechanisms: the **render-signature gate** (skip content-identical passes,
    committed only on pass completion) — covers **all four gated modes** (board, calendar,
    timeline, and WBS as of issue #110): board via `boardRenderSignature`; calendar/timeline via
    each controller's `renderStateSignature()` plus a per-card part composed by
    `composeCardsSignature` (one `JSON.stringify` per card, control-char-joined — NOT a nested
    stringify that would re-escape every card's frontmatter, issue #110 item 2); WBS via the pure
    `ui/wbs/wbs-signature.ts` `wbsRenderSignature`, whose inputs MUST cover the tree expansion
    state, the resolved off-view **context ancestors** (paths + basenames + graft edges), the
    resolved relationship sets (so an optimistic re-parent that mutates them before the write is
    never gated away), and the sort-comparator identity — the WBS gate lives in the controller
    (it reuses the context-ancestor climb it already runs) and only skips when its `.kap-wbs` DOM
    is mounted. Triage self-guards inside `renderTriage`. Also **scroll capture/restore** across genuinely-needed
    teardowns (per-lane anchors, per-column scrollTop, calendar/timeline body — restored to a pane
    only while it shows the SAME content; navigation starts at the top), **render-from-cached-cards**
    for calendar/timeline UI-state changes, **reserved space** (`scrollbar-gutter: stable`,
    session-long selection bar, overlay drop indicators), and **guarded resize paths** (0×0 and
    width-unchanged skips, timeline px-gates). Deliberately deferred pending a maintainer decision:
    per-column card-height equalization (conflicts with the uniform-card-envelope design) and
    fixed column widths (conflicts with the issue-#73 equal-grow invariant). The per-pass equalize cost is
    O(mounted cards), not O(cards), since column virtualization (issue #111, rule 69).
42. **Markdown-note embeds are projections (issue #103).** Obsidian natively renders the
    registered Bases view inside `![[<file>.base#<View>]]` embeds (the `.base` extension is
    REQUIRED in the link). The wikilink alias is a per-embed override channel — it lands
    verbatim in the wrapper's `alt` attribute and never affects view resolution. Grammar
    (pure `domain/embed-params.ts` `parseEmbedParams`): whitespace-separated `key=value`
    tokens, keys case-insensitive — `mode=<board|calendar|timeline|triage|wbs>`,
    `height=<px>` (positive integer, optional `px` suffix, clamped to [200, 2000]),
    `context=<a,b>`, `columns=<a,b>` / `lanes=<a,b>` (board mode only; see below),
    `filter=<query>` consumes the REMAINDER of the alias verbatim (the filter language
    carries spaces/colons/quotes; an alias cannot carry `|`, so embed filters must write
    `OR`) — so every other key MUST precede `filter=`. Invalid values and unknown tokens are
    ignored — a plain human alias yields zero params, never errors.
    **Column / swimlane subsetting (issues #128, #131, #134).** `columns=` and `lanes=` take
    the SAME comma-separated name-list syntax, parsed by one `parseNameList` into
    `NameMatcher { text, exact }` and applied by `board-model`'s `restrictBoardColumns` /
    `restrictBoardLanes`. Names containing spaces are double-quoted (the tokenizer keeps a
    quoted run in one token; `parseNameList` strips the quotes). A name matches
    case-insensitively against the column's status value **or** label (lanes: the lane
    label; `ungrouped` matches the catch-all lane, `unmapped` the synthetic bucket) — as a
    SUBSTRING by default, or as WHOLE-NAME EQUALITY when the item carries a leading `=`
    (`columns==doing`). The prefix is stripped after unquoting, so it may sit inside or
    outside the quotes; a name that genuinely starts with `=` is written `==name`. Exactness
    is PER ITEM, so one list mixes both kinds. These params **filter, never re-order**: the
    surviving columns/lanes keep the board's own configured order regardless of the order
    they were listed in (order is owned by the view/note type per rules 2 and 7, and an
    embed is a projection that must not invent one). Terms matching nothing yield an empty
    lane/board — deliberate visible feedback for a typo rather than a silently ignored
    override — and lane `cardCount` still counts the lane's full card set. **An embedded instance NEVER writes ANY key to the shared view
    config** — persisting would silently rewrite the view for every other consumer. ALL
    view-config writes (mode flags, `filterQuery`, panel/lane/column collapse, compact mode,
    column reorder, triage config, calendar/timeline/WBS durable state, …) funnel through
    `EmbedAwareConfig` (`view-config.ts`, unit-tested): outside embeds a transparent
    pass-through; inside an embed every `set()` lands in an in-memory overlay that `get()`
    prefers, so interactions still work — ephemerally, per instance. INVARIANT: no direct
    `this.config.set(…)` call may exist in the view; always go through `this.viewConfig`.
    APPROVED EXCEPTION to every per-view persistence clause (incl. rules 16, 24 and 34; zoom
    rides `filterQuery`): in an embed, mode switches update an ephemeral in-memory override
    (read first by `viewMode()`, the single funnel for all mode readers); the `filter=` param
    seeds `loadFilterQuery()` through the normal parse path (toolbar match count works).
    Detection is lazy (containerEl may be detached when the factory runs): re-checked each
    rebuild and on the first real-dimension resize until the root is connected, then
    `containerEl.closest('.internal-embed.bases-embed')` + `alt`, cached. **Containment:**
    every embed (with or without params) gets `kap-embedded` on `.kap-root` — bounded
    height/max-height via `var(--kap-embed-height, 30rem)` with internal scrolling in every
    mode, so the embed never grows to content height (which also caused ResizeObserver loop
    spam); `height=` sets the custom property inline. Frontmatter writes from an embed
    (status drops, scheduling, …) stay fully live — only view-config persistence is
    suppressed.
    **Minimized embeds.** `minimized=<true|false>` (aliases `minimised=`, `collapsed=`;
    values true/yes/on/1 and false/no/off/0, anything else ignored) starts the embed FOLDED:
    a `.kap-embed-bar` (prepended to `.kap-root`, `role=button`, Enter/Space toggle) shows
    each visible column with its card count summed over the lanes (`domain/embed-summary.ts`
    `summarizeBoard`, built from the same `buildVisibleBoard` the board pass uses, so
    `columns=`/`lanes=`/filter all apply). Empty columns are listed only when `columns=`
    names them. While folded, `kap-embed-minimized` hides every other child of the root and
    NO mode renders (the pass returns after the bar and clears the render and height
    signatures, so the unfolding pass renders and equalizes from scratch). The expanded
    state is ephemeral (never persisted, like every embed override): each new view instance
    and each edit of the embed line start folded again. Without the key the bar is hidden
    (it is created once per view, never re-created). Folding ends focus mode. While the root
    is detached and not yet detected, no DOM pass runs (so a folded embed never draws its
    board first); the first real-dimension resize detects the host and renders. In a Canvas
    node the folded root shrinks to the bar.
    **Canvas embeds (issue #154).** The same embed rendered inside an Obsidian Canvas node
    (detected via `containerEl.closest('.canvas-node-content')` in `detectCanvasHost`, which
    adds `kap-in-canvas` next to `kap-embedded`) inverts the sizing contract: the NODE is the
    size control. `height=` is IGNORED there; `--kap-embed-height` is driven from the node's
    `.markdown-preview-view` scroller by a dedicated ResizeObserver (offsetParent-chain
    measurement via `utils/offset-top.ts` — client rects would return zoom-scaled pixels
    under the canvas transform; a last-pushed-value guard stops observer feedback), floored
    at `CANVAS_MIN_EMBED_HEIGHT_PX` (160) so a tiny node scrolls instead of collapsing. With
    a definite height the root re-enters the full-leaf layout path (per-column scrollers),
    so resizing the node resizes the board. Every other embed rule (projection, alias
    overrides, live frontmatter writes) applies unchanged.
43. **Drag input correctness (issue #109).** Two invariants for every pointer-drag surface:
    (a) **Touch never loses native scrolling, and a pan never writes.** Drag sources use a
    directional `touch-action` instead of `none`: `pan-y` on board cards, calendar chips,
    WBS rows and pane cards (their scrollers are vertical — a vertical touch pan scrolls
    natively, a horizontal touch gesture starts the drag); `pan-x` on column headers (the
    board scrolls horizontally — a vertical touch gesture starts the reorder). When the
    browser takes the gesture it fires `pointercancel`, and every controller treats that as
    an abort: cleanup only, never a commit/write. Mouse drag latency is unchanged (same 5px
    threshold, no long-press gate — long-press stays the contextmenu fallback).
    (b) **Drags are popout-window-safe.** All four controllers (`dnd-controller`,
    `column-dnd`, `calendar-dnd`, `wbs-dnd`) bind move/up/cancel (and the WBS autoscroll
    rAF loop) to the container's own window (`containerEl.win`, captured per drag) and use
    `containerEl.doc` for `elementFromPoint` + ghost parenting — never the main `window` /
    `activeDocument`. The timeline already binds to `el.ownerDocument` (same invariant).
    (c) **Drag controllers claim the gesture from drag-capable hosts (issue #154).** Obsidian
    Canvas starts a node-selection drag for any `pointerdown` bubbling out of a node's
    content, so on a Canvas-embedded board grabbing a card dragged the whole node. Every
    drag surface (cards, column headers, calendar chips, WBS rows + pane cards, timeline
    bars) calls `ui/pointer-claim.ts` `claimPointerDrag(e)` — a bare `stopPropagation` —
    at the exact point it takes ownership of the gesture (after all its own
    should-this-start-a-drag guards passed). NEVER `stopImmediatePropagation` (sibling
    controllers listen on the same `boardEl` and must still see the event) and NEVER
    `preventDefault` (it would break focus and the click that opens a note). A pointerdown
    on board chrome/background still bubbles, so the canvas node stays movable by its
    empty space.

44. **Quick capture (issue #46).** Every status column carries two entry points — a **+** in
    its header and an **Add card** footer under the cards (never on the synthetic Unmapped
    column: it has no status value to write) — toggled per view by `showAddCard` (default
    on). Both are `<button>`s inside the header/column, so the column-reorder drag ignores
    them (`column-dnd` bails on `target.closest('button')`). Creating a note is a fixed pipeline whose ORDER is the
    invariant: ensure folder → `vault.create('')` → open it when configured → apply the
    template (awaited) → write ALL card-defining frontmatter in ONE transaction.
    - **The template runs before the property write, never after.** Templater merges a
      template's frontmatter OVER the file's own (non-empty scalars win, arrays concatenate),
      so properties written first would be silently overridden — a `tp.system.suggester`
      status prompt in the template would beat the column the user clicked. Writing last
      makes the clicked column authoritative, by construction.
    - **The plugin applies the template itself, awaited.** `write_template_to_file` claims
      the path in Templater's pending set synchronously, so Templater's "trigger on new file
      creation" stands down: exactly one template application instead of a race. The claim is
      held across the whole flow (opening the note can outlast Templater's 300 ms check) and
      released shortly after, since Templater clears it while that check is still pending.
      With no template configured, the template Templater's own folder/file rules resolve is
      applied — the user's templates keep working. Both Templater settings shapes are read
      (`templaterCreationMatching`, issue #238): data version 1 (`trigger_on_file_creation`,
      `enable_folder_templates`, `enable_file_templates` in the plugin settings; folder rules
      before file rules) and data version 2, Templater 2.27+ (the trigger switch in local
      storage `templater-local-settings`, one `trigger_on_file_creation_mode`: `folder` or
      `regex`, `none` applies nothing). The folder lookup passes the `md` extension and starts
      at the nearest folder that exists (the preview runs before the folder is made). With
      data version 2, a regex rule whose template is not `.md` is skipped, as Templater does.
    - **The note is opened BEFORE templating** when "open after creating" is on (a new tab,
      never the board's leaf): Templater only resolves `tp.file.cursor()` in the ACTIVE
      editor. When it is off, residual cursor markers are stripped instead.
    - **Templates rename and move their file**, so only the `TFile` is held across the await
      and `file.path` is re-read after. A note a template moved out of the view's filters is
      reported, never silently absent.
    - **Configuration layers, first non-empty wins:** the note type's own `creation` config →
      the Starter Kit note type (`associatedFolder`, `templatePath`, `noteNamePrefix`,
      `noteNameSuffix`) → the Base's filter-implied folder → Obsidian's default new-note
      folder. Name prefixes/suffixes are never trimmed (` (Task)`'s space is part of the
      Starter Kit's own regex recognition) and never doubled.
    - **An affix the Starter Kit marks OPTIONAL is not inherited**
      (`noteNamePrefixOptional` / `noteNameSuffixOptional`, Starter Kit >= 1.22,
      feature-detected — an absent flag means required, i.e. the
      historical behaviour): `creationDefaults` yields `''` for it, so creation adds nothing
      unless the note type's own `creation` override names one, which still wins.
    - **Only `and`-reachable Base filters are facts.** Folder / tag / property-equality /
      `contains` filters ANDed at the top level are written onto the new note so it matches
      the view; `or` and `not` branches contribute nothing (a guess would write bogus
      frontmatter, while a miss is visible and reported).
    - **The status is resolved exactly like every other status write:** the per-view override,
      then the TARGET note type's own status property (so each lane of a mixed board writes
      its own type's property), then the board-wide one — blank names falling through. The
      value is the clicked column's, written last, so it is authoritative.
    - **Quick capture writes exactly one file.** The new card takes the order after the last
      card in its column — it never renumbers the column's other notes — and order is only
      written under the manual sort.
    - **The parent a `parent:` search term names is linked (rule 72).** The wikilink goes in
      the SAME single post-template write, as a list value merged into whatever the template
      put there (empty `[null]` placeholders are dropped). An `ancestor:` term is never written.
    - **The new card shows before the Base returns it (issue #223).** From the moment the
      empty note exists (`onFileCreated`, before it is opened and templated), the view keeps
      a `PendingCreation` (path, the status / order / lane it is written with, a deadline) and
      every rebuild adds it as a `pending` card built from the real file with those values
      forced, since the metadata cache lags. Pending cards are inert (no click, menu, drag or
      keyboard move). The real card has the same key and replaces it in place. After the
      write, a note that misses the view's filter facts drops its pending card at once (the
      existing notice); a pending card is otherwise dropped at its deadline (45 s, counted
      from the end of the write and only while the board is shown, since Bases does not
      refresh a background view) with a notice offering to open the note. The status
      property of a new card falls back to the global default when none resolves: a board
      with no notes yet has none to detect it from.
    - **A board with no columns still captures (issue #123).** Its empty state carries an
      **Add card** button (same `showAddCard` toggle). With no column to supply the status,
      the dialog asks for one (free text, suggesting the type's allowed values) and offers to
      save it as the board's first column: a per-view `statuses` list written through
      `viewConfig`, so an embed keeps it in its overlay (rule 42). The status property is the
      write property when one resolves, else the global default status property: an empty
      board has no notes to detect it from. A blank status writes none. Everything else is the
      column flow (type, filter facts, template, the single write).

45. **Column aggregates (issue #23).** A view can roll one numeric property up per column
    (`columnAggregate` = `none` (default) / `sum` / `avg` / `min` / `max`, over
    `columnAggregateProperty`), rendered next to the card count as `Σ 13` / `avg 4.5`.
    - **Non-numeric values are skipped, never coerced to zero** — an unset or textual value
      must not drag an average down or invent a floor. Booleans are not numbers here, and a
      blank string is nothing rather than 0. A column with no numeric value at all shows **no**
      badge (not `Σ 0`), because zero and "nothing to measure" are different readings.
    - **The picked property is read-only**, so `formula.*` / `file.*` columns are offered
      alongside frontmatter. Bases property ids carry no value type, so the picker cannot be
      narrowed to numeric properties — the skip above is what keeps the result honest.
    - **An estimate aggregate normalizes units before summing.** When the picked property IS a
      card's own estimate property, its value goes through `readEstimate` into days, and the
      total renders through `formatDuration` — so a board mixing a days-based type with a
      minutes-based one (tasknotes-style `time_estimate`) never adds 3 days to 90 minutes.
    - **The aggregate is part of the render gate.** It reads a property no card signature
      covers, so the computed labels themselves go into `renderPassSignature` — otherwise
      editing an aggregated property would change the total and be skipped as an unchanged
      render pass. The badge syncs idempotently on the patch path (added, updated, and
      **removed** when it turns off or the column loses its last numeric value), and is
      inserted after the count so it never lands past the quick-capture `+`.

46. **Overlays keep keyboard control across leaf switches (issue #170 follow-up).** Column
    triage and focus mode take every shortcut but Esc as a `keydown` on their overlay root,
    so they depend on DOM focus. Opening the current card in another tab (O / Ctrl-click)
    and coming back re-activates the leaf with focus on `<body>`; the pass looked intact but
    answered no key. Invariant: whenever this view's leaf becomes the active one
    (`workspace.on('active-leaf-change')`, checked via `leaf.view.containerEl.contains(rootEl)`),
    focus returns to the mounted overlay one frame later (`refocusOverlay` →
    `focusColumnTriageView` / `focusFocusView`, no-ops when nothing is mounted or focus is
    already inside). Cards archived or removed while the leaf was hidden are pruned from the
    queue by the existing rebuild path — the pass itself never froze, only its focus did.

47. **Time tracking writes TaskNotes' records, on every note type (issue #172, phase A).**
    Stopping a session appends ONE `{startTime, endTime, description}` object (local ISO
    datetimes without offset, `formatEntryDateTime`) to the note's entries list, then writes
    the duration property **plus the new entry's minutes** (`durationAfterEntryChange`; the
    duration is the note's TOTAL, so minutes added by hand or by other tools, e.g. a QuickAdd
    "add playtime" action, survive; when the duration is empty or not a number, the sum of the
    whole list is written instead) and the last-session date as the day of the latest entry —
    one `setProperties` transaction. Any future write that edits or deletes an entry applies the
    **delta** (`minutes(after) − minutes(before)`, clamped at 0) through the same function, never
    a recompute. The only full recompute is the explicit **Recompute tracked time** (WBS row
    action and palette command; with time from linked notes on, rule 78 decides what it
    computes; minutes added outside the tracker are never dropped without the user: rule 79). Existing list items
    are kept verbatim (an unknown shape is not the plugin's to drop; only a template's `null`
    placeholder goes, on stop and on **Recompute tracked time**, which removes it
    even when no well-formed entry is left: `[null]` → `[]`, `withoutEmptyEntries`, issue #218); the
    list is never compacted otherwise. Reads (`readTrackedMinutes`) prefer the
    duration property when it holds a positive number, else the entries list's sum (a note
    tracked only by TaskNotes), else a legacy `duration`
    number (only when the configured duration property is not `duration` itself — no double
    counting); nothing migrates data. **Global defaults are `time_spent` /
    `total_time_spent`** (issue #232; TaskNotes and the Starter Kit names): `duration` is a real
    property on music albums, exercises and recordings, so tracking into it corrupted them.
    Settings schema 3 replaces a stored `duration` / `total_duration` only while it is still
    exactly that old default; any other name stays. The four property names resolve **per note type**
    (`timeTracking` override, blank = global default: `trackingPropertiesForType`), and a
    change of names is part of the WBS render signature. **Pomodoro is a mode of the same
    tracker**, not a second one: a work pomodoro on a note opens that note's session and
    closing the pomodoro closes the session; a break stops any session (a break is not work).
    Its record goes to the **daily note** (`pomodoros` list, TaskNotes' shape, `id`-deduped),
    resolved Periodic Notes → core Daily Notes → plugin fallback settings, the note created
    empty when missing. A pomodoro completes when its planned time has elapsed (the plugin's
    one-second clock; elapsed time always derives from the persisted epoch start), an early
    stop is recorded with `completed: false` and resets the long-break cadence. The plugin
    never stamps status dates from tracking — the OSK status mirror owns stamping.
    **Pomodoro paths follow renames (issue #231):** `taskPath` is a plain path, which Obsidian
    does not rewrite. A running pomodoro's `activePomodoro.path` follows a rename like the
    running session (`followRename`). Records already written: vault renames are batched
    (`POMODORO_RENAME_DEBOUNCE_MS`, a folder move fires one event per note), then every note whose
    `pomodorosProperty` list names an old path (metadata cache, any folder) gets those
    `taskPath`s moved in one serialized frontmatter write per note, decided from disk; records
    TaskNotes wrote are the same ledger and follow too. Other fields and items are never touched.
    A batch still pending when the plugin unloads is dropped.

48. **Ideal Week mode edits `time_blocks` through the domain, never by hand (issue #172,
    phase B).** The mode is date-less (an ideal week, revisited rarely): no week navigation,
    no today marker; a dated note belongs to it while TODAY is inside its start..due window.
    The rail lists EVERY note of the board carrying the blocks property, whatever its status,
    grouped by status in column order (`groupByStatus`); a note without a weekly target is
    asked for one when its first block is planned (Cancel plans nothing). Non-active notes'
    blocks are drawn dimmed (never hidden — a block planned from the rail must stay visible)
    and take part in overlap checks; only active notes feed the planned / target totals. `domain/time-blocks.ts` owns the grammar (`<days> HH:MM-HH:MM`, 15-minute grid,
    Monday-first day indexes, `end <= start` crosses midnight, ranges wrap past Sunday); every
    write re-serializes the whole list in canonical form (`formatTimeBlocks`) together with the
    planned-minutes cache (`plannedMinutesPerWeek`) in ONE `setProperties` transaction. Editing
    one occurrence of a repeat changes that day only (`removeSlot` + `addSlot`, which joins an
    entry with the same time range). **Overlaps are refused, never written**: a move, resize,
    copy, or creation is checked against every other shown note's slots and the note's own
    other slots (`findOverlap`, week-wrap aware); the notice names the conflicting note and
    time, and the view re-renders to snap the block back. Membership is data-driven, never a
    type-name literal: a card is in the ideal week when its frontmatter carries the time-blocks
    property (absent = not part of it; an empty list is); it is ACTIVE when its status has the
    mirrored `active` role (`activeStatusValues`; without roles, any non-done status); its
    blocks are drawn when today is inside its type's start..due window (open-ended when blank). Grid geometry
    (`domain/week-planner.ts`) is pure: a crosser renders as two pieces, pieces are clipped to
    the visible hours and flagged, columns rotate by `firstDayOfWeek`. Colour is the first
    context's palette colour; no context = neutral, never a type colour. Every gesture previews
    with a landing phantom (the block itself stays put, dimmed) and commits once on
    pointer-up; `pointercancel` writes nothing. A click creates in the 15-minute cell the
    pointer is IN (floor, never round). Dragging a left / right edge edits the contiguous run
    of repeat days the occurrence belongs to (`spanRun`; only the gained days are
    overlap-checked). A marquee on empty grid selects the blocks it touches; the selection is
    view state (never persisted) and Delete removes it in one write per note; Ctrl+C keeps the
    selected occurrences in memory and Ctrl+V pastes them at the cell under the pointer,
    relative to the earliest copied one, skipping (never overwriting) anything that would
    overlap or leave the week.

49. **Every view mode is optimistic (issue #172, phase B; owner rule).** An edit shows its result
    at once from in-memory state and the frontmatter write runs in the background; the Base's
    re-query never makes a change visible. Two halves, both required: an in-memory overlay
    (or in-place mutation) that renders read through until the vault echoes the same value
    back — dropped on echo, after a grace period (so a linter rewrite cannot pin it), and on
    a failed write — and a renderer that patches the existing DOM by key with per-element
    signatures (unchanged elements keep their node, focus, hover and selection) instead of
    emptying and rebuilding, so the echo causes no flash or reflow. References: board
    (`reconcile.ts` + `signatures.ts`), WBS (`rowSignature` + in-place re-parent), Ideal week
    (`overlay` + `reconcilePieces`).

50. **Weekly budget ring (issue #172, phase C).** Target (`minutes_per_week`), planned
    (`minutes_planned_per_week`), alarm (`minutes_alarm_per_week`) and tracked-this-week are
    the four numbers; the week is the ISO week (Monday 00:00 local, exclusive end), and tracked
    = the note's own entries plus the entries of its linked children on the board, each note
    once, clipped to the week (`clipEntryMinutes`), plus the minutes of its linked notes dated
    this week when its type takes time from linked notes (rule 78). A note shows a ring only when it carries a
    target or planned minutes; in the WBS a node without one derives target and planned
    own-wins-else-children (`childrenEstimate` over the readers) and tracked by adding the
    contributing notes' weeks. Tones: alarm (tracked > alarm) beats over (> target) beats on
    (≥ 90%) beats under; no target = a plain count. The alarm notice fires ONCE per note per ISO
    week (`weekAlarmNotified` in settings, pruned of past weeks) and is never repeated by a
    re-render. Lifecycle days (`lifecycle.ts`) are computed from dates and never stored: a
    missing date is a blank slot, never a guess; the done date is the property the mirrored
    done status stamps, else the archive's done-date property. All four ideal-week property
    names resolve per type (`weekPropertiesForType`, `Configure → Ideal week`, blank = global).

51. **Week-planner app import / export (issue #172, phase D).** `domain/week-planner-io.ts`
    reads the app's JSON (`version 1.0`, `{startDay, daySpan, startTime, duration, text}`) and
    Markdown (`## Monday` sections, `- HH:MM - HH:MM: text`, `(Day x/y)` parts merged) into
    `{text, days, start, end}` blocks in the vault's grammar (an end at or past midnight wraps);
    a block's TEXT is the note it belongs to, matched exact then case-insensitive, with or
    without a trailing `(Type)` suffix, the rest asked one text at a time (Escape skips);
    styling is never imported. The import replaces (or extends) each matched note's list in
    ONE write per note through the controller's `write`, after an overlap check against every
    other note's slots — the other imported notes' new slots included — that refuses and names
    a conflicting note rather than writing it. The export covers the notes drawn on the grid,
    turns a run of consecutive days sharing a time into one app block with a `daySpan`, rounds
    15-minute times outwards to the app's 30-minute grid and reports every rounding; it writes
    a new file next to the attachments and never overwrites one. Since 2026-09-10 the command
    names and the dialog no longer name the week-planner app (`Import ideal week (JSON or
Markdown)`, `Export ideal week (JSON)`, `Export ideal week (Markdown)`); the formats are
    unchanged and stay compatible with it. Export to a note, append to a note, import from a
    vault file or note: #190.

52. **Ideal week parity with the week-planner app (issue #172, phase E; decided 2026-09-09).**
    Undo / redo is an in-memory stack of `{path, before, after}` block-list steps recorded by
    `write()` (a batch — paste, selection move / delete, import — is ONE item with several
    steps, replayed in reverse on undo), replayed through `write()` itself so it stays
    optimistic and never bypasses the domain; it is capped at 100 and dies with the view.
    Dragging a block that is part of the selection moves (Alt: copies) the whole selection by
    the same offset, all-or-nothing: one slot that would overlap or leave the week cancels the
    move and names the note. A drag on the empty grid draws a sized block over the cells it
    covers (15-minute floor of the drag; sideways drags add days, one slot per day, planned in
    ONE write through `planSlots`) and goes through the same type-aware picker as a click;
    Shift-drag is the marquee. Ctrl/Cmd+A selects every drawn block. The empty-cell menu plans a
    block (picker) or pastes the clipboard at that cell; while the clipboard holds blocks the
    cell under the pointer is lit. "Remove every block of this note" is one write; "Set
    weekly target…" (issue #186) writes the type's target property only, optimistically.
    Printing renders a static copy of the grid (head + pieces, no handles, no rail) into a
    print-only container isolated by `body.kap-week-printing`, calls the window's print, and
    removes the copy afterwards; nothing is written. The `display` of the copy
    is `!important`, because Obsidian's print rules hide every child of the body but its own
    `.print` element, also with `!important`. The paper (A4 landscape, 10 mm margins) is a
    NAMED page that the same body class selects (issue #247), outside every layer and `!important` so that no
    `@page` rule of a theme or a snippet wins over it: the stylesheet never holds an
    `@page` rule with no name, because it would set the paper of every print and PDF export in
    the app. Dropped on purpose: per-block styling,
    style clipboard, quick templates, text editing, lunch band, corner handles (#184).

53. **Ideal week targets table (issue #172, phase G; decided 2026-09-09).** The ideal week has two
    faces, switched in its toolbar (a full-width row above the rail and the pane, so the switch never moves) and remembered per view (`weekSubMode`): the GRID (when the
    blocks fall) and the TARGETS table (how much each note gets), which takes the whole pane
    (no rail). The table lists every note of the rail, active or not (inactive rows are dimmed
    and marked "not counted"), with its weekly target editable in place (minutes or a duration
    like `5h`, parsed by `parseEstimateInput`; Enter commits and moves down, Escape reverts, an
    empty cell clears the property, an unreadable value is refused and shown, nothing written),
    its planned minutes with the gap to the target, and the share of the AVAILABLE time the
    target takes. Available = the `weekAvailableHoursPerWeek` setting (hours, decimal), else
    the visible grid hours × 7 days (the whole week, 168h, by default: sleep is an activity
    like any other and the remainder is free time); it lives in the plugin settings, never in
    the base view. Subtotals, the totals row (targets, planned, available, left after the
    targets, not planned) and every share count ACTIVE notes only. Grouping (`none` / area /
    context, remembered per view as `weekTargetsGroupBy`) files a note under its FIRST value —
    the value that colours it — so no note is counted twice; the empty group is last; group
    headers and the totals row carry a repartition bar (target share, planned share drawn
    over it, red when either exceeds the available time). The toolbar of both faces shows one
    summary (`Targets 32h · planned 30h · available 168h`, the active notes) that opens the
    table. Target edits go through `writeTarget` (optimistic overlay, blocks untouched, no undo
    step: undo is for blocks); the table is rebuilt only when its content key changes and the
    focused cell is found again by path. Tracked-this-week stays out of the table (#187).

54. **Target follows planned (issue #172, phase G).** With the `weekTargetFollowsPlanned`
    setting on (default), every block write that leaves a note's planned minutes above its
    weekly target raises the target to the planned minutes in the SAME write, with one notice
    naming the note and the new target (one notice per batch: paste, selection move, import).
    A target is never lowered, and a note WITHOUT a target is left alone (it is asked for one
    on its first block; a refusal is a choice). An explicit target passed with the write (the
    first-block prompt) wins over the raise. Undo restores the blocks, not the raised target.

55. **Areas (issue #172, phase G).** A global **Areas property** setting (`areas` by default;
    per-type override in `Configure → Ideal week`, the fifth ideal-week property) names the
    list property holding the life domains a note belongs to (Health, Work, …); the plugin
    only READS it. The rail keeps its two sections (Not planned yet / Planned) and gets a
    grouping switch for the second level — by status (default, column order), by area, or by
    context — remembered per view (`weekRailGroupBy`); nothing nests three deep, and a quick
    filter box (in memory, `matchesRailFilter`: title / type / status / area / context
    substring) narrows the rail ONLY — the grid is never filtered and the caret survives the
    rail rebuild. Colour stays with the first context. Areas are set directly on activities, projects and goals in the
    vault (no inheritance); the plugin never writes them.

56. **Ideal week fits the day; view modes can be switched off (issue #172, phase G; decided
    2026-09-10).** The grid's vertical scale is DERIVED: the day window (`weekDayStartMinutes`
    .. `weekDayEndMinutes`, 06:00–22:00 by default; `end <= start` = the whole grid) fills the
    pane height (scroller minus its sticky head), never below `weekPixelsPerHour` (now a
    minimum); when the pane is too short the grid scrolls with the window start at the top.
    The pane is measured from the rendered scroller, so a render whose scale differs from the
    one it was drawn with schedules ONE re-render (`scheduleFitCheck`, requestAnimationFrame,
    guarded against loops), and the view's resize observer calls `onResize` so a window
    resize re-fits; the grid scrolls to the window start on the first render and whenever the
    scale changed, never on an ordinary re-render (`scrolledAtPx`). Horizontal columns are
    fractional, so the grid follows the width by itself. `disabledModes` (plugin settings,
    global; `board` never listed) hides a mode from the mode switch everywhere; `viewMode()`
    resolves a remembered or embedded (`mode=`) disabled mode to the board, and `setViewMode`
    (commands included) refuses it with a notice naming the mode. Nothing is deleted: the
    view's flags stay, and re-enabling the mode brings the view back where it was.

57. **Card titles filter the note type's name decoration (decided 2026-09-22).** A note type's
    name prefix/suffix exists so recognition rules can key off it (` (Task)`, `AI Wiki - `), not
    to be read on a board where every card is already that type — so the card title drops it.
    Per note type, `titleDisplay.stripPrefix` / `stripSuffix` default to **TRUE**, including for
    types stored before the field existed (the Zod default supplies it; there is no backfill),
    with `extraPrefixes` / `extraSuffixes` for affixes the type does not declare. What gets
    stripped is the type's `creation` name prefix/suffix when set, else its own naming — the
    Starter Kit's, asked live when it owns the type and mirrored into `naming` on every board
    resolution as the offline fallback (with its `prefixOptional` / `suffixOptional` flags,
    which default to false for every type stored before they existed). **An OPTIONAL affix is
    still stripped**: optional decides what note CREATION adds, not what a card shows, so
    notes written before the flag and ones written after read the same on a board. At most
    ONE prefix and ONE suffix come off, only at the very ends, longest match first; a
    placeholder affix matches by shape (`{{date}} - ` strips `2026-09-22 - `); and a title
    that would end up empty (a note literally named `(Task)`) is
    kept whole — a card never goes blank. Strictly presentational and applied once, in
    `buildCardDisplay`, so every mode inherits it through `display.title`: the file name,
    search, links, recognition, and every frontmatter write keep the full name.

58. **Configuring a note type offers the statuses the BOARD uses (issue #200).** Every
    per-status editor in the note-type config (colors, WIP limits, automation triggers, done
    values) draws its values from `configurableStatusValues` (`domain/status.ts`), first
    non-empty wins: the Starter Kit's EXPLICIT status declaration (its 1.13+ Status section) →
    its property heuristic (older kits) → the allowed values listed under **Enums** for the
    type's status property (issue #237) → the type's own stored columns → the global default
    statuses. The Enums rung is how a **local** note type declares its own workflow: with no
    Starter Kit and no mirrored columns, every local type was otherwise offered the same
    vault-wide defaults. It ranks below the Starter Kit because a Starter Kit type's columns
    come from the Kit. The config modal resolves the list on every render, so values typed
    under Enums show in the other sections without reopening it. Never from the Starter Kit heuristic alone: a
    type whose status values live only in the Kit's Status section resolved to an empty list,
    so the colors panel was blank for every type except one being created that instant (which
    got the global defaults passed in by hand). A freshly created local type has no columns yet
    and must still be configurable, which is what the last rung is for.

59. **Per-type date properties are "empty = inherit" (issue #201).** A note type's
    `calendar.scheduledDateProperty` / `dueDateProperty` / `deferDateProperty` / `dateFormat`
    are OVERRIDES: blank means follow the global default, and resolution is per-view →
    per-type (trimmed, non-empty) → global. `createDefaultNoteType` therefore seeds them
    BLANK. It used to seed them with the global defaults of the moment while no UI could edit
    them, and `resolveScheduledDateProperty` / `resolveDueDateProperty` read them with `??`,
    so the frozen snapshot counted as a deliberate override: changing the global setting had
    no effect on any board and the timeline parked every note under "Unplanned". Stored seeds
    are cleared by the v1 → v2 settings migration (`domain/settings-migrations.ts`), which
    blanks only values still EXACTLY equal to the built-in constants — anything else is a hand
    edit and survives. Settings migrations run on VALIDATED settings and persist immediately
    when they change anything.

60. **A collapsed column is a full drop target (issue #183).** Parking a card in a lane you are
    not looking at is a legitimate gesture, so a collapsed column accepts drops and SAYS SO: the
    bar gets `kap-column-drop-target` (accent outline + translucent overlay, mirroring the
    timeline's `kap-tl-drop-target`) while the pointer is over it, and the card lands at the END
    of that column — its card list is `display: none`, so there is no visible order to aim
    within and the insertion line would be invisible. The tint is an overlay pseudo-element, not
    a `background`: the column's background is an inline per-status shade that a stylesheet rule
    cannot override. Dragging off any column clears BOTH affordances and the pending target, so
    a release outside never lands the card in a column the pointer has left.

61. **The ideal week's rail changes status by drag (issue #185).** While the rail is grouped by
    STATUS, a rail entry dropped on another status group (header or sibling entry) writes that
    status through the board's own status-change path, so automations, stamping and the
    optimistic overlay behave exactly as a column move (business rule 49). The rail has no
    note-type level, so a group can hold several types: resolution runs against the DRAGGED
    note's own columns (`resolveRailStatusDrop`) — the group's raw value when that type has it,
    else the column whose displayed LABEL matches, else no drop, rather than writing a status
    the note's type does not define. The "No status" group clears the status. A day column
    always wins the hit-test, because planning a block is the rail's primary gesture; grouping
    by area or context stamps no drop target at all.

62. **Tracker ergonomics (issue #197).** (a) A stop is never blocked: the time entry is written
    BEFORE the description prompt opens, and the prompt only patches `description` on the entry
    it just wrote (`withEntryDescription`, matched by `startTime`, last match wins); skipping,
    closing, or a chained/trimmed stop (`quiet`) writes nothing more. (b) Chaining: a phase that
    COMPLETED starts the next one (`nextPhaseAfter`: work → cadence break → work) when
    `pomodoroAutoChain` is on; a phase stopped early never chains; a skip always does. A chained
    work → work on the same note keeps its session open; a break re-opens work on the note the
    last work phase ran on. (c) The session guard (`domain/session-guard.ts`) asks ONCE per
    session (keyed by its start) when the session is idle for `sessionIdleMinutes` (activity =
    pointerdown / keydown / wheel / leaf change, counted from the session start at the earliest)
    or past `sessionMaxMinutes`; the cap wins over idleness; 0 disables each check. The choices
    are keep / trim (end at the idle instant or the cap) / discard; closing the prompt KEEPS the
    session — the guard never ends one unasked. A suspicious session found running after a
    restart gets the same prompt on layout-ready. (d) Pause (issue #199): `pausedAt` freezes the
    countdown and `periods` keeps every closed run segment, so elapsed time still derives from
    stored instants; the record lists each segment in `activePeriods` and completes on time RUN.

63. **The pomodoro timer view derives, never counts (issue #199).** `PomodoroTimerView` (one
    view type, `kanban-action-planner-pomodoro`) renders `pomodoroViewModel(settings, now)` on
    a 1 s clock from the SAME persisted state as the status bar — never from its own counter —
    so the ring, digits and cycle are right after a reload and identical in every open copy.
    Two placements, one renderer: the compact widget opens in the right sidebar, the
    full-screen variant (`state.full`) as a main-area tab, each reused when already open;
    Escape leaves full screen by flipping the leaf's state, and the plugin detaches its leaves
    on unload. Colour (work red, short break green, long break blue) is never the only signal:
    the phase name is printed, a paused ring is dashed, and the root carries `role="timer"`
    with an `aria-label` naming the phase and the remaining time. The control row is rebuilt
    only when the phase / pause / note signature changes; the per-second parts are patched in
    place (business rule 49). The view's DOM lives under its own `.kap-root`.
64. **Card covers (per-view `coverProperty`).** Configure view → Cards → **Cover property**: any
    `note.*` / `formula.*` / `file.*` id, read-only; empty (the default) = no covers. A `note.*`
    value is read raw from the frontmatter (just-written overrides honoured) so a wikilink keeps
    its brackets; computed columns come from the Bases entry through `coverRawFromValue`: a
    `ListValue` is unwrapped item by item (its joined string is not one link), every other value
    uses its string form (`image()` → `![](url)` / `![[path]]`, `LinkValue` → `[[path|display]]`,
    `FileValue` → path). `resolveCoverUrl`
    (`card-cover.service.ts`): first non-empty list item; `http(s)` URL as is; `[[link]]` /
    `![[embed]]` / `![](path)` → `metadataCache.getFirstLinkpathDest` relative to the card note
    (alias and `#subpath` dropped); a plain path → `vault.getAbstractFileByPath`, falling back
    to link resolution for a bare file name; local files → `vault.getResourcePath`; any other
    scheme, a folder, or nothing resolved → no cover. A Markdown image target is matched greedily
    (URLs may hold parentheses). Compact mode shows the cover as a thumbnail before the title instead. The URL is part
    of the card render signature. **Layout** (per view, `readCoverLayout`): `coverFit` `cover`
    (crop, default) | `contain` (whole image, letterboxed on `--background-secondary`);
    `coverAspect` `banner` (fixed 7rem strip, default = the look before the option) | `16x9` |
    `3x2` | `4x3` | `1x1` | `3x4` | `2x3` (poster). The box is sized before the image loads (height or
    `aspect-ratio`, capped at `min(32rem, 70vh)`), so lazy images never change a card's height.
    Both are classes on the board host (`kap-cover-fit-contain`, `kap-cover-ratio-*`), no inline
    styles, and both go into the render-pass and card-height signatures.
65. **Live Starter Kit note type sync.** The plugin listens to the workspace event
    `obsidian-starter-kit:note-types-changed` (triggered by the Starter Kit after any note type
    mutation; custom name, subscribed through the generic `Events.on`) and asks every open board
    to re-resolve (`refreshNoteTypes` → `onSettingsChanged('full')`), debounced 300 ms plus the
    view's own 250 ms rebuild debounce, so a burst of mutations costs one rebuild. The stored
    mirror is also re-synced with no board involved: `resyncStarterKitTypes` re-mirrors every
    stored `starter-kit` type the Starter Kit still knows, on each change event and once at
    layout ready, so a status removed in the Starter Kit (e.g. `99 - Idea`) leaves the stored
    columns and status roles even when no board of that type is open. `resolveAndRebuild` still
    re-reads the Starter Kit and re-mirrors (writing only on change) on every rebuild.
66. **Background manual-order normalizer.** A column needs repair when a card has no order or two
    adjacent orders are closer than `MIN_ORDER_GAP` (ties included; `columnNeedsNormalization`).
    `planColumnNormalization` keeps every order that clears the previous kept one, gives the rest
    spaced values between their kept neighbours (unset tail: appended after the last ordered card,
    `ORDER_STEP` apart), pulls in the next kept card when a run has no room, preserves the displayed
    sequence exactly, skips unchanged cards, and is idempotent (re-planning its result is empty —
    no write loops). Triggers: after every board rebuild for columns holding unset orders (board
    load, a new note), after a drop for its destination column, and the **Normalize card order on
    this board** command (runs even with the setting off; Notice summary). Only on the manual sort
    (`cardSort: order`), only for cards in the board's card set (columns built over ALL cards,
    ignoring the text filter and embed restrictions), and the automatic triggers only while the
    `autoNormalizeOrder` setting is on (default on). Never on a drop's critical path: one
    plugin-wide queue (`OrderNormalizerQueue`) runs one write at a time, 200 ms apart (a pause
    before every write; scheduling never runs a step synchronously). Jobs are per column per view,
    deduplicated by key, and re-plan from the current state before each write; a newer move in the
    column cancels its job (rescheduled after the move), unloading the view cancels its jobs, and a
    step stops when the sort leaves manual or the setting is turned off. Each write goes through the
    shared pending-order mask, so nothing moves on screen while the cache lags, and a second open
    view of the same Base plans nothing for notes the first one already fixed.
67. **Card color by property (issue #150).** Configure view → Cards → **Card color property**
    (`cardColorProperty`, any `note.*` / `formula.*` / `file.*` id, read like the cover: raw
    frontmatter with just-written overrides, or the unwrapped Bases value; empty = off, the
    default) + **Card color style** (`cardColorStyle`: `tint` default | `border`).
    `resolveValueColor` (`domain/card-color.ts`, pure) takes the first usable value (lists →
    first item; numbers/booleans stringified; empty/`null` → no color) and resolves, in order:
    (1) a CSS color literal (hex 3/4/6/8, `rgb/rgba/hsl/hsla/hwb/lab/lch/oklab/oklch()` with a
    paren-free argument, a CSS named color; the 8 basic hues → `var(--color-<hue>)`), (2) the
    enum heat rank via `heatLevel` against `allowedValuesForCardField` → `HEAT_COLORS` (same
    scale as the field chips), (3) FNV-1a hash of `colorKey` (wikilink target, lowercased) →
    one of `var(--color-red|orange|yellow|green|cyan|blue|purple|pink)` (order fixed: changing
    it recolors boards). The card gets `.kap-card-colored` + `--kap-card-color`; the style is a
    class on the board host (`kap-card-color-tint|border`). **Precedence:** blocked owns the left
    edge (the border style colors top/right/bottom only), overdue / due-today own the background
    (a tint moves to the border on those cards, so both show), deferred keeps its opacity, the
    selection highlight and hover border win (`:where()` keeps the rules at plain-card weight).
    Tint = `color-mix(… 14%, var(--background-primary))`. `cardColor` is in `cardSignature`, the
    style in the render-pass and card-height signatures. Board cards only.
68. **Card accent by property (issue #150).** Configure view → Cards → **Accent property**
    (`accentProperty`, read like rule 67; empty = off, the default) + **Accent style**
    (`accentStyle`: `stripe` default | `dot`). Same resolver as the card color
    (`resolveValueColor`), independent of it (a board can tint by one property and stripe by
    another). The card gets `.kap-card-marked` + `--kap-card-mark`; a `.kap-card-mark-dot` span is
    always rendered first in the title row and only shown under `kap-accent-dot`, so switching
    styles needs no card rebuild. The stripe is a `::before` bar 3px INSIDE the left border, never
    the border itself: the border keeps the status accent, or red when blocked (rule 18), so a
    blocked card stays distinguishable on a striped board. `.kap-card-cover` is positioned so the
    cover paints over the stripe (the corner countdown, z-index 1, stays above). Both shapes stay
    visible in compact mode. `accentColor` is in `cardSignature`, the style in the render-pass and
    card-height signatures. Board cards only.

69. **Column virtualization (issue #111).** A column with 100 cards or more
    (`VIRTUALIZE_MIN_CARDS`, per column, per lane) mounts only the cards within 800px
    (`OVERSCAN_PX`) of its visible area; two spacers hold the rest, so the scrollbar, the scroll
    extent and every card position are exactly those of a full render (cards share one height,
    rule 8a, so a column is a fixed-pitch list). Smaller columns render every card, unchanged; a
    virtual column stays virtual down to 90 cards (`VIRTUALIZE_OFF_BELOW`, hysteresis).
    Re-windowing happens synchronously on the list's own scroll and resize (no debounce, rule 41),
    with hysteresis so most scroll frames touch no DOM, and every batch reads all geometry before
    it writes. **View stability:** cards inserted or removed above the view (a drop from higher
    up, an archive, a live update) never shift what the user is looking at: the column is
    re-anchored on the card at its top (by key, falling back to the next surviving card); at the
    very top it stays at the top. A hidden leaf / tab switch keeps the mounted window (no unmount,
    covers stay loaded); a collapsed column mounts nothing. **Never unmounted while it matters:**
    the dragged or long-press-lifted card and the focused card stay mounted, out of the flow at
    their exact slot, placed in DOM order (before the window if above it, after it if below) so
    Tab / Shift+Tab follow the column. Tab into a scrolled long column lands on the first
    (Shift+Tab: last) card in view, not on a mounted card off screen. Mounted cards carry
    `aria-posinset` / `aria-setsize` for their place in the whole column. Drops aim with the
    column's geometry (any position, auto-scroll, cross-lane, refused drops unchanged); actions
    over "the whole column" (triage, archive, counts, keyboard refocus of an unmounted card,
    selection) use the model, never the mounted subset. A list that is not height-limited (a
    Markdown embed whose host scrolls) windows against the area its scrolling ancestor shows.
    **Heights:** measured with `getBoundingClientRect` and published rounded UP to a whole pixel,
    so fractional natural heights never drift cards off their slots; the height cache resets on
    the classes that change card heights (compact, cover layout, chip / color / accent style,
    mobile, embed), the font size or the zoom, and on Obsidian's `css-change` (theme, font,
    snippet), which also re-measures the board at once.

70. **Relationship rules are many per role, each scoped to target note types (multi-rule
    model).** A note type's `relationships` holds any number of rules per role
    (`parent`/`sibling`/`child`/`blocked_by`); a rule = a link property (a list of wikilinks), an
    optional `targetTypeIds` (this plugin's note type ids; absent/empty = any type), an optional
    tag heuristic, and `mirrored` (rule 71). A task can therefore have a project parent in
    `related_projects` AND a goal parent in `related_goals`. Pure model in
    `domain/relationship-rules.ts`. **Reads take the UNION:** a role's links are the deduped
    targets of every rule's property (`roleProperties`, `toRecord`), so resolution, inverses,
    the `parent:`/`ancestor:`/`child:` search terms, badges and the WBS see all of them.
    Role semantics are unchanged: a role with NO rule uses its default property; a role whose
    rules all have an empty property ("None" marker `{role, linkProperty: ''}`) is off (rule 9).
    Older data.json needs no migration (no `targetTypeIds` = any type; a hand-edited file with
    two same-role rules now unions them instead of keeping the last). **WBS with several
    parents:** the hierarchy is unchanged from rule 36: a note with several in-set parents
    appears under EACH (⧉ marker); a re-parent drag removes the dragged
    row's edge to its CONTEXT parent only (from whichever property holds it) and leaves its
    other parents alone; "Set parent…" adds one more.

71. **Where relationship rules come from, and which property a new link is written to.**
    **Source:** when the installed Starter Kit exposes `getNoteTypeRelationships` (method
    presence, rule 5) and it returns non-null for the type, that declaration is mirrored
    (read-only in Configure board → Relationships, `relationshipsMirrored: true`, rules marked
    `mirrored`, re-synced on every board resolution; `domain/relationship-mirror.ts`
    `reconcileRelationships`). Starter Kit note type ids ARE this plugin's mirrored type ids
    (mirrored types are keyed by the Starter Kit id), so target ids map 1:1. Once mirrored,
    ONLY the mirrored rules are link properties and a role the Starter Kit does not mention is
    off (its declaration is complete); local rules are kept in storage and contribute only
    their tag heuristic. `null` (not configured, or no such method) hands the local rules back
    unchanged. Without a Starter Kit declaration the local rules are editable (role, property,
    target types, add/remove). **Write selection** (`selectLinkProperty`), for every write that
    adds a link: take the role's rules whose `targetTypeIds` contain the TARGET note's
    recognized type id; if none, the rules with no targets; **exactly one distinct property
    writes; zero or several never write** and a Notice says why (no property fits / several
    fit: scope the rules). Applies to card menu "Add <role>…", WBS "Set parent…" and drag
    re-parent (the drag is refused with the red highlight; types are recognized synchronously
    there, Starter Kit-only recognition is not consulted). **Removals** go to whichever
    property of the role actually holds the link (menu "Remove <role>: X", WBS un-parent and
    the old edge of a re-parent), never to the property a new link would use. Every write stays
    optimistic (rule 49).

72. **Add card links the parent a `parent:` search term names.** The board's search query
    (`filterQuery`, seeded by an embed's `filter=`) may carry a positive `parent:` term
    (`getZoomTerm`, field `parent`). Quick capture resolves it to exactly ONE note: the link
    resolution of the embedding note (`getFirstLinkpathDest(title, hostPath)`), else the unique
    case-insensitive basename, else a unique basename containing the term (the filter itself is
    a substring match); several candidates or none = not resolved, never a guess
    (`domain/parent-link.ts`, `services/parent-link.service.ts`). The property is picked by rule
    71 from the NEW card's own parent rules and the parent's recognized type (Starter Kit
    recognition is consulted, and the dialog waits for it, only when local rules cannot tell),
    and the wikilink is written in the same single post-template write (rule 44). The create
    dialog says so (`Linked to [[X]] via related_projects.`); when the term cannot be honored
    (no/ambiguous note, no or several matching rules) the dialog says why and the post-create
    "does not appear here" notice lists it. An `ancestor:` term is never written (it names a
    whole subtree, not one direct parent) and is explained the same way.

73. **A relationship property may hold ONE link (single-link, `cardinality: 'one'`).** Media
    types link child to parent through a text property holding one wikilink (`show:
"[[Severance (TV Show)]]"`); templates, Base formulas and Dataview tables read it as a plain
    value, so it must stay a SCALAR. `RelationshipRule.cardinality` (`'one' | 'many'`, optional)
    says which. **Precedence** (`effectiveCardinality`): the rule's own value (mirrored from the
    Starter Kit, which derives it from the property type) wins; absent (older Starter Kit,
    local rule), the Obsidian property type decides (`services/property-types.service.ts`:
    `getAssignedWidget`, else `getPropertyInfo().widget`; `text` = 'one'); else 'many' (no
    backfill, nothing changes for list setups). Reads are unchanged (`directLinkTargets` reads
    `prop` and `prop.N`). **Writes to a 'one' property REPLACE the value** with the scalar
    wikilink (`addRelationshipLink(..., 'one')`; a stray list becomes the scalar; re-linking
    the same target is a no-op): menu "Add parent" on a note that already has a parent is a
    re-parent, and the WBS drag skips the separate removal for that property
    (`propertiesToClear`), so the old inverse edge disappears with one write. Links held by the
    role's OTHER properties are untouched (optimistic UI drops only the replaced badges, rule
    49). **Removal** deletes the property when it becomes empty, as for lists (a scalar is
    never turned into a list: removing a link the property does not hold writes nothing).
    **Add card** with a `parent:` term and a matching 'one' rule puts the scalar in
    `properties` (not `listProperties`) of the single post-template write (rule 44,
    `placeParentLink`); the dialog text is unchanged (`Linked to [[X]] via show.`). A type
    mirrored from the Starter Kit receives every role (`activeRoles`): the Starter Kit declares
    only the child-to-parent links, and the parent must still get its inverse children.

74. **Time-tracking shortcuts start sessions without the board (issue #228).** Three entry
    points, all through `startTimeSession`, so switching behaves exactly like the card menu
    (the running session is stopped and written first; the note already tracked is a no-op):
    **Start time tracking on the active note** (the editor's markdown note), **Switch time
    tracking to…** (a note picker ordered recently tracked → recently opened → the rest,
    `orderPickerPaths`; the recent list is `recentTrackedPaths`, pushed on every start, capped
    at 20), and **per-note shortcuts**: `trackingCommands` holds `{id, path}` pairs, each
    registered as a `Start time tracking: <note>` command. The **id is generated once and never
    derived from the path**, because Obsidian keys hotkeys by command id: a rename or move
    (archiving included) rewrites the stored path, re-registers the command under the same id
    so its name shows the new note name, and the bound hotkey survives. A rename also carries
    the recent list and the running session's path along (before, a session whose note was
    archived mid-run was discarded on stop). Deleting a note removes its shortcut and its
    recent entry; a renamed or deleted FOLDER applies to every note inside it.

75. **Date-window chips write a managed `when:` term (issue #145).** The chips beside the
    filter box are not separate state: the active window lives as ONE `when:<keyword>` token
    in the raw query (like the context and zoom terms), so it ANDs with the typed query, is
    visible in the box, and persists per view with `filterQuery` (an embed keeps it in its
    overlay, rule 42). `when:` takes the `due:` keyword grammar and matches the due OR the
    scheduled date; it is a reserved qualifier name. Rolling windows `next<N>d` / `next<N>w`
    (all date qualifiers) cover today and the following N×1 / N×7 − 1 days. One window at a
    time: clicking the active chip removes the term, another chip replaces it. The chip set is
    the global `dateWindowChips` setting (keywords validated through `windowLabel`; an invalid
    one is skipped), refreshed on a chrome-scope settings change.

76. **Review state outside triage (issue #126).** `boardReviewState` (`views/kanban/triage.ts`)
    backs the `review:` qualifier (`due`, `never`; reserved name) and the card's **Review**
    badge (`CardDisplay.reviewDue`, global `showReviewBadge`, default on). Unlike the triage
    review scope, where a never-reviewed note is the most due, a note takes part on a board
    only once it has a last-reviewed date or its own review interval, and only then can it be
    due (the default interval applies to a reviewed note without its own). `review:never` is
    the plain "no last-reviewed date" test. One read per card per rebuild feeds both.

77. **The property picker filters by note-type enum values.** The toolbar's _Filter by property_
    lists `mergeBoardEnumProperties` over the board's note type and every type recognized on
    its cards (`listEnumProperties`: Starter Kit constrained properties and local
    `enumProperties`), merged by name, minus reserved qualifier names and the board's status
    and contexts properties. Ticked values live as ONE managed `<prop>:="v1","v2"` term per
    property (the context-term helpers, keyed by the property name), so they OR together, AND
    with the typed query and persist with `filterQuery`; the picker replaces whatever term the
    user typed for that property. A `:=` term on a plain property also matches the value
    without its sort prefix (`splitStatusValue`), like `status:` matches the column label.

78. **Time from linked notes (per note type, opt-in).** `timeTracking.linkedNotes`
    (`enabled` false by default; `linkProperty` `related_activities`, `minutesProperty`
    `time_spent`, `dateProperty` `date`, `requiredTag` `type/session`; blank = that default).
    A note N counts for a target T when: N is a Markdown note other than T; N's tags, read with
    Obsidian's `parseFrontMatterTags(frontmatter)` (`tags` or `tag`, a list or a comma / space
    separated string), hold `requiredTag` or a nested tag (`type/session/…`), case-insensitive,
    leading `#` ignored; and N's link property (a list or one value; property names
    case-insensitive) holds a wikilink (from `frontmatterLinks`: a plain string without
    brackets is ignored) that `getFirstLinkpathDest(link, N.path)` resolves to T (aliases and
    `#subpath` ignored). N counts at most once per T. **Minutes:** a finite number or a numeric
    string (trimmed, plain decimal; booleans, arrays, hex, exponents rejected), `Math.round`ed
    per note, counted only when the rounded value is > 0 (else 0). **Date:** the first 10
    characters of a string, must read `YYYY-MM-DD`, taken as written (no timezone
    conversion). No valid date: its minutes count in all-time totals, never in a week, and it
    never moves the last session. A valid date moves the last session even with 0 minutes.
    **Entry skip:** an entry whose `description` (trimmed) is exactly one wikilink (`[[name]]`,
    `[[name|alias]]`) resolving (from the path of the note holding the entry) to an N with
    minutes > 0 is skipped (minutes and last-session date): the session counts once, with N's
    minutes; an N with 0 minutes never hides an entry. For a week, an entry is skipped only
    when, in addition, N's date falls in that same week; otherwise it counts as usual.
    **Recompute tracked time** stores duration = the kept entries' minutes (each entry
    `max(1, round(minutes))`, summed) + the sum of N minutes, and last session = the later of
    the latest kept entry day (local day of its `endTime`, `startTime` for an open entry) and
    the latest N date. With no entries and 0 linked minutes the duration is not written (a
    hand-set value stays); only the last session is, when an N is dated. A stored duration
    above that value is never lowered without the user (rule 79). Each value is written
    only when it differs from the stored one; nothing changed = no write. **Timer stop:** when
    the duration is empty or not a number and the type takes linked time, the stop stores the
    recompute value (kept entries, the new one included, + linked minutes); a numeric
    duration only gets the session's minutes added. **Weekly ring:** the counted N are the
    target's N plus, for each distinct child whose type takes linked time, the child's N (the
    target itself excluded), each path once; tracked += minutes of the counted N dated inside
    the ISO week. A child counts as a linked note (its entries are not added) only when it is
    a counted N with minutes > 0 dated inside the week; any other child adds its entries. The
    entry skip (against every counted N with minutes > 0 dated inside the week) applies to the
    target's entries and to each counted child's entries (the child's links resolve from the
    child's path), so each session counts once. **WBS ⏱ tracked total / Save total tracked
    time:** a note whose type takes linked time counts its live total (the recompute value, or
    the stored value when it is higher (rule 79); with no entries and 0 linked minutes, its
    stored value), so no manual recompute is
    needed; each N with minutes > 0 of a note in the subtree is left out of the subtree sum
    (already in that note's total), an N with 0 minutes keeps its own duration; the row itself
    always counts. The WBS re-renders when a card's N (paths or minutes) change, with or
    without a budget. `readTrackedMinutes`, the focus timer label and the calendar / timeline
    views ignore linked notes. The index (`LinkedNotesIndex`) is built lazily per config (link property, tag, minutes and date
    properties) on the first query and keeps each source's targets, minutes and date; it is
    kept current from `changed` / `resolve` / `deleted` events, and a rename re-keys the moved
    path (as source and as target). Open boards are notified only when a source's targets,
    minutes or date change (a body-only edit refreshes nothing). Saving settings drops the
    indexes no note type uses. The public `plugin.api.computeTrackedTime(path)` returns these
    exact values, read-only, plus `storedMinutes` and `decision` (rule 79).

79. **A recompute never lowers a stored tracked DURATION on its own (notesSeb-8rsl).** Applies
    to the duration property (`time_spent`) and to the saved rollup (`total_time_spent`), never
    to the last-session date: a recompute sets that date from the sources (rule 78), earlier
    too when a linked session was deleted; only an append (timer stop, a kept rollup entry)
    never moves it earlier (`laterLastSession`). Stored (a number or numeric string, rounded)
    above computed (rule 78; for a rollup, the WBS subtree total) is a **decision**: a total
    typed by hand, minutes added by another tool, or a linked session removed or shortened.
    Stored at or below computed, empty or not a number: the computed value is written without
    asking (equal: no write). No entries and 0 linked minutes: left as it is (rule 78).

    **Keep** writes ONE entry described `Manual adjustment` whose length is the difference.
    Its start is the earlier of local midnight of the note's day and now minus the difference,
    so it never ends after now. The note's day is the first 10 chars of `created`
    (`YYYY-MM-DD`, as written), else the earliest tracked day (first entry start, first
    linked-note date), else the local day of the file's creation time. Entries are local ISO
    without offset (rule 47): when the end falls in the hour repeated as clocks go back, the
    start moves by whole hours (later while it still ends by now, else earlier) until the
    stored entry reads back as exactly the difference. Past midnight it ends on a later day,
    and the end day is the entry's day. Then duration = computed with that entry = the stored
    value (rounded): a second recompute writes nothing. For a rollup, Keep appends that entry
    to the row's OWN note and adds its minutes to its duration (the timer-stop append), so the
    subtree total equals the stored total, which is not rewritten. **Drop** writes the computed
    value. A Keep whose entry does not read back as the difference (a difference too large
    for a date) keeps nothing and the decision stays open. Keep / Drop are planned again inside the write from the note as written
    (`processFrontMatter`), so an entry written meanwhile (TaskNotes, a timer stop) is kept;
    a rollup's subtree is built again at click time, and its stored total is read again inside
    the write (no longer above the total: nothing is appended).

    **Explicit** (WBS **Recompute tracked time** / **Save total tracked time**, palette
    **Recompute tracked time**): every write that lowers no duration happens at once (entry
    cleanup, last session, a raised duration); the notes to decide are listed in ONE modal
    (`TrackedTimeDecisionModal` over `TrackedTimeDecisionSession`: stored, entries and
    sessions, difference; Keep / Drop per note, Keep all / Drop all; after each choice the row
    shows what was written and the open rows re-read their numbers); closing it writes
    nothing. The dialog shows exact hours and minutes (`formatExactMinutes`, never days),
    whatever the board's duration grammar. One notice says what changed for the notes NOT sent
    to the dialog ("nothing to change", or how many notes changed); no notice when only dialog
    notes changed or every note went to the dialog. The palette command covers the active note when it has entries or
    linked notes (checked on file open), plus the flagged notes; it is hidden otherwise.

    **Background** (`LowerTimeWatch`): after a linked-note change (rule 78 index events), or a
    change of a flagged note itself, the notes are checked after 4 s without further change. A
    note whose type takes linked time and whose stored duration is above the computed one is
    never written: it is flagged, and one notice ("N notes hold more time than their entries
    and sessions: run Recompute tracked time to decide") shows only when a note newly becomes
    flagged. One check runs at a time; notes arriving during it are checked in a second pass.
    A rename moves the flag. Nothing is checked on load; nothing runs after unload.
    The timer stop only adds minutes (rule 47); no other write path recomputes the duration.
    The WBS live total of a linked-time note never shows less than its stored duration.
    `computeTrackedTime` keeps `minutes` = computed and adds `storedMinutes` and `decision`
    (`{stored, computed, difference}` or null).

80. **Empty lists are `[]`, cleared scalars lose their key (decided 2026-11-04).** Every removal
    that empties a LIST property writes `key: []` (`emptiedValue`, `frontmatter.service.ts`):
    the Starter Kit's convention is that an empty list is `[]`, never a bare `-` item and never a
    missing key, so the note keeps its declared shape. Covers `removeFromListProperty` (milestones,
    tags, contexts) and `removeRelationshipLink`. Removing a SCALAR value (a single-link property,
    a scalar tag) removes the key, and every scalar clear (estimate, dates, progress, weekly
    target) deletes the key: the plugin never writes `key: null`. Appends drop a template's blank
    placeholders (`null`, `''`) first (`withoutBlankItems`, the quick-capture `mergeList` rule).

81. **Declared properties come from the Starter Kit (issue #232).** A Starter Kit–mirrored type
    carries `declaredProperties` (`{name, type}`; the type's own properties plus the Kit's
    global ones via `listGlobalProperties`, detected by method presence; own wins a clash;
    names match case-insensitively). Read-only, refreshed on every mirror. Absent = unknown
    (local type, untyped card, or a Starter Kit without `listGlobalProperties`): nothing is
    guarded, behavior is unchanged. **Check note types against the Starter Kit** (palette
    command, `services/note-type-check.service.ts`) lists, per Starter Kit type, every property
    the plugin resolves for the FEATURES the type uses (`plannedPropertiesForType`): status +
    order when it has board columns; start / due when its calendar is on or it names that
    property; defer when it names one; the estimate when an explicit estimate setting is not `none`
    (a derived estimate is declared by construction); tracked time, total, entries, last session
    when it has a `timeTracking` setting; milestones + progress when it plans (calendar on or an
    explicit estimate); time blocks + planned / target minutes when it has a `weekPlanner` setting
    or declares the time-blocks property; each relationship link property it carries, once. A
    property is reported when the type does not declare it, or declares it
    with an unexpected type (dates: `date`/`datetime`; numbers: `number`; lists:
    `list`/`multitext`/`tags`). Declarations are read live; nothing is written, not even the
    mirror.
    **Write guard** (`services/write-guard.service.ts`): on a type whose declarations are known,
    the plugin does not CREATE an undeclared property. Hidden: Add milestone…, Set progress…, Save
    rolled-up progress, Save total tracked time; the week rail skips notes whose type does not
    declare the time-blocks property. Skipped with a notice naming the type and the property:
    calendar drops, timeline drops, the date prompts (board and WBS), a milestone double-click,
    the progress chip, relationship adds (card menu) and a WBS re-parent (the side that may not
    hold the link is skipped; neither side → nothing changes). **Time tracking only warns** (on
    start, listing the undeclared entries / duration / last-session properties): the session is
    still recorded. Status and order writes and removals are never guarded.
    **Relationship seeds:** a NEW Starter Kit type whose declarations are known seeds only the
    default rules (`parent` / `siblings` / `children` / `blocked_by`) whose link property it
    declares (`createDefaultNoteType(…, declared)`); a local type, or an unknown declaration,
    seeds all four. Stored types are not rewritten: the write guard covers their undeclared
    rules.

82. **Dates resolve per card, through the card's OWN type (issue #232).** The start (scheduled),
    due and defer properties of a card come from `datePropertiesForType(settings, ownType)`
    (per-type calendar field, blank = global default), never from the board's dominant type.
    Calendar placement and drops, timeline rows, drops, moves, resizes and Clear start date, WBS
    rows, chips and prompts, the board's Schedule / Deadline prompts, the agenda, the card's due
    state and countdown, the `due:` / `defer:` / `scheduled:` filters, lifecycle and the week grid
    all use it. A per-view key (`scheduledDateProperty` / `dueDateProperty` / `deferDateProperty`
    in the `.base`) still wins for every card; an untyped card uses the board's resolved
    properties. Render signatures carry `datePropertiesSignature()` (every visible type's
    triple), so a per-type change re-renders.
    **One planning property per type, never a lifecycle date (decided 2026-11-04):** the start
    property is the type's single scheduled property (`date_scheduled` for tasks, projects and
    goals); calendar and timeline share it. A drop plans work and never writes a lifecycle fact:
    `date_started` / `date_completed` and every date a Starter Kit automation of the type stamps
    (`stampedDatesOf`: enabled `set-property` actions whose value is a date token, plus status
    `stampsDate`; read via `getNoteTypeAutomations` by method presence, else the type's own
    rules). On mirror, `pickScheduledProperty` keeps an explicit per-type value and never lets an
    empty one inherit such a date: it pins `date_scheduled` when declared. The type check shows a
    configured stamped start / due / defer property as a NOTE (an informed choice, e.g. Plans keep
    `date_started`), never as a finding, and does not count it.
    **Write format follows the property type:** every date write (calendar, timeline, WBS,
    prompts) formats through `dateFormatFor(card, property)` → `dateFormatForType`: a `date`
    property (Starter Kit declaration, else Obsidian's `metadataTypeManager` widget) gets
    `YYYY-MM-DD`, a `datetime` gets `YYYY-MM-DDTHH:mm`; only an untyped property uses the free-text
    format (card's own type, else the board's type, else `defaultDateFormat`).
    **A date that moves keeps its time of day (issue #133); this wins over the format.** Every move
    of a date (calendar, timeline, milestones, WBS, card menu, prompts) goes through `replaceDay`:
    an ISO value with a time only gets another `YYYY-MM-DD`, the rest stays letter for letter (no
    offset is recalculated); a date without a time gets none, on a `datetime` too (the format when
    it has no time, else `YYYY-MM-DD`); the same day keeps the value. A value that also names a
    weekday or a week is written again with the property's format when it has that format
    (`readTimeOfDay`; never when it names an offset, which the format would convert), else the
    words between day and time go: they would become false. A weekday AFTER the time stays as
    written there, so it can become false. Another readable value with a time goes through the
    format, in local time, or `YYYY-MM-DDTHH:mm` (`:ss` when it has seconds) when the format has
    no time or the clocks skip that time on the new day. A clock in no known form, or one that
    belongs to another date in the text, is no time. An empty or unreadable value takes the plain
    format. The old value is read INSIDE the write (`setDateProperty`), not from the metadata
    cache, which lags behind a previous write. Stamps (done, reviewed, archive, automations) are
    no moves, and neither is a drop on another SWIMLANE of a board grouped by a date: the lane is
    the exact value, so it is written as it is, and the time of the card is then that of the lane.
    **One date parser:** every read (calendar, timeline, WBS, agenda, filters, lifecycle) goes
    through `parseFrontmatterDate`, which takes the LITERAL `YYYY-MM-DD` part of an ISO value and
    never converts an offset to local time (`lifecycle.parseDay` delegates to it), so
    `2026-09-08T23:30-05:00` is the 8th everywhere.

83. **Retention deletes done notes, and only those that ask for it (issue #241).** Off unless
    `retentionEnabled`. A note is deleted only when ALL hold: its retention period is above 0
    (the whole number in its `retentionProperty`, default `retention_days`; a note without a
    value takes its type's `retention.defaultDays`; `0` on the note keeps it whatever the type
    says); its type resolves a done definition (`resolveDoneConfig`) and the note is in it NOW
    (a reopened note drops out); its completion date is at least that many calendar days old;
    and the file was not modified during that time (`file.stat.mtime`: any edit, a new status
    included, restarts the period, so a note completed again with a stale date is safe). Pure
    decision in `domain/retention.ts` (`retentionDecision` → `none` / `no-done-state` /
    `invalid` / `stamp` / `wait` / `expired`); a value that is not a whole number ≥ 0 is never
    a period.
    **Completion date, read strictly:** the LATEST date among the type's
    `archive.doneDateProperties`, else the global `retentionDateProperty` (default
    `date_completed`) (`resolveCompletionDate`; the archive grace period keeps "first present
    wins"). Only a real calendar date written `YYYY-MM-DD` counts (`parseCompletionDate`: never
    the lenient `parseFrontmatterDate`); one unreadable value among them makes the note wait.
    **A type default reaches only notes recognized as that type.** An unrecognized note resolves
    to the Default type for its done state only: `defaultDays` is then 0, and Configure shows no
    default field for the Default type (it stands for every other note of the vault).
    **Paused without the Starter Kit:** while a stored type has `source: 'starter-kit'` and the
    Starter Kit API is unavailable, no sweep runs (`retentionPaused`); types would resolve wrongly.
    **Guards (`retentionGuard`):** an expired note is kept when a time-tracking session runs on
    it, when it is a folder note with content (`isNamesake` in a folder holding other files, or a
    folder of its name beside it), and, with `retentionKeepLinked` (default on), when another
    note links to it (`resolvedLinks`: links from notes only, a canvas card does not count;
    sources under a `retentionIgnoreLinksFrom` folder do not count either, matched on a folder
    boundary, so notes that list everything, like daily notes, do not protect every note).
    **Stamp, never guess:** a done note with a period and no completion date gets today stamped:
    in the property a rule of the type writes for its status (`ruleStampProperty`), else in the
    only listed property; several listed and no rule = no stamp. The write re-evaluates the note
    and fills the property only while it is empty on disk (`updateFrontmatter`); the write guard
    of rule 81 applies (an undeclared property on a Starter Kit type is not written).
    **Vault-wide, not board-bound:** `services/retention.service.ts` reads the metadata cache of
    every markdown file (`scanRetention`) and resolves the type only of notes that can be due
    (own value, or done per a non-Default type that has a default), so archived notes are
    covered. Sweeps run on the first `resolved` of the metadata cache once the layout is ready
    (no timer stands in for it), then hourly, and from the "Delete done notes past their
    retention period" command; they run one at a time and stop on unload.
    **Confirmation:** with `retentionConfirm` (default on) an automatic sweep only shows a notice
    (once per set of due notes) and the review dialog (`ui/retention-review-modal.ts`: a checkbox
    per due note, the kept notes with their reason) deletes on confirm; the command always shows
    the dialog. **Unattended (`unattendedPlan`):** with the confirmation off, an automatic sweep
    deletes a note only when the previous automatic sweep of the session already found it due
    (the first sweep after a start may see a vault that sync has not updated), stamps under the
    same second-sighting rule, and above `RETENTION_UNATTENDED_LIMIT` (10) notes it announces
    instead of deleting. **Every delete re-checks:** `deleteExpiredNotes` evaluates the note
    again right before `fileManager.trashFile` (Obsidian's "Deleted files" setting decides where
    it goes), so a note reopened, edited, linked or removed since the scan is skipped. The
    per-type default is plugin-owned (editable on Starter Kit types, untouched by the mirror)
    and saved when its field is left, not per keystroke. No automation trigger fires on a
    retention delete.
