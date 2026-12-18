// The 2D diagram: the cut face of the same cell, drawn as SVG from the same
// layout numbers. Used when a device can't show 3D, or when a learner picks
// the flat diagram.
import * as L from "./layout.js";
import { PARTS, PART_BY_ID } from "./content.js";
import { readDuration } from "./tokens.js";

const S = 100;           // model units to SVG units
const PAD = 20;
const VW = L.W * S + PAD * 2, VH = L.H * S + PAD * 2;
const X = (x) => +(PAD + (x + L.W / 2) * S).toFixed(1);
const Y = (y) => +(PAD + (L.H / 2 - y) * S).toFixed(1);
const NS = "http://www.w3.org/2000/svg";

function el(name, attrs = {}, parent) {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.append(n);
  return n;
}
function roundedRectPath(w, h, r) {
  const x0 = X(-w / 2), y0 = Y(h / 2), ww = w * S, hh = h * S, rr = r * S;
  return `M${x0 + rr},${y0} h${ww - 2 * rr} a${rr},${rr} 0 0 1 ${rr},${rr} v${hh - 2 * rr} a${rr},${rr} 0 0 1 ${-rr},${rr} h${-(ww - 2 * rr)} a${rr},${rr} 0 0 1 ${-rr},${-rr} v${-(hh - 2 * rr)} a${rr},${rr} 0 0 1 ${rr},${-rr} z`;
}
// The same rounded rectangle as a closed polygon whose points follow the
// animal-cell shape change (m = 0 plant box, 1 rounder animal shape).
function morphedRectPath(w, h, r, m) {
  if (m <= 0) return roundedRectPath(w, h, r);
  const pts = [], hw = w / 2 - r, hh = h / 2 - r;
  const corners = [[hw, hh, 0], [-hw, hh, Math.PI / 2], [-hw, -hh, Math.PI], [hw, -hh, Math.PI * 1.5]];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= 10; i++) {
      const a = a0 + (Math.PI / 2) * (i / 10);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  // extra points along the straight sides so they can bend
  const dense = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25));
    for (let k = 0; k < n; k++) dense.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return "M" + dense.map(([x, y]) => { const [mx, my] = L.morphXY(x, y, m); return `${X(mx)},${Y(my)}`; }).join(" L") + " z";
}
function arcPoints(cx, cy, r, a0, a1, n = 40) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push(`${X(cx + Math.cos(a) * r)},${Y(cy + Math.sin(a) * r)}`);
  }
  return pts.join(" ");
}
const deg = (rad) => (-rad * 180) / Math.PI; // SVG y points down

