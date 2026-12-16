import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/* ============================================================
   Aurelia Heights — interactive 3D real-estate demo
   Exterior tower + interior rooms + dollhouse layout.
   Everything is procedural (no external model/image files),
   so it runs standalone on GitHub Pages.
   ============================================================ */

const wrap = document.getElementById('canvasWrap');
const canvas = document.getElementById('scene');
const loadingEl = document.getElementById('viewerLoading');

const state = {
  view: 'exterior',
  room: 'hall',
  floor: 12,
  type: '3BHK',
  ready: false,
};

const FLAT_TYPES = {
  '2BHK': { label: '2 BHK', area: '1,150 sq. ft.', facing: 'West · City view', rooms: '2 Bed · 2 Bath', baseLakh: 76, bandWidth: 8.5, bandX: -13.5 },
  '3BHK': { label: '3 BHK', area: '1,680 sq. ft.', facing: 'East · Sea view', rooms: '3 Bed · 3 Bath', baseLakh: 112, bandWidth: 12, bandX: -6 },
  '4BHK': { label: '4 BHK', area: '2,350 sq. ft.', facing: 'North-East · Bay view', rooms: '4 Bed · 4 Bath', baseLakh: 164, bandWidth: 18, bandX: -5 },
};

const ROOMS = {
  hall:     { title: 'Living Hall',    desc: 'A generous living space opening onto the deck balcony, with a media wall, lounge seating and warm evening light.', target: [-4.9, 0.6, 0.8], cam: [-3.6, 5.4, 10.2] },
  master:   { title: 'Master Bedroom', desc: 'King bed, full-height wardrobe wall, reading corner and an attached bath with a soaking tub.', target: [-5.7, 0.6, -3.6], cam: [-5.6, 6.6, 2.8] },
  bedroom2: { title: 'Bedroom 2',      desc: 'A calm second bedroom with a study desk by the window — perfect for kids or guests.', target: [1.1, 0.6, -3.6], cam: [1.2, 6.6, 2.8] },
  kitchen:  { title: 'Kitchen',        desc: 'Modular L-shaped kitchen with quartz counters, tall pantry unit and a breakfast ledge.', target: [6.7, 0.5, -2.9], cam: [4.9, 7.2, 4.4] },
  bathroom: { title: 'Bathroom',       desc: 'Spa-style master bath — soaking tub, rain shower zone, floating vanity and back-lit mirror.', target: [-2.1, 0.5, -4.0], cam: [-2.0, 5.8, 1.8] },
  balcony:  { title: 'Deck Balcony',   desc: 'A wide sit-out deck for morning coffee and sunset views, with planters and lounge chairs.', target: [-2.8, 0.5, 4.2], cam: [-2.5, 4.8, 11.8] },
};

/* ---------------- renderer / scene / camera ---------------- */

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch (err) {
  loadingEl.querySelector('p').textContent = 'WebGL is not available in this browser, so the 3D tour cannot load.';
  throw err;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xdfe9f2, 120, 320);

const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 600);
camera.position.set(46, 30, 58);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 18;
controls.maxDistance = 150;
controls.target.set(-2, 16, -4);

/* sky dome with a soft vertical gradient */
{
  const skyGeo = new THREE.SphereGeometry(420, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(0x7fb2e5) },
      mid: { value: new THREE.Color(0xcfe2f2) },
      bottom: { value: new THREE.Color(0xf3e8cf) },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: [
      'uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; varying vec3 vP;',
      'void main(){ float h = normalize(vP).y;',
      ' vec3 c = h > 0.12 ? mix(mid, top, smoothstep(0.12, 0.65, h)) : mix(bottom, mid, smoothstep(-0.08, 0.12, h));',
      ' gl_FragColor = vec4(c, 1.0); }',
    ].join('\n'),
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));
}

/* ---------------- lights ---------------- */

const hemi = new THREE.HemisphereLight(0xcfe4ff, 0xe8dcc2, 0.95);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
sun.position.set(55, 80, 40);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun);
scene.add(sun.target);

const fill = new THREE.DirectionalLight(0xbcd4ff, 0.35);
fill.position.set(-40, 30, -50);
scene.add(fill);

function setSunForView(view) {
  const cam = sun.shadow.camera;
  if (view === 'exterior') {
    sun.position.set(55, 80, 40);
    sun.target.position.set(0, 0, 0);
    cam.left = -62; cam.right = 62; cam.top = 62; cam.bottom = -62;
    cam.near = 10; cam.far = 260;
  } else {
    sun.position.set(14, 22, 12);
    sun.target.position.set(0, 0, 0);
    cam.left = -15; cam.right = 15; cam.top = 15; cam.bottom = -15;
    cam.near = 2; cam.far = 70;
  }
  cam.updateProjectionMatrix();
}

/* ---------------- shared materials & helpers ---------------- */

const M = {
  ivory:     new THREE.MeshStandardMaterial({ color: 0xf2ead9, roughness: 0.85 }),
  ivoryDark: new THREE.MeshStandardMaterial({ color: 0xdccdb2, roughness: 0.9 }),
  navy:      new THREE.MeshStandardMaterial({ color: 0x1a2650, roughness: 0.7 }),
  ink:       new THREE.MeshStandardMaterial({ color: 0x101830, roughness: 0.65 }),
  gold:      new THREE.MeshStandardMaterial({ color: 0xc9a24b, roughness: 0.35, metalness: 0.65 }),
  glass:     new THREE.MeshStandardMaterial({ color: 0x33506e, roughness: 0.15, metalness: 0.4 }),
  glassLit:  new THREE.MeshStandardMaterial({ color: 0xffd98a, roughness: 0.4, emissive: 0xffb84d, emissiveIntensity: 0.85 }),
  glassRail: new THREE.MeshStandardMaterial({ color: 0x9fc6dd, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.45 }),
  concrete:  new THREE.MeshStandardMaterial({ color: 0xb9b4a8, roughness: 0.95 }),
  road:      new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 1 }),
  lawn:      new THREE.MeshStandardMaterial({ color: 0x6fae5e, roughness: 1 }),
  lawnDark:  new THREE.MeshStandardMaterial({ color: 0x558c49, roughness: 1 }),
  water:     new THREE.MeshStandardMaterial({ color: 0x2e9bc6, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.92 }),
  trunk:     new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 1 }),
  leaf:      new THREE.MeshStandardMaterial({ color: 0x3f7d3a, roughness: 1 }),
  leafLight: new THREE.MeshStandardMaterial({ color: 0x5da24f, roughness: 1 }),
  white:     new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
};

function box(parent, mat, w, h, d, x, y, z, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  if (opts.ry) mesh.rotation.y = opts.ry;
  mesh.castShadow = opts.cast !== false;
  mesh.receiveShadow = opts.receive !== false;
  parent.add(mesh);
  return mesh;
}

function cyl(parent, mat, rTop, rBottom, h, x, y, z, seg = 20) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/* deterministic pseudo-random so the scene looks the same every load */
let seed = 42;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

