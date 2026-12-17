// Reads design values from tokens.css so the scripts never hard-code them.
const cache = new Map();
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
reduce.addEventListener?.("change", () => cache.clear());

export function readToken(name) {
  if (!cache.has(name)) cache.set(name, getComputedStyle(document.documentElement).getPropertyValue(name).trim());
  return cache.get(name);
}

// "1100ms" -> 1100, "6s" -> 6000. Motion tokens drop to 0 under reduced motion.
export function readDuration(name) {
  const v = readToken(name);
  const n = parseFloat(v) || 0;
  return v.endsWith("ms") ? n : n * 1000;
}

export const prefersReducedMotion = () => reduce.matches;
export function onMotionPreferenceChange(fn) { reduce.addEventListener?.("change", fn); }
