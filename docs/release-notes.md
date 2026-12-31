# Release Notes

## 2.16.2 (2026-12-31)

### PDF exports keep their orientation

While the plugin was on, every PDF export and every print came out in landscape, even for notes that have nothing to do with a board. They follow the export dialog again. If you added a CSS snippet to work around this, you can remove it. (#247)

### Print the ideal week works again

- **Print the ideal week** shows your week again. With current Obsidian versions, the page came out empty.
- A long week continues on the next pages. Before, it was cut at the end of the first one.
- The week always prints on A4 landscape, even when a theme sets another page.

### Dates keep their time when you move a card

Moving a card to another day no longer loses the time of day. A card dated `2026-09-08T14:30` that you move to the 11th becomes `2026-09-11T14:30`. Before, the time was gone. (#133)

- This works on the calendar, on the timeline, for milestones, on the date chips of the WBS, and with **Schedule** and **Set deadline** in the card menu.
- When one move changes both the scheduled date and the deadline, each keeps its own time.
- A date without a time stays without one. Before, a **Date & time** property got `T00:00`.
- If you use your own date format, the date is written in that format again, with the right weekday.

A date that the plugin can't read, such as `13/09/2026 14:30`, still loses its time.

## 2.16.1 (2026-12-08)

### Templater folder and file templates work again

With Templater 2.27 or newer, **+ Add card** showed "No template" and created the note without your Templater folder template or file regex template. The **+ New** button of the Base was not affected, because Templater handles that one itself.

Templater 2.27 changed where it keeps its settings, and the planner still read the old ones. It now reads both, so a card created from the board gets the template that Templater would apply to that folder or file name:

- It follows **Trigger Templater on new file creation**, which Templater now sets per device.
- It follows the **Template matching mode**: folder templates or file regex templates.
- Older Templater versions keep working as before.

A template set on the note type (**Configure board → Creating notes → Template**) still comes first.

## 2.16.0 (2026-12-08)

### Fold an embedded board to one line

Add `minimized=true` to an embed, and the board opens folded to one line: each column with its card count, for example **This Week 24 · In Progress 12 · Done 6**. Select the line to open the board in place, and select it again to fold it.

```
![[Actions.base#Kanban: Tasks|mode=kanban minimized=true height=800 columns="This Week","In Progress","Done"]]
```

- A daily note with several boards stays short, and it opens faster: a folded board draws no cards.
- Each new render of the note starts folded again. Nothing is saved.
- With `columns=`, the line also shows the named columns that are empty.
- It works in every mode, and with `lanes=`, `context=` and `filter=`.
- The keyboard works too: focus the line and press Enter or Space.

## 2.15.1 (2026-11-18)

### Archived notes get their archive date

When an Obsidian Starter Kit note type names an archive date property (Starter Kit 1.54 or newer, in the type's **Archive** section), the planner now writes the day of the move into it whenever it archives a note. Before, a note the planner archived ended up in the archive without that date, so the note couldn't tell you when it went there.

It works the same for every way the planner archives:

- the sweep of aged done notes when a board loads
- the **Archive aged done notes (open boards)** command
- the **Archive** button of a done column
- **Archive** in a card's menu
- **Auto-archive on status**

The date goes in after the archive tag and before the move, like the Starter Kit's own archive rule does it.

- A note archived again gets the new date.
- A note that's already in its archive folder keeps the date it has.
- The date and the archive folder's year and month come from the same moment, so they never disagree around midnight.

Nothing changes for types that don't set an archive date property.

### Pomodoro records follow renamed notes

A pomodoro record (in the **pomodoros** list of your daily note, the format TaskNotes uses too) names its note by path, and Obsidian doesn't update plain paths when you rename a note. So after a rename, the records still pointed at the old name, and anything that finds a note's pomodoros by path lost those sessions.

Now, when you rename or move a note (archiving included), the planner updates the path in every pomodoro record that names it, in any note. That includes the records TaskNotes wrote.

A pomodoro running on the note follows the rename too: its record gets the new name, and it stays tied to the time session on that note. Before, renaming a note during a pomodoro left the pomodoro on the old path.

## 2.15.0 (2026-11-17)

### Embedded boards can point at their own note

In a board embedded in a note, `this` as a filter value now means the note the embed is in. Before, the filter had to name the note, so renaming the note emptied the board. Now `this` follows the new name.

Put this in a project note and it shows that project's tasks:

```
![[Actions (Base).base#Kanban: Tasks|mode=board filter=parent:this]]
```

- It works with every relationship (`parent:this`, `child:this`, `ancestor:this`) and with any link property (`project:this`).
- It matches only the whole name: in a note called "Website", `parent:this` never matches a parent called "Website Redesign".
- New cards you create from the embed get linked to the note.
- It finds the note when it's open in a tab, embedded in another note, shown in a hover preview, or placed on a Canvas as a note card.
- A full Base tab or a Canvas text card has no note around the board, so `this` matches nothing there.
- To look for a note really called "this", quote it: `parent:"this"`.

Since `this` never names a note, the same embed works in every note. Put a `filter=parent:this` board in your project template, and a `filter=ancestor:this` board in WBS or calendar mode in your goal template to see everything below a goal.

### The toolbar fits narrow views

The toolbar now follows the width of the view itself (an embed, a split pane, a phone), not the width of the window. When space runs out, controls move into menus instead of squeezing the filter box.

- First, the date-window chips (Today, Next 7 days, Next 30 days) go into a **More** (**⋯**) menu at the right end of the toolbar.
- On narrower views, the icon buttons go there too (select, compact cards, contexts, properties, configure), and only the active mode stays. Its **▾** opens a menu with every mode.
- The match count, clear and help buttons always stay inside the filter box.
- In the **More** menu, a check mark shows what's on. The **More** button turns to the accent color when a control hidden in it is on, so a hidden date window or select mode doesn't go unnoticed.
- In embeds, the toolbar icons are no longer squeezed to half their width.

### The note type check reads the right order property

**Check note types against the Starter Kit** now checks the global **Manual order property**, the one boards write unless a board sets its own in **Configure view**. It used to check a per-note-type copy that boards never used, so after a change of the global setting it could check the wrong property. Boards behave as before.

## 2.14.0 (2026-11-17)

### Retention: done notes can delete themselves

One-off notes ("Pay the electricity bill", "Book the car service") have no value once they're done. You can now give a note a retention period, and the planner deletes it that many days after it was completed (#241).

- Add `retention_days` to a note: `7` deletes it 7 days after its completion date, `0` keeps it forever.
- Or set a default per note type under **Configure board → Archiving → Retention**, for the notes that set no number of their own.
- It's **off by default**. Turn it on under **Settings → Retention**.
- Before anything is deleted, you get a list of the notes that are due, each with a checkbox. You can switch that question off once you trust it.
- A note that another note links to is kept (you can change that). If your daily notes or indexes link to everything, list their folders under **Ignore links from these folders** so they don't keep every note. A reopened note is never deleted.
- The whole vault is checked when Obsidian starts and every hour, so archived notes are covered too. There's also a command: **Delete done notes past their retention period**.
- A note you edited during its period waits for a full period after the edit, so a task you completed a second time isn't deleted on its old date.
- Deleted notes go where Obsidian's **Deleted files** setting sends them. With the system trash or the vault's `.trash` folder, you can get a note back.

## 2.13.0 (2026-11-15)

### Features

- **plugin:** offer a note type's own statuses from its Enums in colors, WIP limits, done state, automations and archiving

## 2.12.1 (2026-11-10)

### Removed statuses leave the board columns

When you remove a status from a note type in the Starter Kit (for example `99 - Idea` from
Goals), the plugin used to keep it as a column and a planning role in its own settings until a
board of that type was opened. It now updates every note type it copies from the Starter Kit
when the plugin loads and whenever the Starter Kit changes a note type, with no board needed.

## 2.12.0 (2026-11-09)

### Features

- **plugin:** add the Starter Kit's archive tag when archiving a note

### Bug Fixes

- **plugin:** tag an archived note only when its move goes ahead

## 2.11.0 (2026-11-04)

### The board writes only what your note types declare

A review against the Obsidian Starter Kit found that the board wrote properties a note type does not have, and some values in the wrong shape. This release fixes that.

- **Each card uses its own type's dates.** On a board that mixes types, the calendar, the timeline, the WBS and the date prompts used the board's main type for every card. A Tasks board wrote `date_scheduled` on projects, and a Projects board wrote `date_started` on tasks. Now each card gets its own type's planning property, `date_scheduled` for tasks, projects and goals. A drop plans work and never writes a lifecycle date: `date_started` is stamped by the Starter Kit when the work really starts, so the board never picks a date the Starter Kit stamps when it sets up a type, and the check shows a note when a type is configured with one. The agenda, the due badge and the `due:`, `defer:` and `scheduled:` filters follow the same rule.
- **No invented estimates.** A timeline drop no longer writes an estimate of 1 day. The card lands as a square; use **Set estimate…** to give it a span.
- **A note type can have no estimate.** Configure → Estimate has **No estimate**. Without a choice there, a Starter Kit type follows what it declares: `time_estimate` (minutes), `time_estimate_days` (days), or no estimate at all (activities, ideas, media).
- **Fractional day estimates stay fractional.** `0.5` stays half a work day in reads, roll-ups and writes. Only the bar on the chart rounds up to whole days.
- **New command: Check note types against the Starter Kit.** It lists, for each Starter Kit type, the properties the board uses that the type does not declare, or declares with another type. Only the features a type uses are checked (dates when its calendar is on, tracking when it has a Time tracking setting, time blocks when it is in the ideal week, its relationship links…), so a type is never blamed for a feature it does not use. It only reads.
- **Undeclared properties are left alone.** On a Starter Kit type, Add milestone, Set progress and Save total tracked time are hidden when the type does not declare the property, and the ideal-week rail skips types without time blocks. Drops, date prompts and new relationship links are skipped with a notice. Time tracking only warns: your session is still recorded.
- **Dates are written in the shape their property type asks for.** A date property gets `YYYY-MM-DD`, a date & time property `YYYY-MM-DDTHH:mm`, whatever the board's date format says.
- **Time tracking defaults to `time_spent` and `total_time_spent`.** The old default `duration` is the real length of music albums and exercises, so tracking added minutes to it. A stored `duration` or `total_duration` default moves on load; a name you chose stays.
- **New Starter Kit types get only the relationships they declare.** A movie no longer gets `parent`, `siblings` and `children` links.
- **One date reading everywhere.** A date and time with a time zone, such as `2026-09-08T23:30-05:00`, is the 8th in the calendar and in the lifecycle numbers alike.
- **`{{now}}`** stamps an ISO date and time (`2026-06-26T14:30`) in automation rules. Use it for date & time properties; `{{datetime}}` stays for names and folders.

## 2.10.0 (2026-11-04)

### A recompute never lowers your tracked time

Say you typed a total by hand on an activity, or deleted one of its session notes. The stored time is now higher than its entries and sessions. Until now, **Recompute tracked time** silently wrote the lower number. Now the planner never lowers a stored duration on its own. You decide.

- **Recompute tracked time** writes everything else at once, then opens one dialog listing each note whose stored time is higher, with the time from entries and sessions and the difference.
- **Keep** adds the difference as one entry named `Manual adjustment`. It starts at midnight on the note's `created` day (else the day of its first entry or session, else the file's creation day), or earlier so it never ends after now. The current week's rings don't jump (unless the note is from this week), and a second recompute changes nothing.
- **Drop** sets the duration to the entries and sessions total.
- After each choice, the row shows what was written and the other rows update. **Keep all** and **Drop all** answer every note at once. **Decide later** (or closing the dialog) changes nothing.
- Only the duration is protected: delete your latest session note and a recompute still moves the last-session date back. **Keep** never moves it earlier.
- **Save total tracked time** asks the same way when the stored total is higher than the subtree's.
- When a session note is deleted or shortened, the planner doesn't touch the activity: it flags it and shows one notice. A flagged note is checked again when it changes.
- **Recompute tracked time** is now also a palette command, for the note open in the editor (when it has entries or session notes) plus every flagged note. With nothing to decide, its notice says what changed, if anything.
- The WBS ⏱ total never shows less than the stored time.
- Scripts: `computeTrackedTime(path)` now also returns `storedMinutes` and `decision` (`{ stored, computed, difference }`, or `null`). When `decision` is set, ask before you write `minutes` (still the computed value).

## 2.9.1 (2026-11-03)

### Bug Fixes

- **plugin:** name the note type without an article in the Automations and Done state dialogs
- **plugin:** name the note type without an article in Time from linked notes

## 2.9.0 (2026-11-03)

### Time from linked notes

In my vault, every run, walk and music practice is already a note of its own, with its minutes and its date. Logging each session a second time as a time entry on the activity made those activity notes huge: my Walk activity had 725 entries, about 2,300 lines. Slow to open on mobile, and a steady source of sync conflicts. Now the session note carries the time, and the planner reads it from there.

- Turn it on per note type in **Configure → Time tracking → Time from linked notes** (off by default). It counts the notes tagged `type/session` (or a child tag such as `type/session/sport/running`) that link to the card from `related_activities`, with their minutes in `time_spent` and their day in `date`. You can change all four names.
- Those minutes count for the card on the session's date: in the **weekly budget ring** and in the over-budget notice.
- **Recompute tracked time** (formerly **Recompute tracked time from entries**) sets the duration to the entry minutes plus the linked minutes, and the last-session date to the later of the last entry and the last linked note. It writes nothing when nothing changes, and it leaves a hand-typed duration alone when there is nothing to count. It now also shows on notes that only have linked notes.
- A time entry whose description is a link to a linked note with minutes is skipped, so a session logged both ways counts once.
- Links must be wikilinks (`[[Run (Activity)]]`): a plain name is ignored. Dates are read as written (the first 10 characters, no time zone conversion).
- The WBS ⏱ tracked total and **Save total tracked time** use the activity's live total (entries plus linked minutes, no recompute needed) and count a linked note once, even when it also sits in the subtree.
- A project's or goal's weekly ring also adds the linked notes of its children, each once.
- Stopping the timer on a note with an empty duration stores the entries plus the linked minutes.
- Scripts can read the same numbers without writing anything: `app.plugins.plugins['kanban-action-planner'].api.computeTrackedTime(path)` returns `{ minutes, entryMinutes, linkedMinutes, lastSession, linkedNotes }`.

## 2.8.0 (2026-10-23)

### Features

- **plugin:** filter by any note-type property from the toolbar
- **plugin:** one-click date-window chips beside the filter
- **plugin:** quick capture on a board with no columns
- **plugin:** review:due filter and review badge outside triage
- **plugin:** show a new card at once while the Base catches up
- **plugin:** start or switch time tracking without the board

## 2.7.1 (2026-10-23)

### Bug Fixes

- **plugin:** beat Obsidian's button rules without !important or :has

## 2.7.0 (2026-10-18)

### Single-link relationship properties

Some notes link to their parent through one text property rather than a list: a season's
`show: "[[My Show]]"`, a comic album's `series`, a board game expansion's `base_game`. The
plugin now keeps those as a single link. **Set parent…**, dragging in the WBS and **Add card**
on a board filtered with `parent:"My Show"` write the one wikilink (replacing the previous
parent when there is one), and removing it clears the property. A season now shows up under its
show in the WBS, and the show lists its seasons, even though the show stores nothing.

The Starter Kit tells the plugin which properties are single-link; for relationships you set up
in the plugin, a property that Obsidian types as Text is treated the same way.

## 2.6.0 (2026-10-18)

### Add card now links the parent your board is filtered on

Reported in the Knowii community. On a project note, a board embedded with
`filter=parent:"My project"` used to create tasks that were not linked to the project, so the new
card never showed up on that board. **+ Add card** now reads the `parent:` term of the board's
search, finds that note, and writes the link for you in the same step that sets the column's
status. The dialog tells you what it will do (`Linked to [[My project]] via related_projects.`).
When it cannot link (no note with that name, several matches, or no single fitting property), it
says why instead of guessing.

### A relationship role can use several properties

A task can have a project as a parent, or an activity, a plan, or a goal, each stored in a
different property. In **Configure board → Relationships**, each role (parents, siblings,
children, blocked by) now lists as many properties as you need, and each property can be limited to
the note types it links to.

- Everything you see merges them: a task linked to a project and a goal shows both parents, the
  `parent:` / `ancestor:` / `child:` search terms match both, and the WBS lists the task under each
  parent.
- When you add a link (card menu, **Set parent…**, dragging in the WBS, **Add card**), the plugin
  writes it to the property that fits the linked note's type. If none fits or several do, nothing
  is written and a notice explains why. Removing a link removes it from whichever property holds
  it.
- Existing setups keep working unchanged: one property per role, any note type.

### Relationships can come from the Obsidian Starter Kit

When your Starter Kit version declares a note type's relationships, they are mirrored into the
board (read-only, kept in sync) and used for reading and writing links. Edit them in the kit.
**Detect children by tag** stays yours. Without a declaration, you edit them in the plugin as
before.

## 2.5.0 (2026-10-16)

### Card covers and colors

- **Cover fit and shape** ([#220](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/220)): two new options next to **Cover property** in **Configure view → Cards**. **Cover fit** crops the image to fill the box (as before) or shows the whole image. **Cover aspect ratio** keeps the fixed-height banner (as before) or gives the box a 16:9, 3:2, 4:3, 1:1 or 2:3 shape. 2:3 suits movie posters, book covers and comics. The box is sized before the image loads, so cards don't jump while images come in.
- **More cover sources**: a base formula built with `image()` works as the cover property, a formula or property that returns a list of links shows its first usable image, and image URLs that contain parentheses load.
- **Covers in compact mode**: compact boards (titles only) now show each cover as a small thumbnail before the title, so a big media board stays dense and you can still spot a poster at a glance.
- **Big boards open fast** ([#111](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/111)): a column with 100 cards or more now only builds the cards near the part you can see, and builds the rest as you scroll. The scrollbar, dragging (including auto-scroll and drops far down a column), the keyboard, selection and search behave as if every card were there, and all cards keep the same height. A movie board with almost 5,000 cards opened in 8 to 9 seconds and now opens in under 3, and the work of drawing the board itself went from 3.6 seconds to under 0.2. Smaller columns are not affected.
- **Big boards stay fast with covers**: covers now load as you scroll, column by column, instead of all at once. Each cover keeps its space while it loads and shows a soft placeholder, so nothing jumps. A movie board with almost 5,000 posters used to load every one of them when it opened.
- **Card color by property** ([#150](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/150)): color cards by any property or base formula, separately from the column colors (e.g. by priority while the columns stay statuses). Pick it in **Configure view → Cards → Card color property**, and choose a tinted background or a colored border. A color value (`#e5484d`, `red`) is used as is, a ranked value such as `10 - High` gets the same color as its field, and any other value gets a stable color from your theme. Blocked, overdue and due-today cards keep their own markings.
- **Accent stripes and dots** ([#150](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/150)): a lighter way to mark cards. **Accent property** in **Configure view → Cards** adds a colored stripe inside the card's left edge, or a dot before the title, picked with the same colors as the card color. It is separate from the card color, so you can tint by priority and stripe by project. Stripes and dots stay in compact mode, and blocked cards keep their red edge.

### Cards stay where you drop them

- **No more cards jumping back to their old column**: on large boards, a card could return to the column it came from a while after a drop, even though the note held the new status. Dropping a card into a column whose cards shared the same order (or had none) rewrote every note in that column, which kept Obsidian busy re-reading notes for half a minute. A drop now rewrites only the card you moved, or the few cards around it when it has to. The board also keeps showing a move until Obsidian has caught up, checking the note itself when that takes long.
- **Room to move**: the order numbers the plugin gives out are now spread 1024 apart, so a drop between two cards almost always saves only the card you moved.
- **Card order tidies itself up**: when a board opens, cards without an order get one, and after a drop, cards sharing the same number are spread out. It happens quietly in the background, a few notes at a time, and nothing moves on screen. The first time a big board opens you may see a short burst of saves. Turn it off with **Tidy card order automatically** in the settings, and use the new **Normalize card order on this board** command when you want it.
- **Instant everywhere**: moving a card to another swimlane, and changing a status from the card menu or in triage, now shows at once while the note saves in the background. A card moved to another swimlane also stays there while Obsidian catches up, like a column move.
- **Clear feedback when a card can't change lanes**: on boards grouped by note type, or by a formula or file property, dragging a card over another lane now shows a "not allowed" cursor instead of a drop line, and letting go there says why. Before, the card quietly stayed put.
- **List swimlane properties work**: when the property you group swimlanes by is a List, cards now go to the lane of their first value instead of Ungrouped. Dragging a card to another lane replaces that value and keeps the others.
- **List status properties work** ([#219](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/219)): when your status property is a List in Obsidian (e.g. `progress: [working-on-it]`), cards now land in the right column instead of Unmapped. The first value counts. Moving a card keeps the property a List.
- **Changes made elsewhere show up right away**: when something else puts a note back to its previous status after you moved its card (an undo in the editor, a sync, another plugin), the board now follows instead of keeping the card in the new column.

### View renamed to "Kanban Action Planner"

- **Easier to find in the view picker** ([#221](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/221)): Obsidian 1.14 added its own Bases layout called **Kanban**, so the picker showed two "Kanban" entries. This plugin's view is now called **Kanban Action Planner**. Only the label changed: your existing boards, embeds and their settings keep working, and there's nothing to migrate.

### Time tracking

- **Recompute tracked time repairs empty entries** ([#218](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/218)): Starter Kit templates before v5.1.0 left an empty `- ` item under `time_entries`, and TaskNotes skips any note that has one. **Recompute tracked time from entries** now removes those items too, even when the list has nothing else in it, so the note shows up in TaskNotes again.

## 2.4.0 (2026-10-07)

### Covers on cards, a timer that keeps your minutes, live Starter Kit sync

- **Card covers**: a new per-board option, **Cover property**, shows an image at the top of each card. Point it at a property or a formula: an image URL, a `[[wikilink]]` or `![[embed]]` to an image in your vault, or a plain vault path all work (e.g. `note.cover`, `note.local_cover` or a Bases formula that picks the best of both). Compact mode hides covers, like the other card details.
- **The timer no longer wipes your time**: stopping a session now adds its minutes to the note's duration property (`time_spent` in the Obsidian Starter Kit) instead of replacing it with the sum of the tracked sessions. Minutes you typed by hand or added with another tool stay. When the duration is empty, it still starts from the sum of the existing sessions. Cards also show the duration when it's set, even if the tracked sessions add up to less.
- **Live Starter Kit sync**: when you change a note type in the Obsidian Starter Kit plugin (statuses, done states…), open boards refresh right away instead of at the next note change. Needs Obsidian Starter Kit 1.33.0 or later.
- The **Recompute tracked time from entries** action still replaces the duration with the sum of the tracked sessions, minutes added by hand included.

## 2.3.0 (2026-10-06)

### Features

- **plugin:** mirror every Starter Kit type shown on a mixed board at load

### Bug Fixes

- **plugin:** trust the Starter Kit's status resolution, never guess from other properties

## 2.2.0 (2026-10-01)

### A real mobile experience, starting with the board

The board is now built for touch on phones and tablets.

- **Long-press to pick up a card**, then drag it to another column or position. Swiping over cards just scrolls, so you can no longer move a card by accident. Lift your finger without moving to open the card's menu (on iPhone and iPad, this was missing).
- **Auto-scroll while dragging**: hold a card near the edge of the board, a column or the lane stack and it scrolls that way. This works on the desktop too.
- **One column at a time on a phone**: each column fills the screen and the board snaps from column to column. A row of chips above the board shows every column with its card count; tap one to jump there.
- **Bigger touch targets**: column and lane buttons, the mode switch, and the resize handles in the ideal week and the timeline are sized for a finger, and the handles stay visible since there is no hover.
- **Printing the ideal week** isn't offered on mobile (the apps have no print dialog).

The calendar, timeline, WBS and ideal week still use their desktop gestures and layouts on a phone. Their mobile versions are planned next (#210 to #217). (#194)

## 2.1.0 (2026-10-01)

### Mobile support

The plugin now runs on iPhone, iPad and Android. It was wrongly flagged as desktop-only; nothing in it actually needs the desktop app. Feedback on layout or touch issues is welcome on GitHub. (#204)

### Long card titles no longer stretch every card

All cards on a board share the same height. A single very long note name used to make every card that tall. Card titles now stop at three lines with an ellipsis, and hovering a title shows it in full. (#207)

## 2.0.0 (2026-09-27)

### ⚠ BREAKING CHANGES

- **plugin:** requires Obsidian 1.13.0 (minAppVersion 1.12.0 -> 1.13.0).
  The versions.json commit in this series names 1.31.0 as the last release
  on 1.12.0, so Obsidian 1.12 users keep getting it once both reach main.

Claude-Session: https://claude.ai/code/session_01LM4hi11kohPVqgZNLpjRgh

### Features

- **plugin:** declare the settings for Obsidian 1.13's settings API

### Bug Fixes

- **build:** harden the release path from the template
- **build:** rebuild versions.json from the published releases
- **plugin:** lowercase the newsletter line

## 1.31.0 (2026-09-26)

### Features

- **plugin:** archive every card of a done column from its header

## 1.30.0 (2026-09-22)

### Features

- new notes skip a name prefix or suffix the Starter Kit marks optional

### Bug Fixes

- **deps:** pin js-yaml to a version without the CPU-use advisory

## 1.29.0 (2026-09-22)

### Features

- **plugin:** filter the note type name decoration out of card titles
- **plugin:** set a status by dragging a rail entry between status groups
- **plugin:** time tracking ergonomics - description, chained phases, idle guard [#199](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/199)
- **plugin:** visual pomodoro timer with a full-screen variant

### Bug Fixes

- **plugin:** highlight a collapsed column as a drop target while dragging
- **plugin:** make the global date property settings reach every mode
- **plugin:** show the status colors for every note type, not just a new one

## 1.28.1 (2026-09-17)

### Bug Fixes

- **plugin:** write new cards to the board's column property

## 1.28.0 (2026-09-11)

### Features

- **plugin:** seed a missing weekly target from the planned blocks

## 1.27.1 (2026-09-11)

### Bug Fixes

- **plugin:** keep the filter and collapse state per Base view

## 1.27.0 (2026-09-11)

### Features

- **plugin:** mirror the Starter Kit's archive configuration

## 1.26.1 (2026-09-11)

### Bug Fixes

- **plugin:** refuse an archive move on name collision instead of suffixing

## 1.26.0 (2026-09-10)

### Features

- **plugin:** fit the ideal week day window to the pane, and global view-mode toggles
- **plugin:** quick filter on the ideal week rail
- **plugin:** targets table, areas grouping and target-follows-planned in the ideal week

### Bug Fixes

- **plugin:** keep the ideal week toolbar in place across the grid and targets faces

## 1.25.0 (2026-09-09)

### Features

- **plugin:** configure the ideal week and budget properties per note type, with a weekly alarm property
- **plugin:** ctrl-click opens an ideal week note in a new tab, lighter hover outline
- **plugin:** drag on the ideal week grid to draw a block over the covered cells and days
- **plugin:** hand stamping over to the Starter Kit when it runs automation rules
- **plugin:** ideal week mode over time blocks, with status roles mirrored from the starter kit
- **plugin:** import the ideal week from the week-planner app and export it back
- **plugin:** undo and redo, group moves, drawn blocks, cell menu, print, and weekly targets in the ideal week
- **plugin:** weekly budget ring on activity and project cards and WBS rows, with lifecycle columns

### Bug Fixes

- **plugin:** ideal week edits stretch across days with a real mouse, show at once, and keep the grid steady
- **plugin:** the weekly alarm notice fires once per week and lifecycle dates follow each note type

## 1.24.0 (2026-09-09)

### Features

- **plugin:** tasknotes-compatible time entries, per-type tracking properties, and pomodoro mode

## 1.23.0 (2026-09-09)

### Features

- **plugin:** mirror Starter Kit status configuration and only-if-empty stamps
- **plugin:** skip a mirrored stamp rule a user rule already covers

### Bug Fixes

- **plugin:** read optional note-type blocks stored as null as absent

## 1.22.0 (2026-09-09)

### Features

- **plugin:** archive grace period and folder-note archiving

### Bug Fixes

- **build:** exclude bun-types alongside @types/bun from the release-age gate
- **deps:** move the fast-uri override off the vulnerable line

## 1.21.0 (2026-09-08)

### Features

- **plugin:** show the triaged column's name top-center in column triage

### Bug Fixes

- **plugin:** restore overlay focus when the Kanban leaf becomes active again

## 1.20.1 (2026-09-02)

### Bug Fixes

- **plugin:** serialize frontmatter writes per note and re-apply a card move a concurrent writer overwrote
- **plugin:** survive a plugin reload without losing the Kanban view
- **plugin:** triage ctrl-click opens in a new tab, processed cards leave the queue, moves no longer snap back

## 1.20.0 (2026-08-30)

### Features

- **build:** fail the build on a lockfile the catalog review cannot parse
- **build:** make the rule floor check that it is still wired in
- **build:** refuse commits that loosen the rules instead of fixing the finding
- **plugin:** add the {{isoyear}} expression token

## 1.19.4 (2026-08-29)

### Bug Fixes

- **build:** align with the catalog reviewer's archive, ruleset and audit

## 1.19.3 (2026-08-28)

### Bug Fixes

- **plugin:** match the board drag ghost to the card's rendered display mode

## 1.19.2 (2026-08-28)

### Performance Improvements

- **plugin:** gate card-height equalization and patch the triage overlay in place
- **plugin:** skip the hidden board render during column-triage decisions

## 1.19.1 (2026-08-28)

### Bug Fixes

- **plugin:** make Esc reliably exit column triage via a keymap scope

## 1.19.0 (2026-08-28)

### Features

- optimistic column-triage decisions with instant advance and arrow-up step-back

## 1.18.1 (2026-08-28)

### Bug Fixes

- column-triage drop-zone feedback invisible under Obsidian's unlayered button styles

## 1.18.0 (2026-08-28)

### Features

- column triage — one-card pass over a board column with carousel status swipes [#170](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/170)
- column triage v2 — status tray, card stack, stamp/confetti animations [#170](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/170) [#122](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/122)
- filter aliases for configured properties (scheduled, estimate, progress, order)
- focus mode — single-card spotlight with timer [#160](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/160)
- keyboard and swipe triage quick actions
- time tracking with duration and totalDuration WBS rollup

### Bug Fixes

- column triage v2 — final-review hardening
- column-triage rails pinned to 30px by Obsidian's unlayered button height
- filter-bar focus ring, swipe outcome badges, column-triage drop targets [#160](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/160) [#169](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/169) [#170](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/170)

## 1.17.0 (2026-08-25)

### Features

- **plugin:** resolve context: filter qualifier to the configured contexts property

### Bug Fixes

- **plugin:** force the context-row chip ghosting past Obsidian's unlayered disabled style
- **plugin:** ghost read-only chips on WBS context rows
- **plugin:** size the WBS expand/collapse-all icons so they stop collapsing to a sliver

## 1.16.1 (2026-08-22)

### Bug Fixes

- **plugin:** make drag-and-drop work in boards embedded in Canvas

## 1.16.0 (2026-08-20)

### Features

- **plugin:** column aggregates in the column header
- **plugin:** let the due countdown follow the scheduled date

## 1.15.1 (2026-08-19)

### Bug Fixes

- **plugin:** stop board drags from selecting surrounding note text

## 1.15.0 (2026-08-19)

### Features

- **plugin:** whole-name columns=/lanes= embed terms via an = prefix

## 1.14.0 (2026-08-12)

### Features

- **plugin:** agenda mode - a prioritized Overdue / Today / Upcoming list [#39](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/39)
- **plugin:** defer dates + availability filtering (Next actions)
- **plugin:** embed a single column or column subset via columns=
- **plugin:** embed a single swimlane or lane subset via lanes= [#131](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/131)
- **plugin:** reorder mode tabs to Board, Calendar, Timeline, WBS, Triage

### Bug Fixes

- **plugin:** keyboard card menu respects an active multi-selection [#130](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/130)
- **plugin:** right-click on a multi-card selection acts on the whole selection

## 1.13.0 (2026-08-11)

### Features

- **plugin:** add a quick-capture + button to column headers
- **plugin:** create cards from the board (quick capture)

### Bug Fixes

- **plugin:** drop cards for notes deleted outside the board
- **plugin:** keep the column scroll put on send to top/bottom
- **plugin:** stop dragged cards snapping back to their old column

## 1.12.0 (2026-07-29)

### Features

- **plugin:** natural-language date entry in date prompts
- **plugin:** show what's new in a tab instead of a modal dialog
- **plugin:** surface support CTAs everywhere users can see them

## 1.11.0 (2026-07-29)

### Features

- **plugin:** aggregate what's new dialogs across simultaneously updated plugins

## 1.10.0 (2026-07-29)

### Features

- **plugin:** add Knowii community to the what's new dialog and harden it

## 1.9.0 (2026-07-27)

### Features

- **plugin:** show a what's new dialog once after plugin updates

### Bug Fixes

- **plugin:** support public Obsidian releases (minAppVersion 1.12.0)

## 1.8.0 (2026-07-18)

### Features

- **plugin:** context writes, coloring, and context= embeds
- **plugin:** filter cards by GTD contexts

## 1.7.2 (2026-07-17)

### Bug Fixes

- **plugin:** touch-friendly drag gestures and popout-window drag support

### Performance Improvements

- **plugin:** gate WBS renders, cheaper calendar/timeline signatures, config-tab fix, closes [issue-#105](https://github.com/dsebastien/issue-/issues/105) [#110](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/110) [#110](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/110)

## 1.7.1 (2026-07-17)

## 1.7.0 (2026-07-17)

### Features

- **plugin:** edit WBS estimates inline on the chip
- **plugin:** embed views in notes with ephemeral mode/filter/height overrides
- **plugin:** hover page-preview in calendar, timeline, and WBS modes

### Bug Fixes

- **plugin:** re-apply embed overrides when the embed line is edited
- **plugin:** shrink embeds to content and harden embed write suppression

### Performance Improvements

- **plugin:** memoize WBS rollups and reconcile needs-planning panel groups

## 1.6.0 (2026-07-16)

### Features

- **plugin:** per-note-type automation rules on status, done, archive and property triggers

## 1.5.0 (2026-07-16)

### Features

- **plugin:** add inline status control on WBS rows
- **plugin:** per-note-type done states counting as 100% in progress rollups

### Bug Fixes

- **plugin:** resolve live cards, add write rollbacks and harden the render gate

### Performance Improvements

- **plugin:** complete the optimistic model for lane, bulk, triage and card-menu writes
- **plugin:** preserve scroll positions across full-teardown re-renders
- **plugin:** render calendar/timeline ui-state changes from the cached card set
- **plugin:** reserve layout space and guard the resize path
- **plugin:** skip content-identical render passes with a render-signature gate

## 1.4.0 (2026-07-15)

### Features

- **plugin:** accept generic duration syntax in the estimate prompt
- **plugin:** align estimate units in fixed slots in the WBS column
- **plugin:** drag cards between status groups in the scheduling panels
- **plugin:** one composite duration format for every estimate display
- **plugin:** per-note-type estimate property and unit (days or minutes)
- **plugin:** per-type relationship resolution on mixed boards

### Bug Fixes

- **plugin:** drop view names from the scheduling property descriptions
- **plugin:** keep WBS columns aligned on context rows and roll up 0% progress
- **plugin:** sentence-case the chip placeholder and countdown copy

## 1.3.0 (2026-07-14)

### Features

- **plugin:** keep the WBS usable on single-type, filtered and flat views

## 1.2.0 (2026-07-14)

### Features

- **plugin:** add a WBS view mode with rollups, progress bars and drag re-parenting ([#76](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/76))
- **plugin:** add WBS due dates, detach by drag and reconciled rendering ([#76](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/76))

## 1.1.0 (2026-07-03)

### Features

- **plugin:** add a grouped navigation pane to triage mode
- **plugin:** add send to top/bottom card menu actions ([#79](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/79)) [#78](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/78)
- **plugin:** calendar estimate spans, cleaner bars, global properties
- **plugin:** drag timeline milestones to another day
- **plugin:** group the calendar scheduling panel by note type and status
- **plugin:** improve timeline mode
- **plugin:** render unplanned type groups as full-width tabs
- **plugin:** rework timeline around start date + estimate
- **plugin:** seed a 1-day estimate when scheduling onto the timeline
- **plugin:** show a red deadline line per timeline row
- **plugin:** show the resize date inside the timeline bar
- **plugin:** timeline view and per-type mixed boards

## 1.0.0 (2026-07-03)

### Features

- **plugin:** zoom into a card's children (focus mode)
- **plugin:** zoom to all descendants (whole subtree)
- **plugin:** zoom up from a card via its parents badge

## 0.9.1 (2026-07-03)

### Bug Fixes

- **plugin:** reintroduce configurable card title property [#4](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/4)

## 0.9.0 (2026-07-03)

### Features

- **plugin:** add compact mode toggle showing title-only cards

### Bug Fixes

- **plugin:** let columns expand equally to fill spare board width [#73](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/73)

## 0.8.1 (2026-06-30)

### Bug Fixes

- **plugin:** resolve community-reviewer lint and deprecation warnings

## 0.8.0 (2026-06-30)

### Features

- **plugin:** auto-advance and scroll-reset in triage mode

## 0.7.6 (2026-06-30)

### Features

- **plugin:** celebrate completed triage and stop the scroll jump

## 0.7.5 (2026-06-30)

### Bug Fixes

- **plugin:** clear scorecard warnings (activeDocument, activeLeaf, redundant cast)

## 0.7.4 (2026-06-30)

### Bug Fixes

- **plugin:** remove empty bar under toolbar when nothing selected ([#60](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/60))

## 0.7.3 (2026-06-30)

### Bug Fixes

- **plugin:** highlight the select-mode toggle when active

## 0.7.2 (2026-06-30)

### Features

- **plugin:** optimistic UI updates for moves and relationships [#64](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/64)

### Bug Fixes

- **plugin:** redesign triage UI — scrollable, sticky actions, bolder card [#65](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/65)
- **plugin:** selected-card highlight applies immediately ([#61](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/61))

## 0.7.1 (2026-06-30)

### Bug Fixes

- **plugin:** triage queue populates on direct open + scope/value highlighting [#66](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/66)

## 0.7.0 (2026-06-30)

### Features

- **plugin:** card chip style setting (minimal / tinted / rail)
- **plugin:** due countdown badge with selectable position [#62](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/62) [#67](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/67)

### Bug Fixes

- **plugin:** enlarge filter clear and help button icons ([#63](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/63))

## 0.6.1 (2026-06-30)

### Features

- **plugin:** color-coded, scannable property chips on cards

## 0.6.0 (2026-06-29)

### Features

- **plugin:** card fields from the Bases view's properties ([#50](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/50), part 3)
- **plugin:** de-emphasize card field labels, render progress as a bar
- **plugin:** enum quick-set — "Set <property>" card menu ([#52](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/52)) [#13](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/13)
- **plugin:** group swimlanes by a Bases formula/file column ([#50](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/50), part 2)
- **plugin:** sort by Bases formula/file columns ([#50](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/50), part 1)
- **plugin:** triage "Due for review" scope — spaced repetition ([#57](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/57))
- **plugin:** triage config modal with property pickers, not free-text ([#53](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/53))
- **plugin:** triage mode — focused clarify / re-prioritize queue ([#53](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/53))
- **plugin:** type-aware triage gating for mixed-type boards ([#53](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/53))

### Bug Fixes

- **plugin:** source triage props from note types + base formulas, no fallback ([#53](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/53))

## 0.5.0 (2026-06-28)

### Features

- **plugin:** add/remove relationships from the card menu ([#14](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/14))
- **plugin:** native note preview on card hover

## 0.4.1 (2026-06-28)

### Bug Fixes

- **plugin:** log instead of silently dropping note-type writes
- **plugin:** use activeDocument for drag ghost + hit-testing

## 0.4.0 (2026-06-28)

### Features

- **plugin:** sort cards within a column by a property ([#17](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/17))

### Bug Fixes

- **plugin:** blockers may be off-board; only archived ones drop ([#13](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/13))
- **plugin:** stop archived/off-board blockers from blocking ([#13](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/13))

## 0.3.0 (2026-06-28)

### Features

- **plugin:** add a JQL-lite filter bar to the toolbar
- **plugin:** auto-archive on multiple trigger statuses
- **plugin:** clean the Bases property pickers (issue [#8](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/8))
- **plugin:** command-palette commands for the active Kanban view
- **plugin:** drag column headers to reorder columns
- **plugin:** fully turn off relationship roles set to "None"
- **plugin:** keyboard move, reorder, and menu for cards (a11y)
- **plugin:** local note types — create + recognize without the Starter Kit
- **plugin:** multi-select cards + bulk actions
- **plugin:** persist calendar & lane view state across reloads ([#19](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/19))
- **plugin:** soft WIP limits per column
- **plugin:** stabilize horizontal scroll when the Unmapped column toggles
- **plugin:** stronger overdue emphasis on cards
- **plugin:** uniform card height and per-note-type card fields

## 0.2.0 (2026-06-28)

### Features

- **plugin:** central Note Types settings — define each type's config once
- **plugin:** note-type-specific archiving (per-type archive folders)
- **plugin:** unified calendar showing scheduled and deadline dates together

### Bug Fixes

- **plugin:** show a pointer cursor on every plugin button

## 0.1.0 (2026-06-28)

### Features

- **plugin:** auto-collapse the scheduling pane when the calendar is narrow
- **plugin:** folder autocomplete and a tabbed Configure board dialog
- **plugin:** orange edge for deadline-placed chips in the calendar
- **plugin:** pointer cursor on calendar grid days to signal click-to-zoom

### Bug Fixes

- **plugin:** keep all calendar days visible when days have cards
- **plugin:** pluralize relationship property labels in board settings
- **plugin:** remove horizontal scrollbar in Configure board dialog

## 0.0.4 (2026-06-27)

### Features

- **plugin:** calendar toolbar (Board/Calendar switch + gear) and readable panel chips
- **plugin:** cap swimlane height at one screen and add collapsible columns
- **plugin:** consistent swimlane heights, lane nav buttons, bigger toggle

### Bug Fixes

- **plugin:** render lane and column collapse chevrons at a consistent size
- **plugin:** rotate only the gear icon on hover, not its button

## 0.0.3 (2026-06-27)

### Features

- **plugin:** make Day a first-class calendar range + add Today to the day view

## 0.0.2 (2026-06-27)

### Features

- **plugin:** configurable first day of the week
- **plugin:** zoom into a single day on the calendar

## 0.0.1 (2026-06-27)

### Features

- **plugin:** archiving — move notes to a placeholder folder (M4b, [#7](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/7))
- **plugin:** calendar drag-to-schedule and drag-to-clear (M5c/M5d)
- **plugin:** calendar mode — scheduling panel + grid (M5a/M5b)
- **plugin:** configurable card presentation (title, fields, cover, wrapping), closes [3-#6](https://github.com/dsebastien/3-/issues/6)
- **plugin:** configurable swimlanes (M3, [#2](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/2))
- **plugin:** core Kanban board with drag/drop and order persistence
- **plugin:** definition-driven columns + ctrl/cmd-click opens new tab
- **plugin:** incremental board refresh + uniform sizing (M6)
- **plugin:** note-type profiles, Starter Kit mirroring, and colors
- **plugin:** open related notes in a new tab on ctrl/cmd-click
- **plugin:** place Unmapped column first by default, configurable per view
- **plugin:** register Kanban Bases view scaffold and config model
- **plugin:** relationships, blocked-by & relational filtering (M4)
- **plugin:** scheduling-panel sort + filter; M5 docs (M5e), closes [#tag](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/tag)
- scaffold Kanban Action Planner plugin and add implementation plan

### Bug Fixes

- **plugin:** match Starter Kit's {{quarter}} placeholder format (Q2, not 2)
- **plugin:** persist discovered statuses so Show empty columns works