/* ============================================================
   EXTERIOR — towers, podium, pool, landscape, road
   ============================================================ */

const exteriorGroup = new THREE.Group();
scene.add(exteriorGroup);

const TOWER = { x: -6, z: -6, w: 24, d: 16, floors: 18, floorH: 3, podiumH: 6 };

function buildTower(parent, cx, cz, w, d, floors, baseY, accentEvery) {
  const g = new THREE.Group();
  parent.add(g);
  const floorH = 3;
  const H = floors * floorH;

  /* core */
  box(g, M.ivory, w, H, d, cx, baseY + H / 2, cz);
  /* navy crown + gold trim */
  box(g, M.navy, w + 0.7, 1.6, d + 0.7, cx, baseY + H + 0.8, cz);
  box(g, M.gold, w + 0.9, 0.28, d + 0.9, cx, baseY + H + 0.05, cz, { cast: false });
  box(g, M.ink, w * 0.42, 1.8, d * 0.5, cx, baseY + H + 2.4, cz);

  /* vertical fins on the front face */
  const finCount = Math.floor(w / 4);
  for (let i = 0; i <= finCount; i++) {
    const fx = cx - w / 2 + (i * w) / finCount;
    box(g, i % accentEvery === 0 ? M.gold : M.ivoryDark, 0.34, H, 0.5, fx, baseY + H / 2, cz + d / 2 + 0.22, { cast: false });
  }

  /* floor slabs + balconies + windows (instanced) */
  const cols = Math.floor(w / 3.4);
  const slabGeo = new THREE.BoxGeometry(w + 0.8, 0.32, d + 0.8);
  const slabs = new THREE.InstancedMesh(slabGeo, M.ivoryDark, floors);
  const balcGeo = new THREE.BoxGeometry(2.7, 0.24, 1.5);
  const balcs = new THREE.InstancedMesh(balcGeo, M.concrete, floors * cols);
  const railGeo = new THREE.BoxGeometry(2.7, 0.95, 0.07);
  const rails = new THREE.InstancedMesh(railGeo, M.glassRail, floors * cols);
  const winGeo = new THREE.BoxGeometry(1.9, 2.0, 0.1);
  const winDark = [];
  const winLit = [];
  const sideWinGeo = new THREE.BoxGeometry(0.1, 1.8, 1.7);

  const m4 = new THREE.Matrix4();
  let bi = 0;
  for (let f = 0; f < floors; f++) {
    const yBase = baseY + f * floorH;
    m4.makeTranslation(cx, yBase + 0.16, cz);
    slabs.setMatrixAt(f, m4);
    for (let c = 0; c < cols; c++) {
      const wx = cx - w / 2 + ((c + 0.5) * w) / cols;
      /* balcony on the front (+z) face */
      m4.makeTranslation(wx, yBase + 0.42, cz + d / 2 + 0.85);
      balcs.setMatrixAt(bi, m4);
      m4.makeTranslation(wx, yBase + 1.0, cz + d / 2 + 1.56);
      rails.setMatrixAt(bi, m4);
      bi++;
      /* window behind the balcony */
      const entry = [wx, yBase + 1.75, cz + d / 2 + 0.06];
      (rand() < 0.3 ? winLit : winDark).push(entry);
      /* back face windows */
      const back = [wx, yBase + 1.75, cz - d / 2 - 0.06];
      (rand() < 0.22 ? winLit : winDark).push(back);
    }
    /* side windows */
    const sideCols = Math.floor(d / 3.4);
    for (let c = 0; c < sideCols; c++) {
      const wz = cz - d / 2 + ((c + 0.5) * d) / sideCols;
      const left = new THREE.Mesh(sideWinGeo, rand() < 0.25 ? M.glassLit : M.glass);
      left.position.set(cx - w / 2 - 0.06, yBase + 1.75, wz);
      g.add(left);
      const right = new THREE.Mesh(sideWinGeo, rand() < 0.25 ? M.glassLit : M.glass);
      right.position.set(cx + w / 2 + 0.06, yBase + 1.75, wz);
      g.add(right);
    }
  }
  slabs.castShadow = true; slabs.receiveShadow = true;
  balcs.castShadow = true; balcs.receiveShadow = true;
  g.add(slabs, balcs, rails);

  function fillWindows(list, mat) {
    if (!list.length) return;
    const inst = new THREE.InstancedMesh(winGeo, mat, list.length);
    list.forEach((p, i) => {
      m4.makeTranslation(p[0], p[1], p[2]);
      inst.setMatrixAt(i, m4);
    });
    g.add(inst);
  }
  fillWindows(winDark, M.glass);
  fillWindows(winLit, M.glassLit);
  return g;
}

function buildTree(parent, x, z, s = 1) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  cyl(g, M.trunk, 0.14, 0.2, 1.6, 0, 0.8, 0, 8);
  const blobs = [[0, 2.5, 0, 1.25], [0.7, 2.0, 0.3, 0.85], [-0.7, 2.1, -0.25, 0.8], [0.1, 3.2, -0.2, 0.8]];
  blobs.forEach((b, i) => {
    const sph = new THREE.Mesh(new THREE.SphereGeometry(b[3], 12, 10), i % 2 ? M.leafLight : M.leaf);
    sph.position.set(b[0], b[1], b[2]);
    sph.castShadow = true;
    g.add(sph);
  });
  parent.add(g);
  return g;
}

