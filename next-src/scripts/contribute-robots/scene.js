// The Contribute round table: five robots reviewing checklists, modelled in code.
// render() returns two images: the shaded scene, and a flat map giving every
// shape its own colour. finish.py draws one even ink line along that map.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const INK = '#232a2c';
const C = { sage: '#82b898', clay: '#e0805f', ochre: '#ebb955', blue: '#849fd6', cream: '#f2e4c5',
  wood: '#e2b27f', woodSide: '#bf8858', woodLeg: '#a97347', grain: '#d29e69',
  paper: '#fffbf2', tick: '#4c8f6e', cross: '#d9694d' };

// Three clean tones with a short soft step between them.
const tones = Uint8Array.from({ length: 1024 }, (_, i) => {
  const x = (i >> 2) / 255, step = at => THREE.MathUtils.smoothstep(x, at - .018, at + .018);
  return i % 4 === 3 ? 255 : 150 + 52 * step(.56) + 53 * step(.85);
});
const ramp = new THREE.DataTexture(tones, 256, 1);
ramp.minFilter = ramp.magFilter = THREE.LinearFilter; ramp.needsUpdate = true;

let ids = 0;
const newId = () => ++ids;
const at = (o, x, y, z) => (o.position.set(x, y, z), o);

// Shapes with the same id merge into one outline.
function part(geometry, color, { id = newId(), flat = false, map, receive = false, cast = true } = {}) {
  const mesh = new THREE.Mesh(geometry, flat ? new THREE.MeshBasicMaterial({ color: map ? '#fff' : color, map })
    : new THREE.MeshToonMaterial({ color: map ? '#fff' : color, map, gradientMap: ramp }));
  mesh.userData.id = id; mesh.castShadow = cast && !flat; mesh.receiveShadow = receive;
  return mesh;
}

// A disc or post with softly rounded edges.
function puck(rBottom, rTop, h, round = .05) {
  const p = [new THREE.Vector2(0, 0)];
  for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 20; p.push(new THREE.Vector2(rBottom - round + Math.cos(a) * round, round + Math.sin(a) * round)); }
  for (let i = 0; i <= 10; i++) { const a = i * Math.PI / 20; p.push(new THREE.Vector2(rTop - round + Math.cos(a) * round, h - round + Math.sin(a) * round)); }
  p.push(new THREE.Vector2(0, h));
  return new THREE.LatheGeometry(p, 160);
}

function drawn(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.lineCap = x.lineJoin = 'round'; draw(x);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}

const checklist = marks => drawn(780, 1000, x => {
  x.fillStyle = C.paper; x.fillRect(0, 0, 780, 1000);
  const bar = (x0, y, w, h, color) => { x.fillStyle = color; x.beginPath(); x.roundRect(x0, y, w, h, h / 2); x.fill(); };
  bar(95, 95, 330, 52, '#5d6664');
  marks.forEach((m, i) => {
    const y = 255 + i * 225;
    x.beginPath(); x.roundRect(95, y, 150, 150, 34);
    x.fillStyle = m === 'y' ? C.tick : m === 'n' ? C.cross : '#fff'; x.fill();
    if (m === '.') { x.strokeStyle = '#a9aca4'; x.lineWidth = 18; x.stroke(); }
    x.strokeStyle = '#fff'; x.lineWidth = 27; x.beginPath();
    if (m === 'y') { x.moveTo(132, y + 78); x.lineTo(160, y + 106); x.lineTo(210, y + 48); }
    if (m === 'n') { x.moveTo(136, y + 41); x.lineTo(204, y + 109); x.moveTo(204, y + 41); x.lineTo(136, y + 109); }
    x.stroke();
    bar(305, y + 28, 370, 34, '#c3c4ba'); bar(305, y + 92, [250, 310, 200][i], 34, '#d9d8ce');
  });
});

function sheet(marks) {
  const w = .84, h = 1.06, r = .06, s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0);
  s.lineTo(w / 2, h / 2 - r); s.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2);
  s.lineTo(-w / 2 + r, h / 2); s.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-w / 2, -h / 2 + r); s.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5);
  const g = new THREE.ShapeGeometry(s, 12), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
  g.rotateX(-Math.PI / 2);
  const m = part(g, C.paper, { map: checklist([...marks]), receive: true }); m.castShadow = true; m.material.side = THREE.DoubleSide;
  return m;
}

