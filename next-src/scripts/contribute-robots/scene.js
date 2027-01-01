// The Contribute round table: five robots reviewing checklists, modelled in code.
// Cartoon look = two-tone toon shading plus an ink hull around every shape.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const INK = '#20272a';
const C = { sage: '#7fb394', clay: '#dd7c5c', ochre: '#e6b450', blue: '#7f9bd0', cream: '#efe0bf',
  wood: '#d9a673', woodDark: '#b57f50', seat: '#3f6f58', paper: '#fffaf0', tick: '#3f7d5f', cross: '#cf5f45' };

const ramp = new THREE.DataTexture(new Uint8Array([112, 112, 132, 178, 212, 255].flatMap(v => [v, v, v, 255])), 6, 1);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;

const toon = color => new THREE.MeshToonMaterial({ color, gradientMap: ramp });
const flat = color => new THREE.MeshBasicMaterial({ color });
const hull = width => {
  const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${width.toFixed(4)};`); };
  m.customProgramCacheKey = () => `hull${width}`;
  return m;
};
const LINE = 0.032;

function part(geometry, color, { line = LINE, basic = false, shadow = true } = {}) {
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(geometry, basic ? flat(color) : toon(color));
  mesh.castShadow = shadow; mesh.receiveShadow = !basic;
  g.add(mesh);
  if (line) g.add(new THREE.Mesh(geometry, hull(line)));
  return g;
}
const at = (o, x, y, z) => (o.position.set(x, y, z), o);

// A disc or post with softly rounded edges.
function puck(rBottom, rTop, h, round = 0.06) {
  const p = [new THREE.Vector2(0, 0)];
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 16; p.push(new THREE.Vector2(rBottom - round + Math.cos(a) * round, round + Math.sin(a) * round)); }
  for (let i = 0; i <= 8; i++) { const a = i * Math.PI / 16; p.push(new THREE.Vector2(rTop - round + Math.cos(a) * round, h - round + Math.sin(a) * round)); }
  p.push(new THREE.Vector2(0, h));
  return new THREE.LatheGeometry(p, 96);
}

function checklist(marks) {
  const c = document.createElement('canvas'); c.width = 420; c.height = 540;
  const x = c.getContext('2d'); x.fillStyle = C.paper; x.fillRect(0, 0, 420, 540);
  x.lineCap = x.lineJoin = 'round';
  marks.forEach((m, i) => {
    const y = 90 + i * 120;
    x.strokeStyle = INK; x.lineWidth = 12; x.strokeRect(48, y - 32, 64, 64);
    x.lineWidth = 14; x.globalAlpha = .55; x.beginPath(); x.moveTo(158, y); x.lineTo(i % 2 ? 310 : 365, y); x.stroke(); x.globalAlpha = 1;
    x.lineWidth = 20;
    if (m === 'y') { x.strokeStyle = C.tick; x.beginPath(); x.moveTo(58, y); x.lineTo(78, y + 20); x.lineTo(118, y - 36); x.stroke(); }
    if (m === 'n') { x.strokeStyle = C.cross; x.beginPath(); x.moveTo(62, y - 18); x.lineTo(98, y + 18); x.moveTo(98, y - 18); x.lineTo(62, y + 18); x.stroke(); }
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}
function sheet(marks, w = 0.78, h = 1.0) {
  const g = part(new RoundedBoxGeometry(w, 0.03, h, 3, 0.014), C.paper, { line: 0.022 });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w * .95, h * .95), new THREE.MeshBasicMaterial({ map: checklist(marks) }));
  face.rotation.x = -Math.PI / 2; face.position.y = 0.019; g.add(face);
  return g;
}

function pencil() {
  const g = new THREE.Group();
  g.add(at(part(new THREE.CapsuleGeometry(.055, .5, 6, 20), C.ochre, { line: .024 }), 0, .3, 0));
  g.add(at(part(new THREE.CapsuleGeometry(.06, .05, 6, 20), C.clay, { line: .024 }), 0, .62, 0));
  const tip = part(new THREE.ConeGeometry(.06, .18, 20), C.paper, { line: .02 }); tip.rotation.x = Math.PI; g.add(at(tip, 0, -.06, 0));
  const lead = new THREE.Mesh(new THREE.ConeGeometry(.03, .07, 16), flat(INK)); lead.rotation.x = Math.PI; g.add(at(lead, 0, -.13, 0));
  return g;
}

const W = 1.42, H = 1.2, D = 1.12;
function arm(color, from, elbow, to) {
  const g = new THREE.Group();
  const curve = new THREE.QuadraticBezierCurve3(...[from, elbow, to].map(p => new THREE.Vector3(...p)));
  g.add(part(new THREE.TubeGeometry(curve, 32, .115, 20), color));
  g.add(at(part(new THREE.SphereGeometry(.165, 32, 24), color), ...to));
  return g;
}

// look = pupil offset (x, y); mouth = 'smile' | 'o' | 'flat'
function robot(color, { look = [0, 0], mouth = 'smile', arms = [], tilt = 0, lids = 0 }) {
  const g = new THREE.Group(), head = new THREE.Group();
  head.add(part(new RoundedBoxGeometry(W, H, D, 10, .3), color));
  for (const s of [-1, 1]) {
    const ear = part(puck(.2, .2, .16, .06), color); ear.rotation.z = -s * Math.PI / 2; head.add(at(ear, s * (W / 2 - .03), .06, 0));
    const ex = s * .29, z = D / 2 + .025;
    const white = part(new THREE.SphereGeometry(.235, 40, 30), '#ffffff', { basic: true, line: .03, shadow: false }); white.scale.set(1, 1.08, .34); head.add(at(white, ex, .12, z));
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(.125, 32, 24), flat(INK)); pupil.scale.z = .3; head.add(at(pupil, ex + look[0], .12 + look[1], z + .065));
    const glint = new THREE.Mesh(new THREE.SphereGeometry(.042, 20, 16), flat('#ffffff')); glint.scale.z = .3; head.add(at(glint, ex + look[0] - .04, .17 + look[1], z + .105));
  }
  const m = mouth === 'o' ? new THREE.TorusGeometry(.05, .02, 12, 32)
    : new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-.11, 0, 0), new THREE.Vector3(0, mouth === 'smile' ? -.1 : 0, .01), new THREE.Vector3(.11, 0, 0)), 20, .021, 10);
  head.add(at(new THREE.Mesh(m, flat(INK)), 0, -.27, D / 2 + .004));
  // A stubby cap on top, so they read as robots rather than boxes.
  head.add(at(part(new RoundedBoxGeometry(.42, .3, .3, 6, .1), color), 0, H / 2 + .06, 0));
  head.rotation.z = tilt; g.add(head);
  arms.forEach(a => g.add(arm(color, ...a)));
  return g;
}

function stool(h) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2, leg = part(puck(.07, .1, h - .1, .03), C.woodDark);
    leg.position.set(Math.cos(a) * .5, 0, Math.sin(a) * .5); leg.rotation.set(-Math.sin(a) * .14, 0, Math.cos(a) * .14); g.add(leg);
  }
  g.add(at(part(puck(.62, .62, .2, .09), C.seat), 0, h - .2, 0));
  return g;
}

export function build() {
  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight('#fff8ec', 1));
  const sun = new THREE.DirectionalLight('#ffffff', 2.55); sun.position.set(-1.6, 9, 5.4); sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 3;
  scene.add(sun);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ color: INK, opacity: .16 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // Table: a pale wood top on four turned-out legs.
  const TOP = 1.2, R = 1.95;
  scene.add(at(part(puck(R, R, .17, .08), C.wood, { line: .036 }), 0, TOP - .17, 0));
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2, leg = part(puck(.085, .14, 1.06, .04), C.woodDark);
    leg.position.set(Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5);
    leg.rotation.set(-Math.sin(a) * .12, 0, Math.cos(a) * .12); scene.add(leg);
  }
  for (const [x, z, r, marks] of [[-.62, -.42, .3, 'yyn.'], [.55, .78, -.16, 'yn..'], [-.5, 1.02, .1, 'yyy.'], [.95, -.55, -.5, 'yny.']]) {
    const s = sheet([...marks]); s.rotation.y = r; scene.add(at(s, x, TOP + .02, z));
  }

  const SEAT = 1, seatAt = 2.74, y = SEAT + H / 2 - .02;
  const rest = (s, x = .74, z = .9) => [[s * .7, -.3, -.02], [s * 1, -.38, .4], [s * x, TOP - y + .15, z]];
  const crew = [
    [-116, -58, C.ochre, { look: [.07, -.05], mouth: 'smile', arms: [rest(1), rest(-1)] }],
    [-55, -34, C.sage, { look: [.06, -.04], mouth: 'flat', tilt: .1, arms: [rest(1), rest(-1)] }],
    [0, 0, C.clay, { look: [0, -.02], mouth: 'o', arms: [rest(-1), [[.68, -.2, .1], [1.3, -.3, .2], [1.16, .36, .25]]] }],
    [55, 34, C.blue, { look: [-.07, -.04], mouth: 'smile', tilt: -.1, arms: [rest(1), rest(-1, .6, 1.05)] }],
    [116, 58, C.cream, { look: [-.07, -.05], mouth: 'flat', arms: [rest(1), rest(-1)] }],
  ];
  crew.forEach(([deg, turn, color, pose], i) => {
    const a = deg * Math.PI / 180, x = Math.sin(a) * seatAt, z = -Math.cos(a) * seatAt;
    const s = stool(SEAT); s.rotation.y = -turn * Math.PI / 180; scene.add(at(s, x, 0, z));
    const r = robot(color, pose); r.position.set(x, y, z); r.scale.setScalar(.94); r.rotation.y = -turn * Math.PI / 180; scene.add(r);
    if (i === 2) { const p = pencil(); p.rotation.z = -.3; r.add(at(p, 1.17, .42, .38)); }
  });
  return scene;
}

export function render(size) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(size, size); renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const camera = new THREE.PerspectiveCamera(23, 1, .1, 100);
  camera.position.set(0, 10.2, 16.8); camera.lookAt(0, 1.05, 0);
  renderer.render(build(), camera);
  return renderer.domElement.toDataURL('image/png');
}
