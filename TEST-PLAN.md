# Test plan: Inside a plant cell

What was tested, how, and what still needs a real Chromebook and a real phone before this goes to a class.

## Tested automatically (`npm run check`)

Runs in headless Chromium (Playwright). WebGL is drawn in software (SwiftShader), so speed numbers from these runs mean nothing; only behavior counts.

| Area | How | Pages and sizes |
|---|---|---|
| Brand token rules | `scripts/check-tokens.cjs` scans the project's own CSS and JS for raw hex, px values, extra shadows, gradients and untokened fonts | `css/app.css`, `css/worksheet.css`, `src/*` |
| Contrast | `scripts/check-a11y.cjs` checks every approved token pairing, including the project's organelle colors | tokens |
| WCAG 2.2 A/AA on load | axe-core, plus a phone overflow check | model (3D and `?view=2d`), worksheet, teacher guide, at 1280 and 390px |
| WCAG in every state | `scripts/check-states.cjs` runs axe after each step a learner can reach: part picked, phone sheet, compare, both tours, challenge feedback, challenge done, results card | 3D and 2D, at 1366 and 320px |
| Layout science | No chloroplast or mitochondrion sits in or behind the vacuole | `src/layout.js` |
| Challenge privacy | List, answer choices, hover label and announcements show "Part N" until a part is found; "Not quite" never names the wrong pick | 3D and 2D, 1366 and 320px |
| No page jump | After Check answer, the question and feedback are both on screen | 1366 and 320px |
| Animal mode | The cell changes shape (the nucleus marker moves) and the panel explains why | 3D and 2D |
| Follow a protein | The marker reaches the last stop | 3D and 2D |
| Listen | Off until pressed, reads the card, "Stop reading" stops it. Checked with a stand-in voice, because headless Chromium has no speech | 3D and 2D, 1366 and 320px |
| Results card | Needs a name (error with `aria-invalid`), builds the plain text with name, score and missed parts, stores nothing | 3D and 2D, 1366 and 320px |
| Worksheet answer key | Left out of the printout by default; the teacher checkbox and the teacher guide's `?key=1` link add it | worksheet, print media |
| Keyboard only, reduced motion | Tab to the list, arrows and Enter open a part, Escape returns; motion tokens are 0ms | 1366px |
| 200% zoom | 640px-wide viewport, no horizontal scroll | 640px |
| Script errors | No page errors in any run | all runs |

## Tested by looking

`npm run screenshots` saves every state at Chromebook (1366×768), desktop (1920×1080) and phone (iPhone 13) sizes to `docs/screenshots/`. I looked at each set after every milestone, and at the worksheet and teacher guide printed to PDF (worksheet: student copy without the key, teacher copy with the key on its own last page; teacher guide: 1 page). The share image was checked at 1200×630.

A reviewer who had not seen the work used the page as a grade 7 student and as a life science teacher, and checked every science claim against the OpenStax sources. What changed because of it:

- The answer key no longer prints with the student copy; a teacher turns it on.
- The challenge no longer fades the other parts, because the hints talk about color and shape.
- The animal cell is now a true oval in 3D and 2D (the 3D wall had folded into a box at the corners).
- Science wording: cellulose explained, Golgi also makes cell-wall material, "electron microscope", lipids explained, vesicles named on the protein tour, the ER sits right against the nucleus, and the animal notes say lysosomes and centrioles aren't shown.
- The 2D diagram gets its own "Pick a part" text, and on wide screens the panel stays in view while you pick from the list.
- The model note says a real central vacuole fills most of the cell.

## Still needs a real Chromebook

- [ ] **Speed.** Open the model on a school Chromebook (ideally a low-end one, 4 GB RAM). Turn the cell and pick parts for a minute. Does it feel smooth? Does Low power mode turn on by itself, and is the note clear?
- [ ] **Low power mode** feels smooth with the drift off.
- [ ] **Listen** with the ChromeOS voice: does it start, read the whole card, and stop on Stop reading and Escape? Try with ChromeVox on too.
- [ ] **ChromeVox** run: parts list, tour, challenge (does each "Part N" description make sense?), and the results card.
- [ ] **Copy results** with the real clipboard, then paste into the school's LMS (Google Classroom, Canvas, Schoology). Check that the line breaks survive.
- [ ] **Printing** the worksheet and teacher guide from Chrome on ChromeOS to the school printer.
- [ ] **Network filter.** Load the model on the school network; some filters block `.js` files or WebGL. The flat diagram should appear if 3D can't.

## Still needs a real phone

- [ ] **iPhone (Safari) and Android (Chrome):** pinch zoom, one-finger turn, tap to pick. Taps shouldn't turn the cell by accident.
- [ ] **Bottom sheet:** opens on a picked part, Show more and Close work, nothing is hidden behind it, and it doesn't fight the browser's own toolbar.
- [ ] **Listen** with the phone's voice, including with the ringer switch off on iPhone.
- [ ] **VoiceOver and TalkBack:** the parts list, the tour, and the challenge.
- [ ] **Copy results** on a phone, then paste into the LMS app.
- [ ] **Battery and heat** after 10 minutes with the model open.
- [ ] **Share preview:** paste the live link into a message or the LMS and check the image and title.

## Known limits

- The live link was not opened from the test environment (the host is blocked there), so the deployed site and its share preview have not been checked online.
- The NGSS standard in the teacher guide was written from the published performance expectation from memory; nextgenscience.org could not be reached to re-check the wording.
