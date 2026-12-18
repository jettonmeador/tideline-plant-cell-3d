// Page logic: parts list, modes (explore, tour, find-it challenge), toggles,
// and the link between the list, the panel and whichever view is showing.
import { PARTS, PART_BY_ID, TOUR, PROTEIN_TOUR, ANIMAL_SHAPE_NOTE, QUESTIONS, SOURCES } from "./content.js";
import { PROTEIN_LEGS } from "./layout.js";
import { webglAvailable } from "./webgl.js";
import { createView2D } from "./view2d.js";
import { prefersReducedMotion, readDuration } from "./tokens.js";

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
  tourKind: "parts", // "parts" or "protein"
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
let view3d = null, view2d = null;
// Until a real view is ready, calls go nowhere.
const NO_VIEW = new Proxy({ kind: "none", project: () => ({ x: 0, y: 0, visible: false }) }, {
  get: (t, k) => (k in t ? t[k] : () => {}),
});
let view = NO_VIEW;
handlers.onFrame = () => placeProtein();

// The 3D model (three.js) is a second download, fetched only on devices that
// can show 3D. Everything else on the page works without it.
const BUNDLE_3D = (document.currentScript?.src || "dist/app.js").replace(/app\.js(\?.*)?$/, "view3d.js");
function loadView3D() {
  return new Promise((resolve, reject) => {
    if (window.TidelineView3D) return resolve(window.TidelineView3D);
    const s = document.createElement("script");
    s.src = BUNDLE_3D;
    s.onload = () => (window.TidelineView3D ? resolve(window.TidelineView3D) : reject(new Error("3D bundle empty")));
    s.onerror = () => reject(new Error("3D bundle failed to load"));
    document.head.append(s);
  });
}
function fallBackTo2D() {
  state.flat = true;
  const t = $("#toggle-flat");
  t.checked = true;
  t.disabled = true;
  t.closest("label").classList.add("is-disabled");
  $("#toggle-lowpower").closest("label").hidden = true;
  showNotice("Your device can't show the 3D model, so here is a flat diagram of the same cell. Everything else works the same way.", "note");
}
const can3d = webglAvailable() && !/[?&]view=2d\b/.test(location.search);
const ready = (async () => {
  if (!can3d) return fallBackTo2D();
  stage.classList.add("is-loading");
  const loading = document.createElement("p");
  loading.className = "stage__loading";
  loading.textContent = "Loading the 3D model…";
  stage.append(loading);
  try {
    const { createView3D } = await loadView3D();
    view3d = createView3D(stage, handlers);
  } catch (err) {
    console.warn(err);
    view3d = null;
    fallBackTo2D();
  } finally {
    loading.remove();
    stage.classList.remove("is-loading");
  }
})();
function useView() {
  const want = state.flat || !view3d ? "2d" : "3d";
  if (want === "2d" && !view2d) view2d = createView2D(stage, handlers);
  view = want === "2d" ? view2d : view3d;
  view.setLabeler(label);
  view3d?.setActive(want === "3d");
  view2d?.setActive(want === "2d");
  stage.classList.toggle("is-flat", want === "2d");
  $("#stage-hint").hidden = want === "2d";
  $("#stage-tools").hidden = want === "2d";
  view.setCompare(state.compare);
  view.setLowPower(state.lowPower);
  view.setMotion(!prefersReducedMotion());
  view.setHover(state.hover);
  view.setSelected(state.selected, { focus: false, dim: state.mode !== "challenge" });
  placeProtein();
  // The "Pick a part" text differs for the 3D model and the flat diagram.
  if (state.mode === "explore" && !state.selected && panel) renderPanel();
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
      <span class="part-btn__name"></span>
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

// ---------- Names in the find-it challenge ----------------------------------------
// During the challenge, parts go by their number only ("Part 6"), so the list,
// the answer choices, the hover label and announcements don't give answers
// away. A part's name shows once its question is answered. Screen reader users
// get a short description of what each numbered part looks like instead,
// the same clue sighted learners get from the model.
const hidingNames = () => state.mode === "challenge" && state.quiz && !state.quiz.done;
const named = (id) => !hidingNames() || state.quiz.revealed.has(id);
function label(id) {
  const p = PART_BY_ID[id];
  return named(id) ? `${p.number}. ${p.name}` : `Part ${p.number}`;
}
function nameHTML(id) {
  const p = PART_BY_ID[id];
  return named(id)
    ? `<span class="tl-visually-hidden">${p.number}. </span>${esc(p.name)}`
    : `Part ${p.number}<span class="tl-visually-hidden">: ${esc(p.looks)}</span>`;
}

function syncList() {
  const answering = state.mode === "challenge";
  for (const b of partButtons) {
    const id = b.dataset.part;
    const html = nameHTML(id);
    const nameEl = b.querySelector(".part-btn__name");
    if (nameEl.innerHTML !== html) nameEl.innerHTML = html;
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
    const i = tourSteps().findIndex((s) => s.id === id);
    if (i < 0) { announce(`${PART_BY_ID[id].name} isn't a stop on this tour. Choose Next or Back to move along it.`); return; }
    state.tourDone = false;
    return goTour(i, source);
  }
  select(id, source);
}

function select(id, source) {
  const same = state.selected === id && source !== "tour";
  const wasSheet = sheetActive();
  state.selected = id;
  view.setSelected(id, { focus: !same || source === "list" });
  syncList();
  if (!wasSheet || !id) sheetExpanded = false;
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
// ---------- Listen (read a card aloud) -----------------------------------------------------
// Uses the browser's own voice (speechSynthesis). Off until a learner presses
// Listen; the same button then reads "Stop reading". Any change of card,
// mode, or Escape stops it. Nothing is sent anywhere.
const speech = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window ? window.speechSynthesis : null;
let reading = null; // { id } of the card being read
function listenButton(id) {
  if (!speech) return "";
  const on = reading?.id === id;
  return `<div class="listen"><button type="button" class="tl-btn tl-btn--secondary tl-btn--sm listen__btn${on ? " is-on" : ""}" data-act="listen" data-part="${id}" aria-pressed="${on}">${icon(on ? "stop" : "speaker")}${on ? "Stop reading" : "Listen"}</button></div>`;
}
function cardText(p) {
  const animal = p.animal ? "In animal cells too. " + p.animalNote : "Plant cells only. " + p.animalNote;
  return [p.name + ".", animal, p.job, "Think of it like this: " + p.like, p.more].join(" ");
}
function syncListen() {
  for (const b of panel.querySelectorAll("[data-act='listen']")) {
    const on = reading?.id === b.dataset.part;
    b.setAttribute("aria-pressed", String(on));
    b.classList.toggle("is-on", on);
    b.innerHTML = `${icon(on ? "stop" : "speaker")}${on ? "Stop reading" : "Listen"}`;
  }
}
function stopReading() {
  if (!reading) return;
  reading = null;
  speech?.cancel();
  syncListen();
}
function startReading(id, text) {
  speech.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  u.rate = 0.95;
  const mine = { id };
  reading = mine;
  const done = () => { if (reading === mine) { reading = null; syncListen(); } };
  u.onend = done;
  u.onerror = (e) => {
    done();
    if (e.error !== "canceled" && e.error !== "interrupted") announce("This browser couldn't read the card aloud.");
  };
  speech.speak(u);
  syncListen();
}
function toggleReading(id) {
  if (reading?.id === id) return stopReading();
  if (id.startsWith("protein-")) {
    const step = PROTEIN_TOUR[+id.slice(8)];
    return startReading(id, `${step.title}. ${step.text} Where: ${PART_BY_ID[step.id].name}. ${PART_BY_ID[step.id].job}`);
  }
  const p = PART_BY_ID[id];
  const lead = panel.querySelector(".panel__lead")?.textContent;
  startReading(id, (lead ? lead + " " : "") + cardText(p));
}
window.addEventListener("pagehide", () => speech?.cancel());

function partBody(p) {
  return `
    ${listenButton(p.id)}
    ${animalLine(p)}
    <p class="panel__job">${esc(p.job)}</p>
    <div class="tl-callout tl-callout--tip panel__like">
      ${icon("bulb")}
      <p class="tl-callout__title">Think of it like</p>
      <p class="tl-callout__body">${esc(p.like)}</p>
    </div>
    <p class="panel__more">${esc(p.more)}</p>`;
}

// While "Compare with an animal cell" is on, the panel says why the cell
// looks rounder.
function animalShapeNote() {
  if (!state.compare) return "";
  return `<div class="tl-callout tl-callout--note panel__shape">
      ${icon("info")}
      <p class="tl-callout__title">Why it's rounder now</p>
      <p class="tl-callout__body">${esc(ANIMAL_SHAPE_NOTE)}</p>
    </div>`;
}

// ---------- Phone bottom sheet ----------------------------------------------------------
// On phones a picked part's card (and each tour stop) slides up from the bottom
// over the page, so the model stays in view above it. It starts short and can
// grow with "Show more".
const phoneQuery = window.matchMedia("(max-width: 52rem)");
let sheetExpanded = false;
function sheetActive() {
  if (!phoneQuery.matches) return false;
  if (state.mode === "explore") return !!state.selected;
  if (state.mode === "tour") return !state.tourDone;
  return false;
}
function sheetHead(closeLabel) {
  return `<div class="sheet__bar">
      <button type="button" class="tl-btn tl-btn--text tl-btn--sm sheet__more" data-act="sheet-toggle" aria-expanded="${sheetExpanded}" aria-controls="panel">${sheetExpanded ? "Show less" : "Show more"}</button>
      <button type="button" class="tl-btn tl-btn--text tl-btn--sm sheet__close" data-act="sheet-close">${icon("x")}${closeLabel}</button>
    </div>`;
}
const sheetSize = new ResizeObserver(() => {
  const h = panel.classList.contains("is-sheet") ? panel.getBoundingClientRect().height : 0;
  document.documentElement.style.setProperty("--sheet-space", h + "px");
});
sheetSize.observe(panel);
function applySheet() {
  const on = sheetActive();
  panel.classList.toggle("is-sheet", on);
  panel.classList.toggle("is-expanded", on && sheetExpanded);
  document.body.classList.toggle("has-sheet", on);
  if (on) panel.scrollTop = 0; // each new card starts at its title
  if (!on) document.documentElement.style.setProperty("--sheet-space", "0px");
}
phoneQuery.addEventListener("change", () => renderPanel());

function renderPanel() {
  // a new card stops any reading of the old one
  const card = state.mode === "challenge" || (state.mode === "tour" && state.tourDone) ? null
    : state.mode === "tour" && state.tourKind === "protein" ? `protein-${state.tour}` : state.selected;
  if (reading && reading.id !== card) stopReading();
  if (state.mode === "tour") renderTour();
  else if (state.mode === "challenge") renderQuiz();
  else renderExplore();
  applySheet();
}
function renderExplore() {
  const p = state.selected && PART_BY_ID[state.selected];
  if (!p) {
    panel.innerHTML = `
      <p class="panel__eyebrow">Explore</p>
      <h2 class="panel__title" id="panel-title">Pick a part</h2>
      ${animalShapeNote()}
      <p class="panel__job">${view === view2d ? "This is a flat diagram of the cell, cut through the middle. Pick any part, in the diagram or in the numbered list, to see what it does." : "Drag the model to turn it, and scroll or pinch to zoom. Then pick any part, in the model or in the numbered list, to see what it does."}</p>
      <div class="tl-callout tl-callout--key">
        ${icon("key")}
        <p class="tl-callout__title">Plant or animal?</p>
        <p class="tl-callout__body">Plant cells have three parts that animal cells don't: a cell wall, chloroplasts, and a large central vacuole. Turn on <strong>Compare with an animal cell</strong> to see the difference.</p>
      </div>
      <div class="tl-btn-group panel__actions">
        <button type="button" class="tl-btn tl-btn--primary" data-act="start-tour">Take the tour${icon("right")}</button>
        <button type="button" class="tl-btn tl-btn--secondary" data-act="start-protein">Follow a protein</button>
      </div>`;
    return;
  }
  const i = PARTS.findIndex((x) => x.id === p.id);
  const prev = PARTS[(i - 1 + PARTS.length) % PARTS.length], next = PARTS[(i + 1) % PARTS.length];
  const sheet = sheetActive();
  panel.innerHTML = `
    ${sheet ? sheetHead("Close") : ""}
    <p class="panel__eyebrow">Part ${p.number} of ${PARTS.length}</p>
    <h2 class="panel__title" id="panel-title"><span class="panel__num" aria-hidden="true">${p.number}</span>${esc(p.name)}</h2>
    ${animalShapeNote()}
    ${partBody(p)}
    <div class="panel__nav">
      <button type="button" class="tl-btn tl-btn--secondary tl-btn--sm" data-act="part" data-part="${prev.id}">${icon("left")}Previous part</button>
      <button type="button" class="tl-btn tl-btn--secondary tl-btn--sm" data-act="part" data-part="${next.id}">Next part${icon("right")}</button>
    </div>
    ${sheet ? "" : `<button type="button" class="tl-btn tl-btn--text panel__close" data-act="clear">Show the whole cell</button>`}`;
}

// ---------- Tours ------------------------------------------------------------------------
// Two tours share the tour mode: the 10 parts, and "Follow a protein", which
// moves a marker from the nucleus out of the cell in 6 stops.
const tourSteps = () => (state.tourKind === "protein" ? PROTEIN_TOUR : TOUR);
function goTour(i, source = "tour") {
  const steps = tourSteps();
  const prevStop = state.tour;
  state.tour = Math.max(0, Math.min(steps.length - 1, i));
  state.tourDone = false;
  state.selected = steps[state.tour].id;
  if (state.tourKind === "protein") {
    view.setSelected(state.selected, { focus: false });
    const leg = PROTEIN_LEGS[state.tour];
    const [x, y] = leg[leg.length - 1];
    view.focusPoint(x, y, state.tour === 0 ? 2.6 : 2.2);
    moveProtein(state.tour, source === "tour" && state.tour === prevStop + 1);
  } else {
    view.setSelected(state.selected, { focus: true });
    hideProtein();
  }
  syncList();
  renderPanel();
  const step = steps[state.tour];
  announce(state.tourKind === "protein"
    ? `Follow a protein, stop ${state.tour + 1} of ${steps.length}: ${step.title}. ${step.text}`
    : `Tour stop ${state.tour + 1} of ${steps.length}: ${PART_BY_ID[state.selected].name}.`);
  if (source === "list") revealStage();
}
function tourChooser() {
  const btn = (kind, text) =>
    `<button type="button" class="tl-btn tl-btn--sm ${state.tourKind === kind ? "tl-btn--primary" : "tl-btn--secondary"}" data-act="tour-kind" data-kind="${kind}" aria-pressed="${state.tourKind === kind}">${text}</button>`;
  return `<div class="tour-choice" role="group" aria-label="Choose a tour">${btn("parts", "Parts of the cell")}${btn("protein", "Follow a protein")}</div>`;
}
function renderTour() {
  const steps = tourSteps();
  if (state.tourDone) {
    const protein = state.tourKind === "protein";
    panel.innerHTML = `
      ${tourChooser()}
      <p class="panel__eyebrow">Tour complete</p>
      <h2 class="panel__title" id="panel-title">${protein ? "From instructions to outside the cell" : "That's the whole cell"}</h2>
      <p class="panel__job">${protein
        ? "You followed a protein from the nucleus, to a ribosome, through the ER and the Golgi, and out of the cell. Many parts work together to make one protein."
        : "You visited all 10 parts. Want to see how much you remember? Try the find-it challenge."}</p>
      <div class="tl-btn-group panel__actions">
        <button type="button" class="tl-btn tl-btn--primary" data-act="start-challenge">Start the challenge${icon("right")}</button>
        <button type="button" class="tl-btn tl-btn--secondary" data-act="restart-tour">Take this tour again</button>
      </div>`;
    return;
  }
  const last = state.tour === steps.length - 1;
  const sheet = sheetActive();
  const progress = `<div class="tour-progress" aria-hidden="true">${steps.map((_, k) => `<span class="${k <= state.tour ? "is-done" : ""}"></span>`).join("")}</div>`;
  const nav = `
    <div class="panel__nav">
      <button type="button" class="tl-btn tl-btn--secondary" data-act="tour-back" ${state.tour === 0 ? "disabled" : ""}>${icon("left")}Back</button>
      <button type="button" class="tl-btn tl-btn--primary" data-act="tour-next">${last ? "Finish the tour" : "Next"}${icon("right")}</button>
    </div>`;
  if (state.tourKind === "protein") {
    const step = steps[state.tour], p = PART_BY_ID[step.id];
    panel.innerHTML = `
      ${sheet ? sheetHead("End the tour") : ""}
      ${tourChooser()}
      <p class="panel__eyebrow">Follow a protein · stop ${state.tour + 1} of ${steps.length}</p>
      ${progress}
      <h2 class="panel__title" id="panel-title">${esc(step.title)}</h2>
      ${listenButton(`protein-${state.tour}`)}
      <p class="panel__lead">${esc(step.text)}</p>
      ${animalShapeNote()}
      <p class="panel__where"><span class="panel__num" aria-hidden="true">${p.number}</span><span>Where: <strong>${esc(p.name)}</strong>. ${esc(p.job)}</span></p>
      ${nav}`;
    return;
  }
  const step = steps[state.tour], p = PART_BY_ID[step.id];
  panel.innerHTML = `
    ${sheet ? sheetHead("End the tour") : ""}
    ${tourChooser()}
    <p class="panel__eyebrow">Tour stop ${state.tour + 1} of ${steps.length}</p>
    ${progress}
    <h2 class="panel__title" id="panel-title"><span class="panel__num" aria-hidden="true">${p.number}</span>${esc(p.name)}</h2>
    <p class="panel__lead">${esc(step.lead)}</p>
    ${animalShapeNote()}
    ${partBody(p)}
    ${nav}`;
}

// The moving marker for "Follow a protein". It is an HTML label placed over
// the model, so it reads clearly at any zoom; its trip along each leg takes
// --duration-protein (0 under reduced motion, so it simply jumps).
const protein = document.createElement("div");
protein.className = "protein";
protein.setAttribute("aria-hidden", "true");
protein.hidden = true;
protein.innerHTML = `<span class="protein__dot"></span><span class="protein__label"></span>`;
stage.append(protein);
const trip = { leg: 0, t: 1, raf: 0, t0: 0 };
function pointOnLeg(leg, t) {
  const pts = PROTEIN_LEGS[leg];
  if (pts.length === 1 || t >= 1) return pts[pts.length - 1];
  const lens = [];
  let total = 0;
  for (let k = 1; k < pts.length; k++) { const d = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); lens.push(d); total += d; }
  let want = t * total;
  for (let k = 1; k < pts.length; k++) {
    if (want <= lens[k - 1]) {
      const f = want / lens[k - 1];
      return [pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * f, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * f];
    }
    want -= lens[k - 1];
  }
  return pts[pts.length - 1];
}
function placeProtein() {
  if (protein.hidden) return;
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
  const [x, y] = pointOnLeg(trip.leg, ease(trip.t));
  const p = view.project(x, y, 0);
  protein.style.visibility = p.visible ? "" : "hidden";
  protein.style.transform = `translate(${p.x}px, ${p.y}px)`;
}
function moveProtein(leg, animate) {
  protein.hidden = false;
  protein.querySelector(".protein__label").textContent = PROTEIN_TOUR[leg].carrier;
  protein.classList.toggle("is-instructions", PROTEIN_TOUR[leg].carrier === "Instructions");
  cancelAnimationFrame(trip.raf);
  trip.leg = leg;
  const ms = readDuration("--duration-protein");
  trip.t = animate && ms > 0 ? 0 : 1;
  trip.t0 = performance.now();
  const step = (now) => {
    trip.t = Math.min(1, (now - trip.t0) / ms);
    placeProtein();
    if (trip.t < 1) trip.raf = requestAnimationFrame(step);
  };
  placeProtein();
  if (trip.t < 1) trip.raf = requestAnimationFrame(step);
}
function hideProtein() {
  cancelAnimationFrame(trip.raf);
  protein.hidden = true;
}
window.addEventListener("resize", () => placeProtein());

// ---------- Find-it challenge ---------------------------------------------------------------
function newQuiz() {
  return { i: 0, picked: null, checked: false, correct: false, firstTry: true, score: 0, done: false, revealed: new Set(), message: null, missed: [], name: "", copyState: null };
}
function pickAnswer(id, source) {
  const q = state.quiz;
  if (!q || q.done || (q.checked && q.correct)) {
    // after a correct answer, picking parts just shows them
    if (q && q.checked && q.correct) { state.selected = id; view.setSelected(id, { focus: false, dim: false }); syncList(); }
    return;
  }
  if (q.checked) { q.checked = false; }
  q.picked = id;
  q.message = null;
  state.selected = id;
  view.setSelected(id, { focus: false, dim: false });
  syncList();
  if (source === "radio") {
    // keep the radios in place so arrow keys keep working; just update the feedback
    updateQuizFeedback();
    return;
  }
  renderQuiz();
  announce(`You picked ${label(id).replace(/^(\d+)\. /, "")}. Choose Check answer when you're ready.`);
}
function quizFeedback() {
  const q = state.quiz, item = QUESTIONS[q.i];
  const next = `<button type="button" class="tl-btn tl-btn--primary" data-act="quiz-next">${q.i === QUESTIONS.length - 1 ? "See your score" : "Next question"}${icon("right")}</button>`;
  if (q.message) return `<p class="tl-quiz__feedback tl-quiz__feedback--incorrect"><strong>${icon("x")}${esc(q.message)}</strong> Choose one in the model or in the list.</p>`;
  if (!q.checked) return "";
  const n = PART_BY_ID[q.picked].number;
  if (q.correct) {
    const p = PART_BY_ID[item.answer];
    return `<p class="tl-quiz__feedback"><strong>${icon("check")}Correct.</strong> Part ${n} shows the ${esc(p.name.toLowerCase().replace("(er)", "(ER)"))}. ${esc(item.why)}</p>
      <div class="quiz__next">${next}</div>`;
  }
  // Don't name or describe the wrong pick: that would give away another answer.
  return `<p class="tl-quiz__feedback tl-quiz__feedback--incorrect"><strong>${icon("x")}Not quite.</strong> Part ${n} isn't the part that ${esc(item.task)}. ${esc(item.hint)}</p>
    <div class="quiz__next"><button type="button" class="tl-btn tl-btn--secondary tl-btn--sm" data-act="quiz-next">${q.i === QUESTIONS.length - 1 ? "See your score" : "Skip to the next question"}</button></div>`;
}
function updateQuizFeedback() {
  const box = panel.querySelector("#quiz-feedback");
  if (box) box.innerHTML = quizFeedback();
  for (const lab of panel.querySelectorAll(".quiz__option")) {
    const input = lab.querySelector("input");
    const isPicked = input.value === state.quiz.picked;
    if (!state.quiz.checked) { lab.classList.remove("is-correct", "is-incorrect"); lab.querySelector(".tl-quiz__status")?.remove(); }
    input.checked = isPicked;
  }
}
function renderQuiz() {
  const q = state.quiz;
  if (q.done) {
    panel.innerHTML = `
      <p class="panel__eyebrow">Challenge complete</p>
      <h2 class="panel__title" id="panel-title">You found ${q.score} of ${QUESTIONS.length} on the first try</h2>
      <p class="panel__job">${q.score === QUESTIONS.length ? "Every one on the first try. You know your way around a plant cell." : q.score >= 4 ? "Nice work. Try again to get every one on the first try." : "Take the tour to review the parts, then try again. Each try helps it stick."}</p>
      ${resultsCard(q)}
      <div class="tl-btn-group panel__actions">
        <button type="button" class="tl-btn tl-btn--primary" data-act="start-challenge">Try the challenge again</button>
        <button type="button" class="tl-btn tl-btn--secondary" data-act="start-tour">Take the tour</button>
      </div>`;
    const nameInput = panel.querySelector("#results-name");
    nameInput.addEventListener("input", () => {
      q.name = nameInput.value;
      q.copyState = null;
      panel.querySelector("#results-text").value = resultsText(q);
      setNameError(false);
      panel.querySelector("#copy-status").innerHTML = "";
    });
    return;
  }
  const item = QUESTIONS[q.i];
  // The question and its feedback sit together at the top, so checking an
  // answer never pushes them out of view. The choices come after.
  panel.innerHTML = `
    <form class="quiz" data-quiz novalidate>
      <div class="quiz__top">
        <p class="panel__eyebrow">Question ${q.i + 1} of ${QUESTIONS.length}</p>
        <p class="tl-quiz__question" id="panel-title" tabindex="-1">${esc(item.prompt)}</p>
        <div class="quiz__feedback" id="quiz-feedback" tabindex="-1">${quizFeedback()}</div>
        ${q.checked && q.correct ? "" : `<div class="quiz__check"><button type="submit" class="tl-btn tl-btn--primary">Check answer</button></div>`}
      </div>
      <fieldset class="tl-quiz">
        <legend class="quiz__legend">Choose a numbered part<span class="tl-visually-hidden"> for: ${esc(item.prompt)}</span></legend>
        <p class="quiz__how">Pick it in the model, or choose it here. Names show once a part is found.</p>
        <div class="quiz__options">
          ${PARTS.map((p) => {
            const isPicked = q.picked === p.id;
            const cls = q.checked && isPicked ? (q.correct ? "is-correct" : "is-incorrect") : "";
            const status = cls ? `<span class="tl-quiz__status">${icon(q.correct ? "check" : "x")}${q.correct ? "Correct" : "Not quite"}</span>` : "";
            const text = named(p.id) ? esc(p.name) : `Part ${p.number}<span class="tl-visually-hidden">: ${esc(p.looks)}</span>`;
            return `<label class="tl-quiz__option quiz__option ${cls}"><input type="radio" name="answer" value="${p.id}" ${isPicked ? "checked" : ""} ${q.checked && q.correct ? "disabled" : ""}><span class="tl-quiz__letter" aria-hidden="true">${p.number}</span><span class="tl-quiz__text">${text}</span>${status}</label>`;
          }).join("")}
        </div>
      </fieldset>
    </form>`;
  const form = panel.querySelector("form");
  form.addEventListener("change", (e) => { if (e.target.name === "answer") pickAnswer(e.target.value, "radio"); });
  form.addEventListener("submit", (e) => { e.preventDefault(); checkAnswer(); });
}
// ---------- Class results (no server) ---------------------------------------------------------
// A plain-text summary the student copies and pastes into the class LMS.
// The name lives only in this page while it's open: nothing is stored or sent.
function resultsText(q) {
  const lines = [
    "Inside a plant cell: find-it challenge",
    `Name: ${q.name.trim() || "(add your name)"}`,
    `Score: ${q.score} of ${QUESTIONS.length} found on the first try`,
    q.missed.length
      ? `Missed on the first try: ${q.missed.map((id) => PART_BY_ID[id].name).join(", ")}`
      : "Missed on the first try: none",
    `Date: ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}`,
  ];
  return lines.join("\n");
}
function resultsCard(q) {
  const missed = q.missed.length
    ? `<p class="results__missed">To review: ${q.missed.map((id) => `<strong>${esc(PART_BY_ID[id].name)}</strong>`).join(", ")}.</p>`
    : "";
  return `
    <section class="results" aria-labelledby="results-title">
      <h3 class="results__title" id="results-title">Share your results</h3>
      ${missed}
      <p class="results__how">Add your name, copy your results, and paste them where your teacher asks, like your class page. Nothing is saved or sent from here.</p>
      <div class="tl-field results__field">
        <label class="tl-label" for="results-name">Your name</label>
        <input class="tl-input" id="results-name" type="text" autocomplete="off" spellcheck="false" value="${esc(q.name)}" aria-describedby="results-name-error">
        <p class="tl-error-msg" id="results-name-error" hidden>${icon("x")}Add your name so your teacher knows whose results these are.</p>
      </div>
      <div class="tl-field results__field">
        <label class="tl-label" for="results-text">Your results</label>
        <textarea class="tl-textarea results__text" id="results-text" rows="5" readonly>${esc(resultsText(q))}</textarea>
      </div>
      <button type="button" class="tl-btn tl-btn--primary" data-act="copy-results">${icon("copy")}Copy results</button>
      <p class="results__status" id="copy-status" role="status"></p>
    </section>`;
}
function setNameError(on) {
  const input = panel.querySelector("#results-name");
  input?.setAttribute("aria-invalid", String(on));
  input?.closest(".tl-field").classList.toggle("is-invalid", on);
  panel.querySelector("#results-name-error").hidden = !on;
}
async function copyResults() {
  const q = state.quiz;
  const status = panel.querySelector("#copy-status");
  if (!q.name.trim()) {
    setNameError(true);
    panel.querySelector("#results-name").focus();
    return;
  }
  const text = resultsText(q);
  const area = panel.querySelector("#results-text");
  area.value = text;
  let ok = false;
  try {
    // some browsers never answer when the clipboard is blocked, so give up after a moment
    await Promise.race([navigator.clipboard.writeText(text), new Promise((_, no) => setTimeout(() => no(new Error("timeout")), 1500))]);
    ok = true;
  } catch { /* fall back below */ }
  if (!ok) {
    area.focus();
    area.select();
    try { ok = document.execCommand("copy"); } catch { ok = false; }
  }
  status.innerHTML = ok
    ? `${icon("check")}<span><strong>Copied.</strong> Now paste your results where your teacher asked.</span>`
    : `${icon("info")}<span><strong>Not copied yet.</strong> Your results are selected in the box above. Press Ctrl+C (or Command+C), then paste them.</span>`;
  status.className = `results__status ${ok ? "is-ok" : "is-note"}`;
  if (!ok) { area.focus(); area.select(); }
}

// Bring the question and feedback into view without jumping the page.
function showQuizTop(focusEl) {
  focusEl?.focus({ preventScroll: true });
  const top = panel.querySelector(".quiz__top");
  if (!top) return;
  const r = top.getBoundingClientRect();
  const room = window.innerHeight - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--sheet-space")) || 0);
  if (r.top < 0 || r.bottom > room) top.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
}
function checkAnswer() {
  const q = state.quiz;
  if (!q.picked) {
    q.message = "Pick a part first.";
    updateQuizFeedback();
    showQuizTop(panel.querySelector("#quiz-feedback"));
    return;
  }
  const item = QUESTIONS[q.i];
  q.checked = true;
  q.correct = q.picked === item.answer;
  if (q.correct && q.firstTry) q.score++;
  if (!q.correct) q.firstTry = false;
  if (q.correct) { q.revealed.add(item.answer); view.setSelected(item.answer, { focus: true, dim: false }); }
  syncList();
  renderQuiz();
  // Focus lands on the Next button (correct) or the feedback itself, which a
  // screen reader then reads; announce the correct feedback as well.
  if (q.correct) announce(panel.querySelector("#quiz-feedback .tl-quiz__feedback").textContent.trim());
  showQuizTop(q.correct ? panel.querySelector("[data-act='quiz-next']") : panel.querySelector("#quiz-feedback"));
}
function nextQuestion() {
  const q = state.quiz;
  if (!(q.checked && q.correct && q.firstTry)) q.missed.push(QUESTIONS[q.i].answer);
  if (q.i >= QUESTIONS.length - 1) { q.done = true; announce(`Challenge complete. You found ${q.score} of ${QUESTIONS.length} on the first try.`); }
  else Object.assign(q, { i: q.i + 1, picked: null, checked: false, correct: false, firstTry: true, message: null });
  state.selected = null;
  view.setSelected(null, { focus: true });
  syncList();
  renderQuiz();
  if (q.done) { syncChallengeLocks(); syncList(); }
  const h = panel.querySelector("#panel-title");
  h?.setAttribute("tabindex", "-1");
  if (q.done) h?.focus({ preventScroll: true }); else showQuizTop(h);
}

// ---------- Modes ---------------------------------------------------------------------------
const modeButtons = [...document.querySelectorAll(".modes__btn")];
// "Compare with an animal cell" would fade the three plant-only parts and so
// hint at answers, so it pauses during the challenge.
function syncChallengeLocks() {
  const lock = hidingNames();
  const t = $("#toggle-compare");
  if (lock && t.checked) { t.checked = false; setCompare(false, { quiet: true }); }
  t.disabled = lock;
  t.closest("label").classList.toggle("is-disabled", lock);
  $("#compare-lock").hidden = !lock;
}
function setMode(mode, { focusPanel = false, tourKind } = {}) {
  state.mode = mode;
  if (tourKind) state.tourKind = tourKind;
  sheetExpanded = false;
  if (mode !== "tour") hideProtein();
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
    syncChallengeLocks();
    state.selected = null;
    view.setSelected(null, { focus: true });
    syncList();
    renderPanel();
    announce(`Find-it challenge. Question 1 of ${QUESTIONS.length}: ${QUESTIONS[0].prompt} Parts go by number until you find them.`);
  } else {
    state.selected = null;
    view.setSelected(null, { focus: true });
    syncList();
    renderPanel();
  }
  if (mode !== "challenge") syncChallengeLocks();
  syncList();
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
  if (act === "part") { select(b.dataset.part, "panel"); focusSame(act, b); if (sheetActive()) panel.scrollTop = 0; }
  else if (act === "clear") { select(null, "panel"); panel.querySelector("#panel-title")?.setAttribute("tabindex", "-1"); panel.querySelector("#panel-title")?.focus(); }
  else if (act === "start-tour") setMode("tour", { focusPanel: true, tourKind: "parts" });
  else if (act === "start-protein") setMode("tour", { focusPanel: true, tourKind: "protein" });
  else if (act === "restart-tour") setMode("tour", { focusPanel: true });
  else if (act === "tour-kind") {
    state.tourKind = b.dataset.kind;
    goTour(0);
    panel.querySelector(`[data-act="tour-kind"][data-kind="${state.tourKind}"]`)?.focus();
  } else if (act === "sheet-toggle") {
    sheetExpanded = !sheetExpanded;
    renderPanel();
    panel.querySelector("[data-act='sheet-toggle']")?.focus();
  } else if (act === "sheet-close") {
    if (state.mode === "tour") setMode("explore");
    else select(null, "panel");
    $("#parts-title").focus({ preventScroll: true });
  }
  else if (act === "start-challenge") setMode("challenge", { focusPanel: true });
  else if (act === "tour-next") {
    if (state.tour === tourSteps().length - 1) {
      state.tourDone = true;
      state.selected = null;
      hideProtein();
      view.setSelected(null, { focus: true });
      syncList();
      renderPanel();
      announce("Tour complete.");
      panel.querySelector("[data-act='start-challenge']")?.focus();
    } else { goTour(state.tour + 1); panel.querySelector("[data-act='tour-next']")?.focus({ preventScroll: true }); }
  } else if (act === "tour-back") { goTour(state.tour - 1); (panel.querySelector("[data-act='tour-back']:not([disabled])") || panel.querySelector("[data-act='tour-next']"))?.focus({ preventScroll: true }); }
  else if (act === "quiz-next") nextQuestion();
  else if (act === "listen") toggleReading(b.dataset.part);
  else if (act === "copy-results") copyResults();
});
// After re-rendering, keep focus on the matching Previous/Next button.
function focusSame(act, b) {
  const label = b.textContent.trim();
  const again = [...panel.querySelectorAll(`[data-act="${act}"]`)].find((x) => x.textContent.trim() === label);
  again?.focus({ preventScroll: true });
}

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (reading) { stopReading(); return; }
  if (state.mode === "explore" && state.selected) select(null, "key");
});

// ---------- Toggles ------------------------------------------------------------------------
function setCompare(on, { quiet = false } = {}) {
  state.compare = on;
  view.setCompare(on);
  $("#compare-note").hidden = !on;
  syncList();
  if (state.mode !== "challenge") renderPanel();
  if (!quiet) announce(on
    ? "Comparing with an animal cell. The cell wall, chloroplasts, and large central vacuole are faded out, because animal cells don't have them. The cell eases into a rounder shape, because nothing stiff holds it in a box."
    : "Showing the whole plant cell again.");
}
$("#toggle-compare").addEventListener("change", (e) => setCompare(e.target.checked));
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
  if (state.flat && notice.parentElement === stage) notice.hidden = true; // the low power note is about the 3D model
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
syncList();
renderPanel();
ready.then(() => useView());
