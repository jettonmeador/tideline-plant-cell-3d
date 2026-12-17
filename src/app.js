// Page logic: parts list, modes (explore, tour, find-it challenge), toggles,
// and the link between the list, the panel and whichever view is showing.
import { PARTS, PART_BY_ID, TOUR, QUESTIONS, SOURCES } from "./content.js";
import { createView3D, webglAvailable } from "./view3d.js";
import { createView2D } from "./view2d.js";
import { prefersReducedMotion } from "./tokens.js";

const $ = (s, root = document) => root.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const icon = (id) => `<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;

const stage = $("#stage");
const panel = $("#panel");
const list = $("#parts-list");
const statusEl = $("#status");
const notice = $("#notice");
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

const state = {
  mode: "explore",
  selected: null,
  hover: null,
  compare: false,
  lowPower: store.get("tl-cell-lowpower") === "1",
  flat: false,
  tour: 0,
  tourDone: false,
  quiz: null,
};

// ---------- Announcements (screen readers) ------------------------------------
let announceTimer;
function announce(text) {
  clearTimeout(announceTimer);
  statusEl.textContent = "";
  announceTimer = setTimeout(() => (statusEl.textContent = text), 60);
}

// ---------- Views --------------------------------------------------------------
const handlers = {
  onHover: (id) => setHover(id, "model"),
  onPick: (id, source) => pick(id, source),
  onSlow: () => {
    if (state.lowPower) return;
    setLowPower(true);
    showNotice("Low power mode is on because this device seems to be working hard. You can turn it off with the Low power mode switch.", "tip", { overlay: true });
    announce("Low power mode is now on, because this computer seems to be working hard.");
  },
};
let view3d = null, view2d = null, view = null;
const can3d = webglAvailable() && !/[?&]view=2d\b/.test(location.search);
if (can3d) {
  try { view3d = createView3D(stage, handlers); } catch (err) { console.warn(err); view3d = null; }
}
if (!view3d) {
  state.flat = true;
  const t = $("#toggle-flat");
  t.checked = true;
  t.disabled = true;
  t.closest("label").classList.add("is-disabled");
  $("#toggle-lowpower").closest("label").hidden = true;
  showNotice("Your device can't show the 3D model, so here is a flat diagram of the same cell. Everything else works the same way.", "note");
}
function useView() {
  const want = state.flat || !view3d ? "2d" : "3d";
  if (want === "2d" && !view2d) view2d = createView2D(stage, handlers);
  view = want === "2d" ? view2d : view3d;
  view3d?.setActive(want === "3d");
  view2d?.setActive(want === "2d");
  stage.classList.toggle("is-flat", want === "2d");
  $("#stage-hint").hidden = want === "2d";
  $("#stage-tools").hidden = want === "2d";
  view.setCompare(state.compare);
  view.setLowPower(state.lowPower);
  view.setMotion(!prefersReducedMotion());
  view.setHover(state.hover);
  view.setSelected(state.selected, { focus: false });
}

// A note about the model. Over the 3D model it floats with a close button;
// for the flat diagram fallback it sits above the diagram and stays.
function showNotice(text, kind, { overlay = false } = {}) {
  notice.className = `stage-notice tl-callout tl-callout--${kind}`;
  notice.innerHTML = `${icon(kind === "tip" ? "bulb" : "info")}<p class="tl-callout__title">${esc(text)}</p>` +
    (overlay ? `<button type="button" class="stage-notice__close" aria-label="Close this note">${icon("x")}</button>` : "");
  if (overlay) stage.append(notice); else stage.before(notice);
  notice.hidden = false;
  notice.querySelector(".stage-notice__close")?.addEventListener("click", () => {
    notice.hidden = true;
    $("#toggle-lowpower").focus();
  });
}

// ---------- Parts list ------------------------------------------------------------
list.innerHTML = PARTS.map((p) => `
  <li class="parts__item">
    <button type="button" class="part-btn" data-part="${p.id}" aria-pressed="false">
      <span class="part-btn__num" aria-hidden="true">${p.number}</span>
      <span class="part-btn__swatch part-btn__swatch--${p.id}" aria-hidden="true"></span>
      <span class="part-btn__name"><span class="tl-visually-hidden">${p.number}. </span>${esc(p.name)}</span>
      ${p.animal ? "" : `<span class="parts__tag">Plants only</span>`}
    </button>
  </li>`).join("");
const partButtons = [...list.querySelectorAll(".part-btn")];
for (const b of partButtons) {
  const id = b.dataset.part;
  b.addEventListener("click", () => pick(id, "list"));
  b.addEventListener("mouseenter", () => setHover(id, "list"));
  b.addEventListener("mouseleave", () => setHover(null, "list"));
  b.addEventListener("focus", () => setHover(id, "list"));
  b.addEventListener("blur", () => setHover(null, "list"));
}
// Arrow keys move between parts in the list.
list.addEventListener("keydown", (e) => {
  const i = partButtons.indexOf(document.activeElement);
  if (i < 0) return;
  let j = null;
  if (e.key === "ArrowDown") j = (i + 1) % partButtons.length;
  else if (e.key === "ArrowUp") j = (i - 1 + partButtons.length) % partButtons.length;
  else if (e.key === "Home") j = 0;
  else if (e.key === "End") j = partButtons.length - 1;
  if (j === null) return;
  e.preventDefault();
  partButtons[j].focus();
});

function syncList() {
  const answering = state.mode === "challenge";
  for (const b of partButtons) {
    const id = b.dataset.part;
    b.setAttribute("aria-pressed", String(state.selected === id));
    b.classList.toggle("is-hover", state.hover === id);
    b.classList.toggle("is-faded", state.compare && !PART_BY_ID[id].animal);
    b.classList.toggle("is-answering", answering);
  }
}

function setHover(id, source) {
  if (state.hover === id) return;
  state.hover = id;
  view.setHover(id);
  syncList();
}

// ---------- Picking a part (from the model or the list) -------------------------------
function pick(id, source) {
  if (state.mode === "challenge") return pickAnswer(id, source);
  if (state.mode === "tour") {
    const i = TOUR.findIndex((s) => s.id === id);
    state.tourDone = false;
    return goTour(i, source);
  }
  select(id, source);
}

function select(id, source) {
  const same = state.selected === id && source !== "tour";
  state.selected = id;
  view.setSelected(id, { focus: !same || source === "list" });
  syncList();
  renderPanel();
  if (id) {
    const p = PART_BY_ID[id];
    announce(`${p.number}. ${p.name}. ${p.animal ? "Animal cells have this too." : "Plant cells only."} Details are in the panel.`);
    if (source === "list") revealStage();
  }
}

// On narrow screens the list is below the model; bring the model and panel into view.
function revealStage() {
  if (window.matchMedia("(min-width: 64rem)").matches) return;
  stage.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

// ---------- Panel ---------------------------------------------------------------------
function animalLine(p) {
  return p.animal
    ? `<p class="animal-line animal-line--yes">${icon("check")}<span><strong>In animal cells too.</strong> ${esc(p.animalNote.replace(/ too\.$/, "."))}</span></p>`
    : `<p class="animal-line animal-line--no">${icon("x")}<span><strong>Plant cells only.</strong> ${esc(p.animalNote)}</span></p>`;
}
function partBody(p) {
  return `
    ${animalLine(p)}
    <p class="panel__job">${esc(p.job)}</p>
    <div class="tl-callout tl-callout--tip panel__like">
      ${icon("bulb")}
      <p class="tl-callout__title">Think of it like</p>
      <p class="tl-callout__body">${esc(p.like)}</p>
    </div>
    <p class="panel__more">${esc(p.more)}</p>`;
}

function renderPanel() {
  if (state.mode === "tour") return renderTour();
  if (state.mode === "challenge") return renderQuiz();
  const p = state.selected && PART_BY_ID[state.selected];
  if (!p) {
    panel.innerHTML = `
      <p class="panel__eyebrow">Explore</p>
      <h2 class="panel__title" id="panel-title">Pick a part</h2>
      <p class="panel__job">Drag the model to turn it, and scroll or pinch to zoom. Then pick any part, in the model or in the numbered list, to see what it does.</p>
      <div class="tl-callout tl-callout--key">
        ${icon("key")}
        <p class="tl-callout__title">Plant or animal?</p>
        <p class="tl-callout__body">Plant cells have three parts that animal cells don't: a cell wall, chloroplasts, and a large central vacuole. Turn on <strong>Compare with an animal cell</strong> to see the difference.</p>
      </div>
      <div class="tl-btn-group panel__actions">
        <button type="button" class="tl-btn tl-btn--primary" data-act="start-tour">Take the tour${icon("right")}</button>
      </div>`;
    return;
  }
  const i = PARTS.findIndex((x) => x.id === p.id);
  const prev = PARTS[(i - 1 + PARTS.length) % PARTS.length], next = PARTS[(i + 1) % PARTS.length];
  panel.innerHTML = `
    <p class="panel__eyebrow">Part ${p.number} of ${PARTS.length}</p>
    <h2 class="panel__title" id="panel-title"><span class="panel__num" aria-hidden="true">${p.number}</span>${esc(p.name)}</h2>
    ${partBody(p)}
    <div class="panel__nav">
      <button type="button" class="tl-btn tl-btn--secondary tl-btn--sm" data-act="part" data-part="${prev.id}">${icon("left")}Previous part</button>
      <button type="button" class="tl-btn tl-btn--secondary tl-btn--sm" data-act="part" data-part="${next.id}">Next part${icon("right")}</button>
    </div>
    <button type="button" class="tl-btn tl-btn--text panel__close" data-act="clear">Show the whole cell</button>`;
}

// ---------- Tour ------------------------------------------------------------------------
function goTour(i, source = "tour") {
  state.tour = Math.max(0, Math.min(TOUR.length - 1, i));
  state.tourDone = false;
  state.selected = TOUR[state.tour].id;
  view.setSelected(state.selected, { focus: true });
  syncList();
  renderPanel();
  const p = PART_BY_ID[state.selected];
  announce(`Tour stop ${state.tour + 1} of ${TOUR.length}: ${p.name}.`);
  if (source === "list") revealStage();
}
function renderTour() {
  if (state.tourDone) {
    panel.innerHTML = `
      <p class="panel__eyebrow">Tour complete</p>
      <h2 class="panel__title" id="panel-title">That's the whole cell</h2>
      <p class="panel__job">You visited all 10 parts. Want to see how much you remember? Try the find-it challenge.</p>
      <div class="tl-btn-group panel__actions">
        <button type="button" class="tl-btn tl-btn--primary" data-act="start-challenge">Start the challenge${icon("right")}</button>
        <button type="button" class="tl-btn tl-btn--secondary" data-act="restart-tour">Take the tour again</button>
      </div>`;
    return;
  }
  const step = TOUR[state.tour], p = PART_BY_ID[step.id];
  const last = state.tour === TOUR.length - 1;
  panel.innerHTML = `
    <p class="panel__eyebrow">Tour stop ${state.tour + 1} of ${TOUR.length}</p>
    <div class="tour-progress" aria-hidden="true">${TOUR.map((_, k) => `<span class="${k <= state.tour ? "is-done" : ""}"></span>`).join("")}</div>
    <h2 class="panel__title" id="panel-title"><span class="panel__num" aria-hidden="true">${p.number}</span>${esc(p.name)}</h2>
    <p class="panel__lead">${esc(step.lead)}</p>
    ${partBody(p)}
    <div class="panel__nav">
      <button type="button" class="tl-btn tl-btn--secondary" data-act="tour-back" ${state.tour === 0 ? "disabled" : ""}>${icon("left")}Back</button>
      <button type="button" class="tl-btn tl-btn--primary" data-act="tour-next">${last ? "Finish the tour" : "Next"}${icon("right")}</button>
    </div>`;
}

// ---------- Find-it challenge ---------------------------------------------------------------
function newQuiz() {
  return { i: 0, picked: null, checked: false, correct: false, firstTry: true, score: 0, done: false };
}
function pickAnswer(id, source) {
  const q = state.quiz;
  if (!q || q.done || (q.checked && q.correct)) {
    // after a correct answer, picking parts just shows them
    if (q && q.checked && q.correct) { state.selected = id; view.setSelected(id, { focus: false }); syncList(); }
    return;
  }
  if (q.checked) { q.checked = false; }
  q.picked = id;
  state.selected = id;
  view.setSelected(id, { focus: false });
  syncList();
  renderQuiz();
  const input = panel.querySelector(`input[value="${id}"]`);
  if (source === "list" || source === "model") {
    announce(`You picked ${PART_BY_ID[id].name}. Choose Check answer when you're ready.`);
  }
  if (source === "radio") input?.focus();
}
function renderQuiz() {
  const q = state.quiz;
  if (q.done) {
    panel.innerHTML = `
      <p class="panel__eyebrow">Challenge complete</p>
      <h2 class="panel__title" id="panel-title">You found ${q.score} of ${QUESTIONS.length} on the first try</h2>
      <p class="panel__job">${q.score === QUESTIONS.length ? "Every one on the first try. You know your way around a plant cell." : q.score >= 4 ? "Nice work. Try again to get every one on the first try." : "Take the tour to review the parts, then try again. Each try helps it stick."}</p>
      <div class="tl-btn-group panel__actions">
        <button type="button" class="tl-btn tl-btn--primary" data-act="start-challenge">Try the challenge again</button>
        <button type="button" class="tl-btn tl-btn--secondary" data-act="start-tour">Take the tour</button>
      </div>`;
    return;
  }
  const item = QUESTIONS[q.i];
  const picked = q.picked && PART_BY_ID[q.picked];
  let feedback = "";
  if (q.checked) {
    feedback = q.correct
      ? `<p class="tl-quiz__feedback" id="quiz-feedback"><strong>${icon("check")}Correct.</strong> ${esc(item.why)}</p>`
      : `<p class="tl-quiz__feedback tl-quiz__feedback--incorrect" id="quiz-feedback"><strong>${icon("x")}Not quite.</strong> You picked the ${esc(picked.name.toLowerCase().replace("(er)", "(ER)"))}: ${esc(picked.short)}. ${esc(item.hint)}</p>`;
  }
  panel.innerHTML = `
    <p class="panel__eyebrow">Question ${q.i + 1} of ${QUESTIONS.length}</p>
    <form class="quiz" data-quiz novalidate>
      <fieldset class="tl-quiz">
        <legend class="tl-quiz__question" id="panel-title">${esc(item.prompt)}</legend>
        <p class="quiz__how">Pick it in the model, or choose it here.</p>
        <div class="quiz__options">
          ${PARTS.map((p) => {
            const isPicked = q.picked === p.id;
            const cls = q.checked && isPicked ? (q.correct ? "is-correct" : "is-incorrect") : "";
            const status = cls ? `<span class="tl-quiz__status">${icon(q.correct ? "check" : "x")}${q.correct ? "Correct" : "Not quite"}</span>` : "";
            return `<label class="tl-quiz__option quiz__option ${cls}"><input type="radio" name="answer" value="${p.id}" ${isPicked ? "checked" : ""} ${q.checked && q.correct ? "disabled" : ""}><span class="tl-quiz__letter">${p.number}</span><span class="tl-quiz__text">${esc(p.name)}</span>${status}</label>`;
          }).join("")}
        </div>
      </fieldset>
      <div aria-live="polite">${feedback}</div>
      <div class="panel__nav">
        ${q.checked && q.correct
          ? `<button type="button" class="tl-btn tl-btn--primary" data-act="quiz-next">${q.i === QUESTIONS.length - 1 ? "See your score" : "Next question"}${icon("right")}</button>`
          : `<button type="submit" class="tl-btn tl-btn--primary">Check answer</button>
             ${q.checked ? `<button type="button" class="tl-btn tl-btn--secondary" data-act="quiz-next">${q.i === QUESTIONS.length - 1 ? "See your score" : "Skip to the next question"}</button>` : ""}`}
      </div>
    </form>`;
  const form = panel.querySelector("form");
  form.addEventListener("change", (e) => { if (e.target.name === "answer") pickAnswer(e.target.value, "radio"); });
  form.addEventListener("submit", (e) => { e.preventDefault(); checkAnswer(); });
}
function checkAnswer() {
  const q = state.quiz;
  if (!q.picked) {
    const fb = document.createElement("p");
    fb.className = "tl-quiz__feedback tl-quiz__feedback--incorrect";
    fb.innerHTML = `<strong>${icon("x")}Pick a part first.</strong> Choose one in the model or in the list.`;
    panel.querySelector("[aria-live]").replaceChildren(fb);
    return;
  }
  const item = QUESTIONS[q.i];
  q.checked = true;
  q.correct = q.picked === item.answer;
  if (q.correct && q.firstTry) q.score++;
  if (!q.correct) q.firstTry = false;
  if (q.correct) view.setSelected(item.answer, { focus: true });
  renderQuiz();
  panel.querySelector(q.correct ? "[data-act='quiz-next']" : "input:checked")?.focus();
}
function nextQuestion() {
  const q = state.quiz;
  if (q.i >= QUESTIONS.length - 1) { q.done = true; announce(`Challenge complete. You found ${q.score} of ${QUESTIONS.length} on the first try.`); }
  else Object.assign(q, { i: q.i + 1, picked: null, checked: false, correct: false, firstTry: true });
  state.selected = null;
  view.setSelected(null, { focus: true });
  syncList();
  renderQuiz();
  panel.querySelector(".panel__title, legend, h2")?.setAttribute("tabindex", "-1");
  panel.querySelector(".panel__title, legend")?.focus();
}