function table(TOP, R) {
  const g = new THREE.Group(), T = .2;
  // Side and top carry separate ids, so a line marks the edge of the board.
  g.add(at(part(puck(R - .05, R, T, .05), C.woodSide), 0, TOP - T, 0));
  const grain = drawn(1600, 1600, x => {
    x.fillStyle = C.wood; x.fillRect(0, 0, 1600, 1600); x.strokeStyle = C.grain; x.lineWidth = 9;
    for (const [x0, y, w, b] of [[230, 420, 300, 14], [1040, 330, 260, -12], [700, 560, 200, 10], [130, 800, 190, -10], [1290, 830, 190, 12], [690, 800, 240, -10], [330, 1290, 250, 14], [1010, 1270, 270, -14], [640, 1440, 300, 10], [600, 170, 330, -10]]) {
      x.beginPath(); x.moveTo(x0, y); x.quadraticCurveTo(x0 + w / 2, y + b, x0 + w, y); x.stroke();
      x.beginPath(); x.moveTo(x0 + w * .3, y + 30); x.quadraticCurveTo(x0 + w * .55, y + 30 + b, x0 + w * .8, y + 30); x.stroke();
    }
  });
  const top = part(new THREE.CircleGeometry(R - .012, 200), C.wood, { map: grain, receive: true, cast: false });
  top.rotation.x = -Math.PI / 2; g.add(at(top, 0, TOP + .002, 0));
  for (const deg of [60, 120, 240, 300]) {
    const a = deg * Math.PI / 180;
    g.add(at(part(puck(.12, .17, TOP - T + .04, .04), C.woodLeg), Math.cos(a) * 1.6, 0, Math.sin(a) * 1.6));
  }
  return g;
}

function pencil() {
  const g = new THREE.Group(), id = newId();
  g.add(at(part(new THREE.CylinderGeometry(.062, .062, .62, 28), C.ochre, { id }), 0, .33, 0));
  g.add(at(part(new THREE.CapsuleGeometry(.062, .07, 10, 28), C.clay), 0, .68, 0));
  const tip = part(new THREE.ConeGeometry(.062, .17, 28), C.paper, { id }); tip.rotation.x = Math.PI; g.add(at(tip, 0, -.065, 0));
  const lead = part(new THREE.ConeGeometry(.026, .07, 20), INK, { id, flat: true }); lead.rotation.x = Math.PI; g.add(at(lead, 0, -.118, 0));
  return g;
}

const W = 1.42, H = 1.2, D = 1.12, SCALE = .94;

// Arm and mitten share an id, so they read as one smooth limb.
// palm = height of the hand above its contact point; thumb = which side it is on.
function arm(color, from, elbow, to, { thumb = 1, upright = false } = {}) {
  const g = new THREE.Group(), id = newId(), v = p => new THREE.Vector3(...p);
  const curve = new THREE.QuadraticBezierCurve3(v(from), v(elbow), v(to));
  g.add(part(new THREE.TubeGeometry(curve, 48, .105, 28), color, { id }));
  const hand = new THREE.Group(), palm = part(new THREE.SphereGeometry(.19, 48, 32), color, { id });
  palm.scale.set(.98, upright ? 1.05 : .74, upright ? .9 : 1.16); hand.add(palm);
  const t = part(new THREE.CapsuleGeometry(.07, .08, 12, 24), color, { id });
  if (upright) { t.rotation.z = thumb * .9; t.position.set(-thumb * .15, .08, .05); } else { t.rotation.set(Math.PI / 2, 0, -thumb * .5); t.position.set(thumb * .155, -.02, .06); }
  hand.add(t); hand.position.set(...to);
  if (!upright) { const d = curve.getTangent(1); hand.rotation.y = Math.atan2(d.x, d.z); }
  g.add(hand); return g;
}

// look = pupil offset (x, y); mouth = 'smile' | 'o' | 'flat'
function robot(color, { look = [0, 0], mouth = 'smile', tilt = 0 }) {
  const g = new THREE.Group(), body = newId(), z = D / 2;
  g.add(part(new RoundedBoxGeometry(W, H, D, 16, .27), color, { id: body }));
  for (const s of [-1, 1]) {
    const ear = part(puck(.2, .17, .15, .05), color); ear.rotation.z = -s * Math.PI / 2; g.add(at(ear, s * (W / 2 - .02), .04, 0));
    const eye = newId(), ex = s * .29;
    const white = part(new THREE.SphereGeometry(.235, 56, 40), '#fff', { id: eye, flat: true }); white.scale.set(1, 1.08, .3); g.add(at(white, ex, .12, z));
    const pupil = part(new THREE.SphereGeometry(.122, 40, 30), INK, { id: eye, flat: true }); pupil.scale.z = .3; g.add(at(pupil, ex + look[0], .12 + look[1], z + .058));
    const glint = part(new THREE.SphereGeometry(.042, 24, 18), '#fff', { id: eye, flat: true }); glint.scale.z = .3; g.add(at(glint, ex + look[0] - .04, .17 + look[1], z + .095));
  }
  const m = mouth === 'o' ? new THREE.TorusGeometry(.048, .019, 16, 40)
    : new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-.11, 0, 0), new THREE.Vector3(0, mouth === 'smile' ? -.1 : 0, .01), new THREE.Vector3(.11, 0, 0)), 28, .02, 14);
  g.add(at(part(m, INK, { id: body, flat: true }), 0, -.235, z + .004));
  g.add(at(part(new RoundedBoxGeometry(.42, .26, .34, 10, .09), color), 0, H / 2 + .05, 0));
  g.rotation.z = tilt;
  return g;
}

