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