// ---------- Modes ---------------------------------------------------------------------------
const modeButtons = [...document.querySelectorAll(".modes__btn")];
function setMode(mode, { focusPanel = false } = {}) {
  state.mode = mode;
  for (const b of modeButtons) {
    const on = b.dataset.mode === mode;
    b.setAttribute("aria-pressed", String(on));
    b.classList.toggle("tl-btn--primary", on);
    b.classList.toggle("tl-btn--secondary", !on);
  }
  document.body.dataset.mode = mode;
  if (mode === "tour") {
    goTour(0);
  } else if (mode === "challenge") {
    state.quiz = newQuiz();
    state.selected = null;
    view.setSelected(null, { focus: true });
    syncList();
    renderPanel();
    announce(`Find-it challenge. Question 1 of ${QUESTIONS.length}: ${QUESTIONS[0].prompt}`);
  } else {
    state.selected = null;
    view.setSelected(null, { focus: true });
    syncList();
    renderPanel();
  }
  if (focusPanel) {
    const h = panel.querySelector("#panel-title");
    h?.setAttribute("tabindex", "-1");
    h?.focus({ preventScroll: true });
  }
}
modeButtons.forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));

panel.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const act = b.dataset.act;
  if (act === "part") { select(b.dataset.part, "panel"); focusSame(act, b); }
  else if (act === "clear") { select(null, "panel"); panel.querySelector("#panel-title")?.setAttribute("tabindex", "-1"); panel.querySelector("#panel-title")?.focus(); }
  else if (act === "start-tour") setMode("tour", { focusPanel: true });
  else if (act === "restart-tour") setMode("tour", { focusPanel: true });
  else if (act === "start-challenge") setMode("challenge", { focusPanel: true });
  else if (act === "tour-next") {
    if (state.tour === TOUR.length - 1) {
      state.tourDone = true;
      state.selected = null;
      view.setSelected(null, { focus: true });
      syncList();
      renderPanel();
      announce("Tour complete.");
      panel.querySelector("[data-act='start-challenge']")?.focus();
    } else { goTour(state.tour + 1); panel.querySelector("[data-act='tour-next']")?.focus(); }
  } else if (act === "tour-back") { goTour(state.tour - 1); (panel.querySelector("[data-act='tour-back']:not([disabled])") || panel.querySelector("[data-act='tour-next']"))?.focus(); }
  else if (act === "quiz-next") nextQuestion();
});
// After re-rendering, keep focus on the matching Previous/Next button.
function focusSame(act, b) {
  const label = b.textContent.trim();
  const again = [...panel.querySelectorAll(`[data-act="${act}"]`)].find((x) => x.textContent.trim() === label);
  again?.focus();
}

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (state.mode === "explore" && state.selected) select(null, "key");
});

