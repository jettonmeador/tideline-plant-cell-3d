// Shared layout of the cell, in model units. x runs right, y runs up.
// The cell is cut open at z = 0 (the cut face points at the viewer); the
// back of the cell is at z = -DEPTH. The 3D model and the 2D diagram both
// draw from these numbers, so the two views always match.

export const W = 9;          // outer width of the cell wall
export const H = 6;          // outer height of the cell wall
export const DEPTH = 3;      // depth of the half that is left after the cut
export const WALL = 0.3;     // wall thickness
export const MEMBRANE = 0.12;// membrane thickness
export const RADIUS = 0.7;   // corner radius of the wall

export const INNER_W = W - 2 * (WALL + MEMBRANE);
export const INNER_H = H - 2 * (WALL + MEMBRANE);

export const NUCLEUS = { x: -2.65, y: 0.95, z: -0.55, r: 1.05 };
export const NUCLEOLUS = { x: -2.45, y: 1.1, z: -0.12, r: 0.32 };
export const VACUOLE = { x: 1.05, y: -0.35, z: -0.95, rx: 2.45, ry: 1.65, rz: 1.55 };

// Chloroplasts sit near the edge of the cell. rot is around z (radians).
// Those with z near 0 are cut open and show their grana.
export const CHLOROPLASTS = [
  { x: -1.0, y: 2.15, z: -0.15, rot: 0.1 },
  { x: 0.55, y: 2.2, z: -0.9, rot: -0.05 },
  { x: 2.1, y: 2.12, z: -0.1, rot: 0.08 },
  { x: 3.6, y: 1.45, z: -0.6, rot: 1.2 },
  { x: 3.75, y: -0.25, z: -0.12, rot: 1.62 },
  { x: 3.75, y: -1.95, z: -1.3, rot: 2.1 },
  { x: 1.3, y: -2.3, z: -0.2, rot: -0.1 },
  { x: -1.2, y: -2.3, z: -1.2, rot: 0.15 },
  { x: -3.7, y: -1.75, z: -0.18, rot: 1.9 },
  { x: -3.75, y: 2.05, z: -1.4, rot: -0.6 },
  // against the back of the cell, placed so none of them shows through the vacuole
  { x: -0.5, y: 2.0, z: -2.4, rot: 0.4 },
  { x: 3.0, y: 2.05, z: -2.4, rot: -0.3 },
  { x: -3.3, y: -0.95, z: -2.4, rot: 0.2 },
];
export const CHLOROPLAST_SIZE = { rx: 0.5, ry: 0.26, rz: 0.32 };

export const MITOCHONDRIA = [
  { x: -0.45, y: 1.85, z: -0.1, rot: 0.25 },
  { x: 3.7, y: 0.6, z: -0.4, rot: 1.5 },
  { x: -1.85, y: -2.25, z: -0.15, rot: -0.15 },
  { x: 2.85, y: -2.3, z: -0.7, rot: 0.3 },
  { x: -3.75, y: 0.0, z: -1.1, rot: 1.5 },
];
export const MITO_SIZE = { r: 0.2, length: 0.5 };

// Rough ER: curved sheets wrapped around the right and lower side of the
// nucleus. Each arc is centered on the nucleus; the inner one sits close to
// it, because the ER is joined to the nuclear envelope.
export const ER_ARCS = [
  { r: 1.2, start: -2.2, end: 0.35, z: -0.45 },
  { r: 1.42, start: -2.05, end: 0.2, z: -0.5 },
  { r: 1.64, start: -1.9, end: 0.05, z: -0.55 },
];
// Smooth ER: a few tubes further out, no ribosomes.
export const SMOOTH_ER = [
  [[-0.95, 1.4], [-0.55, 1.15], [-0.15, 1.45], [0.25, 1.25]],
  [[-1.25, -1.3], [-1.02, -1.68], [-1.32, -2.05]],
];

// Golgi: stacked curved sacs at the lower left, near the ER.
export const GOLGI = { x: -2.55, y: -0.5, z: -0.4, radii: [0.65, 0.8, 0.95, 1.1], arc: 1.1, angle: -Math.PI / 2 };
export const GOLGI_VESICLES = [
  [-1.85, -1.3], [-1.72, -1.62], [-3.28, -1.32], [-3.4, -1.6], [-2.5, -1.85],
];

