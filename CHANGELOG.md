# Changelog

All notable changes to this project will be documented in this file.

## [2.16.2](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.16.1...2.16.2) (2026-12-31)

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

## [2.16.1](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.16.0...2.16.1) (2026-12-08)

### Templater folder and file templates work again

With Templater 2.27 or newer, **+ Add card** showed "No template" and created the note without your Templater folder template or file regex template. The **+ New** button of the Base was not affected, because Templater handles that one itself.

Templater 2.27 changed where it keeps its settings, and the planner still read the old ones. It now reads both, so a card created from the board gets the template that Templater would apply to that folder or file name:

- It follows **Trigger Templater on new file creation**, which Templater now sets per device.
- It follows the **Template matching mode**: folder templates or file regex templates.
- Older Templater versions keep working as before.

A template set on the note type (**Configure board → Creating notes → Template**) still comes first.

## [2.16.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.15.1...2.16.0) (2026-12-08)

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

## [2.15.1](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.15.0...2.15.1) (2026-11-18)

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

## [2.15.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.14.0...2.15.0) (2026-11-17)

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

## [2.14.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.13.0...2.14.0) (2026-11-17)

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

## [2.13.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.12.1...2.13.0) (2026-11-15)

### Features

* **plugin:** offer a note type's own statuses from its Enums in colors, WIP limits, done state, automations and archiving ([75000b2](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/75000b2f307b581840035e8260dc83ac51dc93e1)), closes [#237](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/237)

## [2.12.1](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.12.0...2.12.1) (2026-11-10)

### Removed statuses leave the board columns

When you remove a status from a note type in the Starter Kit (for example `99 - Idea` from
Goals), the plugin used to keep it as a column and a planning role in its own settings until a
board of that type was opened. It now updates every note type it copies from the Starter Kit
when the plugin loads and whenever the Starter Kit changes a note type, with no board needed.

## [2.12.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.11.0...2.12.0) (2026-11-09)

### Features

* **plugin:** add the Starter Kit's archive tag when archiving a note ([351fc5d](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/351fc5d97b8374ac68b378e13ea7893946a0fc25))

### Bug Fixes

* **plugin:** tag an archived note only when its move goes ahead ([5bc037b](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/5bc037b9f23bd521ed34a7079d10a4fbc0c784d3))

## [2.11.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.10.0...2.11.0) (2026-11-04)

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

## [2.10.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.9.1...2.10.0) (2026-11-04)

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

## [2.9.1](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.9.0...2.9.1) (2026-11-03)

### Bug Fixes

* **plugin:** name the note type without an article in the Automations and Done state dialogs ([34afe1a](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/34afe1aec3807fd32b20f2cf1e0c22c78873bc9e))
* **plugin:** name the note type without an article in Time from linked notes ([217aa04](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/217aa0476016daa6b8c47b8165c3d659fe9380f9))

## [2.9.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.8.0...2.9.0) (2026-11-03)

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

## [2.8.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.7.1...2.8.0) (2026-10-23)

### Features