export function build() {
  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight('#fff9f0', .95));
  const sun = new THREE.DirectionalLight('#ffffff', 2.6); sun.position.set(-2.2, 9, 5.2); sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
  sun.shadow.bias = -.0005; sun.shadow.radius = 2; scene.add(sun);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ color: INK, opacity: .17 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const TOP = .5, R = 1.95;
  scene.add(table(TOP, R));
  for (const [x, z, r, marks] of [[-.72, -.46, .34, 'yyn'], [.74, -.5, -.36, 'yny'], [-.56, .86, .12, 'yy.'], [.6, .82, -.16, 'yn.']]) {
    const s = sheet(marks); s.rotation.y = r; scene.add(at(s, x, TOP + .016, z));
  }

  const seatAt = 2.9, y = H / 2 * SCALE;
  const polar = (deg, r, h) => new THREE.Vector3(Math.sin(deg * Math.PI / 180) * r, h, -Math.cos(deg * Math.PI / 180) * r);
  // [seat angle, turn, colour, face, hands on the table as [side, angle, radius]; the front two have none, as any arm would cross the face]
  const crew = [
    [-111, -60, C.ochre, { look: [.07, -.05], mouth: 'smile' }, []],
    [-54, -36, C.sage, { look: [.06, -.05], mouth: 'flat', tilt: .06 }, [[1, -37, 1.66]]],
    [0, 0, C.clay, { look: [0, -.04], mouth: 'o' }, []],
    [54, 36, C.blue, { look: [-.07, -.05], mouth: 'smile', tilt: -.06 }, [[-1, 37, 1.66]]],
    [111, 60, C.cream, { look: [-.07, -.05], mouth: 'flat' }, []],
  ];
  crew.forEach(([deg, turn, color, face, hands], i) => {
    const g = new THREE.Group(); g.position.copy(polar(deg, seatAt, y)); g.rotation.y = -turn * Math.PI / 180; g.scale.setScalar(SCALE);
    g.add(robot(color, face)); scene.add(g); g.updateMatrixWorld();
    for (const [s, a, r] of hands) {
      const to = g.worldToLocal(polar(a, r, TOP + .14)).toArray(), from = [s * .62, -.3, .2];
      g.add(arm(color, from, [from[0] * .5 + to[0] * .5 + s * .1, to[1] + .02, from[2] * .5 + to[2] * .5], to, { thumb: -s }));
    }
    if (i === 2) { // the one with a question
      g.add(arm(color, [.62, -.2, .1], [1.28, -.32, .2], [1.14, .34, .25], { thumb: 1, upright: true }));
      const p = pencil(); p.rotation.z = -.28; g.add(at(p, 1.13, .44, .46));
    }
  });
  return scene;
}

export function render(size) {
  const camera = new THREE.PerspectiveCamera(23, 1, .1, 100);
  camera.position.set(0, 10.2, 16.8); camera.lookAt(0, .4, 0);
  const scene = build();
  const shot = antialias => {
    const r = new THREE.WebGLRenderer({ antialias, alpha: true, preserveDrawingBuffer: true });
    r.setSize(size, size); r.setClearColor(0, 0); r.shadowMap.enabled = antialias; r.shadowMap.type = THREE.PCFShadowMap;
    r.render(scene, camera); return r.domElement.toDataURL('image/png');
  };
  const color = shot(true);
  scene.traverse(o => {
    if (!o.isMesh) return;
    if (!o.userData.id) { o.visible = false; return; }
    const id = o.userData.id;
    o.material = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Vector3((id % 16) * 16 + 8, Math.floor(id / 16) * 16 + 8, 255).divideScalar(255) } },
      vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);}' });
  });
  return [color, shot(false)];
}