// Free ribosomes are scattered with a fixed seed so every load looks the same.
export function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// Where the numbered pin for each part sits, and where the camera looks.
export const ANCHORS = {
  wall: { x: -0.2, y: H / 2 - WALL / 2, z: 0 },
  membrane: { x: W / 2 - WALL - MEMBRANE / 2, y: 0.9, z: 0 },
  nucleus: { x: -2.85, y: 0.75, z: 0 },
  cytoplasm: { x: 2.75, y: 1.45, z: 0 },
  chloroplast: { x: 2.1, y: 2.12, z: 0 },
  mitochondria: { x: -0.45, y: 1.85, z: 0 },
  vacuole: { x: 1.05, y: -0.35, z: 0 },
  ribosomes: { x: 1.0, y: 1.62, z: 0 },
  er: { x: -1.2, y: 0.55, z: 0 },
  golgi: { x: -2.55, y: -1.4, z: 0 },
};

// A cluster of free ribosomes (a polysome) next to the ribosomes pin.
export const RIBOSOME_CLUSTER = { x: 1.0, y: 1.62, spread: 0.32, count: 9 };

// ---------- Keeping parts out of the vacuole ----------------------------------
// The vacuole is see-through, so anything behind it looks as if it is inside
// it. True when (x, y) falls on the vacuole as seen from the front, with a
// margin; used to keep chloroplasts, mitochondria and ribosomes clear of it.
export function overVacuole(x, y, pad = 0.25) {
  const V = VACUOLE;
  return ((x - V.x) / (V.rx + pad)) ** 2 + ((y - V.y) / (V.ry + pad)) ** 2 < 1;
}
export function insideVacuole3D(x, y, z, pad = 0.1) {
  const V = VACUOLE;
  return ((x - V.x) / (V.rx + pad)) ** 2 + ((y - V.y) / (V.ry + pad)) ** 2 + ((z - V.z) / (V.rz + pad)) ** 2 < 1;
}

// ---------- Animal cell shape ---------------------------------------------------
// "Compare with an animal cell" eases the boxy outline into an oval. Each
// point is pulled toward the center by the ratio of the oval to the rounded
// box in its direction: no change at the middle of each side, most at the
// corners. m = 0 is the plant box, m = 1 the rounder animal cell.
// The reference outline is the inside of the membrane, so that outline lands
// exactly on an oval; everything else moves in proportion.
const RA = INNER_W / 2, RB = INNER_H / 2, RR = RADIUS - WALL - MEMBRANE;
function rRoundedRect(c, s) {
  const ac = Math.abs(c), as = Math.abs(s);
  const t = Math.min(ac > 1e-9 ? RA / ac : Infinity, as > 1e-9 ? RB / as : Infinity);
  const x = t * ac, y = t * as;
  if (RR <= 0 || x <= RA - RR || y <= RB - RR) return t;
  // in a rounded corner: meet the corner circle centered (RA - RR, RB - RR)
  const cx = RA - RR, cy = RB - RR;
  const b = ac * cx + as * cy, q = cx * cx + cy * cy - RR * RR;
  return b + Math.sqrt(Math.max(0, b * b - q));
}
const rOval = (c, s) => 1 / Math.sqrt((c / RA) ** 2 + (s / RB) ** 2);
export function roundFactor(x, y) {
  const len = Math.hypot(x, y);
  if (len < 1e-6) return 1;
  const c = x / len, s = y / len;
  return rOval(c, s) / rRoundedRect(c, s);
}
export function morphXY(x, y, m) {
  if (!m) return [x, y];
  const k = 1 + (roundFactor(x, y) - 1) * m;
  return [x * k, y * k];
}

// ---------- Follow a protein -----------------------------------------------------
// The route the marker travels, one leg per tour stop (cell units, on the cut face).
export const PROTEIN_LEGS = [
  [[-2.45, 0.72]],                                                   // 1. instructions in the nucleus
  [[-2.45, 0.72], [-2.0, 0.66], [-1.66, 0.6]],                       // 2. out through a nuclear pore
  [[-1.66, 0.6], [-1.5, 0.38], [-1.49, 0.16]],                       // 3. to a ribosome on the rough ER
  [[-1.49, 0.16], [-1.69, -0.26], [-2.24, -0.54]],                   // 4. inside the ER
  [[-2.24, -0.54], [-2.6, -0.88], [-2.55, -1.05], [-2.55, -1.38]],   // 5. vesicle to the Golgi
  [[-2.55, -1.38], [-2.5, -1.85], [-2.3, -2.35], [-2.2, -2.62]],     // 6. vesicle to the membrane
];