// ---------- Toggles ------------------------------------------------------------------------
$("#toggle-compare").addEventListener("change", (e) => {
  state.compare = e.target.checked;
  view.setCompare(state.compare);
  $("#compare-note").hidden = !state.compare;
  syncList();
  announce(state.compare
    ? "Comparing with an animal cell. The cell wall, chloroplasts, and large central vacuole are faded out, because animal cells don't have them."
    : "Showing the whole plant cell again.");
});
function setLowPower(on) {
  state.lowPower = on;
  $("#toggle-lowpower").checked = on;
  store.set("tl-cell-lowpower", on ? "1" : "0");
  view?.setLowPower(on);
}
$("#toggle-lowpower").checked = state.lowPower;
$("#toggle-lowpower").addEventListener("change", (e) => setLowPower(e.target.checked));
$("#toggle-flat").addEventListener("change", (e) => {
  state.flat = e.target.checked;
  useView();
  announce(state.flat ? "Showing the flat diagram." : "Showing the 3D model.");
});

// Stage tool buttons.
$("#stage-tools").addEventListener("click", (e) => {
  const t = e.target.closest("[data-tool]")?.dataset.tool;
  if (t === "zoom-in") view.zoom(0.8);
  else if (t === "zoom-out") view.zoom(1.25);
  else if (t === "reset") {
    if (state.selected && state.mode === "explore") select(null, "panel");
    view.resetView();
  }
});

// Sources.
$("#sources-list").innerHTML = SOURCES.map((s) => `<li><a href="${s.url}">${esc(s.title)}</a>. ${esc(s.by)}</li>`).join("");

// ---------- Start -----------------------------------------------------------------------------
useView();
syncList();
renderPanel();