function buildExterior() {
  const g = exteriorGroup;

  /* ground: lawn, plaza, road */
  const lawn = new THREE.Mesh(new THREE.CircleGeometry(95, 48), M.lawn);
  lawn.rotation.x = -Math.PI / 2;
  lawn.receiveShadow = true;
  g.add(lawn);
  box(g, M.lawnDark, 78, 0.12, 46, 0, 0.06, -4, { cast: false });
  box(g, M.concrete, 52, 0.18, 34, 2, 0.09, -2, { cast: false });       // podium plaza slab
  box(g, M.road, 150, 0.1, 11, 0, 0.05, 30, { cast: false });            // road
  box(g, M.concrete, 150, 0.16, 2.2, 0, 0.08, 23.6, { cast: false });    // footpath
  for (let x = -70; x <= 70; x += 7) {
    box(g, M.white, 3.2, 0.04, 0.32, x, 0.12, 30, { cast: false, receive: false });
  }

  /* podium (2 levels) with entrance + gold canopy */
  box(g, M.ivory, 50, TOWER.podiumH, 30, 2, TOWER.podiumH / 2, -4);
  box(g, M.navy, 50.6, 0.5, 30.6, 2, TOWER.podiumH + 0.25, -4);
  for (let x = -20; x <= 24; x += 5.5) {
    box(g, M.glass, 3.6, 4.4, 0.15, x, 2.6, 11.05, { cast: false });
  }
  box(g, M.ink, 10, 4.8, 0.3, TOWER.x, 2.4, 11.1, { cast: false });       // entrance portal
  box(g, M.gold, 13, 0.35, 4.2, TOWER.x, 5.3, 12.6);                      // canopy
  cyl(g, M.gold, 0.14, 0.14, 5.1, TOWER.x - 5.6, 2.55, 14.2, 10);
  cyl(g, M.gold, 0.14, 0.14, 5.1, TOWER.x + 5.6, 2.55, 14.2, 10);
  box(g, M.concrete, 12, 0.25, 7, TOWER.x, 0.13, 14.5, { cast: false });  // entrance steps plaza

  /* towers */
  buildTower(g, TOWER.x, TOWER.z, TOWER.w, TOWER.d, TOWER.floors, TOWER.podiumH, 3);
  buildTower(g, 17, -13, 19, 14, 14, TOWER.podiumH, 4);

  /* pool deck on the podium roof (front-right) */
  const deckY = TOWER.podiumH + 0.5;
  box(g, M.ivoryDark, 17, 0.25, 9.5, 15.5, deckY, 5.5, { cast: false });
  box(g, M.water, 13.5, 0.35, 6.4, 15.5, deckY + 0.22, 5.5, { cast: false });
  box(g, M.white, 14.3, 0.18, 7.2, 15.5, deckY + 0.1, 5.5, { cast: false });
  for (let i = 0; i < 4; i++) {
    const ux = 9.5 + i * 4;
    cyl(g, M.white, 0.07, 0.07, 2.2, ux, deckY + 1.1, 9.6, 8);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.7, 10), i % 2 ? M.gold : M.navy);
    shade.position.set(ux, deckY + 2.35, 9.6);
    shade.castShadow = true;
    g.add(shade);
    box(g, M.white, 1.9, 0.28, 0.75, ux, deckY + 0.32, 8.6);
  }

  /* landscaped garden, left of podium */
  box(g, M.lawn, 15, 0.3, 11, -26, 0.15, 6, { cast: false });
  const path = box(g, M.ivoryDark, 2, 0.34, 11, -26, 0.17, 6, { cast: false });
  path.rotation.y = 0.0;

  /* trees around the site + avenue trees along the road */
  const treeSpots = [
    [-30, 12, 1.2], [-33, 2, 1.0], [-29, -8, 1.15], [-24, 16, 0.95], [-19, 18, 1.1],
    [30, 14, 1.1], [33, 4, 1.25], [31, -8, 1.0], [27, 18, 0.9], [36, -16, 1.15],
    [-36, -16, 1.2], [-14, 19.5, 0.85], [8, 19.5, 0.85], [20, 19.5, 0.9],
    [-38, 20, 1.0], [40, 20, 1.0], [-30, -20, 1.1], [34, -24, 1.2],
  ];
  treeSpots.forEach(([x, z, s]) => buildTree(g, x, z, s));
  for (let x = -56; x <= 56; x += 14) {
    if (Math.abs(x - TOWER.x) < 9) continue;
    buildTree(g, x, 21.5, 0.95);
  }

  /* simple cars on the road */
  const carColors = [0xc9a24b, 0xe8e8ec, 0x33506e, 0x8a2f2f];
  [[-34, 27.4, 0], [-6, 32.6, Math.PI], [22, 27.4, 0], [44, 32.6, Math.PI]].forEach(([x, z, ry], i) => {
    const car = new THREE.Group();
    car.position.set(x, 0, z);
    car.rotation.y = ry;
    const paint = new THREE.MeshStandardMaterial({ color: carColors[i], roughness: 0.35, metalness: 0.5 });
    box(car, paint, 4.3, 0.75, 1.85, 0, 0.62, 0);
    box(car, M.glass, 2.2, 0.65, 1.7, -0.15, 1.28, 0);
    [[-1.45, 0.85], [1.45, 0.85], [-1.45, -0.85], [1.45, -0.85]].forEach(([wx, wz]) => {
      const wheel = cyl(car, M.ink, 0.36, 0.36, 0.24, wx, 0.36, wz, 14);
      wheel.rotation.x = Math.PI / 2;
    });
    g.add(car);
  });

  /* compound wall + gate pillars */
  box(g, M.ivoryDark, 84, 1.5, 0.4, 0, 0.75, 20.4, { cast: false });
  box(g, M.navy, 1.1, 2.6, 1.1, TOWER.x - 6.4, 1.3, 20.4);
  box(g, M.navy, 1.1, 2.6, 1.1, TOWER.x + 6.4, 1.3, 20.4);
  box(g, M.gold, 1.3, 0.3, 1.3, TOWER.x - 6.4, 2.75, 20.4, { cast: false });
  box(g, M.gold, 1.3, 0.3, 1.3, TOWER.x + 6.4, 2.75, 20.4, { cast: false });

  /* distant city silhouettes for depth */
  const cityMat = new THREE.MeshStandardMaterial({ color: 0xa9bcd2, roughness: 1 });
  [[-72, -52, 16, 34], [-48, -64, 20, 46], [58, -58, 18, 40], [82, -40, 15, 28], [4, -84, 24, 52], [-92, -18, 14, 24], [96, -8, 16, 30]]
    .forEach(([x, z, w, h]) => box(g, cityMat, w, h, w * 0.8, x, h / 2, z, { cast: false, receive: false }));
}

buildExterior();

/* floor highlight band on the main tower */
const highlightMat = new THREE.MeshStandardMaterial({
  color: 0xffcf4d, emissive: 0xe8a812, emissiveIntensity: 1.5,
  transparent: true, opacity: 0.45, depthWrite: false,
});
const highlight = new THREE.Mesh(new THREE.BoxGeometry(1, 2.72, TOWER.d + 2.4), highlightMat);
highlight.renderOrder = 5;
exteriorGroup.add(highlight);
const highlightEdges = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 2.72, TOWER.d + 2.4)),
  new THREE.LineBasicMaterial({ color: 0xffd968 })
);
highlightEdges.renderOrder = 6;
exteriorGroup.add(highlightEdges);

function updateHighlight() {
  const t = FLAT_TYPES[state.type];
  const y = TOWER.podiumH + (state.floor - 0.5) * TOWER.floorH;
  highlight.scale.x = t.bandWidth;
  highlight.position.set(t.bandX, y, TOWER.z + 0.6);
  highlightEdges.scale.x = t.bandWidth;
  highlightEdges.position.copy(highlight.position);
}

/* ============================================================
   INTERIOR + DOLLHOUSE — one 3 BHK flat, all rooms in 3D
   Plan (metres): x -8..8, z -5.5..5.5
   North: master | bath | bedroom 2 | bath | kitchen
   South: living | dining | bedroom 3, full-width deck balcony
   ============================================================ */

const flatGroup = new THREE.Group();
flatGroup.visible = false;
scene.add(flatGroup);

const WALL_H = 2.7;
const scalables = []; // {mesh, cat:'full'|'cut'} — wall height animated per view
let wallFactor = { full: 1, cut: 0.38 };
let wallTarget = { full: 1, cut: 0.38 };

