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
