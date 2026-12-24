# Design language

pomale shares its design language with [fahrma](https://github.com/percuro/fahrma), a car-sharing ledger by the same author. Both are web apps that have to feel right in a browser tab and as an installed app on a phone's home screen. They share spacing, type, components and behaviour; colours, shapes and one signature element belong to each app alone.

The apps follow the ergonomic rules of iOS and Android (target sizes, navigation at the bottom, safe areas) but imitate neither system's look.

Since design language `v8` (pomale 1.4.0) all apps of the household share one look, `styles/glass.css`: warm panes with an edge of light, a floating navigation bar, tiles with one instrument each, rows in groups, sheets that can be pulled down, and movement that answers a finger. Every app keeps its colour world, its shapes, its headings and its signature. It comes in light and dark: the device decides, or the choice under *Account → Appearance*, which is kept in this browser only (`lib/appearance.ts`).

Design language `v9` adds one pattern for settings, see [Settings](#settings), and lets each app set the corners of the shared panes. `v10` (pomale 1.5.0) brings pomale's pebbles; only pomale's theme and icon differ from `v9`.

## Principles

1. **Entered in seconds.** The most frequent action is the largest area within reach of the thumb. One primary button per view.
2. **Calm and honest.** Colour stands for meaning (a state, the primary action). A state is always a word or a symbol; colour only supports it.
3. **Numbers are exact.** Digits of equal width, right-aligned in lists, and one large figure per view (`.figure`).
4. **Content before frame.** Calm panes with hairlines between their rows. A tile starts with its number or sentence; its instrument stands beside it and never instead. At most four tiles per view, and none in forms and long lists.
5. **At home everywhere.** One layout for the tab, the home-screen app and a desktop window, driven by the window's width and the safe areas.
6. **One system, two characters.** The same anatomy, a different colour world, shape and signature.

## Foundation

| Topic | Rule |
|---|---|
| Spacing | 4 px steps, `--space-1` to `--space-7` (4 to 48 px) |
| Type | Instrument Sans for text (one variable file, part of the offline copy, licence beside it), the display face of the app for headings. Sizes 12 / 14 / 16 / 18 / 24 px and a 32 px figure; figures of tiles 42 px; nothing below 12 px. On iPhone and iPad the base size follows the system text size |
| Touch targets | At least 44 × 44 px (`--tap`), 8 px apart |
| Window classes | Compact below 600 px, medium up to 839 px, wide from 840 px. The navigation sits at the bottom up to 839 px and in the top bar from 840 px; content may use columns from 600 px |
| Content width | 46 rem, wide pages 64 rem |
| App frame | Top bar with the name and the account, opaque up to the edges (browsers take the colour of their own bars from it). Navigation with three to five places, each an icon and a short word, the active one with a pill; at the bottom it floats as a bar of glass. Safe areas on every side |
| Icons | One set (`components/Icons.tsx`): 24 px grid, 2 px stroke, round ends, colour from the text. No Unicode characters as icons |
| Contrast | Text 4.5 : 1, edges of controls and the focus ring 3 : 1, in the light and the dark scheme |
| Motion | An answer to a finger, never needed to understand anything: what is tapped gives way, a check is drawn, fills run to their new value. Everything a gesture does, a button does too. Behind `prefers-reduced-motion` |

### Colour roles

Every colour in the interface is a role. Both apps define the same roles in their `styles/theme.css`, once for the light and once for the dark scheme:

- Surfaces: `--bg`, `--surface`, `--surface-2`, `--border` (hairline), `--border-strong` (edge of fields and buttons, at least 3 : 1)
- Text: `--text`, `--muted`
- Brand: `--accent` (links), `--accent-fill` / `--on-accent-fill` (primary button), `--accent-soft` / `--on-accent-soft`, `--highlight` / `--on-highlight` (the active place, "now")
- Frame: `--chrome`, `--on-chrome`, `--chrome-muted`, `--chrome-brand`, `--chrome-border`, `--chrome-focus`
- Light: `--lit-1` / `--lit-2` / `--on-lit` (what is lit: primary button, chosen chip, a done ring), `--mark-1` / `--mark-2` (lines and fills of instruments; `--mark-2` is today), `--glass-1` / `--glass-2` (the two ends of a pane), `--sun` (the light in the corner of a tile)
- The featured card: `--feature-*` (at most one per view)
- Meaning: `--plus`, `--minus`, `--danger` / `--on-danger`, `--danger-text` / `--danger-bg`, `--warn-*`, `--info-*`, `--ok-*`
- Other: `--focus`, `--shadow`, the radii `--radius-s/m/l`, `--radius-button`, `--radius-field`, `--radius-pill`, and `--font-display`. The corners of the shared panes (`--round-tile`, `--round-group`, `--round-bar`, `--round-sheet`, `--round-option`) have defaults in glass.css; a theme may set its own

`styles/tokens.test.ts` checks the pairs of these roles against the contrast minimum in both schemes, and that the theme defines exactly this set; `styles/glass.test.ts` checks text and marks on the surfaces glass.css makes out of them.

### Components

App frame (`.topbar`, `.brand`, `.appnav`, `.content`), button (`.button` with `.primary`, `.quiet`, `.danger`, `.small`, `.icon`), `.icon-button`, `.link-button`, field (`.field`, `.hint`, `.error`), `.chips` / `.chip`, `.stepper`, `.card` (and `.card.feature`), `.list` / `.row`, `.badge`, `.stats` / `.stat`, `.notice`, `.dialog` (a sheet from the bottom on a phone), `.toast`, `.banner`, tables. From glass.css: `.tiles` / `.tile`, `.fig`, `.sub`, `.bars`, `.field-of-days`, `.group` with `.row`, `.sheet` (`hooks/useSheet.ts`).

### Settings

*Habits*, *Account* and *Administration* are built the same way, in every app of the household:

1. Settings are **rows in groups**: what it is on the left, how it stands now on the right. Nobody has to open something to read a value.
2. A row opens a **sheet** (`hooks/useOpenSheet.ts`, `?open=<name>` in the address), and the sheet holds what belongs to this one thing. The back button closes it.
3. What can be answered with one tap (light or dark, the language) is chosen in place.
4. One primary button per sheet, at its end; nothing is saved while someone is still typing.
5. **Deleting and revoking** is found in the sheet of the thing, never in the list, and names what is lost.
6. What needs a fresh confirmation of who you are asks for it in the same sheet.
7. A row that needs attention says so in words, not only in a colour.
8. On a wide window the groups stand in two columns; in the tab order they stay one list.

## The character of pomale: pebbles

| | |
|---|---|
| Idea | A day is a pebble. Done, it is a whole stone; begun, it fills from below; open, it is a ring. Nothing breaks and nothing has to be caught up |
| Colour world | Moss green on a light, slightly green ground, with soft pale panes. In the dark a light green on dark moss |
| Frame | A light top bar in the colour of the ground, the name in moss green |
| Primary button | Moss green, a capsule |
| Highlight | A pale green field behind today and behind the choice, no frame |
| Shape | Round and soft: radii 10 / 16 / 22 px, buttons are capsules, bars have round ends, no patterns |
| Headings | Instrument Sans in a normal weight and large; on *Today* and *Week* the headline is how things stand |
| Signature | The pebble, one per day, in the colour of its habit and in four slightly different shapes, so that a row looks gathered and not printed. Drawn by `components/days/Pebble.tsx`, decided by `lib/pebbles.ts` |
| App icon | Light, a ring that is nearly closed with a check |

**The shape says what the colour says.** Done is a whole stone with a check, done on a day that was not planned the same with a plus, partly done a ring filled from below, open a ring, a day to come a flat pale stone, a pause a dash, not planned a dot. The colour only says which habit it is, and the name stands next to it.

**The word is the information.** The state of a day is always in the name of its button or its row as well. *Today* writes "Done" next to a finished habit; "Open" is only read out, the ring and the headline show it.

**The views.** *Today* starts with how many are still open and the week as seven pebbles over all habits, today's filling along; then the habits as rows that are done with a tap anywhere on them. A second tap changes nothing, taking back has its own button. *Week* starts with the sum of the quotas below it and one sentence that says what the grid says and no more (`lib/week-figures.ts`); how the week is counted opens below the grid. *History* shows the year of all habits as bars, one bar per week, one habit chosen; below it stand its figures, its days as pebbles, a month calendar with notes and every week as a table. There are no streaks: every week counts on its own.

**Rows never move.** Checking off changes no height: the line under the name keeps its room, the undo button its own.

fahrma is the opposite on purpose: a dark top bar, ink blue and headlight amber, firmer corners and large figures as its signature. The two app icons differ in lightness, not only in hue, so they can be told apart without colour vision.

## Files

```
frontend/src/index.css               the five layers, in order
frontend/src/styles/tokens.css       spacing, type, sizes, motion     shared
frontend/src/styles/base.css         element defaults                 shared
frontend/src/styles/components.css   components                       shared
frontend/src/styles/glass.css        the look: panes, tiles, sheets    shared
frontend/src/styles/utilities.css    helper classes, topmost layer    shared
frontend/src/styles/tokens.test.ts   contrast test of the theme       shared
frontend/src/styles/glass.test.ts    contrast on the panes             shared
frontend/src/lib/appearance.ts       light or dark on this device      shared
frontend/src/components/AppearanceChoice.tsx   its choice            shared
frontend/src/lib/touch.ts            light under the finger, sparks    shared
frontend/src/hooks/useSheet.ts       the sheet that can be pulled down shared
frontend/src/hooks/useOpenSheet.ts   which sheet is open, in the address shared
frontend/src/components/SettingRow.tsx, Options.tsx, CopyField.tsx   settings   shared
frontend/src/assets/fonts/           Instrument Sans and its licence   shared
frontend/src/components/Icons.tsx    the icon set                     shared
frontend/scripts/design-pull.sh      takes the shared files in        shared
frontend/design-language.lock        the version they come from
frontend/src/styles/theme.css        colour roles, radii of pomale
frontend/src/lib/pebbles.ts          which pebble a day gets, and how full it is
frontend/src/components/days/        draws the pebbles and the bars
frontend/src/styles/app.css          what only pomale has: pebbles, today, week, history, sorting
frontend/src/app/icon.svg, badge.svg app icon and notification badge; `node scripts/icons.mjs` writes public/
```

The files marked *shared* are identical in all apps of the household; `theme.css` is the theme of pomale there. They come from the maintainer's design language, a private repository: `frontend/scripts/design-pull.sh` takes a tagged version of it, `frontend/design-language.lock` names that version, and `frontend/scripts/design-pull.sh --check` shows whether the copies still match it. The copies are checked in, so building never needs that repository. If a change to them is needed, make it here and say so in the pull request; the maintainer carries it into the design language and on to the other projects.

Checks: `npm test` (contrast of the theme and of the panes), and in `e2e/tests/design.spec.ts` an automatic WCAG 2.2 AA scan of the main pages in both colour schemes, no sideways scrolling at 320 px, the window title, the position of the navigation and the way from the account page to logging out. `e2e/tests/accessibility.spec.ts` scans dialogs and states after a click, the pages without an account and the English interface; see [Accessibility](accessibility.md). `e2e/tests/look.spec.ts` checks that headline, pebbles and figures match the rows, that no row changes its height, the choice of light or dark, and the sheets.

## Sources

- Apple Human Interface Guidelines: [Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars), [Layout](https://developer.apple.com/design/human-interface-guidelines/layout), [Typography](https://developer.apple.com/design/human-interface-guidelines/typography), [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility), [Color](https://developer.apple.com/design/human-interface-guidelines/color), [Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)
- Material 3 and Android: [Window size classes](https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes), [Navigation bar](https://developer.android.com/develop/ui/compose/components/navigation-bar), [Touch target size](https://support.google.com/accessibility/android/answer/7101858)
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- web.dev: [PWA app design](https://web.dev/learn/pwa/app-design)
- [GOV.UK Design System: Layout](https://design-system.service.gov.uk/styles/layout/), [Nielsen Norman Group: 10 usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/)