const IM = {
  wall:      new THREE.MeshStandardMaterial({ color: 0xf4eee1, roughness: 0.95 }),
  wallAccent:new THREE.MeshStandardMaterial({ color: 0x22315e, roughness: 0.9 }),
  wallSage:  new THREE.MeshStandardMaterial({ color: 0xb7c0aa, roughness: 0.95 }),
  woodFloor: new THREE.MeshStandardMaterial({ color: 0xb0895a, roughness: 0.8 }),
  woodDark:  new THREE.MeshStandardMaterial({ color: 0x7a5a3c, roughness: 0.8 }),
  marble:    new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.35 }),
  tileBlue:  new THREE.MeshStandardMaterial({ color: 0x9db8c4, roughness: 0.4 }),
  deck:      new THREE.MeshStandardMaterial({ color: 0x9a7a54, roughness: 0.9 }),
  sofa:      new THREE.MeshStandardMaterial({ color: 0x24505c, roughness: 0.95 }),
  sofaLight: new THREE.MeshStandardMaterial({ color: 0xd9cfbc, roughness: 0.95 }),
  cushionGold: new THREE.MeshStandardMaterial({ color: 0xc9a24b, roughness: 0.9 }),
  cushionRust: new THREE.MeshStandardMaterial({ color: 0xb45f41, roughness: 0.9 }),
  bedding:   new THREE.MeshStandardMaterial({ color: 0xf6f1e6, roughness: 0.95 }),
  throwNavy: new THREE.MeshStandardMaterial({ color: 0x22315e, roughness: 0.95 }),
  throwRust: new THREE.MeshStandardMaterial({ color: 0xc07a52, roughness: 0.95 }),
  cabinet:   new THREE.MeshStandardMaterial({ color: 0x2c3a5e, roughness: 0.6 }),
  counter:   new THREE.MeshStandardMaterial({ color: 0xf0eadd, roughness: 0.3 }),
  steel:     new THREE.MeshStandardMaterial({ color: 0xb8bec6, roughness: 0.3, metalness: 0.8 }),
  ceramic:   new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }),
  mirror:    new THREE.MeshStandardMaterial({ color: 0xcfe0ea, roughness: 0.05, metalness: 0.7 }),
  screen:    new THREE.MeshStandardMaterial({ color: 0x0d1526, roughness: 0.2, emissive: 0x2a4a7a, emissiveIntensity: 0.7 }),
  lampShade: new THREE.MeshStandardMaterial({ color: 0xffe6b8, roughness: 0.8, emissive: 0xffc978, emissiveIntensity: 0.55 }),
  rugRed:    new THREE.MeshStandardMaterial({ color: 0x9c4a3c, roughness: 1 }),
  rugBlue:   new THREE.MeshStandardMaterial({ color: 0x44557e, roughness: 1 }),
  rugCream:  new THREE.MeshStandardMaterial({ color: 0xe4d9c2, roughness: 1 }),
};

function wall(x1, z1, x2, z2, cat = 'full', mat = IM.wall) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const geo = new THREE.BoxGeometry(len, WALL_H, 0.18);
  geo.translate(0, WALL_H / 2, 0); // base at y=0 so scaleY lowers the wall cleanly
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
  mesh.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  flatGroup.add(mesh);
  scalables.push({ mesh, cat });
  return mesh;
}

/* window / art panel that lowers together with its wall */
function wallPanel(w, h, sillY, x, z, ry, mat, cat = 'full') {
  const geo = new THREE.BoxGeometry(w, h, 0.06);
  geo.translate(0, sillY + h / 2, 0);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, 0, z);
  mesh.rotation.y = ry;
  flatGroup.add(mesh);
  scalables.push({ mesh, cat });
  return mesh;
}

function roomFloor(mat, x1, z1, x2, z2) {
  const m = box(flatGroup, mat, x2 - x1, 0.06, z2 - z1, (x1 + x2) / 2, 0.03, (z1 + z2) / 2, { cast: false });
  return m;
}

function rug(mat, w, d, x, z, ry = 0) {
  return box(flatGroup, mat, w, 0.035, d, x, 0.085, z, { cast: false, ry });
}

function plant(x, z, s = 1) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  cyl(g, IM.cushionRust, 0.22, 0.17, 0.42, 0, 0.21, 0, 12);
  cyl(g, M.trunk, 0.035, 0.05, 0.7, 0, 0.7, 0, 8);
  [[0, 1.25, 0, 0.42], [0.28, 1.05, 0.12, 0.3], [-0.26, 1.08, -0.1, 0.3]].forEach(([px, py, pz, r], i) => {
    const sph = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), i % 2 ? M.leafLight : M.leaf);
    sph.position.set(px, py, pz);
    sph.castShadow = true;
    g.add(sph);
  });
  flatGroup.add(g);
}

function floorLamp(x, z) {
  cyl(flatGroup, M.ink, 0.16, 0.18, 0.05, x, 0.08, z, 12);
  cyl(flatGroup, M.gold, 0.03, 0.03, 1.5, x, 0.82, z, 8);
  const shade = cyl(flatGroup, IM.lampShade, 0.2, 0.26, 0.34, x, 1.68, z, 14);
  shade.castShadow = false;
}

function sofa(x, z, ry, len = 2.6, mat = IM.sofa) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  box(g, mat, len, 0.42, 0.95, 0, 0.36, 0);                       // seat base
  box(g, mat, len, 0.62, 0.24, 0, 0.78, -0.42);                   // back
  box(g, mat, 0.24, 0.34, 0.95, -len / 2 + 0.12, 0.72, 0);        // arms
  box(g, mat, 0.24, 0.34, 0.95, len / 2 - 0.12, 0.72, 0);
  const seats = Math.max(2, Math.round(len / 0.85));
  for (let i = 0; i < seats; i++) {
    const cx = -len / 2 + ((i + 0.5) * len) / seats;
    box(g, mat, len / seats - 0.09, 0.16, 0.72, cx, 0.62, 0.06);
    box(g, i % 2 ? IM.cushionGold : IM.cushionRust, 0.4, 0.4, 0.13, cx, 0.86, -0.26);
  }
  flatGroup.add(g);
  return g;
}

function armchair(x, z, ry, mat = IM.sofaLight) {
  return sofa(x, z, ry, 1.05, mat);
}

function chair(x, z, ry, mat = IM.woodDark) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  box(g, mat, 0.46, 0.07, 0.44, 0, 0.46, 0);
  box(g, mat, 0.46, 0.55, 0.06, 0, 0.78, -0.2);
  [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]].forEach(([lx, lz]) =>
    box(g, mat, 0.05, 0.46, 0.05, lx, 0.23, lz));
  flatGroup.add(g);
}

