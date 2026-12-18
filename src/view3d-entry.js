// Entry for dist/view3d.js: three.js and the 3D model. The page loads this
// second bundle only on devices that can show 3D (see loadView3D in app.js).
import { createView3D } from "./view3d.js";

window.TidelineView3D = { createView3D };
