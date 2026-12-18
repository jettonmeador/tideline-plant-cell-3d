// The 3D model: a plant cell built from simple three.js shapes, cut open
// like a textbook cross-section. The cut is the plane z = 0; everything in
// front of it is clipped away and the cut faces of big parts get flat caps.
import * as THREE from "three";
import { OrbitControls } from "../vendor/three/addons/OrbitControls.js";
import { mergeGeometries } from "../vendor/three/addons/BufferGeometryUtils.js";
import * as L from "./layout.js";
import { PARTS, PART_BY_ID } from "./content.js";
import { readToken, readDuration } from "./tokens.js";

const CUT_Z = 0.003; // caps sit just in front of the cut so they never flicker

export function createView3D(stage, { onHover, onPick, onSlow, onFrame }) {
  // ---------- Renderer, scene, camera -------------------------------------
  const canvas = document.createElement("canvas");
  canvas.className = "stage__canvas";
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "img");
  canvas.setAttribute(
    "aria-label",
    "3D model of a plant cell, cut open to show 10 numbered parts. When the model has focus, use the arrow keys to turn it and the plus and minus keys to zoom. Choose parts from the numbered list."
  );
  stage.prepend(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 0, -1), CUT_Z + 0.001)];

  const color = (name) => new THREE.Color(readToken(name));
  const paper = color("--color-bg");
  renderer.setClearColor(paper, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);

  scene.add(new THREE.HemisphereLight(color("--cell-sky-light"), color("--cell-ground-light"), 1.5));
  const key = new THREE.DirectionalLight(color("--cell-key-light"), 2.1);
  key.position.set(-6, 9, 12);
  scene.add(key);
  const fill = new THREE.DirectionalLight(color("--cell-key-light"), 0.55);
  fill.position.set(9, -3, 6);
  scene.add(fill);

  const cell = new THREE.Group();
  scene.add(cell);

  // ---------- Parts registry ----------------------------------------------
  // Every material belongs to one part. Focus dims the other parts by
  // blending their color toward the page color (they stay opaque, so the
  // model never gets muddy); the animal-cell comparison fades parts out.
  const reg = {};
  PARTS.forEach((p) => (reg[p.id] = { materials: [], meshes: [], hover: 0, dim: 0, fade: 0, t: { hover: 0, dim: 0, fade: 0 } }));

  function mat(part, token, opts = {}) {
    const base = color(token);
    const m = new THREE.MeshStandardMaterial({ color: base.clone(), roughness: 0.78, metalness: 0, ...opts });
    m.userData.base = base;
    m.userData.opacity = opts.opacity ?? 1;
    m.userData.depthWrite = opts.depthWrite ?? true;
    if (m.userData.opacity < 1) { m.transparent = true; m.depthWrite = opts.depthWrite ?? false; }
    reg[part].materials.push(m);
    return m;
  }
  function mesh(part, geo, material, pickable = true) {
    const m = new THREE.Mesh(geo, material);
    m.userData.part = part;
    if (pickable) reg[part].meshes.push(m);
    return m;
  }

  // ---------- Shapes -------------------------------------------------------
  // Straight sides are split into short steps so the animal-cell morph can
  // bend them into an oval (a morph only moves the points that exist).
  function roundedRect(w, h, r, path = new THREE.Shape()) {
    const x = -w / 2, y = -h / 2;
    const line = (x1, y1, x2, y2) => {
      const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / 0.2));
      for (let k = 1; k <= n; k++) path.lineTo(x1 + ((x2 - x1) * k) / n, y1 + ((y2 - y1) * k) / n);
    };
    path.moveTo(x + r, y);
    line(x + r, y, x + w - r, y);
    path.quadraticCurveTo(x + w, y, x + w, y + r);
    line(x + w, y + r, x + w, y + h - r);
    path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    line(x + w - r, y + h, x + r, y + h);
    path.quadraticCurveTo(x, y + h, x, y + h - r);
    line(x, y + h - r, x, y + r);
    path.quadraticCurveTo(x, y, x + r, y);
    return path;
  }
  function ringShape(w, h, r, t) {
    const s = roundedRect(w, h, r);
    s.holes.push(roundedRect(w - 2 * t, h - 2 * t, Math.max(r - t, 0.08), new THREE.Path()));
    return s;
  }
  const extrude = (shape, depth, z0) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 12 });
    g.translate(0, 0, z0);
    return g;
  };

  const unitSphere = new THREE.SphereGeometry(1, 36, 24);
  const unitCircle = new THREE.CircleGeometry(1, 48);
  const unitRing = new THREE.RingGeometry(0.955, 1, 48);

  // An ellipsoid, cut by the plane. Its cap is drawn when it crosses the cut.
  function ellipsoid(part, c, r, outer, { inner, cap, rim, rot = 0 } = {}) {
    const g = new THREE.Group();
    g.position.set(c.x, c.y, c.z);
    g.rotation.z = rot;
    const o = mesh(part, unitSphere, outer);
    o.scale.set(r.x, r.y, r.z);
    g.add(o);
    if (inner) {
      const i = mesh(part, unitSphere, inner);
      i.scale.set(r.x * 0.995, r.y * 0.995, r.z * 0.995);
      g.add(i);
    }
    const crosses = c.z + r.z > 0 && c.z < 0;
    if (cap && crosses) {
      const k = Math.sqrt(1 - (c.z / r.z) ** 2);
      const cm = mesh(part, unitCircle, cap);
      cm.scale.set(r.x * k, r.y * k, 1);
      cm.position.z = -c.z + CUT_Z;
      g.add(cm);
      if (rim) {
        const rm = mesh(part, unitRing, rim);
        rm.scale.set(r.x * k, r.y * k, 1);
        rm.position.z = -c.z + CUT_Z;
        g.add(rm);
      }
    }
    return g;
  }

  // ---------- 1. Cell wall -------------------------------------------------
  const wallSide = mat("wall", "--cell-wall", { roughness: 0.9 });
  const wallCut = mat("wall", "--cell-wall-cut", { roughness: 0.95 });
  cell.add(mesh("wall", extrude(ringShape(L.W, L.H, L.RADIUS, L.WALL), L.DEPTH, -L.DEPTH), [wallCut, wallSide]));
  cell.add(mesh("wall", extrude(roundedRect(L.W, L.H, L.RADIUS), L.WALL, -L.DEPTH - L.WALL), [wallSide, wallSide]));

  // ---------- 2. Cell membrane (see-through) -------------------------------
  const mw = L.W - 2 * L.WALL, mh = L.H - 2 * L.WALL, mr = L.RADIUS - L.WALL;
  const memSide = mat("membrane", "--cell-membrane", { opacity: 0.16, side: THREE.DoubleSide, roughness: 0.35 });
  const memCut = mat("membrane", "--cell-membrane", { opacity: 0.9, roughness: 0.5 });
  const memBack = mat("membrane", "--cell-membrane", { opacity: 0.08, roughness: 0.35 });
  const memRing = mesh("membrane", extrude(ringShape(mw, mh, mr, L.MEMBRANE), L.DEPTH, -L.DEPTH), [memCut, memSide]);
  const memPlate = mesh("membrane", extrude(roundedRect(mw, mh, mr), L.MEMBRANE, -L.DEPTH), [memBack, memBack]);
  cell.add(memRing, memPlate);

  // ---------- 4. Cytoplasm (see-through jelly) ------------------------------
  const cytoDepth = L.DEPTH - L.MEMBRANE;
  // The inside surfaces of the cell, seen through the cut: one pale lining so
  // the floor, back and sides read as the same jelly, not as wall and membrane.
  const liningMat = mat("cytoplasm", "--cell-cytoplasm", { side: THREE.BackSide, roughness: 1 });
  const lining = mesh("cytoplasm", extrude(roundedRect(L.INNER_W + 0.02, L.INNER_H + 0.02, Math.max(mr - L.MEMBRANE, 0.1)), cytoDepth + 0.01, -cytoDepth - 0.01), liningMat);
  cell.add(lining);
  const cyto = mat("cytoplasm", "--cell-cytoplasm", { opacity: 0.3, roughness: 0.6 });
  const cytoMesh = mesh("cytoplasm", extrude(roundedRect(L.INNER_W, L.INNER_H, Math.max(mr - L.MEMBRANE, 0.1)), cytoDepth, -cytoDepth), cyto);
  cytoMesh.renderOrder = 2;
  cell.add(cytoMesh);

  // "Compare with an animal cell" eases the membrane and cytoplasm from the
  // plant's box into an oval. Their outlines are rebuilt from morphed points
  // (see morphXY in layout.js) while the shape changes; bending the plant
  // geometry instead would fold its long, thin cut-face triangles.
  const outline = (w, h, r, m, path) => {
    const pts = roundedRect(w, h, r).getPoints(12).map((p) => { const [x, y] = L.morphXY(p.x, p.y, m); return new THREE.Vector2(x, y); });
    return path ? new THREE.Path(pts) : new THREE.Shape(pts);
  };
  const ir = Math.max(mr - L.MEMBRANE, 0.1);
  const SHAPES = [
    [memRing, (m) => { const s = outline(mw, mh, mr, m); s.holes.push(outline(L.INNER_W, L.INNER_H, ir, m, true)); return extrude(s, L.DEPTH, -L.DEPTH); }],
    [memPlate, (m) => extrude(outline(mw, mh, mr, m), L.MEMBRANE, -L.DEPTH)],
    [lining, (m) => extrude(outline(L.INNER_W + 0.02, L.INNER_H + 0.02, ir, m), cytoDepth + 0.01, -cytoDepth - 0.01)],
    [cytoMesh, (m) => extrude(outline(L.INNER_W, L.INNER_H, ir, m), cytoDepth, -cytoDepth)],
  ];
  function reshapeCell(m) {
    for (const [meshObj, make] of SHAPES) {
      const old = meshObj.geometry;
      meshObj.geometry = make(m);
      old.dispose();
    }
  }

  // Parts that drift gently when motion is allowed.
  // Every placed part also moves with the animal-cell shape change.
  const drifting = [];
  const drift = (obj, amp = 0.03) => {
    obj.userData.home = obj.position.clone();
    obj.userData.phase = drifting.length * 1.7;
    obj.userData.amp = amp;
    drifting.push(obj);
    return obj;
  };

  // ---------- 7. Large central vacuole --------------------------------------
  const V = L.VACUOLE;
  const vac = ellipsoid("vacuole", V, { x: V.rx, y: V.ry, z: V.rz },
    mat("vacuole", "--cell-vacuole", { opacity: 0.5, roughness: 0.2 }), {
      cap: mat("vacuole", "--cell-vacuole", { opacity: 0.72, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -1 }),
      rim: mat("vacuole", "--cell-outline", { opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -2 }),
    });
  vac.children.forEach((c) => (c.renderOrder = 3));
  cell.add(drift(vac, 0));

  // ---------- 3. Nucleus -----------------------------------------------------
  const N = L.NUCLEUS;
  const nuc = ellipsoid("nucleus", N, { x: N.r, y: N.r, z: N.r }, mat("nucleus", "--cell-nucleus", { roughness: 0.6 }), {
    cap: mat("nucleus", "--cell-nucleus-cut", { polygonOffset: true, polygonOffsetFactor: -1 }),
    rim: mat("nucleus", "--cell-nucleus", { polygonOffset: true, polygonOffsetFactor: -2 }),
  });
  const NO = L.NUCLEOLUS;
  nuc.add(ellipsoid("nucleus", { x: NO.x - N.x, y: NO.y - N.y, z: NO.z - N.z + N.z }, { x: NO.r, y: NO.r, z: NO.r },
    mat("nucleus", "--cell-nucleolus"), { cap: mat("nucleus", "--cell-nucleolus", { polygonOffset: true, polygonOffsetFactor: -3 }) }));
  // the nucleolus group was placed relative to the nucleus; fix its z so the cap lands on the cut
  nuc.children[nuc.children.length - 1].position.z = NO.z - N.z;
  cell.add(drift(nuc, 0.015));

  // ---------- 5. Chloroplasts -------------------------------------------------
  const CS = L.CHLOROPLAST_SIZE;
  const chlOuter = mat("chloroplast", "--cell-chloroplast", { roughness: 0.55 });
  const chlInner = mat("chloroplast", "--cell-chloroplast-inner", { side: THREE.BackSide, roughness: 0.8 });
  const grana = mat("chloroplast", "--cell-grana", { roughness: 0.7 });
  // three stacks of thin discs, merged into one shape
  const discs = [];
  for (const gx of [-0.27, 0, 0.27]) {
    for (let k = 0; k < 4; k++) {
      // side view of a granum: discs stacked across the chloroplast
      const d = new THREE.CylinderGeometry(0.085, 0.085, 0.026, 14);
      d.translate(gx, -0.06 + k * 0.04, 0);
      discs.push(d);
    }
  }
  const granaGeo = mergeGeometries(discs);
  const chlGroups = [];
  for (const c of L.CHLOROPLASTS) {
    const g = ellipsoid("chloroplast", c, { x: CS.rx, y: CS.ry, z: CS.rz }, chlOuter, { inner: chlInner, rot: c.rot });
    if (c.z + CS.rz > 0) {
      const gr = mesh("chloroplast", granaGeo, grana);
      gr.position.z = -c.z - 0.03;
      g.add(gr);
    }
    chlGroups.push(g);
    cell.add(drift(g, 0.035));
  }

  // ---------- 6. Mitochondria -------------------------------------------------
  const MS = L.MITO_SIZE;
  const mitoGeo = new THREE.CapsuleGeometry(MS.r, MS.length, 8, 20);
  mitoGeo.rotateZ(Math.PI / 2);
  const mitoOuter = mat("mitochondria", "--cell-mitochondria", { roughness: 0.55 });
  const mitoInner = mat("mitochondria", "--cell-mitochondria-inner", { side: THREE.BackSide });
  const cristaeMat = mat("mitochondria", "--cell-mitochondria", { roughness: 0.7 });
  const folds = [];
  for (let k = 0; k < 5; k++) {
    const b = new THREE.BoxGeometry(0.035, MS.r * 1.35, MS.r * 1.6);
    b.translate(-0.3 + k * 0.15, k % 2 ? 0.07 : -0.07, 0);
    folds.push(b);
  }
  const cristaeGeo = mergeGeometries(folds);
  const mitoGroups = [];
  for (const c of L.MITOCHONDRIA) {
    const g = new THREE.Group();
    mitoGroups.push(g);
    g.position.set(c.x, c.y, c.z);
    g.rotation.z = c.rot;
    g.add(mesh("mitochondria", mitoGeo, mitoOuter));
    const inner = mesh("mitochondria", mitoGeo, mitoInner);
    inner.scale.setScalar(0.99);
    g.add(inner);
    if (c.z + MS.r > 0) g.add(mesh("mitochondria", cristaeGeo, cristaeMat));
    cell.add(drift(g, 0.035));
  }

  // ---------- 9. Endoplasmic reticulum -----------------------------------------
  const erMat = mat("er", "--cell-er", { side: THREE.DoubleSide, roughness: 0.6 });
  const SHEET = 0.42; // how far each ER sheet reaches back from the cut
  const er = new THREE.Group();
  er.position.set(N.x, N.y, 0);
  const ribosomeSpots = [];
  const erArcs = [];
  const rnd = L.seeded(7);
  for (const a of L.ER_ARCS) {
    const arc = a.end - a.start;
    const t = new THREE.TorusGeometry(a.r, 0.05, 6, 64, arc);
    const m = mesh("er", t, erMat);
    m.rotation.z = a.start;
    m.scale.z = SHEET / 0.05;
    m.position.z = -SHEET * 0.75;
    er.add(m);
    erArcs.push(m);
    // ribosomes along both edges of each sheet (this is what makes it "rough")
    for (let ang = a.start + 0.05; ang < a.end; ang += 0.14) {
      for (const side of [-1, 1]) {
        const rr = a.r + side * 0.085;
        ribosomeSpots.push([N.x + Math.cos(ang) * rr, N.y + Math.sin(ang) * rr, -0.04 - rnd() * 0.5]);
      }
    }
  }
  for (const pts of L.SMOOTH_ER) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x - N.x, y - N.y, -0.05)));
    er.add(mesh("er", new THREE.TubeGeometry(curve, 40, 0.07, 8, false), erMat));
  }
  er.userData.follow = { x: L.NUCLEUS.x, y: L.NUCLEUS.y }; // the ER wraps the nucleus, so it moves with it
  cell.add(drift(er, 0));

  // ---------- 10. Golgi apparatus ---------------------------------------------
  const G = L.GOLGI;
  const golgiMat = mat("golgi", "--cell-golgi", { side: THREE.DoubleSide, roughness: 0.5 });
  const golgi = new THREE.Group();
  golgi.position.set(G.x, G.y, 0);
  for (const r of G.radii) {
    const t = new THREE.TorusGeometry(r, 0.055, 6, 40, G.arc);
    const m = mesh("golgi", t, golgiMat);
    m.rotation.z = G.angle - G.arc / 2;
    m.scale.z = 0.5 / 0.055;
    m.position.z = -0.32;
    golgi.add(m);
  }
  const vesGeo = new THREE.SphereGeometry(0.085, 14, 10);
  for (const [x, y] of L.GOLGI_VESICLES) {
    const v = mesh("golgi", vesGeo, golgiMat);
    v.position.set(x - G.x, y - G.y, -0.12);
    golgi.add(v);
  }
  cell.add(drift(golgi, 0.012));

  // ---------- 8. Ribosomes (one instanced mesh) --------------------------------
  const rnd2 = L.seeded(42);
  const insideNucleus = (x, y, z, pad) => (x - N.x) ** 2 + (y - N.y) ** 2 + (z - N.z) ** 2 < (N.r + pad) ** 2;
  let tries = 0;
  while (ribosomeSpots.length < 330 && tries++ < 4000) {
    const x = (rnd2() - 0.5) * (L.INNER_W - 0.3);
    const y = (rnd2() - 0.5) * (L.INNER_H - 0.3);
    const z = -0.05 - rnd2() * (L.DEPTH - 0.4);
    // nothing behind the see-through vacuole, so no dot looks as if it is inside it
    if (L.overVacuole(x, y, 0.12) || insideNucleus(x, y, z, 0.12)) continue;
    ribosomeSpots.push([x, y, z]);
  }
  const RC = L.RIBOSOME_CLUSTER;
  for (let k = 0; k < RC.count; k++) {
    const ang = (k / RC.count) * Math.PI * 2;
    ribosomeSpots.push([RC.x + Math.cos(ang) * RC.spread * 0.6, RC.y + Math.sin(ang) * RC.spread * 0.45, -0.06]);
  }
  const riboMat = mat("ribosomes", "--cell-ribosome", { roughness: 0.6 });
  const ribo = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 1), riboMat, ribosomeSpots.length);
  ribo.userData.part = "ribosomes";
  reg.ribosomes.meshes.push(ribo);
  const tmp = new THREE.Object3D();
  function placeRibosomes(m) {
    ribosomeSpots.forEach(([x, y, z], i) => {
      const [mx, my] = L.morphXY(x, y, m);
      tmp.position.set(mx, my, z);
      tmp.updateMatrix();
      ribo.setMatrixAt(i, tmp.matrix);
    });
    ribo.instanceMatrix.needsUpdate = true;
    ribo.computeBoundingSphere();
  }
  placeRibosomes(0);
  cell.add(ribo);

  // ---------- Numbered pins (HTML, decorative: the list is the control) ----------
  const pinLayer = document.createElement("div");
  pinLayer.className = "stage__pins";
  pinLayer.setAttribute("aria-hidden", "true");
  stage.append(pinLayer);
  const pins = {};
  for (const p of PARTS) {
    const el = document.createElement("span");
    el.className = "stage__pin";
    el.textContent = p.number;
    el.dataset.part = p.id;
    pinLayer.append(el);
    pins[p.id] = { el, home: L.ANCHORS[p.id], pos: new THREE.Vector3() };
  }

  const tip = document.createElement("div");
  tip.className = "stage__tip";
  tip.setAttribute("aria-hidden", "true");
  tip.hidden = true;
  stage.append(tip);

  // ---------- Controls -----------------------------------------------------------
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.rotateSpeed = 0.6;
  controls.zoomSpeed = 0.8;
  controls.minAzimuthAngle = -1.05;
  controls.maxAzimuthAngle = 1.05;
  controls.minPolarAngle = 0.45;
  controls.maxPolarAngle = 2.05;
  controls.minDistance = 2.5;
  controls.screenSpacePanning = true;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

  const HOME_DIR = new THREE.Vector3(0.34, 0.24, 1).normalize();
  const HOME_TARGET = new THREE.Vector3(0.1, 0.05, -1.2);
  let homeDistance = 20;

  function fitDistance() {
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const th = Math.tan(vfov / 2);
    const byH = (L.H * 1.32) / 2 / th;
    const byW = (L.W * 1.2) / 2 / (th * camera.aspect);
    return Math.max(byH, byW);
  }

  // ---------- Camera glide -------------------------------------------------------
  let glide = null;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  function glideTo(target, position) {
    const ms = readDuration("--duration-camera");
    if (ms <= 0) {
      controls.target.copy(target);
      camera.position.copy(position);
      controls.update();
      glide = null;
      wake();
      return;
    }
    glide = { t0: performance.now(), ms, fromT: controls.target.clone(), fromP: camera.position.clone(), toT: target.clone(), toP: position.clone() };
    wake();
  }
  controls.addEventListener("start", () => (glide = null));

  // Frame a part so it fills about 40% of the view, with the cell around it.
  // Parts as big as the cell (wall, membrane, cytoplasm, vacuole) use the
  // whole-cell view. Small parts are framed as if at least MIN_SPAN wide so
  // there is always some cell around them.
  const FRACTION = 0.4, MIN_SPAN = 1.3;
  const WHOLE = new Set(["wall", "membrane", "cytoplasm"]);
  const box = new THREE.Box3(), tmpBox = new THREE.Box3();
  function representative(id) {
    const near = (list) => {
      const a = L.ANCHORS[id];
      return list.reduce((best, g) => (g.position.distanceTo(new THREE.Vector3(a.x, a.y, 0)) < best.position.distanceTo(new THREE.Vector3(a.x, a.y, 0)) ? g : best));
    };
    if (id === "nucleus") return nuc;
    if (id === "vacuole") return vac;
    if (id === "golgi") return golgi;
    if (id === "chloroplast") return near(chlGroups);
    if (id === "mitochondria") return near(mitoGroups);
    return null;
  }
  function partBox(id, picked) {
    box.makeEmpty();
    if (picked && picked.point && id === "ribosomes") {
      box.setFromCenterAndSize(picked.point, new THREE.Vector3(0.4, 0.4, 0.1));
      return box;
    }
    if (id === "ribosomes") {
      const RC = L.RIBOSOME_CLUSTER;
      const [x, y] = L.morphXY(RC.x, RC.y, morph);
      return box.setFromCenterAndSize(new THREE.Vector3(x, y, -0.1), new THREE.Vector3(RC.spread * 1.4, RC.spread * 1.2, 0.1));
    }
    if (id === "er") { for (const m of erArcs) box.union(tmpBox.setFromObject(m)); return box; }
    const obj = (picked && picked.obj) || representative(id);
    return box.setFromObject(obj);
  }
  function frameBox(b, { fraction = FRACTION, minSpan = MIN_SPAN } = {}) {
    const size = b.getSize(new THREE.Vector3()), center = b.getCenter(new THREE.Vector3());
    const th = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const w = Math.max(size.x, minSpan), h = Math.max(size.y, minSpan * 0.75);
    let d = Math.max(h / fraction / 2 / th, w / fraction / 2 / (th * camera.aspect));
    d = THREE.MathUtils.clamp(d, controls.minDistance + 0.5, homeDistance);
    const target = new THREE.Vector3(center.x, center.y, Math.min(-0.25, center.z));
    // at the whole-cell distance, keep the whole-cell aim so the cell stays centered
    if (d >= homeDistance - 0.01) target.lerp(HOME_TARGET, 0.6);
    glideTo(target, target.clone().addScaledVector(HOME_DIR, d));
  }
  function focusPart(id, picked) {
    if (WHOLE.has(id)) return resetView();
    frameBox(partBox(id, picked));
  }
  function focusPoint(x, y, span = 3) {
    const [mx, my] = L.morphXY(x, y, morph);
    frameBox(new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(mx, my, -0.2), new THREE.Vector3(span, span * 0.75, 0.1)), { minSpan: 0 });
  }
  function resetView() {
    glideTo(HOME_TARGET, HOME_TARGET.clone().addScaledVector(HOME_DIR, homeDistance));
  }

  // ---------- Size -------------------------------------------------------------------
  let lowPower = false;
  function resize() {
    const r = stage.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    renderer.setPixelRatio(lowPower ? Math.min(window.devicePixelRatio, 1) : Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const prev = homeDistance;
    homeDistance = fitDistance();
    // Tall (phone) stages frame the cell a little lower than wide ones.
    HOME_TARGET.y = camera.aspect < 1.2 ? -0.2 : 0.05;
    controls.maxDistance = homeDistance * 1.7;
    if (!sized) {
      sized = true;
      controls.target.copy(HOME_TARGET);
      camera.position.copy(HOME_TARGET).addScaledVector(HOME_DIR, homeDistance);
    } else if (prev && Math.abs(prev - homeDistance) > 0.01) {
      const off = camera.position.clone().sub(controls.target).multiplyScalar(homeDistance / prev);
      camera.position.copy(controls.target).add(off);
    }
    controls.update();
    wake();
  }
  let sized = false;
  const ro = new ResizeObserver(resize);
  ro.observe(stage);

  // ---------- Picking ---------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pickables = Object.values(reg).flatMap((r) => r.meshes);
  const LAYER_PARTS = new Set(["cytoplasm", "membrane", "wall"]);
  // Returns the part the learner sees in front at a screen point, plus the
  // exact object (which chloroplast, which mitochondrion) and the hit point.
  // Hits are sorted nearest first. Only the see-through layers (membrane,
  // cytoplasm) let a click pass through to whatever sits right behind them.
  const groupOf = (o) => {
    for (let n = o; n; n = n.parent) if (chlGroups.includes(n) || mitoGroups.includes(n)) return n;
    return null;
  };
  function partAt(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(pickables, false).filter((h) => h.point.z <= CUT_Z + 0.002 && reg[h.object.userData.part].fade < 0.5);
    if (!hits.length) return null;
    const out = (h, id = h.object.userData.part) => ({ id, obj: groupOf(h.object), point: h.point.clone() });
    const first = hits[0].object.userData.part;
    if (first !== "cytoplasm" && first !== "membrane") return out(hits[0]);
    const inner = hits.find((h) => !LAYER_PARTS.has(h.object.userData.part));
    if (inner) return out(inner);
    return out(hits[0], first === "membrane" && hits[0].point.z > -0.05 ? "membrane" : "cytoplasm");
  }
  let lastPick = null;
  let labeler = (id) => PART_BY_ID[id].number + ". " + PART_BY_ID[id].name;

  let dimOthers = true, hoverId = null, selectedId = null, compare = false, motion = true, active = true;
  let pointer = null, down = null;
  canvas.addEventListener("pointermove", (e) => {
    pointer = { x: e.clientX, y: e.clientY, type: e.pointerType };
    if (e.pointerType === "mouse") queueHover();
  });
  canvas.addEventListener("pointerleave", () => {
    pointer = null;
    if (hoverId) { hoverId = null; onHover(null); }
    tip.hidden = true;
    canvas.style.cursor = "";
  });
  canvas.addEventListener("pointerdown", (e) => (down = { x: e.clientX, y: e.clientY, t: performance.now() }));
  canvas.addEventListener("pointerup", (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const quick = performance.now() - down.t < 600;
    down = null;
    if (moved > 7 || !quick) return;
    const hit = partAt(e.clientX, e.clientY);
    if (hit) { lastPick = hit; onPick(hit.id, "model"); }
  });
  let hoverQueued = false;
  function queueHover() {
    if (hoverQueued) return;
    hoverQueued = true;
    requestAnimationFrame(() => {
      hoverQueued = false;
      if (!pointer || down) return;
      const id = partAt(pointer.x, pointer.y)?.id ?? null;
      canvas.style.cursor = id ? "pointer" : "";
      if (id !== hoverId) { hoverId = id; onHover(id); }
      if (id) {
        const r = stage.getBoundingClientRect();
        tip.textContent = labeler(id);
        tip.hidden = false;
        tip.style.transform = `translate(${pointer.x - r.left}px, ${pointer.y - r.top}px)`;
      } else tip.hidden = true;
    });
  }

  // Keyboard: arrows turn, + and - zoom (when the model has focus).
  const sph = new THREE.Spherical();
  function rotate(dTheta, dPhi) {
    glide = null;
    const off = camera.position.clone().sub(controls.target);
    sph.setFromVector3(off);
    sph.theta = THREE.MathUtils.clamp(sph.theta + dTheta, controls.minAzimuthAngle, controls.maxAzimuthAngle);
    sph.phi = THREE.MathUtils.clamp(sph.phi + dPhi, controls.minPolarAngle, controls.maxPolarAngle);
    off.setFromSpherical(sph);
    camera.position.copy(controls.target).add(off);
    controls.update();
    wake();
  }
  function zoom(f) {
    glide = null;
    const off = camera.position.clone().sub(controls.target);
    const len = THREE.MathUtils.clamp(off.length() * f, controls.minDistance, controls.maxDistance);
    camera.position.copy(controls.target).add(off.setLength(len));
    controls.update();
    wake();
  }
  canvas.addEventListener("keydown", (e) => {
    const k = e.key;
    if (k === "ArrowLeft") rotate(-0.12, 0);
    else if (k === "ArrowRight") rotate(0.12, 0);
    else if (k === "ArrowUp") rotate(0, -0.1);
    else if (k === "ArrowDown") rotate(0, 0.1);
    else if (k === "+" || k === "=") zoom(0.85);
    else if (k === "-" || k === "_") zoom(1.18);
    else return;
    e.preventDefault();
  });

  // ---------- Part states -----------------------------------------------------------
  const tmpColor = new THREE.Color();
  function applyPart(id) {
    const r = reg[id];
    for (const m of r.materials) {
      m.color.copy(m.userData.base).lerp(paper, r.dim * 0.8);
      m.emissive.copy(m.userData.base).multiplyScalar(r.hover * 0.32);
      const op = m.userData.opacity * (1 - r.fade * 0.93);
      const shouldBeTransparent = op < 0.999;
      if (m.transparent !== shouldBeTransparent) { m.transparent = shouldBeTransparent; m.needsUpdate = true; }
      m.opacity = op;
      m.depthWrite = shouldBeTransparent ? false : m.userData.depthWrite;
    }
    for (const mesh of r.meshes) mesh.visible = r.fade < 0.995;
    pins[id].el.classList.toggle("is-faded", r.t.fade > 0.5);
  }
  function setTargets() {
    for (const p of PARTS) {
      const r = reg[p.id];
      r.t.hover = hoverId === p.id || selectedId === p.id ? 1 : 0;
      r.t.dim = dimOthers && selectedId && selectedId !== p.id && !["cytoplasm"].includes(p.id) ? 1 : 0;
      if (selectedId && selectedId !== "cytoplasm" && p.id === "cytoplasm") r.t.dim = 0.4;
      r.t.fade = compare && !p.animal ? 1 : 0;
      pins[p.id].el.classList.toggle("is-hover", hoverId === p.id);
      pins[p.id].el.classList.toggle("is-selected", selectedId === p.id);
    }
    wake();
  }
  PARTS.forEach((p) => applyPart(p.id));

  // ---------- Loop -------------------------------------------------------------------
  // Renders only while something is moving: a glide, damping, fades or the
  // idle drift. In low power mode the idle drift stops, so a still model
  // costs nothing.
  let raf = 0, last = performance.now(), idleUntil = 0, driftDirty = false;
  let morph = 0, morphTarget = 0, lastShape = 0;
  function applyMorph() {
    const m = ease(morph);
    if (m !== lastShape) { reshapeCell(m); lastShape = m; }
    placeRibosomes(m);
    for (const p of PARTS) {
      const h = pins[p.id].home;
      const [x, y] = L.morphXY(h.x, h.y, m);
      pins[p.id].pos.set(x, y, h.z);
    }
  }
  applyMorph();
  const v = new THREE.Vector3();
  const fps = { frames: 0, start: 0, checked: false };
  function wake() {
    idleUntil = performance.now() + 400;
    if (!raf && active) raf = requestAnimationFrame(frame);
  }
  controls.addEventListener("change", wake);

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    let busy = false;

    if (glide) {
      const t = Math.min(1, (now - glide.t0) / glide.ms);
      const k = ease(t);
      controls.target.lerpVectors(glide.fromT, glide.toT, k);
      camera.position.lerpVectors(glide.fromP, glide.toP, k);
      if (t >= 1) glide = null;
      busy = true;
    }
    controls.update();

    // part state tweens
    const fadeMs = readDuration("--duration-fade");
    const step = fadeMs <= 0 ? 1 : 1 - Math.exp((-dt * 1000 * 4.5) / fadeMs);
    for (const p of PARTS) {
      const r = reg[p.id];
      let changed = false;
      for (const key of ["hover", "dim", "fade"]) {
        const d = r.t[key] - r[key];
        if (Math.abs(d) > 0.002) { r[key] += d * step; changed = true; }
        else if (d !== 0) { r[key] = r.t[key]; changed = true; }
      }
      if (changed) { applyPart(p.id); busy = true; }
    }

    // animal-cell shape change
    let morphMoved = false;
    if (morph !== morphTarget) {
      const ms = readDuration("--duration-morph");
      const d = ms <= 0 ? 1 : (dt * 1000) / ms;
      morph = morphTarget > morph ? Math.min(morphTarget, morph + d) : Math.max(morphTarget, morph - d);
      applyMorph();
      morphMoved = busy = true;
    }

    const idle = motion && !lowPower && readDuration("--duration-idle") > 0;
    if (idle || morphMoved || driftDirty) {
      const period = Math.max(1, readDuration("--duration-idle")) / 1000;
      const w = (Math.PI * 2) / period;
      const s = now / 1000;
      const m = ease(morph);
      for (const o of drifting) {
        const h = o.userData.home;
        const f = o.userData.follow || h;
        const [fx, fy] = L.morphXY(f.x, f.y, m);
        const hx = h.x + fx - f.x, hy = h.y + fy - f.y;
        const a = idle ? o.userData.amp : 0;
        o.position.x = hx + Math.sin(s * w * 0.7 + o.userData.phase) * a;
        o.position.y = hy + Math.cos(s * w * 0.5 + o.userData.phase) * a;
      }
      driftDirty = idle;
      if (idle) busy = true;
    }

    renderer.render(scene, camera);
    placePins();
    onFrame?.();

    // If the first few seconds run slowly, suggest low power mode.
    if (!fps.checked && !lowPower && idle) {
      if (!fps.start) fps.start = now;
      fps.frames++;
      if (now - fps.start > 3500) {
        fps.checked = true;
        const rate = (fps.frames * 1000) / (now - fps.start);
        if (rate < 26) onSlow?.(rate);
      }
    }

    if (busy || now < idleUntil) raf = requestAnimationFrame(frame);
  }

  function placePins() {
    const r = stage.getBoundingClientRect();
    for (const p of PARTS) {
      const pin = pins[p.id];
      v.copy(pin.pos);
      cell.localToWorld(v);
      v.project(camera);
      const show = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
      pin.el.style.display = show ? "" : "none";
      if (show) pin.el.style.transform = `translate(${((v.x + 1) / 2) * r.width}px, ${((1 - v.y) / 2) * r.height}px)`;
    }
  }

  // Pause when the tab is hidden.
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });

  return {
    kind: "3d",
    setHover(id) { hoverId = id; setTargets(); },
    // dim: fade the other parts back (off in the challenge, where learners
    // need every part's real color to follow the hints)
    setSelected(id, { focus = true, dim = true } = {}) {
      selectedId = id;
      dimOthers = dim;
      setTargets();
      const picked = lastPick && lastPick.id === id ? lastPick : null;
      lastPick = null;
      if (focus) id ? focusPart(id, picked) : resetView();
    },
    setCompare(on) { compare = on; morphTarget = on ? 1 : 0; setTargets(); },
    setLabeler(fn) { labeler = fn; },
    focusPoint,
    // Screen position (in stage pixels) of a point given in plant-cell
    // coordinates; follows the animal-cell shape change.
    project(x, y, z) {
      const [mx, my] = L.morphXY(x, y, ease(morph));
      v.set(mx, my, z);
      cell.localToWorld(v);
      v.project(camera);
      const r = stage.getBoundingClientRect();
      return { x: ((v.x + 1) / 2) * r.width, y: ((1 - v.y) / 2) * r.height, visible: v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 };
    },
    wake,
    setLowPower(on) { lowPower = on; resize(); wake(); },
    setMotion(on) { motion = on; wake(); },
    setActive(on) { active = on; if (on) { resize(); wake(); } },
    resetView,
    zoom,
    rotate,
    focusCanvas() { canvas.focus(); },
  };
}
