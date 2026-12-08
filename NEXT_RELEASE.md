### Templater folder and file templates work again

With Templater 2.27 or newer, **+ Add card** showed "No template" and created the note without your Templater folder template or file regex template. The **+ New** button of the Base was not affected, because Templater handles that one itself.

Templater 2.27 changed where it keeps its settings, and the planner still read the old ones. It now reads both, so a card created from the board gets the template that Templater would apply to that folder or file name:

- It follows **Trigger Templater on new file creation**, which Templater now sets per device.
- It follows the **Template matching mode**: folder templates or file regex templates.
- Older Templater versions keep working as before.

A template set on the note type (**Configure board → Creating notes → Template**) still comes first.
