// Can this device draw the 3D model? Kept apart from view3d.js so the page
// can decide before it downloads three.js.
export function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch {
    return false;
  }
}
