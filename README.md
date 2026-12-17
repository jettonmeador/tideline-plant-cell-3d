# tideline-plant-cell-3d

**Inside a plant cell**: an explorable 3D model for grade 7 life science (sample, Tideline Learning Studio). Milestone 1 of 3.

Open `index.html` in a browser. It works straight from the folder (double-click) or from any static web host. No internet is needed except for the brand fonts, which fall back to system fonts if they're blocked.

![Desktop view](docs/screenshots/desktop-1-overview.png)

## What learners can do

- **Explore.** Turn the cell (drag, or arrow keys when the model has focus), zoom (scroll, pinch, the + and − buttons, or the + and − keys). Hovering over a part highlights it and shows its name. Clicking or tapping a part opens its info panel, and the camera glides to it while the other parts fade back.
- **Numbered parts list.** 10 real buttons in an ordered list. Up and Down arrows move between parts, Enter opens one, and Escape returns to the whole cell. A screen reader announces each part as it's picked.
- **Take the tour.** 10 stops with Back and Next, ordered outside to inside, then following a protein (nucleus → ribosomes → ER → Golgi), then energy and water.
- **Find-it challenge.** 6 questions. Answer by picking the part in the model, in the parts list, or with the radio buttons. Feedback says "Correct" or "Not quite" with an icon, words, and a reason. The score counts first tries.
- **Compare with an animal cell.** Fades out the cell wall, chloroplasts, and large central vacuole, the parts animal cells don't have, and marks them in the list.
- **Low power mode.** Stops the idle drift, lowers the resolution, and only draws when something changes. It turns itself on (with a note) if the first few seconds run below about 26 frames per second, and the choice is remembered.
- **Flat diagram.** A 2D SVG drawing of the same cell, built from the same layout numbers. It's used automatically when a device has no WebGL, and anyone can switch to it. Add `?view=2d` to the address to open it directly.
- **Reduced motion.** With "reduce motion" turned on in the device settings, the camera jumps instead of gliding, fades are instant, and the idle drift is off. The motion tokens drop to 0ms.

## Files

| Path | What it is |
|---|---|
| `index.html` | The page |
| `tokens.css`, `components.css`, `CLAUDE.md` | Copied from [tideline-brand-kit](https://github.com/jettonmeador/tideline-brand-kit). `tokens.css` has a project section added at the end (see below). `components.css` and `CLAUDE.md` are unchanged. |
| `css/app.css` | Page styles, tokens only |
| `src/content.js` | All learner-facing text: parts, tour, questions, sources |
| `src/layout.js` | Positions and sizes of every part. Both views draw from it. |
| `src/view3d.js` | The three.js model |
| `src/view2d.js` | The SVG diagram |
| `src/app.js` | Modes, list, panel, toggles |
| `dist/app.js` | Built bundle (three.js included). Committed so the page runs with no build step. |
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
3. `scripts/check-states.cjs` runs axe in every state a learner reaches (part selected, compare, tour, challenge feedback, challenge done) at 1366, 390, and 320px, in 3D and 2D. It also does a keyboard-only run with reduced motion and a 200% zoom overflow check.

`npm run screenshots` regenerates `docs/screenshots/`.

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
| `--opacity-faded`, `--opacity-faded-key`, `--opacity-dimmed` | `0.12`, `0.35`, `0.4` | faded and dimmed parts (graphics only) |
| `--duration-camera`, `--duration-fade`, `--duration-idle` | `1100ms`, `500ms`, `6s` | camera glide, part fades, idle drift. All are 0 under reduced motion. |

Contrast pairings for the organelle edges on cytoplasm were added to the check script. All are 3:1 or better as graphics. Organelle colors are never used for text, and every part is also identified by its number and name.

## Science sources

Every part's job, comparison, and plant/animal answer was checked against:

- Clark, Douglas & Choi, *Biology 2e*, OpenStax (2018), [section 4.3 Eukaryotic Cells](https://openstax.org/books/biology-2e/pages/4-3-eukaryotic-cells) and [section 4.4 The Endomembrane System and Proteins](https://openstax.org/books/biology-2e/pages/4-4-the-endomembrane-system-and-proteins)
- Fowler, Roush & Wise, *Concepts of Biology*, OpenStax (2013), [section 3.3 Eukaryotic Cells](https://openstax.org/books/concepts-biology/pages/3-3-eukaryotic-cells)

Key points it confirms: plant cells have a cell wall (mostly cellulose), chloroplasts, and a large central vacuole, and animal cells don't. Plant cells also have mitochondria. Animal cells may have small vacuoles. Rough ER helps make proteins and smooth ER makes lipids. The Golgi sorts, tags, and packages proteins and lipids. When the central vacuole loses water, the plant wilts.