function bed(x, z, ry, w = 1.8, throwMat = IM.throwNavy) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  box(g, IM.woodDark, w + 0.15, 0.32, 2.2, 0, 0.22, 0);           // frame
  box(g, IM.woodDark, w + 0.15, 1.05, 0.12, 0, 0.72, -1.12);      // headboard
  box(g, IM.bedding, w, 0.26, 2.05, 0, 0.5, 0.02);                // mattress
  box(g, throwMat, w, 0.09, 0.95, 0, 0.66, 0.52);                 // throw
  box(g, IM.bedding, 0.62, 0.15, 0.4, -w / 4, 0.68, -0.78);       // pillows
  box(g, IM.bedding, 0.62, 0.15, 0.4, w / 4, 0.68, -0.78);
  box(g, IM.cushionGold, 0.42, 0.13, 0.3, 0, 0.7, -0.55);
  flatGroup.add(g);
}

function sideTable(x, z, withLamp = true) {
  box(flatGroup, IM.woodDark, 0.48, 0.5, 0.42, x, 0.31, z);
  if (withLamp) {
    cyl(flatGroup, M.gold, 0.03, 0.05, 0.34, x, 0.73, z, 8);
    cyl(flatGroup, IM.lampShade, 0.13, 0.17, 0.2, x, 0.98, z, 12).castShadow = false;
  }
}

function wardrobe(x, z, ry, len = 2.4) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  box(g, IM.woodDark, len, 2.35, 0.58, 0, 1.24, 0);
  const doors = Math.round(len / 0.6);
  for (let i = 0; i < doors; i++) {
    const dx = -len / 2 + ((i + 0.5) * len) / doors;
    box(g, IM.woodFloor, len / doors - 0.05, 2.18, 0.04, dx, 1.24, 0.3, { cast: false });
    box(g, M.gold, 0.035, 0.5, 0.035, dx + len / doors / 2 - 0.09, 1.2, 0.34, { cast: false });
  }
  flatGroup.add(g);
}

const labelGroup = new THREE.Group();
labelGroup.visible = false;
flatGroup.add(labelGroup);

function roomLabel(text, x, z) {
  const c = document.createElement('canvas');
  c.width = 384; c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(16,24,48,0.88)';
  const r = 26;
  ctx.beginPath();
  ctx.roundRect(6, 14, 372, 68, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,200,119,0.9)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#f7f3ea';
  ctx.font = '700 34px Manrope, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 192, 50);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  spr.scale.set(3.45, 0.86, 1);
  spr.position.set(x, 1.55, z);
  spr.renderOrder = 20;
  labelGroup.add(spr);
}

