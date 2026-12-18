# Project notes: Inside a plant cell

The full feature list, files, build and check steps, project tokens, science sources and download sizes. The short version is in the [README](../README.md); testing is in [TEST-PLAN.md](../TEST-PLAN.md).

## What learners can do

- **Explore.** Turn the cell (drag, or arrow keys when the model has focus), zoom (scroll, pinch, the + and − buttons, or the + and − keys). Hovering over a part highlights it and shows its name. Clicking or tapping a part opens its info panel. The camera glides to frame the part at about 40% of the view with the cell around it, and the other parts fade back. A click always picks the part in front.
- **Phone bottom sheet.** On phones a picked part's card and each tour stop slide up from the bottom, so the model stays in view. Show more grows the card (and shows the tour choice), Close (or End the tour) puts it away.
- **Numbered parts list.** 10 real buttons in an ordered list. Up and Down arrows move between parts, Enter opens one, and Escape returns to the whole cell. A screen reader announces each part as it's picked.
- **Take the tour.** Two tours with Back and Next. *Parts of the cell* has 10 stops, outside to inside. *Follow a protein* has 6 stops: a marker carries the instructions from the nucleus out through a nuclear pore, then becomes the protein at a ribosome on the rough ER, goes through the ER and the Golgi, and leaves the cell at the membrane.
- **Find-it challenge.** 6 questions. During the challenge parts go by number only ("Part 6") in the list, the answer choices, the hover label, and announcements, and a part's name shows once its question is answered. Screen reader users hear a short description of what each numbered part looks like, the same clue sighted learners get from the model. "Not quite" says why without naming the wrong pick. The question and feedback sit together at the top of the panel, so Check answer never jumps the page. The score counts first tries.
- **Compare with an animal cell.** Fades out the cell wall, chloroplasts, and large central vacuole, marks them in the list, and eases the cell into a rounder shape. The panel says why: with no stiff wall, nothing holds an animal cell in a box. (Paused during the challenge, because the fading would hint at answers.)
- **Listen.** Each part card and each protein-tour stop has a Listen button that reads it aloud with the browser's built-in voice (speechSynthesis). It is off until pressed, turns into "Stop reading" while it reads, and stops when the card changes, the mode changes, or Escape is pressed. It hides itself where the browser has no voice.
- **Class results without a server.** At the end of the challenge a results card asks for the student's name and builds plain text (name, score, parts missed on the first try, date) to copy and paste into the class LMS. The name stays in the open page only: nothing is stored or sent. If the clipboard is blocked, the text is selected for Ctrl+C.
- **Teacher guide.** `teacher-guide.html`: one printed page with learning goals tied to NGSS MS-LS1-2, a 20-minute lesson plan, three common misconceptions, and setup notes.
- **Printable worksheet.** `worksheet.html` (linked under "Sources and notes for teachers"): an unlabeled numbered diagram with a word bank, match the job, plant/animal/both, three short-answer questions, and an answer key on its own page. The key is left out unless the teacher ticks "Include the answer key (teacher copy)" (or opens `worksheet.html?key=1`, which the teacher guide links to). Student copies print on 3 letter pages, teacher copies on 4.
- **Low power mode.** Stops the idle drift, lowers the resolution, and only draws when something changes. It turns itself on (with a note) if the first few seconds run below about 26 frames per second, and the choice is remembered.
- **Flat diagram.** A 2D SVG drawing of the same cell, built from the same layout numbers. It's used automatically when a device has no WebGL, and anyone can switch to it. Add `?view=2d` to the address to open it directly. On phones its numbered markers grow so they stay at least about 30 CSS pixels across.
- **Reduced motion.** With "reduce motion" turned on in the device settings, the camera jumps instead of gliding, fades are instant, and the idle drift is off. The motion tokens drop to 0ms.

## Files

