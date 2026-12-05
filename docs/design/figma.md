# figma design

approved visual source of truth for `mani`.

## figma file

- file: [mani on Figma](https://www.figma.com/design/OS1IOQHPdH6Bfwg4cLqbcy/mani)
- `fileKey`: `OS1IOQHPdH6Bfwg4cLqbcy`
- approved page: `01 Definitive UI` (`55:2`)
- aesthetic: **Villa Farnesina** (classical Italian Renaissance travertine architecture, Tiepolo sunlit-clouds ceiling fresco lunette, handmade cotton vellum ledger) paired with **Palazzo Uffizi** obsidian/brushed-gold/crimson controls.

### approved frames (`01 Definitive UI`)

| frame | node id | viewport / size | notes |
| --- | --- | --- | --- |
| `00 — Foundations` | `59:11` | `680 × 981` | 9 color variables, 3 textures, 8 text styles, minimal buttons & controls |
| `01 — Main View (Desktop)` | `56:4` | `1280 × 935` | centered `840px` marble pavilion, `48px` Ionic fluted columns, dentil cornices |
| `02 — Main View (Mobile)` | `61:2` | `390 × 865` | full-bleed `390px` header + clean full-width vellum ledger (no side columns) |
| `03 — Edit Subscription (Desktop, in-frame)` | `71:2` | `1280 × 882` | form replaces the ledger between the Ionic pilasters; padding `24px 36px 28px`, gap `18px` |
| `04 — Edit Subscription (Mobile, in-frame)` | `71:900` | `390 × 819` | form directly below the second cornice; padding `20px 18px 26px`, gap `16px` |
| `05 — Settings (Desktop, in-frame)` | `71:466` | `1280 × 824` | same in-frame panel; people rows `40px`, dashed `+ Add person`, `NTFY TOPIC` |
| `06 — Settings (Mobile, in-frame)` | `71:1197` | `390 × 679` | same in-frame panel on mobile |

- the pilasters are the exact Ionic capital (`48×44`), shaft with 5 flutes, and attic base (`48×40`) from `56:339`; geometry is in `.cache/figma-definitive/pilaster-spec.json`.
- add/edit and settings are not popups: no backdrop, no bottom sheet. the lunette header, cornices and pilasters stay visible. the form keeps `role="dialog"`; `Escape`, `×`, `Cancel` and the `MANI` plaque return to the ledger.

reference screenshots are cached in `.cache/figma-definitive/` as `00-foundations`, `01-main-desktop` (`1280 × 935`), `02-main-mobile` (`390 × 865`), `03-edit-subscription` (`1280 × 882`), `04-edit-mobile` (`390 × 819`), `05-settings-desktop` (`1280 × 824`), `06-settings-mobile` (`390 × 679`). `bun run visual` writes live screenshots with the same names to `.cache/playwright-live/` and asserts matching widths; in-frame heights may differ by up to `12px`.

- `00 — Foundations` is a token reference only. it is not a screen and has no live counterpart.
- the mock main frames draw progress-bar fills at fixed mock widths. the live bar fill follows the real cycle progress.

## tokens

figma variable collection: `mani` (9 colors, WEB syntax `var(--color-*)`).

| token | hex | css variable | role |
| --- | --- | --- | --- |
| `stone` | `#E4DAC6` | `--color-stone` | travertine backdrop, muted/paused rows, inactive pills, surface buttons |
| `vellum` | `#F8F4EA` | `--color-vellum` | main ledger, cards, modal/sheet surface, inputs |
| `obsidian` | `#1C1610` | `--color-obsidian` | primary text, dark header buttons, brand plaque, modal backdrop |
| `umber` | `#6B5D47` | `--color-umber` | secondary text, labels, muted borders (`35–45%` opacity) |
| `ivory` | `#FAF5E8` | `--color-ivory` | text on fresco, dark buttons, active crimson pills |
| `gold` | `#B0893E` | `--color-gold` | architectural trim, lunette arch rim, urgent card border, focus border |
| `gold-light` | `#E8D29B` | `--color-gold-light` | labels on fresco/dark buttons, dark button border, primary button highlight |
| `crimson` | `#7D2E20` | `--color-crimson` | active filter/person pills, urgent renewal bar & date, active toggle, delete |
| `fresco` | `#3F6282` | `--color-fresco` | standard cycle progress bar, person accent dot |

### self-hosted textures & imagery

stored in `public/assets/` (zero external network requests):

- `/assets/fresco.webp` — Tiepolo sunlit-clouds & cerulean-sky ceiling fresco for the arched header lunette (with bottom-to-top umber scrim for contrast).
- `/assets/texture-travertine.webp` — seamless honed Roman travertine limestone (`multiply` over `--color-stone`).
- `/assets/texture-vellum.webp` — seamless handmade cream cotton vellum paper (`multiply` over `--color-vellum`).

## typography

two Google/self-hosted classical families: **Cinzel** (Roman capitals, figures, UI labels) and **Cormorant Garamond** (subscription titles, dates, metadata).

| figma text style | font | size | tracking / case | usage |
| --- | --- | --- | --- | --- |
| `Display / Total` | Cinzel Bold | `36px` (`30px` mobile) | `+0.5px` | monthly total |
| `Display / Subtotal` | Cinzel Regular | `24px` (`20px` mobile) | `+0.4px` | yearly total |
| `Heading / Brand` | Cinzel Bold | `17px` (`15px` mobile) | `+2.2px` UPPER | `MANI` wordmark, modal titles |
| `Heading / Amount` | Cinzel Bold | `15px` | `0` | subscription amounts, numeric inputs |
| `UI / Label` | Cinzel Bold | `10px` | `+1.4px` UPPER | buttons, filter pills, field labels, `MONTHLY` / `YEARLY`, `PAUSED` |
| `Body / Title` | Cormorant Garamond Bold | `20px` (`19px` mobile) | `0` | subscription names |
| `Body / Meta` | Cormorant Garamond Medium | `14px` (`16px` inputs) | `0` | renewal dates, form inputs |
| `Body / Italic` | Cormorant Garamond Italic | `14px` | `0` | cadence, assigned people, `synced`, placeholders |

## sizing & component rules

- **strict uniform heights**:
  - inputs, selects, and inline person rows: `40px`
  - modal / form action buttons (`SAVE`, `CANCEL`, `DELETE`, `SEND TEST`): `36px`
  - header buttons (`SETTINGS`, `+ ADD`, `MANI` plaque) and modal close (`×`): `32px`
  - filter and person selection pills: `30px`
- **button variants**:
  - `Primary`: brushed antique gold-leaf linear gradient (`#E8D29B → #B0893E → #866424 → #C9A860`), `--color-obsidian` text.
  - `Secondary` (on fresco): `--color-obsidian` at `80%`, `1px` `--color-gold-light` border, `--color-gold-light` text.
  - `Surface` (on vellum): `--color-stone` + travertine texture, `1px` `--color-umber` (`45%`), `--color-obsidian` text.
  - `Danger`: `--color-crimson` at `8%` fill, `1px` `--color-crimson` border, `--color-crimson` text.
- **uniform progress bar tracks**: every active subscription row uses a fixed-width right-aligned renewal date column (`128px` desktop, `104px` mobile) so every progress track has the exact same width and aligns on one vertical axis.
- **desktop vs mobile architecture**:
  - desktop (`>= 768px`): centered `840px` pavilion on travertine backdrop, `48px` carved Ionic marble pilasters flanking the ledger, beveled dentil cornices.
  - mobile (`< 768px`): full-bleed `390px` header lunette (`184px` tall, `64px` top arch radius, icon-only `⚙` + `+ ADD`), compact `20px` dentil cornices, and clean full-width vellum ledger without side columns.
- **settings simplicity**: inline-editable `40px` person rows (color dot + editable name + `×`), single dashed `40px` `+ Add person` input, single `NTFY TOPIC` label above the `40px` URL input, `SEND TEST` + `SAVE` in the footer.
- **zero filler or helper text**: no explanatory subtitles, hints, or decorative copy anywhere in the UI.