function buildFlat() {
  /* base slab + garden setting */
  const ground = new THREE.Mesh(new THREE.CircleGeometry(34, 44), new THREE.MeshStandardMaterial({ color: 0x93bd7f, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.34;
  ground.receiveShadow = true;
  flatGroup.add(ground);
  box(flatGroup, M.ivoryDark, 17.4, 0.34, 12.4, 0, -0.17, 0, { cast: false });
  box(flatGroup, M.gold, 17.5, 0.07, 12.5, 0, -0.035, 0, { cast: false });
  [[-15.5, 9.5, 1.0], [15.5, 9, 0.95], [-15, -9.5, 1.05], [15.5, -10, 1.0], [-6, 14.5, 0.85], [8, 14, 0.9]]
    .forEach(([x, z, s]) => { const t = buildTree(flatGroup, x, z, s); t.position.y = -0.34; });

  /* room floors */
  roomFloor(IM.woodFloor, -8, -5.5, -3.5, -1.2);   // master
  roomFloor(IM.tileBlue, -3.5, -5.5, -1, -2.6);    // master bath
  roomFloor(IM.woodFloor, -3.5, -2.6, -1, -1.2);   // dressing
  roomFloor(IM.woodFloor, -1, -5.5, 3, -1.2);      // bedroom 2
  roomFloor(IM.tileBlue, 3, -5.5, 5.4, -2.6);      // common bath
  roomFloor(IM.marble, 5.4, -5.5, 8, 0.6);         // kitchen
  roomFloor(IM.marble, -8, -1.2, 2.6, 3.6);        // living + dining
  roomFloor(IM.marble, 2.6, -1.2, 5.4, 0.6);       // passage / utility
  roomFloor(IM.woodFloor, 2.6, 0.6, 8, 3.6);       // bedroom 3
  roomFloor(IM.deck, -8, 3.6, 8, 5.5);             // balcony deck

  /* ---- walls ---- */
  /* north + west perimeter (full height) */
  wall(-8, -5.5, 8, -5.5, 'full');
  wall(-8, -5.5, -8, 3.6, 'full', IM.wallAccent); // living media wall accent continues up
  /* east perimeter (cutaway) */
  wall(8, -5.5, 8, 3.6, 'cut');
  /* south wall to balcony: glass sliding panels (cutaway) */
  wall(-8, 3.6, -6.4, 3.6, 'cut');
  wallPanel(4.6, 2.3, 0.08, -3.9, 3.6, 0, M.glassRail, 'cut');
  wall(-1.4, 3.6, -0.6, 3.6, 'cut');
  wallPanel(2.6, 2.3, 0.08, 1.0, 3.6, 0, M.glassRail, 'cut');
  wall(2.6, 3.6, 4.2, 3.6, 'cut');
  wallPanel(2.8, 1.5, 0.75, 5.9, 3.6, 0, M.glass, 'cut'); // bedroom 3 window
  wall(7.4, 3.6, 8, 3.6, 'cut');

  /* north-room partitions */
  wall(-3.5, -5.5, -3.5, -4.4, 'full');           // master | bath (door gap -4.4..-3.6)
  wall(-3.5, -3.6, -3.5, -1.2, 'full');
  wall(-3.5, -2.6, -1, -2.6, 'full');             // bath | dressing
  wall(-1, -5.5, -1, -1.2, 'full');               // dressing/bed2 divide
  wall(3, -5.5, 3, -4.3, 'full');                 // bed2 | bath2 (door gap)
  wall(3, -3.5, 3, -1.2, 'full');
  wall(3, -2.6, 5.4, -2.6, 'full');               // bath2 south
  wall(5.4, -5.5, 5.4, -0.6, 'full');             // kitchen west (open below -0.6)
  /* horizontal wall between north rooms and living/dining, with door gaps */
  wall(-8, -1.2, -4.9, -1.2, 'full');
  wall(-4.0, -1.2, 0.5, -1.2, 'full');            // master door gap -4.9..-4.0
  wall(1.4, -1.2, 3.4, -1.2, 'full');             // bed2 door gap 0.5..1.4
  /* bedroom 3 partitions */
  wall(2.6, 0.6, 2.6, 3.6, 'full');               // dining | bed3 (door via passage)
  wall(2.6, 0.6, 4.4, 0.6, 'full');
  wall(5.3, 0.6, 8, 0.6, 'full');                 // bed3 door gap 4.4..5.3

  /* windows on north wall */
  wallPanel(2.6, 1.5, 0.8, -5.75, -5.42, 0, M.glass);
  wallPanel(1.1, 0.9, 1.35, -2.25, -5.42, 0, M.glass);
  wallPanel(2.4, 1.5, 0.8, 1.0, -5.42, 0, M.glass);
  wallPanel(1.0, 0.9, 1.35, 4.2, -5.42, 0, M.glass);
  wallPanel(1.7, 1.2, 1.0, 6.7, -5.42, 0, M.glass);
  /* art panels */
  wallPanel(1.7, 1.1, 1.05, -6.2, -1.08, 0, IM.cushionRust);
  wallPanel(1.2, 1.1, 1.05, -4.3, -1.08, 0, IM.rugBlue);
  wallPanel(1.5, 1.0, 1.1, 1.0, -1.08, 0, IM.cushionGold);

  /* balcony railing: glass + gold handrail, full width */
  const rail = box(flatGroup, M.glassRail, 16, 0.95, 0.06, 0, 0.55, 5.47, { cast: false });
  rail.renderOrder = 4;
  box(flatGroup, M.gold, 16.1, 0.07, 0.12, 0, 1.06, 5.47, { cast: false });
  box(flatGroup, M.glassRail, 0.06, 0.95, 1.9, -7.97, 0.55, 4.55, { cast: false });
  box(flatGroup, M.glassRail, 0.06, 0.95, 1.9, 7.97, 0.55, 4.55, { cast: false });
  for (let x = -8; x <= 8; x += 2) cyl(flatGroup, M.gold, 0.035, 0.035, 1.05, x, 0.53, 5.47, 8);

  /* ================= LIVING HALL ================= */
  rug(IM.rugRed, 3.6, 3.4, -4.9, 1.2);
  sofa(-3.5, 1.2, -Math.PI / 2, 3.0);                       // faces TV (west)
  armchair(-5.6, 3.0, Math.PI + 0.5);
  box(flatGroup, IM.woodDark, 1.25, 0.09, 0.65, -5.35, 0.42, 1.2); // coffee table
  box(flatGroup, IM.woodDark, 1.05, 0.34, 0.5, -5.35, 0.2, 1.2);
  box(flatGroup, IM.cushionGold, 0.34, 0.06, 0.24, -5.35, 0.5, 1.05, { cast: false }); // book
  /* TV unit on west accent wall */
  box(flatGroup, IM.woodDark, 0.42, 0.5, 3.2, -7.72, 0.31, 1.2);
  box(flatGroup, IM.screen, 0.08, 1.35, 2.4, -7.86, 1.62, 1.2, { cast: false });
  box(flatGroup, M.gold, 0.05, 0.06, 2.5, -7.84, 0.9, 1.2, { cast: false });
  floorLamp(-2.6, 2.95);
  plant(-7.3, -0.55, 1.25);
  plant(-2.4, -0.6, 0.9);

  /* ================= DINING ================= */
  rug(IM.rugCream, 3.0, 2.6, 0.85, 1.5);
  box(flatGroup, IM.woodDark, 2.1, 0.09, 1.05, 0.85, 0.76, 1.5);
  [[-0.9, -0.42], [0.9, -0.42], [-0.9, 0.42], [0.9, 0.42]].forEach(([dx, dz]) =>
    box(flatGroup, IM.woodDark, 0.08, 0.72, 0.08, 0.85 + dx, 0.38, 1.5 + dz));
  chair(0.15, 0.72, 0); chair(0.85, 0.72, 0); chair(1.55, 0.72, 0);
  chair(0.15, 2.28, Math.PI); chair(0.85, 2.28, Math.PI); chair(1.55, 2.28, Math.PI);
  cyl(flatGroup, IM.ceramic, 0.16, 0.1, 0.14, 0.85, 0.88, 1.5, 12); // centrepiece bowl
  box(flatGroup, IM.woodDark, 1.9, 0.85, 0.42, 0.85, 0.49, -0.85);  // sideboard
  plant(2.25, -0.7, 0.85);

  /* ================= MASTER BEDROOM + DRESSING ================= */
  rug(IM.rugBlue, 3.2, 3.0, -5.75, -3.1);
  bed(-5.75, -4.15, 0, 1.9, IM.throwNavy);
  sideTable(-7.15, -4.95); sideTable(-4.35, -4.95);
  armchair(-7.15, -2.0, Math.PI * 0.78, IM.sofaLight);
  floorLamp(-7.55, -1.55);
  wardrobe(-2.25, -2.28, 0, 2.3);                            // dressing wardrobe
  box(flatGroup, IM.woodDark, 1.1, 0.78, 0.42, -1.45, 0.45, -1.55); // dresser
  box(flatGroup, IM.mirror, 0.85, 0.95, 0.05, -1.45, 1.45, -1.32, { cast: false });
  plant(-3.85, -1.6, 0.9);

  /* ================= MASTER BATH ================= */
  box(flatGroup, IM.ceramic, 1.85, 0.58, 0.85, -2.25, 0.35, -4.95);   // tub
  box(flatGroup, M.water, 1.65, 0.1, 0.65, -2.25, 0.6, -4.95, { cast: false });
  cyl(flatGroup, IM.steel, 0.035, 0.035, 0.55, -3.12, 0.85, -4.95, 8);
  box(flatGroup, IM.ceramic, 0.45, 0.42, 0.62, -3.15, 0.27, -3.35);   // WC
  cyl(flatGroup, IM.ceramic, 0.21, 0.17, 0.1, -3.15, 0.52, -3.3, 14);
  box(flatGroup, IM.cabinet, 1.15, 0.62, 0.5, -1.62, 0.37, -3.15);    // vanity
  cyl(flatGroup, IM.ceramic, 0.21, 0.16, 0.13, -1.62, 0.74, -3.15, 14);
  box(flatGroup, IM.mirror, 0.95, 0.95, 0.05, -1.62, 1.5, -2.72, { cast: false });
  rug(IM.rugCream, 1.5, 0.55, -2.25, -4.25);

  /* ================= BEDROOM 2 ================= */
  rug(IM.rugCream, 2.8, 2.8, 1.0, -3.2);
  bed(1.0, -4.2, 0, 1.6, IM.throwRust);
  sideTable(-0.05, -4.95); sideTable(2.05, -4.95, false);
  wardrobe(-0.62, -2.6, Math.PI / 2, 2.2);
  box(flatGroup, IM.woodDark, 1.3, 0.07, 0.55, 2.25, 0.76, -5.12);   // study desk
  box(flatGroup, IM.woodDark, 0.07, 0.72, 0.5, 1.66, 0.38, -5.12);
  box(flatGroup, IM.woodDark, 0.07, 0.72, 0.5, 2.84, 0.38, -5.12);
  box(flatGroup, IM.screen, 0.55, 0.36, 0.04, 2.25, 1.05, -5.28, { cast: false });
  chair(2.25, -4.55, Math.PI);
  plant(2.6, -1.65, 0.85);

  /* ================= COMMON BATH ================= */
  box(flatGroup, IM.ceramic, 0.45, 0.42, 0.62, 3.45, 0.27, -4.9);    // WC
  cyl(flatGroup, IM.ceramic, 0.21, 0.17, 0.1, 3.45, 0.52, -4.85, 14);
  box(flatGroup, IM.cabinet, 1.0, 0.62, 0.5, 4.35, 0.37, -5.18);      // vanity
  cyl(flatGroup, IM.ceramic, 0.2, 0.15, 0.13, 4.35, 0.74, -5.18, 14);
  box(flatGroup, IM.mirror, 0.85, 0.9, 0.05, 4.35, 1.48, -5.42, { cast: false });
  box(flatGroup, M.glassRail, 0.05, 2.0, 1.15, 4.55, 1.06, -3.25, { cast: false }); // shower glass
  box(flatGroup, IM.marble, 0.95, 0.08, 1.25, 5.0, 0.1, -3.25, { cast: false });
  cyl(flatGroup, IM.steel, 0.03, 0.03, 1.9, 5.28, 1.05, -3.75, 8);
  cyl(flatGroup, IM.steel, 0.14, 0.14, 0.04, 5.15, 2.02, -3.6, 12);

  /* ================= KITCHEN ================= */
  /* east counter run */
  box(flatGroup, IM.cabinet, 0.68, 0.88, 5.2, 7.6, 0.5, -2.4);
  box(flatGroup, IM.counter, 0.76, 0.07, 5.3, 7.58, 0.98, -2.4);
  box(flatGroup, IM.cabinet, 0.42, 0.95, 3.4, 7.74, 2.05, -3.2);      // wall cabinets
  /* north counter run */
  box(flatGroup, IM.cabinet, 1.9, 0.88, 0.68, 6.45, 0.5, -5.12);
  box(flatGroup, IM.counter, 1.98, 0.07, 0.76, 6.45, 0.98, -5.1);
  /* hob + sink */
  box(flatGroup, IM.ink, 0.55, 0.03, 0.75, 7.58, 1.03, -3.6, { cast: false });
  [[-0.18, -0.14], [0.18, -0.14], [-0.18, 0.16], [0.18, 0.16]].forEach(([dz, dx]) =>
    cyl(flatGroup, IM.steel, 0.09, 0.09, 0.02, 7.58 + dx, 1.05, -3.6 + dz, 14).castShadow = false);
  box(flatGroup, IM.steel, 0.5, 0.05, 0.75, 7.58, 1.02, -1.5, { cast: false });
  cyl(flatGroup, IM.steel, 0.03, 0.03, 0.4, 7.85, 1.2, -1.5, 8);
  /* fridge + tall pantry */
  box(flatGroup, IM.steel, 0.85, 1.95, 0.75, 5.95, 1.04, -0.05);
  box(flatGroup, IM.cabinet, 0.6, 2.3, 0.62, 5.78, 1.21, -4.95);
  /* breakfast ledge + stools */
  box(flatGroup, IM.counter, 0.55, 0.07, 2.0, 6.15, 0.98, -2.2);
  box(flatGroup, IM.cabinet, 0.45, 0.9, 1.9, 6.2, 0.51, -2.2);
  [-2.85, -2.2, -1.55].forEach((z) => {
    cyl(flatGroup, IM.woodDark, 0.19, 0.19, 0.07, 5.72, 0.68, z, 14);
    cyl(flatGroup, M.ink, 0.035, 0.035, 0.62, 5.72, 0.34, z, 8);
  });
  plant(5.75, 0.25, 0.8);

  /* ================= BEDROOM 3 ================= */
  rug(IM.rugBlue, 2.9, 2.2, 5.6, 2.1);
  bed(6.75, 2.1, -Math.PI / 2, 1.6, IM.throwRust);
  sideTable(7.55, 0.95); sideTable(7.55, 3.25, false);
  wardrobe(4.1, 0.95, 0, 2.2);
  box(flatGroup, IM.woodDark, 1.15, 0.07, 0.5, 3.15, 0.76, 3.25);    // desk
  chair(3.15, 2.72, Math.PI);
  plant(2.95, 1.15, 0.85);

  /* ================= BALCONY ================= */
  rug(IM.rugCream, 3.4, 1.35, -4.2, 4.55);
  sofa(-4.2, 4.05, 0, 2.2, IM.sofaLight);
  armchair(-6.6, 4.6, Math.PI * 0.72);
  armchair(-1.9, 4.6, -Math.PI * 0.72);
  cyl(flatGroup, IM.woodDark, 0.42, 0.42, 0.06, -4.2, 0.52, 4.85, 18);
  cyl(flatGroup, IM.woodDark, 0.05, 0.07, 0.48, -4.2, 0.27, 4.85, 10);
  /* planter row along the railing */
  for (let x = -7.2; x <= 7.2; x += 1.8) {
    if (x > -6.4 && x < -2) continue;
    box(flatGroup, IM.woodDark, 1.15, 0.42, 0.42, x, 0.27, 5.18);
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), M.leafLight);
    bush.position.set(x, 0.72, 5.18);
    bush.scale.y = 0.75;
    bush.castShadow = true;
    flatGroup.add(bush);
  }
  plant(7.3, 4.15, 1.05);
  plant(0.6, 4.2, 0.9);

  /* dollhouse room labels */
  roomLabel('Master Bedroom', -5.75, -3.3);
  roomLabel('Bath', -2.25, -4.05);
  roomLabel('Bedroom 2', 1.0, -3.3);
  roomLabel('Kitchen', 6.7, -2.4);
  roomLabel('Living Hall', -4.9, 1.2);
  roomLabel('Dining', 0.85, 1.5);
  roomLabel('Bedroom 3', 5.4, 2.1);
  roomLabel('Balcony', -1.5, 4.55);
}

buildFlat();

/* ============================================================
   Camera presets, transitions, view switching
   ============================================================ */

const VIEW_PRESETS = {
  exterior:  { cam: [64, 39, 87], target: [-2, 19, -4], min: 18, max: 175, hint: 'Drag to rotate · Scroll / pinch to zoom · Gold band = your floor' },
  dollhouse: { cam: [10.5, 13.5, 13.5], target: [0, 0, 0.2], min: 8, max: 48, hint: 'Full flat layout from above · Drag to rotate · Scroll / pinch to zoom' },
};

let camTween = null;
function flyTo(camPos, targetPos, instant = false) {
  if (instant) {
    camera.position.set(...camPos);
    controls.target.set(...targetPos);
    camTween = null;
    return;
  }
  camTween = {
    start: performance.now(),
    dur: 1250,
    fromPos: camera.position.clone(),
    toPos: new THREE.Vector3(...camPos),
    fromTg: controls.target.clone(),
    toTg: new THREE.Vector3(...targetPos),
  };
}
canvas.addEventListener('pointerdown', () => { camTween = null; });

const els = {
  viewBtns: [...document.querySelectorAll('.view-btn')],
  roomBtns: [...document.querySelectorAll('.room-btn')],
  typeBtns: [...document.querySelectorAll('.type-btn')],
  roomBar: document.getElementById('roomBar'),
  floorPanel: document.getElementById('floorPanel'),
  roomPanel: document.getElementById('roomPanel'),
  roomTitle: document.getElementById('roomTitle'),
  roomDesc: document.getElementById('roomDesc'),
  hint: document.getElementById('viewerHint'),
  floorRange: document.getElementById('floorRange'),
  floorValue: document.getElementById('floorValue'),
  infoKicker: document.getElementById('infoKicker'),
  infoTitle: document.getElementById('infoTitle'),
  infoArea: document.getElementById('infoArea'),
  infoFacing: document.getElementById('infoFacing'),
  infoRooms: document.getElementById('infoRooms'),
  infoPrice: document.getElementById('infoPrice'),
  interest: document.getElementById('interestSelect'),
};

function formatPrice(type, floor) {
  const lakh = FLAT_TYPES[type].baseLakh + Math.max(0, floor - 5) * 0.45 + (floor > 14 ? 2 : 0);
  return lakh >= 100 ? '₹' + (lakh / 100).toFixed(2) + ' Cr*' : '₹' + Math.round(lakh) + ' Lakh*';
}

function updateInfo() {
  const t = FLAT_TYPES[state.type];
  els.infoKicker.textContent = state.view === 'dollhouse' ? 'Full flat layout' : 'Selected residence';
  els.infoTitle.textContent = t.label + ' · Floor ' + state.floor;
  els.infoArea.textContent = t.area;
  els.infoFacing.textContent = t.facing;
  els.infoRooms.textContent = t.rooms;
  els.infoPrice.textContent = formatPrice(state.type, state.floor);
  els.floorValue.textContent = state.floor;
}

function selectType(type) {
  if (!FLAT_TYPES[type]) return;
  state.type = type;
  els.typeBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.type === type));
  if (els.interest) els.interest.value = type;
  updateHighlight();
  updateInfo();
}