export function createView2D(stage, { onHover, onPick, onFrame }) {
  const wrap = document.createElement("div");
  wrap.className = "stage__diagram";
  const svg = el("svg", { viewBox: `0 0 ${VW} ${VH}`, role: "img", "aria-labelledby": "diagram-title diagram-desc" });
  el("title", { id: "diagram-title" }, svg).textContent = "Diagram of a plant cell, cut open";
  el("desc", { id: "diagram-desc" }, svg).textContent =
    "A flat diagram of the same cell with 10 numbered parts. Choose parts from the numbered list to learn about them.";
  wrap.append(svg);
  stage.append(wrap);

  const groups = {};
  const g = (id) => (groups[id] ||= el("g", { class: `d2 d2--${id}`, "data-part": id }, svg));
  // Every part group, in drawing order, created once; draw() refills them.
  for (const id of ["wall", "membrane", "cytoplasm", "vacuole", "nucleus", "er", "golgi", "chloroplast", "mitochondria", "ribosomes"]) g(id);
  const pins = el("g", { "aria-hidden": "true" }, svg);
  const pinEls = {};
  for (const p of PARTS) {
    const pg = el("g", { class: "d2-pin", "data-part": p.id }, pins);
    el("circle", { r: 25 }, pg);
    el("text", { "text-anchor": "middle", "dominant-baseline": "central" }, pg).textContent = p.number;
    pinEls[p.id] = pg;
  }
  let pinScale = 1;

  function draw(m) {
  for (const node of Object.values(groups)) node.replaceChildren();
  // positions follow the animal-cell shape change
  const MX = (x, y) => X(L.morphXY(x, y, m)[0]);
  const MY = (x, y) => Y(L.morphXY(x, y, m)[1]);

  // Wall, membrane and cytoplasm as nested rounded rectangles.
  const mw = L.W - 2 * L.WALL, mh = L.H - 2 * L.WALL;
  el("path", { d: roundedRectPath(L.W, L.H, L.RADIUS) + roundedRectPath(mw, mh, L.RADIUS - L.WALL), "fill-rule": "evenodd", class: "d2-wall" }, g("wall"));
  el("path", { d: morphedRectPath(mw, mh, L.RADIUS - L.WALL, m) + morphedRectPath(L.INNER_W, L.INNER_H, L.RADIUS - L.WALL - L.MEMBRANE, m), "fill-rule": "evenodd", class: "d2-membrane" }, g("membrane"));
  el("path", { d: morphedRectPath(L.INNER_W, L.INNER_H, L.RADIUS - L.WALL - L.MEMBRANE, m), class: "d2-cytoplasm" }, g("cytoplasm"));

  // Vacuole: the outline where the cut passes through it.
  const V = L.VACUOLE, kv = Math.sqrt(1 - (V.z / V.rz) ** 2);
  el("ellipse", { cx: MX(V.x, V.y), cy: MY(V.x, V.y), rx: V.rx * kv * S, ry: V.ry * kv * S, class: "d2-vacuole" }, g("vacuole"));

  // Nucleus and nucleolus.
  const N = L.NUCLEUS, kn = Math.sqrt(1 - (N.z / N.r) ** 2);
  el("circle", { cx: MX(N.x, N.y), cy: MY(N.x, N.y), r: N.r * kn * S, class: "d2-nucleus" }, g("nucleus"));
  const NO = L.NUCLEOLUS;
  el("circle", { cx: MX(NO.x, NO.y), cy: MY(NO.x, NO.y), r: NO.r * 0.93 * S, class: "d2-nucleolus" }, g("nucleus"));

  // Rough ER arcs with ribosome dots, smooth ER tubes.
  const ribos = [];
  const shift = (gx, gy) => { const [mx, my] = L.morphXY(gx, gy, m); return `translate(${((mx - gx) * S).toFixed(1)} ${(-(my - gy) * S).toFixed(1)})`; };
  const eg = el("g", { transform: shift(N.x, N.y) }, g("er"));
  for (const a of L.ER_ARCS) {
    el("polyline", { points: arcPoints(N.x, N.y, a.r, a.start, a.end), class: "d2-line-under" }, eg);
    el("polyline", { points: arcPoints(N.x, N.y, a.r, a.start, a.end), class: "d2-er" }, eg);
    for (let ang = a.start + 0.05; ang < a.end; ang += 0.16)
      for (const side of [-1, 1]) ribos.push([N.x + Math.cos(ang) * (a.r + side * 0.09), N.y + Math.sin(ang) * (a.r + side * 0.09)]);
  }
  for (const pts of L.SMOOTH_ER) {
    const p = pts.map(([x, y]) => `${X(x)},${Y(y)}`).join(" ");
    el("polyline", { points: p, class: "d2-line-under" }, eg);
    el("polyline", { points: p, class: "d2-er" }, eg);
  }

  // Golgi stack and vesicles.
  const G = L.GOLGI;
  const gg = el("g", { transform: shift(G.x, G.y) }, g("golgi"));
  for (const r of G.radii) {
    const pts = arcPoints(G.x, G.y, r, G.angle - G.arc / 2, G.angle + G.arc / 2, 24);
    el("polyline", { points: pts, class: "d2-line-under" }, gg);
    el("polyline", { points: pts, class: "d2-golgi" }, gg);
  }
  for (const [x, y] of L.GOLGI_VESICLES) el("circle", { cx: X(x), cy: Y(y), r: 8, class: "d2-golgi-vesicle" }, gg);

  // Chloroplasts with grana.
  const CS = L.CHLOROPLAST_SIZE;
  for (const c of L.CHLOROPLASTS) {
    if (c.z < -2) continue; // the ones on the back wall don't show on a flat cut
    const t = el("g", { transform: `translate(${MX(c.x, c.y)} ${MY(c.x, c.y)}) rotate(${deg(c.rot)})` }, g("chloroplast"));
    el("ellipse", { rx: CS.rx * S, ry: CS.ry * S, class: "d2-chloroplast" }, t);
    for (const gx of [-27, 0, 27]) for (let k = 0; k < 4; k++) el("rect", { x: gx - 8, y: -7 + k * 4, width: 16, height: 2.6, class: "d2-grana" }, t);
  }

  // Mitochondria with folded inner membrane.
  const MS = L.MITO_SIZE;
  for (const c of L.MITOCHONDRIA) {
    const t = el("g", { transform: `translate(${MX(c.x, c.y)} ${MY(c.x, c.y)}) rotate(${deg(c.rot)})` }, g("mitochondria"));
    const len = (MS.length + MS.r * 2) * S, hgt = MS.r * 2 * S;
    el("rect", { x: -len / 2, y: -hgt / 2, width: len, height: hgt, rx: hgt / 2, class: "d2-mito" }, t);
    let zig = "";
    for (let k = 0; k <= 8; k++) zig += `${-len / 2 + 12 + k * ((len - 24) / 8)},${k % 2 ? -hgt / 4 : hgt / 4} `;
    el("polyline", { points: zig, class: "d2-cristae" }, t);
  }

  // Free ribosomes (never behind the see-through vacuole).
  const rnd = L.seeded(42);
  let n = 0;
  while (n < 70) {
    const x = (rnd() - 0.5) * (L.INNER_W - 0.3), y = (rnd() - 0.5) * (L.INNER_H - 0.3);
    if (L.overVacuole(x, y, 0.1)) continue;
    if ((x - N.x) ** 2 + (y - N.y) ** 2 < (N.r + 0.1) ** 2) continue;
    ribos.push([x, y]);
    n++;
  }
  const RC = L.RIBOSOME_CLUSTER;
  for (let k = 0; k < RC.count; k++) {
    const a = (k / RC.count) * Math.PI * 2;
    ribos.push([RC.x + Math.cos(a) * RC.spread * 0.6, RC.y + Math.sin(a) * RC.spread * 0.45]);
  }
  for (const [x, y] of ribos) el("circle", { cx: MX(x, y), cy: MY(x, y), r: 5, class: "d2-ribosome" }, g("ribosomes"));

  // Numbered pins (decorative; the numbered list is the control).
  for (const p of PARTS) {
    const a = L.ANCHORS[p.id];
    pinEls[p.id].setAttribute("transform", `translate(${MX(a.x, a.y)} ${MY(a.x, a.y)}) scale(${pinScale.toFixed(2)})`);
  }
  }
  let morph = 0, morphTarget = 0, morphRaf = 0, morphLast = 0;
  draw(0);

  // On a phone the diagram is drawn small, so the pins grow to stay at least
  // about 30 CSS pixels across (the same as the 3D pins).
  const MIN_PIN = 15; // CSS px radius
  new ResizeObserver(() => {
    const w = svg.getBoundingClientRect().width;
    if (!w) return;
    const k = Math.max(1, MIN_PIN / ((25 * w) / VW));
    if (Math.abs(k - pinScale) > 0.01) { pinScale = k; draw(ease(morph)); }
  }).observe(svg);

  // Pointer: hover and pick by part group.
  const partFrom = (e) => e.target.closest?.("[data-part]")?.dataset.part || null;
  let hoverId = null;
  svg.addEventListener("pointermove", (e) => {
    const id = partFrom(e);
    if (id !== hoverId) { hoverId = id; onHover(id); }
  });
  svg.addEventListener("pointerleave", () => { hoverId = null; onHover(null); });
  svg.addEventListener("click", (e) => { const id = partFrom(e); if (id) onPick(id, "model"); });

  let state = { hover: null, selected: null, compare: false, dim: true };
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  function stepMorph(now) {
    morphRaf = 0;
    const ms = readDuration("--duration-morph");
    const d = ms <= 0 ? 1 : (now - morphLast) / ms;
    morphLast = now;
    morph = morphTarget > morph ? Math.min(morphTarget, morph + d) : Math.max(morphTarget, morph - d);
    draw(ease(morph));
    onFrame?.();
    if (morph !== morphTarget) morphRaf = requestAnimationFrame(stepMorph);
  }
  function paint() {
    for (const p of PARTS) {
      const faded = state.compare && !p.animal;
      const dim = state.dim && state.selected && state.selected !== p.id && p.id !== "cytoplasm";
      for (const node of [groups[p.id], pinEls[p.id]]) {
        node.classList.toggle("is-hover", state.hover === p.id || state.selected === p.id);
        node.classList.toggle("is-dim", !!dim && !faded);
        node.classList.toggle("is-faded", faded);
        node.classList.toggle("is-selected", state.selected === p.id);
      }
    }
  }
  paint();

  return {
    kind: "2d",
    setHover(id) { state.hover = id; paint(); },
    setSelected(id, { dim = true } = {}) { state.selected = id; state.dim = dim; paint(); },
    setCompare(on) {
      state.compare = on; paint();
      morphTarget = on ? 1 : 0;
      if (!morphRaf) { morphLast = performance.now(); morphRaf = requestAnimationFrame(stepMorph); }
    },
    setLabeler() {},
    focusPoint() {},
    project(x, y) {
      const [mx, my] = L.morphXY(x, y, ease(morph));
      const r = svg.getBoundingClientRect(), sr = stage.getBoundingClientRect();
      const k = r.width / VW;
      return { x: r.left - sr.left + X(mx) * k, y: r.top - sr.top + Y(my) * k, visible: !wrap.hidden };
    },
    wake() {},
    setLowPower() {},
    setMotion() {},
    setActive(on) { wrap.hidden = !on; },
    resetView() {},
    zoom() {},
    rotate() {},
    focusCanvas() {},
    el: wrap,
  };
}

export { PART_BY_ID };