| Path | What it is |
|---|---|
| `index.html` | The page |
| `tokens.css`, `components.css`, `CLAUDE.md` | Copied from [tideline-brand-kit](https://github.com/jettonmeador/tideline-brand-kit). `tokens.css` has a project section added at the end (see below). `components.css` and `CLAUDE.md` are unchanged. |
| `css/app.css` | Page styles, tokens only |
| `src/content.js` | All learner-facing text: parts, tour, questions, sources |
| `src/layout.js` | Positions and sizes of every part. Both views draw from it. |
| `src/view3d.js`, `src/view3d-entry.js` | The three.js model, and the entry for its separate bundle |
| `src/webgl.js` | WebGL check, kept apart so the page decides before downloading three.js |
| `worksheet.html`, `css/worksheet.css`, `src/worksheet.js` | Printable worksheet |
| `teacher-guide.html` | One-page teacher guide (styles in `css/worksheet.css`) |
| `assets/share/plant-cell-share.png` | Share preview image (1200×630), built by `npm run share-image` from the tokens, fonts, wordmark and the 2D diagram |
| `assets/logo/tideline-mark.svg` | The studio mark, copied unchanged from the brand kit, for the footer |
| `fonts/` | Self-hosted Fraunces and Inter (Latin subset, SIL Open Font License) |
| `src/view2d.js` | The SVG diagram |
| `src/app.js` | Modes, list, panel, toggles |
| `dist/app.js`, `dist/view3d.js`, `dist/worksheet.js` | Built bundles, committed so the page runs with no build step. `view3d.js` holds three.js and loads only on devices that can show 3D. |
| `vendor/three/` | three.js r187 (MIT) and the two add-ons used (OrbitControls, BufferGeometryUtils), saved in the project |
| `scripts/` | Brand checks and screenshots |
| `docs/screenshots/` | Chromebook (1366×768), desktop (1920×1080), and phone (iPhone 13) screenshots |

## Build and check

```bash
npm install
npm run build
npm run check
```

`npm run check` runs three checks:

1. `scripts/check-tokens.cjs` makes sure the project's own CSS and JS have no raw hex colors, px values, extra shadows, gradients, or untokened fonts.
2. `scripts/check-a11y.cjs` is the brand kit check. It verifies token contrast pairings and runs axe-core WCAG 2.2 A/AA at 1280px and 390px, plus a phone overflow check, on the 3D page and the 2D fallback.
3. `scripts/check-states.cjs` checks the layout (no chloroplast or mitochondrion in or behind the vacuole), then runs axe in every state a learner reaches (part selected, phone sheet, compare, both tours, challenge feedback, challenge done) at 1366 and 320px, in 3D and 2D. It also checks that challenge names stay hidden until answered (list, answers, hover label), that "Not quite" doesn't name the pick, that Check answer keeps the question and feedback in view, that compare rounds the cell and explains why, and that the protein marker reaches the last stop. Then a keyboard-only run with reduced motion and a 200% zoom overflow check.

`npm run screenshots` regenerates `docs/screenshots/`. `npm run share-image` regenerates the share preview.

All pages carry `<meta name="robots" content="noindex, nofollow">` because this is a sample. Remove it from `index.html`, `worksheet.html` and `teacher-guide.html` when the lesson goes public.

Playwright must be installed with Chromium. Headless Chromium draws WebGL in software, so screenshots and checks run slower than a real Chromebook.

## Project tokens (added to this project's `tokens.css` only, not to the brand kit)

| Token | Value | Use |
|---|---|---|
| `--cell-wall` / `--cell-wall-cut` | `#B8A77A` / `#DCCFAA` | cell wall sides and cut face |
| `--cell-membrane` | `var(--tl-teal)` | membrane (see-through), the one teal part |
| `--cell-cytoplasm` | `#E3EBD6` | cytoplasm jelly and inside lining |
| `--cell-nucleus` / `--cell-nucleus-cut` / `--cell-nucleolus` | `#A66B58` / `#D2A796` / `#7A4A3E` | nucleus |
| `--cell-chloroplast` / `--cell-chloroplast-inner` / `--cell-grana` | `#3E8A3A` / `#8DBF74` / `#1F5A26` | chloroplasts |
| `--cell-mitochondria` / `--cell-mitochondria-inner` | `#B5612C` / `#F1C9A5` | mitochondria |
| `--cell-vacuole` | `#A6C9D4` | vacuole |
| `--cell-ribosome` | `#4A3B35` | ribosomes |
| `--cell-er` | `#C48D98` | endoplasmic reticulum |
| `--cell-golgi` | `var(--tl-gold)` | Golgi apparatus, gold's only big use |
| `--cell-outline` | `var(--tl-stone)` | 2D diagram outlines |
| `--cell-key-light`, `--cell-sky-light`, `--cell-ground-light` | white, white, sand | 3D lights |
| `--app-max-width` | `100rem` | page width (wider than `--container-wide` so the stage has room) |
| `--app-list-width`, `--app-panel-width` | `17rem`, `23rem` | layout columns |
| `--app-stage-min-height`, `--app-stage-max-height`, `--app-stage-offset`, `--app-stage-height-phone` | `28rem`, `52rem`, `12.5rem`, `62svh` | stage sizing (fits a 768px-tall Chromebook) |
| `--app-marker-size`, `--app-swatch-size` | `1.75rem`, `0.75rem` | numbered pins, color keys |
| `--opacity-faded`, `--opacity-faded-key`, `--opacity-dimmed` | `0.12`, `0.35`, `0.25` | faded and dimmed parts (graphics only). Dimmed was 0.4 in milestone 1. |
| `--duration-camera`, `--duration-fade`, `--duration-idle` | `1100ms`, `500ms`, `6s` | camera glide, part fades, idle drift. All are 0 under reduced motion. |
| `--duration-morph`, `--duration-protein` | `1400ms`, `2400ms` | plant box easing into the rounder animal shape; one leg of the protein marker's trip. Both 0 under reduced motion. |
| `--app-sheet-height`, `--app-sheet-height-full` | `48svh`, `82svh` | phone bottom sheet, short and after Show more |
| `--app-protein-size` | `1.125rem` | the protein marker's dot |
| `--z-sheet` | `20` | phone bottom sheet stacking |
| `--ws-diagram-width`, `--ws-line`, `--ws-line-short`, `--ws-box-size` | `34rem`, `14rem`, `8rem`, `1.25rem` | worksheet diagram, write-in lines, check boxes |

`tokens.css` has one more project change: its Google Fonts `@import` now points at `fonts/fonts.css`, the self-hosted copy of the same families.

Contrast pairings for the organelle edges on cytoplasm were added to the check script. All are 3:1 or better as graphics. Organelle colors are never used for text, and every part is also identified by its number and name.

## Science sources

Every part's job, comparison, and plant/animal answer was checked against:

- Clark, Douglas & Choi, *Biology 2e*, OpenStax (2018), [section 4.3 Eukaryotic Cells](https://openstax.org/books/biology-2e/pages/4-3-eukaryotic-cells) and [section 4.4 The Endomembrane System and Proteins](https://openstax.org/books/biology-2e/pages/4-4-the-endomembrane-system-and-proteins)
- Fowler, Roush & Wise, *Concepts of Biology*, OpenStax (2013), [section 3.3 Eukaryotic Cells](https://openstax.org/books/concepts-biology/pages/3-3-eukaryotic-cells)

Key points it confirms: plant cells have a cell wall (mostly cellulose), chloroplasts, and a large central vacuole, and animal cells don't. Plant cells also have mitochondria. Animal cells may have small vacuoles. Rough ER helps make proteins and smooth ER makes lipids. The Golgi sorts, tags, and packages proteins and lipids. When the central vacuole loses water, the plant wilts.

The "Follow a protein" tour follows Biology 2e 4.3 (DNA is copied into mRNA, which leaves through nuclear pores to the ribosomes) and 4.4 (proteins made on the rough ER travel in vesicles to the Golgi's cis face, then leave from the trans face in vesicles that fuse with the membrane and release their contents outside the cell). The animal-cell shape note follows Biology 2e 4.3: the cell wall "gives shape to the cell".

## Download size (milestone 2)

What a browser downloads to show the 3D page, measured from the files (gzip level 9 stands in for a web host's compression; fonts are already compressed).

| | Milestone 1 | Milestone 2 |
|---|---|---|
| Page, CSS, logo, favicon, scripts | 745,701 B raw / 193,922 B gzip | 140,782 B raw / 41,134 B gzip, plus the 3D bundle 632,462 B raw / 162,524 B gzip |
| Fonts | Google Fonts CSS 14,154 B (907 B gzip) + 197,292 B woff2 from fonts.gstatic.com | 788 B CSS + 95,480 B woff2, same host |
| **Total, 3D** | **957,147 B raw, about 392 KB over the wire** | **869,512 B raw, about 300 KB over the wire (24% less)** |
| **Total, no WebGL (2D diagram)** | same as 3D | **237,050 B raw, about 137 KB over the wire (65% less)** |

How: the fonts are self-hosted and cut to the Latin characters and the weights the brand uses (Fraunces at Medium 500 only), and three.js moved to a second bundle that loads only when the device can show 3D. The page and its controls work while that bundle downloads. The 3D bundle is already tree-shaken; most of it is three.js's WebGL renderer and shaders.