function selectFloor(floor) {
  state.floor = Math.min(18, Math.max(1, Math.round(floor)));
  els.floorRange.value = state.floor;
  updateHighlight();
  updateInfo();
}

function focusRoom(room, instant = false) {
  const r = ROOMS[room];
  if (!r) return;
  state.room = room;
  els.roomBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.room === room));
  els.roomTitle.textContent = r.title;
  els.roomDesc.textContent = r.desc;
  flyTo(r.cam, r.target, instant);
}

function setView(view, instant = false) {
  if (!['exterior', 'interior', 'dollhouse'].includes(view)) return;
  state.view = view;
  els.viewBtns.forEach((b) => {
    const active = b.dataset.view === view;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-selected', String(active));
  });

  exteriorGroup.visible = view === 'exterior';
  flatGroup.visible = view !== 'exterior';
  labelGroup.visible = view === 'dollhouse';
  els.roomBar.hidden = view !== 'interior';
  els.floorPanel.hidden = view !== 'exterior';
  els.roomPanel.hidden = view === 'exterior';
  setSunForView(view);

  if (view === 'exterior') {
    wallTarget = { full: 1, cut: 0.38 };
    const p = VIEW_PRESETS.exterior;
    controls.minDistance = p.min;
    controls.maxDistance = p.max;
    els.hint.textContent = p.hint;
    const portrait = wrap.clientWidth < wrap.clientHeight;
    flyTo(portrait ? [80, 48, 106] : p.cam, p.target, instant);
  } else if (view === 'interior') {
    wallTarget = { full: 1, cut: 0.38 };
    controls.minDistance = 2.2;
    controls.maxDistance = 30;
    els.hint.textContent = 'Tap a room to glide there · Drag to look around';
    focusRoom(state.room, instant);
  } else {
    wallTarget = { full: 0.34, cut: 0.34 };
    const p = VIEW_PRESETS.dollhouse;
    controls.minDistance = p.min;
    controls.maxDistance = p.max;
    els.hint.textContent = p.hint;
    els.roomTitle.textContent = 'Dollhouse Layout';
    els.roomDesc.textContent = 'The complete 3 BHK plan from above — living, dining, three bedrooms, kitchen, two baths and the full-width deck balcony.';
    flyTo(p.cam, p.target, instant);
  }
  if (instant) {
    wallFactor = { ...wallTarget };
    applyWallFactors();
  }
  updateInfo();
}