* **plugin:** filter by any note-type property from the toolbar ([a9663b8](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/a9663b87ebdc250171183046f1035d783f87b928))
* **plugin:** one-click date-window chips beside the filter ([f055972](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/f055972b882efe157a1627e5a5db7e493bd61dac)), closes [#145](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/145)
* **plugin:** quick capture on a board with no columns ([5249891](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/5249891dc185036dc93f583a5b18bba3746db477)), closes [#123](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/123)
* **plugin:** review:due filter and review badge outside triage ([d639c2c](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/d639c2cb945c924741c4c563bd22682cffeb0cf2)), closes [#126](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/126)
* **plugin:** show a new card at once while the Base catches up ([a050f62](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/a050f62e111664e96c16d1cbabec124cbab7c60a)), closes [#223](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/223)
* **plugin:** start or switch time tracking without the board ([909a507](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/909a507b683445c0768809571e15d191181cb1f0)), closes [#228](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/228)

## [2.7.1](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.7.0...2.7.1) (2026-10-23)

### Bug Fixes

* **plugin:** beat Obsidian's button rules without !important or :has ([1262dfe](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/1262dfe07a12f11704bffc65ed865f5ac6bd55bc))

## [2.7.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.6.0...2.7.0) (2026-10-18)

### Single-link relationship properties

Some notes link to their parent through one text property rather than a list: a season's
`show: "[[My Show]]"`, a comic album's `series`, a board game expansion's `base_game`. The
plugin now keeps those as a single link. **Set parent…**, dragging in the WBS and **Add card**
on a board filtered with `parent:"My Show"` write the one wikilink (replacing the previous
parent when there is one), and removing it clears the property. A season now shows up under its
show in the WBS, and the show lists its seasons, even though the show stores nothing.

The Starter Kit tells the plugin which properties are single-link; for relationships you set up
in the plugin, a property that Obsidian types as Text is treated the same way.

## [2.6.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.5.0...2.6.0) (2026-10-18)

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

## [2.5.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.4.0...2.5.0) (2026-10-16)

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

## [2.4.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.3.0...2.4.0) (2026-10-07)

### Covers on cards, a timer that keeps your minutes, live Starter Kit sync

- **Card covers**: a new per-board option, **Cover property**, shows an image at the top of each card. Point it at a property or a formula: an image URL, a `[[wikilink]]` or `![[embed]]` to an image in your vault, or a plain vault path all work (e.g. `note.cover`, `note.local_cover` or a Bases formula that picks the best of both). Compact mode hides covers, like the other card details.
- **The timer no longer wipes your time**: stopping a session now adds its minutes to the note's duration property (`time_spent` in the Obsidian Starter Kit) instead of replacing it with the sum of the tracked sessions. Minutes you typed by hand or added with another tool stay. When the duration is empty, it still starts from the sum of the existing sessions. Cards also show the duration when it's set, even if the tracked sessions add up to less.
- **Live Starter Kit sync**: when you change a note type in the Obsidian Starter Kit plugin (statuses, done states…), open boards refresh right away instead of at the next note change. Needs Obsidian Starter Kit 1.33.0 or later.
- The **Recompute tracked time from entries** action still replaces the duration with the sum of the tracked sessions, minutes added by hand included.

## [2.3.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.2.0...2.3.0) (2026-10-06)

### Features

* **plugin:** mirror every Starter Kit type shown on a mixed board at load ([9fa4ffe](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/9fa4ffe7fcc304ed7b91b901524d5df6f342019b))

### Bug Fixes

* **plugin:** trust the Starter Kit's status resolution, never guess from other properties ([e1c9af6](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/e1c9af6e63ede11b7ca710b9b4de487dde70ee32))

## [2.2.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.1.0...2.2.0) (2026-10-01)

### A real mobile experience, starting with the board

The board is now built for touch on phones and tablets.

- **Long-press to pick up a card**, then drag it to another column or position. Swiping over cards just scrolls, so you can no longer move a card by accident. Lift your finger without moving to open the card's menu (on iPhone and iPad, this was missing).
- **Auto-scroll while dragging**: hold a card near the edge of the board, a column or the lane stack and it scrolls that way. This works on the desktop too.
- **One column at a time on a phone**: each column fills the screen and the board snaps from column to column. A row of chips above the board shows every column with its card count; tap one to jump there.
- **Bigger touch targets**: column and lane buttons, the mode switch, and the resize handles in the ideal week and the timeline are sized for a finger, and the handles stay visible since there is no hover.
- **Printing the ideal week** isn't offered on mobile (the apps have no print dialog).

The calendar, timeline, WBS and ideal week still use their desktop gestures and layouts on a phone. Their mobile versions are planned next (#210 to #217). (#194)

## [2.1.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/2.0.0...2.1.0) (2026-10-01)

### Mobile support

The plugin now runs on iPhone, iPad and Android. It was wrongly flagged as desktop-only; nothing in it actually needs the desktop app. Feedback on layout or touch issues is welcome on GitHub. (#204)

### Long card titles no longer stretch every card

All cards on a board share the same height. A single very long note name used to make every card that tall. Card titles now stop at three lines with an ellipsis, and hovering a title shows it in full. (#207)

## [2.0.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.31.0...2.0.0) (2026-09-27)

### ⚠ BREAKING CHANGES

* **plugin:** requires Obsidian 1.13.0 (minAppVersion 1.12.0 -> 1.13.0).
The versions.json commit in this series names 1.31.0 as the last release
on 1.12.0, so Obsidian 1.12 users keep getting it once both reach main.

Claude-Session: https://claude.ai/code/session_01LM4hi11kohPVqgZNLpjRgh

### Features

* **plugin:** declare the settings for Obsidian 1.13's settings API ([fa59176](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/fa59176640bb25b2c0433d0391f13435110a5485))

### Bug Fixes

* **build:** harden the release path from the template ([40a837c](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/40a837c0b189664a34b26357aaf18d29bc171411))
* **build:** rebuild versions.json from the published releases ([7928f6e](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/7928f6e9e86adbad7322912bcbafa1d971aefa6c))
* **plugin:** lowercase the newsletter line ([07bc122](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/07bc1224f1798a7c49a3efead1222dc29bf40d33))

## [1.31.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.30.0...1.31.0) (2026-09-26)

### Features

* **plugin:** archive every card of a done column from its header ([1c0655d](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/1c0655d713b6fb531d27b94e806a2eb5ae91f65c))

## [1.30.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.29.0...1.30.0) (2026-09-22)

### Features

* new notes skip a name prefix or suffix the Starter Kit marks optional ([2916395](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/2916395ed0e3ecf699f983850b9130ed37bec988))

### Bug Fixes

* **deps:** pin js-yaml to a version without the CPU-use advisory ([7d18ea2](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/7d18ea2405bcba8e8850b4ff51302a09f43bdc27))

## [1.29.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.28.1...1.29.0) (2026-09-22)

### Features

* **plugin:** filter the note type name decoration out of card titles ([d190950](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/d1909501e16d2b1705541695166efae1f4869e4f))
* **plugin:** set a status by dragging a rail entry between status groups ([26e5be5](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/26e5be50797129de3d0a3b1ed02dcf1be6efbd92))
* **plugin:** time tracking ergonomics - description, chained phases, idle guard ([56db2aa](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/56db2aa1a2268d35318f9d7f987cb550f05cb668)), closes [#197](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/197) [#199](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/199)
* **plugin:** visual pomodoro timer with a full-screen variant ([c9b28f6](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/c9b28f6378e98600065d272038cafbee17f192e9))

### Bug Fixes

* **plugin:** highlight a collapsed column as a drop target while dragging ([cae3867](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/cae38673c5d04455d179d6033c7e713fa06ba75c))
* **plugin:** make the global date property settings reach every mode ([54d46f6](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/54d46f68ee3a123ef88bac97c77f1c916020ce54)), closes [#113](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/113)
* **plugin:** show the status colors for every note type, not just a new one ([0ddfdd1](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/0ddfdd15f8b138a19f059421deef74c443d1b62c))

## [1.28.1](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.28.0...1.28.1) (2026-09-17)

### Bug Fixes

* **plugin:** write new cards to the board's column property ([8be5cee](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/8be5ceed66f6fcee3973e279f05995fd25514de3)), closes [#188](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/188)

## [1.28.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.27.1...1.28.0) (2026-09-11)

### Features

* **plugin:** seed a missing weekly target from the planned blocks ([ab15752](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/ab1575286318b6b8d078da1f3b02f23e2546b031))

## [1.27.1](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.27.0...1.27.1) (2026-09-11)

### Bug Fixes

* **plugin:** keep the filter and collapse state per Base view ([a503e3f](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/a503e3f0ffe0e95b143fcb537db91b4a6592c99b))

## [1.27.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.26.1...1.27.0) (2026-09-11)

### Features

* **plugin:** mirror the Starter Kit's archive configuration ([5cd718d](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/5cd718d57ba19e0927cd5d15baba85ed1f82ce28))

## [1.26.1](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.26.0...1.26.1) (2026-09-11)

### Bug Fixes

* **plugin:** refuse an archive move on name collision instead of suffixing ([1f9749e](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/1f9749e74b807d5e180dd1bddd65e9e79ff0ebca))

## [1.26.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.25.0...1.26.0) (2026-09-10)

### Features

* **plugin:** fit the ideal week day window to the pane, and global view-mode toggles ([cbf8339](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/cbf8339c3dc6034a4758d3a20e5c73d922bd3213))
* **plugin:** quick filter on the ideal week rail ([d6fc6bd](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/d6fc6bd4a307738eaa25570af7a641760a16bfe3))
* **plugin:** targets table, areas grouping and target-follows-planned in the ideal week ([f37b32e](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/f37b32e3d14cbaa816e4e6486a1e93a7e552b4a5)), closes [#187](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/187)

### Bug Fixes

* **plugin:** keep the ideal week toolbar in place across the grid and targets faces ([3d142d7](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/3d142d73616ca55f5c83643d95160b4559d88bce))

## [1.25.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.24.0...1.25.0) (2026-09-09)

### Features

* **plugin:** configure the ideal week and budget properties per note type, with a weekly alarm property ([74cc57f](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/74cc57fc1c6362819377d583ae27426e53bffbb2))
* **plugin:** ctrl-click opens an ideal week note in a new tab, lighter hover outline ([9caf48b](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/9caf48bbeec4b06dcf2753361983a95cfbaeb75b))
* **plugin:** drag on the ideal week grid to draw a block over the covered cells and days ([f1bc5a9](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/f1bc5a9259ae8fc1f76a9c6625b88f3ab70cdd2b))
* **plugin:** hand stamping over to the Starter Kit when it runs automation rules ([b39011e](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/b39011ea7cfd20f5344bec3d94ba2903523b537d))
* **plugin:** ideal week mode over time blocks, with status roles mirrored from the starter kit ([077e372](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/077e37284fec771428364977da7f2ac447f7c62c)), closes [#172](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/172)
* **plugin:** import the ideal week from the week-planner app and export it back ([3e8f089](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/3e8f089f5e666b665c673f379163e9e997e38a2d))
* **plugin:** undo and redo, group moves, drawn blocks, cell menu, print, and weekly targets in the ideal week ([6ab42c0](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/6ab42c07f26742df3db246ef1f13103becca2ad7))
* **plugin:** weekly budget ring on activity and project cards and WBS rows, with lifecycle columns ([63bcf20](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/63bcf20b4571f1e22eb6a97cc7160fe9c4b64d5d))

### Bug Fixes

* **plugin:** ideal week edits stretch across days with a real mouse, show at once, and keep the grid steady ([fa7b26e](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/fa7b26e7f7f2c1fa48bdb793ce887b712eb078c1))
* **plugin:** the weekly alarm notice fires once per week and lifecycle dates follow each note type ([a99ddf5](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/a99ddf595cf3959d38c0442a2ace6e5c1c998ae7))

## [1.24.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.23.0...1.24.0) (2026-09-09)

### Features

* **plugin:** tasknotes-compatible time entries, per-type tracking properties, and pomodoro mode ([d6199ad](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/d6199ad4417fad5c7c8b124c373f27e684640340)), closes [#172](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/172)

## [1.23.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.22.0...1.23.0) (2026-09-09)

### Features

* **plugin:** mirror Starter Kit status configuration and only-if-empty stamps ([1b18f12](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/1b18f12593eadf120808dddd4ea0fa39124917d6))
* **plugin:** skip a mirrored stamp rule a user rule already covers ([330a038](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/330a038b8550d0ac0a11d53065f4d8deac94ccf9))

### Bug Fixes

* **plugin:** read optional note-type blocks stored as null as absent ([23c5e40](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/23c5e40f0fc52f845226ac90be4364da38b64618))

## [1.22.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.21.0...1.22.0) (2026-09-09)

### Features

* **plugin:** archive grace period and folder-note archiving ([0ca85db](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/0ca85dbc440e3fc52e28d6020ae31274b8bfaac9))

### Bug Fixes

* **build:** exclude bun-types alongside @types/bun from the release-age gate ([7e0d91d](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/7e0d91d171041ecc9ee757726a5e7339f2352783))
* **deps:** move the fast-uri override off the vulnerable line ([b7be689](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/b7be6891a08c567d4945b47b3a8fd110ef207184))

## [1.21.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.20.1...1.21.0) (2026-09-08)

### Features

* **plugin:** show the triaged column's name top-center in column triage ([71da190](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/71da19083793d658d52906876f6f50a019cbdecd))

### Bug Fixes

* **plugin:** restore overlay focus when the Kanban leaf becomes active again ([5e28dc1](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/5e28dc11f558742f1de12fc7af1744c09d8b1e91))

## [1.20.1](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.20.0...1.20.1) (2026-09-02)

### Bug Fixes

* **plugin:** serialize frontmatter writes per note and re-apply a card move a concurrent writer overwrote ([abf8026](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/abf80268353e4d085bce734ea27d399e57edc49c))
* **plugin:** survive a plugin reload without losing the Kanban view ([fa30ae2](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/fa30ae23d1810e6b77aa028b7faef37dd3dc0b6c))
* **plugin:** triage ctrl-click opens in a new tab, processed cards leave the queue, moves no longer snap back ([6775b26](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/6775b260bdf6ef1ea2139035eeb72ad1cbbf90a6))

## [1.20.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.19.4...1.20.0) (2026-08-30)

### Features

* **build:** fail the build on a lockfile the catalog review cannot parse ([80872c2](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/80872c2f41aba68828b0f233158b61d1c350cfce))
* **build:** make the rule floor check that it is still wired in ([ee9e6cc](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/ee9e6cc82237fa68b9d531387480e56694fbe24e))
* **build:** refuse commits that loosen the rules instead of fixing the finding ([89e2804](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/89e2804ec74af4fa7744810e31582e9c5fcb9750))
* **plugin:** add the {{isoyear}} expression token ([784b281](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/784b2819288c71755230c9fb40ae6fc75e0a2565))

## [1.19.4](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.19.3...1.19.4) (2026-08-29)

### Bug Fixes

* **build:** align with the catalog reviewer's archive, ruleset and audit ([1437164](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/1437164a4196f294a5545abf76fd17da02ab27da))

## [1.19.3](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.19.2...1.19.3) (2026-08-28)

### Bug Fixes

* **plugin:** match the board drag ghost to the card's rendered display mode ([b11abbb](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/b11abbbc61ba03e7d340d91bf7dbb1aa19f6e878)), closes [#171](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/171)

## [1.19.2](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.19.1...1.19.2) (2026-08-28)

### Performance Improvements

* **plugin:** gate card-height equalization and patch the triage overlay in place ([c2a11f5](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/c2a11f5ad41a19bd6a64d6c6577d395c5336bddf))
* **plugin:** skip the hidden board render during column-triage decisions ([655a5ea](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/655a5eaa5660e54ab8abf552256c2de20ca07730))

## [1.19.1](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.19.0...1.19.1) (2026-08-28)

### Bug Fixes

* **plugin:** make Esc reliably exit column triage via a keymap scope ([2fbce95](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/2fbce95069dbb694b16a9170a076bc28d7fd7585))

## [1.19.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.18.1...1.19.0) (2026-08-28)

### Features

* optimistic column-triage decisions with instant advance and arrow-up step-back ([cfd5d4a](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/cfd5d4ac9798671d3f969c9889262723971dbd54))

## [1.18.1](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.18.0...1.18.1) (2026-08-28)

### Bug Fixes

* column-triage drop-zone feedback invisible under Obsidian's unlayered button styles ([7d7467d](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/7d7467d5eb6596fa70888607d4d69889b665c913)), closes [#170](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/170)

## [1.18.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.17.0...1.18.0) (2026-08-28)

### Features

* column triage — one-card pass over a board column with carousel status swipes ([bcbd994](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/bcbd9949434fdd65fac817aafaf596f3bdc24962)), closes [#122](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/122) [#170](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/170)
* column triage v2 — status tray, card stack, stamp/confetti animations ([1d0c707](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/1d0c707bdd76b9511e29045c9224f5697382c2bd)), closes [#170](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/170) [#170](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/170) [#122](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/122)
* filter aliases for configured properties (scheduled, estimate, progress, order) ([6efd910](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/6efd9108000a73b183e30e634bc02768da6d27f8)), closes [#169](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/169)
* focus mode — single-card spotlight with timer ([0f20bd5](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/0f20bd54507b59eb69e6e08a4b22ae26db73800d)), closes [#119](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/119) [#160](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/160)
* keyboard and swipe triage quick actions ([1d852b6](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/1d852b6a3e6f80aee4d4dc7bb84db862ad8de423)), closes [#122](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/122)
* time tracking with duration and totalDuration WBS rollup ([4a54d72](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/4a54d7287b71662c6f92bfd9815eb8f5789b6680)), closes [#119](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/119)

### Bug Fixes

* column triage v2 — final-review hardening ([c7054ac](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/c7054aca3a98e4e130c98407e319efc2f4e011a4)), closes [#170](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/170)
* column-triage rails pinned to 30px by Obsidian's unlayered button height ([d15654c](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/d15654cf616a4f2f1f88d6272cff917ca9ac6de9)), closes [#170](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/170)
* filter-bar focus ring, swipe outcome badges, column-triage drop targets ([d27fe20](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/d27fe20e0031da9d63a02f681147393cac62ad91)), closes [#122](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/122) [#160](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/160) [#169](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/169) [#170](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/170)

## [1.17.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.16.1...1.17.0) (2026-08-25)

### Features

* **plugin:** resolve context: filter qualifier to the configured contexts property ([6bd2ab8](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/6bd2ab8c54e19445cb47e58f9d83bf07719ca70a)), closes [#166](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/166)

### Bug Fixes

* **plugin:** force the context-row chip ghosting past Obsidian's unlayered disabled style ([f8ae679](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/f8ae67981ef8219ed4681c93209aa1671b56d3bc)), closes [#167](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/167)
* **plugin:** ghost read-only chips on WBS context rows ([40df73f](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/40df73fbc695acde29d6681280cec4be921b419a)), closes [#167](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/167)
* **plugin:** size the WBS expand/collapse-all icons so they stop collapsing to a sliver ([927db36](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/927db367cdce35070bdd9b11d2a0ea1f4b6ffe7d)), closes [#168](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/168)

## [1.16.1](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.16.0...1.16.1) (2026-08-22)

### Bug Fixes

* **plugin:** make drag-and-drop work in boards embedded in Canvas ([c7a241c](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/c7a241c2c1088c506d7307c81e5661b401cbf450)), closes [#154](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/154)

## [1.16.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.15.1...1.16.0) (2026-08-20)

### Features

* **plugin:** column aggregates in the column header ([c41ffb6](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/c41ffb60beec85b0041662938e7326cf1dba3e47))
* **plugin:** let the due countdown follow the scheduled date ([406ff5b](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/406ff5b8ab750bc75ab5f224bfae1072d661f2da)), closes [#68](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/68)

## [1.15.1](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.15.0...1.15.1) (2026-08-19)

### Bug Fixes

* **plugin:** stop board drags from selecting surrounding note text ([f6d35c0](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/f6d35c06eb98125800ed1226313e324a4ebc73cc))

## [1.15.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.14.0...1.15.0) (2026-08-19)

### Features

* **plugin:** whole-name columns=/lanes= embed terms via an = prefix ([e1e0bf1](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/e1e0bf1476b4d8c6334dda249b3d02e9782b7137))

## [1.14.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.13.0...1.14.0) (2026-08-12)

### Features

* **plugin:** agenda mode - a prioritized Overdue / Today / Upcoming list ([c23fd0b](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/c23fd0beeea6bfa5cb28746f31e5ed4825a81d0b)), closes [#113](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/113) [#39](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/39)
* **plugin:** defer dates + availability filtering (Next actions) ([55ba57c](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/55ba57cdd756ba37ae186a6975ae9b48fbd93ee9)), closes [#113](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/113)
* **plugin:** embed a single column or column subset via columns= ([03adb2d](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/03adb2d22e4e41fc1a999d4f13abbe22ac430559)), closes [#128](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/128)
* **plugin:** embed a single swimlane or lane subset via lanes= ([8231b54](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/8231b54d050ec3a3893a4cde1ece56beda973cca)), closes [#128](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/128) [#131](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/131)
* **plugin:** reorder mode tabs to Board, Calendar, Timeline, WBS, Triage ([cbcc512](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/cbcc51242e2eeed0ccda02a80430b5e444e439c6)), closes [#127](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/127)

### Bug Fixes

* **plugin:** keyboard card menu respects an active multi-selection ([18aa5f3](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/18aa5f3d9f3d8ad54008207fcfd4701567c5e24e)), closes [#129](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/129) [#130](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/130)
* **plugin:** right-click on a multi-card selection acts on the whole selection ([be464cc](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/be464cc3f1e1810542090aea4e71d5617a1b8622)), closes [#129](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/129)

## [1.13.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.12.0...1.13.0) (2026-08-11)

### Features

* **plugin:** add a quick-capture + button to column headers ([dbaacdc](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/dbaacdc90d3ff524d9564ef4438a18f17cb47e03))
* **plugin:** create cards from the board (quick capture) ([787af77](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/787af7764eec811cd04062c2efaae92a87117ddf)), closes [#46](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/46)

### Bug Fixes

* **plugin:** drop cards for notes deleted outside the board ([23def47](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/23def475b0742ec8c08833e71285c8436333497b))
* **plugin:** keep the column scroll put on send to top/bottom ([2b4b77f](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/2b4b77f24478f31c59ca22c39044462327656007))
* **plugin:** stop dragged cards snapping back to their old column ([aa4cd19](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/aa4cd19ed98cfae61798cf68d4c03fe13eb5c16d))

## [1.12.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.11.0...1.12.0) (2026-07-29)

### Features

* **plugin:** natural-language date entry in date prompts ([cf6405a](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/cf6405a83d3609ef1de166fa43084cc78a30b64f)), closes [#116](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/116)
* **plugin:** show what's new in a tab instead of a modal dialog ([9284a1d](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/9284a1dc9bc7fb680129f47f2839d750800dba60))
* **plugin:** surface support CTAs everywhere users can see them ([27269ec](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/27269ec1a17e0cd7a363c8e35542c3ebc08c56e5))

## [1.11.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.10.0...1.11.0) (2026-07-29)

### Features

* **plugin:** aggregate what's new dialogs across simultaneously updated plugins ([781f4e2](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/781f4e28ff685cea3250861da99ebb955b346f24))

## [1.10.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.9.0...1.10.0) (2026-07-29)

### Features

* **plugin:** add Knowii community to the what's new dialog and harden it ([39f19f3](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/39f19f353ad12f7bb9164adb674992e8c6ff6665))

## [1.9.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.8.0...1.9.0) (2026-07-27)

### Features

* **plugin:** show a what's new dialog once after plugin updates ([dc0a182](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/dc0a18210a68a00b87905362c5581fed00f24444))

### Bug Fixes

* **plugin:** support public Obsidian releases (minAppVersion 1.12.0) ([f66456d](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/f66456d6e00ccba5583508c19676589381565607))

## [1.8.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.7.2...1.8.0) (2026-07-18)

### Features

* **plugin:** context writes, coloring, and context= embeds ([713339e](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/713339e8c97ec3d5f605dd32812a14061fcb78ee))
* **plugin:** filter cards by GTD contexts ([8cb68ff](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/8cb68ff41db2c33e5d1ac469e138c6099802d9b9))

## [1.7.2](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.7.1...1.7.2) (2026-07-17)

### Bug Fixes

* **plugin:** touch-friendly drag gestures and popout-window drag support ([0f7de3a](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/0f7de3ab62d79c7cf1aa6bdf8d1d04881347819c)), closes [#109](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/109)

### Performance Improvements

* **plugin:** gate WBS renders, cheaper calendar/timeline signatures, config-tab fix ([a7ead1c](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/a7ead1cc9b4b915c49c443c3a663397429bd1c2e)), closes [issue-#105](https://github.com/dsebastien/issue-/issues/105) [#110](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/110) [#110](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/110)

## [1.7.1](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.7.0...1.7.1) (2026-07-17)

## [1.7.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.6.0...1.7.0) (2026-07-17)

### Features

* **plugin:** edit WBS estimates inline on the chip ([e3c30f0](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/e3c30f0c9cbc2312bbed34dff3932ed8052248df)), closes [#106](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/106)
* **plugin:** embed views in notes with ephemeral mode/filter/height overrides ([483d40d](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/483d40dc82b5d3ad507b2d7da6b4b2127111e004)), closes [#103](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/103)
* **plugin:** hover page-preview in calendar, timeline, and WBS modes ([67b5d5e](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/67b5d5e74b7d37c683f2a40bd9ff0fe661298e87)), closes [#99](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/99)

### Bug Fixes

* **plugin:** re-apply embed overrides when the embed line is edited ([80fc4d6](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/80fc4d60989f6ab8b96f54533cc95a24f3849f74))
* **plugin:** shrink embeds to content and harden embed write suppression ([d9e8ea0](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/d9e8ea03901333c1ddc6161957e5598c5a238c9d))

### Performance Improvements

* **plugin:** memoize WBS rollups and reconcile needs-planning panel groups ([6c8f178](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/6c8f1786443b8a6836468ef73c03cb5580542ad9)), closes [#100](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/100)

## [1.6.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.5.0...1.6.0) (2026-07-16)

### Features

* **plugin:** per-note-type automation rules on status, done, archive and property triggers ([ded5849](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/ded5849538dab9714b0aaebb4341955e4a2e926f))

## [1.5.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.4.0...1.5.0) (2026-07-16)

### Features

* **plugin:** add inline status control on WBS rows ([c13ffb3](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/c13ffb3c91436e9d0558aa220635a32e094ca345)), closes [#98](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/98)
* **plugin:** per-note-type done states counting as 100% in progress rollups ([81963c5](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/81963c508f522a1c6bfed87a598dce12a30eede7)), closes [#56](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/56)

### Bug Fixes

* **plugin:** resolve live cards, add write rollbacks and harden the render gate ([033478b](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/033478b7374d710c640002e6b4cdf662fa7c489b))

### Performance Improvements

* **plugin:** complete the optimistic model for lane, bulk, triage and card-menu writes ([f7331ed](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/f7331edf34f92359b01c76eb2f12fd4783dd74ef))
* **plugin:** preserve scroll positions across full-teardown re-renders ([2e69547](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/2e69547fda18f31f2173efc2dc0375ce9cca256c))
* **plugin:** render calendar/timeline ui-state changes from the cached card set ([b5d5f1c](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/b5d5f1c168ead80b51423a872e21104fcadd292e))
* **plugin:** reserve layout space and guard the resize path ([9137ede](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/9137edeba9a9b70fce146676908d911b016e3856))
* **plugin:** skip content-identical render passes with a render-signature gate ([e9c0831](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/e9c08317be2800cb0c9d821ee1c9e90cc8758aa5))

## [1.4.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.3.0...1.4.0) (2026-07-15)

### Features

* **plugin:** accept generic duration syntax in the estimate prompt ([5a6e56f](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/5a6e56fa63f7ff9b4909ab22ecdf5c5d44f44d98))
* **plugin:** align estimate units in fixed slots in the WBS column ([bc33b57](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/bc33b575c7835688304bfdf62bb2e4748abf9981))
* **plugin:** drag cards between status groups in the scheduling panels ([b9789e7](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/b9789e7a624fa2e6e3d4e89dce0243392de3a60f))
* **plugin:** one composite duration format for every estimate display ([6f7d9df](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/6f7d9df5662fb6d24d3640e70d13261a53f4b995))
* **plugin:** per-note-type estimate property and unit (days or minutes) ([9e28ccc](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/9e28ccc9b71167f1f31c287aa5d266ebc655b693))
* **plugin:** per-type relationship resolution on mixed boards ([4d0f996](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/4d0f996ecea3d876a74acb2c49d8cc0b583f7575))

### Bug Fixes

* **plugin:** drop view names from the scheduling property descriptions ([84d3c08](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/84d3c08ef3b3274c34868dd8b9335d0602f8f704))
* **plugin:** keep WBS columns aligned on context rows and roll up 0% progress ([29d7370](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/29d737056daae8773cfecf4c4430d62a1607669f))
* **plugin:** sentence-case the chip placeholder and countdown copy ([327ddae](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/327ddae3957b06e4f0736d88d3cc7830a7d22483))

## [1.3.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.2.0...1.3.0) (2026-07-14)

### Features

* **plugin:** keep the WBS usable on single-type, filtered and flat views ([29aafe3](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/29aafe3b60d64f1b76300052514e68cd53c1965d))

## [1.2.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.1.0...1.2.0) (2026-07-14)

### Features

* **plugin:** add a WBS view mode with rollups, progress bars and drag re-parenting ([#76](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/76)) ([d85b853](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/d85b853b3c209388a2a3f66f8329bb0709f51d70))
* **plugin:** add WBS due dates, detach by drag and reconciled rendering ([#76](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/76)) ([9842c2a](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/9842c2a071006c93404738be8bd4a4947d7c1b11))

## [1.1.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/1.0.0...1.1.0) (2026-07-03)

### Features

* **plugin:** add a grouped navigation pane to triage mode ([988824f](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/988824f4fd1f88308b5d44040da5aa444213ffee))
* **plugin:** add send to top/bottom card menu actions ([#79](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/79)) ([132bf1f](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/132bf1fde361c0a3cbc6f1ff812e35b4010e17c7)), closes [#17](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/17) [#78](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/78)
* **plugin:** calendar estimate spans, cleaner bars, global properties ([183faf1](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/183faf1d91a4cea605c163ea86f29649a5296c95))
* **plugin:** drag timeline milestones to another day ([21e5aeb](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/21e5aeb7257d0e9135ee7d0a6b23e7b1ca396816))
* **plugin:** group the calendar scheduling panel by note type and status ([60f6e23](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/60f6e23efd3f85553fc41de0dc2f107132839594))
* **plugin:** improve timeline mode ([3a7e73b](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/3a7e73b1926ec6cfc7faa324a0a6186b011fb893))
* **plugin:** render unplanned type groups as full-width tabs ([9ece322](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/9ece32266a904ac176f935319bf1617dc7b30b23))
* **plugin:** rework timeline around start date + estimate ([87ddf1b](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/87ddf1b3015a2c6be14e94d76d218c728df0a5b3))
* **plugin:** seed a 1-day estimate when scheduling onto the timeline ([75e342b](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/75e342bd74472c64d19c7ad8bc951c0fe9a54a59))
* **plugin:** show a red deadline line per timeline row ([1bb653e](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/1bb653e4e29d48e00ebfc7e7dbdd4868d5bb3a93))
* **plugin:** show the resize date inside the timeline bar ([8cda27e](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/8cda27ec5964a5a3b4f6874144d0c213e0d508d9))
* **plugin:** timeline view and per-type mixed boards ([66ceb8d](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/66ceb8d64ccff9a84db363f226b91a5ccfb4414c)), closes [#77](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/77)

## [1.0.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.9.1...1.0.0) (2026-07-03)

### Features

* **plugin:** zoom into a card's children (focus mode) ([8c0bb33](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/8c0bb33dfefef38451bf08412b7779af4c0c193e)), closes [#74](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/74)
* **plugin:** zoom to all descendants (whole subtree) ([4502d20](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/4502d20f157cdd971cff8d46a2c815b5692f9489))
* **plugin:** zoom up from a card via its parents badge ([3ceae11](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/3ceae11f72681a3d47cbe971d48054fd459b4e18)), closes [#74](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/74)

## [0.9.1](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.9.0...0.9.1) (2026-07-03)

### Bug Fixes

* **plugin:** reintroduce configurable card title property ([82db5d1](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/82db5d15427ad92ed42c44a0a8c7614af700a423)), closes [#50](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/50) [#4](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/4)

## [0.9.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.8.1...0.9.0) (2026-07-03)

### Features

* **plugin:** add compact mode toggle showing title-only cards ([9242744](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/9242744cd238dada29fd4e67a97f3a38db930e73))

### Bug Fixes

* **plugin:** let columns expand equally to fill spare board width ([5a999f9](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/5a999f911a210b307481049da82c5ba670d17e84)), closes [#73](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/73) [#73](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/73)

## [0.8.1](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.8.0...0.8.1) (2026-06-30)

### Bug Fixes

* **plugin:** resolve community-reviewer lint and deprecation warnings ([400d0db](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/400d0db71e6901f4bed30d8efc70054cfe9dd2bd))

## [0.8.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.7.6...0.8.0) (2026-06-30)

### Features

* **plugin:** auto-advance and scroll-reset in triage mode ([1d62e10](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/1d62e1052854b3ad9b72f2b6ff489439aa76fedf))

## [0.7.6](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.7.5...0.7.6) (2026-06-30)

### Features

* **plugin:** celebrate completed triage and stop the scroll jump ([11f8090](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/11f8090644879b25580dda55e7f7b222c55ea716))

## [0.7.5](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.7.4...0.7.5) (2026-06-30)

### Bug Fixes

* **plugin:** clear scorecard warnings (activeDocument, activeLeaf, redundant cast) ([a70d4b5](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/a70d4b585253f9a4228a0c8819ec8875a276436e))

## [0.7.4](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.7.3...0.7.4) (2026-06-30)

### Bug Fixes

* **plugin:** remove empty bar under toolbar when nothing selected ([#60](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/60)) ([086a1fb](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/086a1fb06fab05bec9caa6d688f682d03003a40a))

## [0.7.3](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.7.2...0.7.3) (2026-06-30)

### Bug Fixes

* **plugin:** highlight the select-mode toggle when active ([018d0e5](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/018d0e5ef0ae9c62efca4533ee3200a03c6bd05d))

## [0.7.2](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.7.1...0.7.2) (2026-06-30)

### Features

* **plugin:** optimistic UI updates for moves and relationships ([9e29cb5](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/9e29cb53aabca350160e8b92e76ad78718cb06c4)), closes [#64](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/64) [#64](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/64)

### Bug Fixes

* **plugin:** redesign triage UI — scrollable, sticky actions, bolder card ([1a9a92e](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/1a9a92e09c59e47c9313da578a5e9b13fda0ff9c)), closes [#65](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/65) [#65](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/65)
* **plugin:** selected-card highlight applies immediately ([#61](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/61)) ([b7e02de](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/b7e02de2d8b278192fdcbf3121c669a27cfaf1b9))

## [0.7.1](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.7.0...0.7.1) (2026-06-30)

### Bug Fixes

* **plugin:** triage queue populates on direct open + scope/value highlighting ([3eee8fb](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/3eee8fbc2a3e1942416af6205ec964e367ddbc46)), closes [#66](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/66) [#66](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/66)

## [0.7.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.6.1...0.7.0) (2026-06-30)

### Features

* **plugin:** card chip style setting (minimal / tinted / rail) ([6aa9e82](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/6aa9e8285854f4cf1190a5350d4921227d008269))
* **plugin:** due countdown badge with selectable position ([a258f4d](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/a258f4d12ffdf6e8e2a757442b835908308e1292)), closes [#67](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/67) [#62](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/62) [#67](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/67)

### Bug Fixes

* **plugin:** enlarge filter clear and help button icons ([#63](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/63)) ([0b929ee](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/0b929ee1c756f0b71d2385a9853d2eda3a3b7ec3))

## [0.6.1](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.6.0...0.6.1) (2026-06-30)

### Features

* **plugin:** color-coded, scannable property chips on cards ([3c85bdd](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/3c85bddc70a862608222bb87cce7b322933924b1))

## [0.6.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.5.0...0.6.0) (2026-06-29)

### Features

* **plugin:** card fields from the Bases view's properties ([#50](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/50), part 3) ([c2f3ab6](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/c2f3ab661db115581791ceb0abb50f0a5cd76d66))
* **plugin:** de-emphasize card field labels, render progress as a bar ([f406303](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/f406303f435ee0313ba4e531bae80cdfe9974e3b))
* **plugin:** enum quick-set — "Set <property>" card menu ([#52](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/52)) ([d0fe74b](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/d0fe74b4c5ea1f98cf5fdedd754af84ac9b7e9f0)), closes [#53](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/53) [#13](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/13)
* **plugin:** group swimlanes by a Bases formula/file column ([#50](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/50), part 2) ([480754b](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/480754b82449360a6b3f676756c3d51f05c6c856))
* **plugin:** sort by Bases formula/file columns ([#50](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/50), part 1) ([b514368](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/b5143684b57439c5434f99782ccc5e60e0506f08))
* **plugin:** triage "Due for review" scope — spaced repetition ([#57](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/57)) ([6fcec69](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/6fcec69ec541b7812bac03cd561ae033b787f090))
* **plugin:** triage config modal with property pickers, not free-text ([#53](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/53)) ([c554e4b](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/c554e4b9399852ec233bab997ae52a3319280986))
* **plugin:** triage mode — focused clarify / re-prioritize queue ([#53](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/53)) ([9112c70](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/9112c70d7c8b5eeaa1e88cfd683d5e7d49be01bf)), closes [#52](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/52)
* **plugin:** type-aware triage gating for mixed-type boards ([#53](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/53)) ([6a4578d](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/6a4578d1bde2259972a895385d417919f4695221))

### Bug Fixes

* **plugin:** source triage props from note types + base formulas, no fallback ([#53](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/53)) ([bd10487](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/bd10487149b3e2aa623e3f2d22178c0e55120670))

## [0.5.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.4.1...0.5.0) (2026-06-28)

### Features

* **plugin:** add/remove relationships from the card menu ([#14](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/14)) ([27950c3](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/27950c3f02a741539e1e73df1bc7be9fa2c75e17)), closes [#13](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/13)
* **plugin:** native note preview on card hover ([3dc25f5](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/3dc25f57df3b6a56ba79edbb5f60d9e79de6fac5))

## [0.4.1](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.4.0...0.4.1) (2026-06-28)

### Bug Fixes

* **plugin:** log instead of silently dropping note-type writes ([6717919](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/67179199a0a7dafce3b0a810eec2d5746c06b102))
* **plugin:** use activeDocument for drag ghost + hit-testing ([0074a94](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/0074a94770aab86eab779adfd526ac582a3a9eae))

## [0.4.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.3.0...0.4.0) (2026-06-28)

### Features

* **plugin:** sort cards within a column by a property ([#17](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/17)) ([8d80164](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/8d8016426921ff4d4f020141cf5e102af88b69c8))

### Bug Fixes

* **plugin:** blockers may be off-board; only archived ones drop ([#13](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/13)) ([8c53406](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/8c534063504b7a24355c2f67eb2800d2a25a5198))
* **plugin:** stop archived/off-board blockers from blocking ([#13](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/13)) ([e4e291b](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/e4e291bf7740d25efd52bf217a86f2e04e2adec7))

## [0.3.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.2.0...0.3.0) (2026-06-28)

### Features

* **plugin:** add a JQL-lite filter bar to the toolbar ([b5b6e57](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/b5b6e57f9fe05dfb13d93ef34e6caee12eab5d59)), closes [#34](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/34)
* **plugin:** auto-archive on multiple trigger statuses ([d4d0041](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/d4d0041ad2df29b6c42e6fca9f0e3d4fabd6b17b)), closes [#32](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/32)
* **plugin:** clean the Bases property pickers (issue [#8](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/8)) ([81e0675](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/81e0675e3dfb3c75a1a2bdf0cd42af53ef1750b2))
* **plugin:** command-palette commands for the active Kanban view ([77cf243](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/77cf24317407f906c373f14e62ea516589df7ab9)), closes [#27](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/27)
* **plugin:** drag column headers to reorder columns ([adf37a2](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/adf37a21ec287beb04857d975312bcf5ed2c571b)), closes [#24](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/24)
* **plugin:** fully turn off relationship roles set to "None" ([a40e402](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/a40e40279e1a3a142076c70abe193a67e2b5a009))
* **plugin:** keyboard move, reorder, and menu for cards (a11y) ([025466b](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/025466b516bfa78720ca21e5398215614d9e5571)), closes [#20](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/20)
* **plugin:** local note types — create + recognize without the Starter Kit ([015431a](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/015431ab428afef4d0c71af84332bdc09cd6987c)), closes [#31](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/31)
* **plugin:** multi-select cards + bulk actions ([c746362](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/c7463626bf2688bdfedaa9cc046d9a45377dcc11)), closes [#18](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/18)
* **plugin:** persist calendar & lane view state across reloads ([#19](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/19)) ([3ec3ca4](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/3ec3ca44511352d5f95d6ebfdd4c096216bb0b69))
* **plugin:** soft WIP limits per column ([9951b3e](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/9951b3e5d8b352aeb4da770ef9c41a577abf4158)), closes [#16](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/16)
* **plugin:** stabilize horizontal scroll when the Unmapped column toggles ([5e7a8a9](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/5e7a8a98786049a43f7a3ad2703c3dabca8deec8)), closes [#12](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/12)
* **plugin:** stronger overdue emphasis on cards ([c701c52](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/c701c520e0668e60a8b98dace09d6da7761ea218)), closes [#22](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/22)
* **plugin:** uniform card height and per-note-type card fields ([c49172f](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/c49172f76549e010a3011543cdf5ee41b0a96612))

## [0.2.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.1.0...0.2.0) (2026-06-28)

### Features

* **plugin:** central Note Types settings — define each type's config once ([7643341](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/76433414f06347cc8378d9f1d79fa8ab01537b4c))
* **plugin:** note-type-specific archiving (per-type archive folders) ([75f1cff](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/75f1cff769279f8e63ee67629ff9682347426767))
* **plugin:** unified calendar showing scheduled and deadline dates together ([858417d](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/858417dbd08233d057713970f60eb0084de84abd))

### Bug Fixes

* **plugin:** show a pointer cursor on every plugin button ([f7df0b9](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/f7df0b9e24780a42e30fa032d0601c05bf497f4d))

## [0.1.0](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.0.4...0.1.0) (2026-06-28)

### Features

* **plugin:** auto-collapse the scheduling pane when the calendar is narrow ([6767493](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/676749321d0619c54703cbe7a3bd9563763af3c3))
* **plugin:** folder autocomplete and a tabbed Configure board dialog ([3085c51](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/3085c5116a127ca69c80bcd7b44940fcc037edff))
* **plugin:** orange edge for deadline-placed chips in the calendar ([a977473](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/a97747373f334f2e66512efe4f7d5fbda21abcea))
* **plugin:** pointer cursor on calendar grid days to signal click-to-zoom ([98486fe](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/98486fefc9061a2b6ff5d1132cffec7d480072cd))

### Bug Fixes

* **plugin:** keep all calendar days visible when days have cards ([f1b29f5](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/f1b29f5034022d08b90654e9893a33ee5427e91c))
* **plugin:** pluralize relationship property labels in board settings ([1ff718f](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/1ff718fe3998559da93a6f00e344dd655d01ded8))
* **plugin:** remove horizontal scrollbar in Configure board dialog ([c239640](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/c239640e49f2fa79c28937c76a19fe76a5096b04))

## [0.0.4](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.0.3...0.0.4) (2026-06-27)

### Features

* **plugin:** calendar toolbar (Board/Calendar switch + gear) and readable panel chips ([becceb4](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/becceb46c02c33db3963562917c2f77a180c38c0))
* **plugin:** cap swimlane height at one screen and add collapsible columns ([314f5a8](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/314f5a8b52259ec173d377b12bc18ac1db96515e))
* **plugin:** consistent swimlane heights, lane nav buttons, bigger toggle ([41a37ac](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/41a37ac6cffdb5a7cb619fbcc2cf15f5c4455e2f))

### Bug Fixes

* **plugin:** render lane and column collapse chevrons at a consistent size ([b57d374](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/b57d3742e8d89c9e76a14e159b2defaef15b7313))
* **plugin:** rotate only the gear icon on hover, not its button ([4f93e10](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/4f93e1023d405661bd19cf4c45151fdde922641b))

## [0.0.3](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.0.2...0.0.3) (2026-06-27)

### Features

* **plugin:** make Day a first-class calendar range + add Today to the day view ([9582025](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/95820256fdbeeabe47fb17b076867f496cd5d567))

## [0.0.2](https://github.com/dsebastien/obsidian-kanban-action-planner/compare/0.0.1...0.0.2) (2026-06-27)

### Features

* **plugin:** configurable first day of the week ([7f0073d](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/7f0073d16b1f7522bf1d5fcf1e8699c0a890ca80))
* **plugin:** zoom into a single day on the calendar ([8fbd671](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/8fbd671908475a8a64d423f555dbb9e3f3f4bacb))

## 0.0.1 (2026-06-27)

### Features

* **plugin:** archiving — move notes to a placeholder folder (M4b, [#7](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/7)) ([923afc7](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/923afc76a58e6878754be625498bb659fdf2e9d1))
* **plugin:** calendar drag-to-schedule and drag-to-clear (M5c/M5d) ([82ba403](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/82ba403c5a552e8c5238b79b1bdc3793e699a10b))
* **plugin:** calendar mode — scheduling panel + grid (M5a/M5b) ([c50c2df](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/c50c2df9769b35a52ef55bbf8a8a165550a7e619))
* **plugin:** configurable card presentation (title, fields, cover, wrapping) ([ebfd74a](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/ebfd74a4ac374c7bc009eaa46e7398ab69dfb002)), closes [3-#6](https://github.com/dsebastien/3-/issues/6)
* **plugin:** configurable swimlanes (M3, [#2](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/2)) ([5b10a63](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/5b10a63c26a975f5fd2e5835ed2e4886f69a29ae))
* **plugin:** core Kanban board with drag/drop and order persistence ([375fb2b](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/375fb2b2f0cab6f68039b4b9089e1eaa54ba6534))
* **plugin:** definition-driven columns + ctrl/cmd-click opens new tab ([d17afcc](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/d17afcc2e908eca40d63fb56c0be8de94b388d3b))
* **plugin:** incremental board refresh + uniform sizing (M6) ([f36a4eb](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/f36a4ebef22b14ef40694596b735e687b957f0bd))
* **plugin:** note-type profiles, Starter Kit mirroring, and colors ([6b0c609](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/6b0c6093d777f957feccc164218500f920953b76))
* **plugin:** open related notes in a new tab on ctrl/cmd-click ([fa41292](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/fa41292c0a49c02a9b4b7293c376128778696fc0))
* **plugin:** place Unmapped column first by default, configurable per view ([1212b15](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/1212b150df15c9bd330e2ff0fcac441cdfa2ca54))
* **plugin:** register Kanban Bases view scaffold and config model ([cc2b722](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/cc2b7228d5d2d21969d09cfe871e6104ad70003e))
* **plugin:** relationships, blocked-by & relational filtering (M4) ([65526a0](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/65526a02d301a1d48904c744fd57d6cb13569e51))
* **plugin:** scheduling-panel sort + filter; M5 docs (M5e) ([4cae2e2](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/4cae2e21f1270d6704c83191412a2b5dfd3d3635)), closes [#tag](https://github.com/dsebastien/obsidian-kanban-action-planner/issues/tag)
* scaffold Kanban Action Planner plugin and add implementation plan ([2c8bf54](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/2c8bf54c12edf4ff250271cf0ee78342d9d9e554))

### Bug Fixes

* **plugin:** match Starter Kit's {{quarter}} placeholder format (Q2, not 2) ([4fde618](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/4fde6185c5956e3f6fd2ca3a9b03e70cf5e16840))
* **plugin:** persist discovered statuses so Show empty columns works ([cf91b81](https://github.com/dsebastien/obsidian-kanban-action-planner/commit/cf91b81a1b0786e35c73f4885882e2dc33564c62))


























































































