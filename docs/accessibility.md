# Accessibility

pomale aims at [WCAG 2.2](https://www.w3.org/TR/WCAG22/) level AA: usable with a keyboard alone, with a screen reader, with large text and at 320 px width, in the light and the dark scheme.

## What is built in

- **Keyboard:** every action works without a mouse, including the week grid and sorting habits. The focus ring is at least 3 px with a contrast of at least 3 : 1. A "Skip to content" link leads past the navigation.
- **Changing pages:** after a change of page the focus moves to the start of the content, as after a page load, and screen readers announce the new page's heading. The window title names the page ("Week · pomale").
- **States in words:** done, open, partly done and not planned are in the names of the buttons, not only in the shape or the colour of a pebble. Checking off is a toggle button ("pressed"), amounts are announced as they change, and messages and errors are live regions.
- **Dialogs and sheets** are native modal dialogs: the focus stays inside and returns to the button that opened them. A sheet can be pulled down with a finger; its cross, "Cancel" and Escape do the same.
- **Charts:** pebbles and bars are decoration. What it shows stands beside it as words and numbers, and *History* has every week as a table.
- **Settings:** a row names the setting and its present value in one button; its sheet has a heading, and the back button closes it as well.
- **Light or dark** follows the device or the choice on the account page.
- **Text size:** on iPhone and iPad the text follows the system size; elsewhere the browser's zoom and font size work without sideways scrolling down to 320 px.
- **Motion:** nothing needs movement to be understood, and it only runs when the system does not ask for reduced motion.
- **Colour:** all colour pairs of the theme meet the WCAG contrast minimum in both schemes. What a pebble says is in its shape as well as in its colour (whole with a check, partly filled, a ring, a dash, a dot), and the colour of a habit never stands without its name. With forced colours (Windows contrast themes) the pebbles are drawn in the two colours of the theme, so a done day still looks different from an open one.

## How it is checked

Automatically, for every change (see [Development](development.md)):

- `npm test` checks the colour pairs of the theme, and text on the panes and tiles made of them, against the contrast minimum in both schemes.
- The end-to-end tests run [axe](https://github.com/dequelabs/axe-core) with the WCAG 2.2 AA rules in Chromium and in WebKit on an iPhone screen, in both schemes, on:
  - every page as it loads, signed in and signed out (login, first-run setup, invitation, registration), in German and in English;
  - what appears only after a click: the note, amount and confirmation dialogs, editing a habit, a new shortcut or API key, archived habits, an invitation link, a backup result, the import preview and the offline notice.
- The same tests check that no page scrolls sideways at 320 px and that the focus moves to the content after a change of page.

Automated tests find only part of all problems. No check by hand with a screen reader is on record yet (VoiceOver on iPhone and macOS, NVDA on Windows); reports from their users are welcome.

## Known limits

- The interface is in German and English only.
- Reminders come from the operating system; how they read out and which buttons they offer depends on it (see [Reminders](reminders.md)).

## Reporting a problem

If something does not work for you with a keyboard, a screen reader, a magnifier or another aid, please open an issue on GitHub and name the page, the device, the browser and the aid. Problems that block use are treated like bugs.