function applyWallFactors() {
  for (const s of scalables) s.mesh.scale.y = wallFactor[s.cat];
}

/* ---------------- UI wiring ---------------- */

els.viewBtns.forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
els.roomBtns.forEach((b) => b.addEventListener('click', () => focusRoom(b.dataset.room)));
els.typeBtns.forEach((b) => b.addEventListener('click', () => selectType(b.dataset.type)));
els.floorRange.addEventListener('input', (e) => selectFloor(Number(e.target.value)));

document.querySelectorAll('.flat-view-btn').forEach((b) => {
  b.addEventListener('click', () => {
    selectType(b.dataset.type);
    setView('exterior');
    document.getElementById('viewer').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
});

const form = document.getElementById('enquireForm');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = form.elements.name.value.trim();
  const phone = form.elements.phone.value.replace(/[^\d]/g, '');
  const ok = name.length >= 2 && phone.length >= 10 && phone.length <= 13;
  document.getElementById('formSuccess').hidden = !ok;
  document.getElementById('formError').hidden = ok;
  if (ok) form.reset(), (els.interest.value = state.type);
});

/* ---------------- resize ---------------- */

function resize() {
  const w = wrap.clientWidth;
  const h = wrap.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(wrap);
window.addEventListener('resize', resize);
resize();

/* ---------------- initial state (supports ?view=&room=&floor=&type=) ---------------- */

{
  const q = new URLSearchParams(location.search);
  if (q.get('type')) state.type = q.get('type');
  if (q.get('floor')) state.floor = Number(q.get('floor')) || state.floor;
  if (q.get('room') && ROOMS[q.get('room')]) state.room = q.get('room');
  selectType(state.type);
  selectFloor(state.floor);
  setView(q.get('view') || 'exterior', true);
}

/* ---------------- render loop ---------------- */

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  if (camTween) {
    const k = Math.min(1, (performance.now() - camTween.start) / camTween.dur);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    camera.position.lerpVectors(camTween.fromPos, camTween.toPos, e);
    controls.target.lerpVectors(camTween.fromTg, camTween.toTg, e);
    if (k >= 1) camTween = null;
  }

  /* ease wall heights toward the current view */
  let wallDirty = false;
  for (const cat of ['full', 'cut']) {
    const diff = wallTarget[cat] - wallFactor[cat];
    if (Math.abs(diff) > 0.002) {
      wallFactor[cat] += diff * 0.09;
      wallDirty = true;
    }
  }
  if (wallDirty) applyWallFactors();

  /* gentle pulse on the selected-floor band */
  highlightMat.opacity = 0.44 + Math.sin(t * 2.6) * 0.13;

  controls.update();
  renderer.render(scene, camera);

  if (!state.ready) {
    state.ready = true;
    document.body.dataset.viewerReady = 'true';
    loadingEl.classList.add('is-hidden');
  }
}
animate();

/* small handle for automated verification */
window.__demo = {
  state,
  setView,
  focusRoom,
  selectFloor,
  selectType,
  drawCalls: () => renderer.info.render.calls,
  triangles: () => renderer.info.render.triangles,
};
