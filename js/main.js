import * as THREE from 'three';
import { Music, SCALE_NAMES } from './music.js?v=5';
import * as SH from './shaders.js?v=5';

const TAU = Math.PI * 2;
const rand = (a = 0, b = 1) => a + (b - a) * Math.random();
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// World families (index = uW in the shader), their cruising speed and the skies that suit them.
// Skies: 0 night + reindeer constellations, 1 peppermint swirl, 2 snowflake kaleidoscope, 3 hearth fire, 4 tinsel aurora, 5 wrapping paper
const FAMILIES = [
  { w: 0, speed: 7,  skies: [1, 2, 5, 0] },   // candy-cane forest
  { w: 1, speed: 6,  skies: [0, 2, 4] },      // the infinite fir
  { w: 2, speed: 5,  skies: [3, 5, 1] },      // workshop of uncanny elves
  { w: 3, speed: 7,  skies: [3, 1, 0, 5] },   // gingerbread city melting in syrup
  { w: 4, speed: 7,  skies: [2, 0, 4] },      // snow-globe sky
  { w: 5, speed: 12, skies: [4, 2, 1] },      // tinsel hyperspace
  { w: 6, speed: 6,  skies: [5, 2, 4, 1] },   // ornaments reflecting each other
  { w: 7, speed: 7,  skies: [3] },            // down the chimney
  { w: 8, speed: 16, skies: [0] },            // sleigh run under the reindeer constellations
  { w: 9, speed: 8,  skies: [5, 1, 2] },      // the infinite present
  { w: 10, speed: 6, skies: [0] },         // the killer Christmas trees (late in the night only)
  { w: 11, speed: 6, skies: [3, 1, 5] },      // a field of unhinged Santas (late in the night only)
];
const LATE_ONLY = [10, 11];
// scale: world size, corridor: cleared space, far/fog: how far you see,
// amp: side-to-side sweep, bob: up-and-down swoops, lift: cruising height, slope: the chimney dives
const SPACE = {
  0: { scale: 2.4, corridor: 4,   far: 140, fog: 0.013, amp: 1.4, bob: 1.4, lift: 3,  chamber: 0.8 },
  1: { scale: 1,   corridor: 3.3, far: 60,  fog: 0.032,  amp: 1,   bob: 1,   lift: 0,  chamber: 0.5 },
  2: { scale: 2.3, corridor: 3.6, far: 80,  fog: 0.026, amp: 1.3, bob: 1,   lift: 0,  chamber: 0.4 },
  3: { scale: 2.8, corridor: 4,   far: 150, fog: 0.012, amp: 1.5, bob: 1.4, lift: 4,  chamber: 0.6 },
  4: { scale: 3.2, corridor: 3,   far: 150, fog: 0.012, amp: 1.5, bob: 3,   lift: 0,  chamber: 1.5 },
  5: { scale: 1,   corridor: 2.7, far: 55,  fog: 0.04,  amp: 1,   bob: 1,   lift: 0,  chamber: 0 },
  6: { scale: 3.4, corridor: 4.5, far: 120, fog: 0.014, amp: 1.5, bob: 2.5, lift: 0,  chamber: 2 },
  7: { scale: 1,   corridor: 2.2, far: 60,  fog: 0.035, amp: 0.8, bob: 0.6, lift: 0,  chamber: 0, slope: 0.35 },
  8: { scale: 1,   corridor: 2,   far: 210, fog: 0.0065, amp: 2,   bob: 2,   lift: 24, chamber: 1 },
  9: { scale: 2.6, corridor: 5,   far: 160, fog: 0.011, amp: 1.5, bob: 2.5, lift: 0,  chamber: 3 },
  10: { scale: 1,  corridor: 3,   far: 90,  fog: 0.022, amp: 1.2, bob: 0.5, lift: 3.2, chamber: 0.3 },
  11: { scale: 2.3, corridor: 3.6, far: 110, fog: 0.02,  amp: 1.3, bob: 1,   lift: 0,  chamber: 0.4 },
};
const PATH = { amp: 1, bob: 1, lift: 0 };
const DESCENT = { slope: 0, zRef: 0, yoff: 0 };
const SKIES = 6;
const FOLDS = [0, 3, 5, 6, 8];
// The Journey: eight areas, about 7½ minutes. It starts as a bright, happy Christmas, turns at dusk
// in the middle, and goes dark for the last four. Each area has a madness level (0 = sweet,
// 1 = fully unhinged) that the colours, lights, sky, snow, elves, Santa, happenings and music all follow;
// it climbs smoothly through each area. The other worlds (tinsel, ornaments, presents) are for Pilot.
const MAD_AT = [0, 0.1, 0.28, 0.48, 0.7, 0.84, 0.94, 1.0, 1.0];   // madness at the start of each area (the last entry is the end of the finale)
function styleFor(e, mad) {
  if (mad < 0.25) return pick(['sleigh', 'musicbox', 'toymarch', 'sleigh']);
  if (mad < 0.5) return pick(['toymarch', 'sleigh', 'musicbox', 'eggnog', 'lullaby']);
  if (mad < 0.75) return e > 0.7 ? pick(['sleigh', 'eggnog', 'elfglitch', 'toymarch']) : pick(['lullaby', 'eggnog', 'musicbox']);
  return e > 0.7 ? pick(['elfglitch', 'carolpsy', 'carolpsy']) : pick(['lullaby', 'elfglitch']);
}
function makeChapter(fam, energy, mad = 0.8) {
  const wild = THREE.MathUtils.smoothstep(mad, 0.35, 0.9);
  return {
    world: fam.w, sky: pick(fam.skies), energy, mad,
    speed: fam.speed * (0.55 + energy * 0.75), dur: Math.round(rand(52, 68)),
    fold: Math.random() < 0.3 * wild ? pick([3, 5, 6, 8]) : 0, melt: Math.random() < 0.25 * wild ? 1 : 0,
    eyes: rand(0.4, 0.65),            // candy canes: "Lots"
    eyesSome: rand(0.14, 0.24),       // candy canes: "Some" (default)
    style: styleFor(energy, mad), root: 48 + Math.floor(Math.random() * 10),
    scale: mad < 0.5 ? 'major' : pick(SCALE_NAMES),
  };
}
function makeJourney() {
  const cosy = shuffle(FAMILIES.filter(f => [0, 1, 3, 4].includes(f.w))).slice(0, 2);   // candy canes, the fir, gingerbread, snow globes
  const plan = [
    [FAMILIES[8], 0.3,  { style: 'sleigh', sky: 0, carol: 'jingle', dur: 55 }],                 // the sleigh run, jolly Santa
    [FAMILIES[2], 0.4,  { style: pick(['toymarch', 'musicbox']), sky: 3, dur: 55 }],             // the workshop, friendly elves
    [cosy[0],     0.55, { style: pick(['sleigh', 'toymarch', 'musicbox']), dur: 55 }],           // still cosy
    [cosy[1],     0.65, { style: pick(['eggnog', 'lullaby', 'musicbox']), dur: 55 }],            // dusk: it starts to turn
    [FAMILIES[10], 0.8, { style: pick(['lullaby', 'eggnog']), sky: 0, dur: 60 }],                // killer trees
    [FAMILIES[2], 0.9,  { style: 'elfglitch', sky: 3, dur: 60 }],                                // the elves have turned
    [FAMILIES[11], 1.0, { style: 'carolpsy', dur: 60 }],                                        // unhinged Santas
    [FAMILIES[7], 0.75, { style: 'carolpsy', dur: 55 }],                                        // down the chimney
  ];
  return plan.map(([f, e, o], i) => {
    const ch = makeChapter(f, e, MAD_AT[i]);
    Object.assign(ch, o);
    ch.madTo = MAD_AT[i + 1];
    ch.fold = 0; ch.melt = 0;            // every area is seen clearly; the strangeness comes from the night itself
    return ch;
  });
}
let CHAPTERS = makeJourney();

// Flight path (must match pathXY in shaders.js)
const pathXY = z => [(Math.sin(z * 0.031) * 9 + Math.sin(z * 0.011) * 14) * PATH.amp,
  Math.sin(z * 0.023) * 3.5 * PATH.bob + 1.6 + PATH.lift + DESCENT.yoff + DESCENT.slope * (z - DESCENT.zRef)];
const pathDX = z => (0.031 * 9 * Math.cos(z * 0.031) + 0.011 * 14 * Math.cos(z * 0.011)) * PATH.amp;

// =====================================================================
// Renderer, scene, rig
// =====================================================================
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const rig = new THREE.Group();
scene.add(rig);
const camera = new THREE.PerspectiveCamera(80, innerWidth / innerHeight, 0.05, 300);
camera.position.set(0, 1.6, 0);
rig.add(camera);
// light for the sleigh, Santa and the reindeer (the worlds light themselves)
scene.add(new THREE.HemisphereLight(0xc8d8ff, 0x402830, 2.2));
const sunLight = new THREE.DirectionalLight(0xfff0dd, 2.4); sunLight.position.set(0.35, 0.85, 0.4); scene.add(sunLight);

const music = new Music();
const state = {
  mode: 'journey', speedSetting: 1, comfort: true, quality: 'smooth',
  chapter: 0, chTime: 0, s: 0, heading: 0, yawOffset: 0, userSpeed: 1, curSpeed: 0,
  boost: 0, boostHeld: false, hue: 0, hueVel: 0, flow: 0, energy: 0.3, intensity: 1, timeScale: 1, timeTarget: 1,
  fold: 0, melt: 0, meltTarget: 0, meltBase: 0, invert: 0, invertTarget: 0, flash: 0, waveAge: 99, eyes: 0.1, eyesBase: 0.1,
  vel: new THREE.Vector3(), started: false, sinceAutoPortal: 0, passthrough: false,
  nextEvent: 15, eyeMode: 'some', eyesHidden: false, skyMix: 0, skyFading: false, timers: [],
  ember: 0, storm: 0, stormTarget: 0, nextSleigh: 8, mad: 0, pilotMad: 0,
  tr: { phase: 'none', c: 0, kind: 0, next: 0 },
};
const dna = new THREE.Vector4(), dnaTarget = new THREE.Vector4();
function later(sec, fn) { state.timers.push({ at: state.clockNow + sec, fn }); }

// =====================================================================
// World shader on a sky sphere that follows your head
// =====================================================================
const U = {
  uTime: { value: 0 }, uIntensity: { value: 1 }, uHue: { value: 0 }, uKickAge: { value: 99 }, uPulse: { value: 0.8 },
  uBubble: { value: 1.2 }, uFlash: { value: 0 }, uMelt: { value: 0 }, uCorridor: { value: 3.2 }, uPathOn: { value: 1 },
  uWaveAge: { value: 99 }, uWaveOrigin: { value: new THREE.Vector3(0, -999, 0) }, uDna: { value: dna },
  uW: { value: 8 }, uSky: { value: 0 }, uSky2: { value: 0 }, uSkyMix: { value: 0 }, uInvert: { value: 0 },
  uFold: { value: 0 }, uScale: { value: 1 }, uFar: { value: 55 }, uFog: { value: 0.04 }, uPathAmp: { value: 1 }, uPathBob: { value: 1 }, uPathLift: { value: 0 }, uChamber: { value: 0 },
  uKAxis: { value: new THREE.Vector3(0, 0, -1) }, uSteps: { value: 64 }, uCollapse: { value: 0 }, uCollapseKind: { value: 0 }, uShadows: { value: 0 }, uRefl: { value: 1 },
  uDescent: { value: new THREE.Vector3(0, 0, 0) }, uMad: { value: 0 },
  uIsPortal: { value: 0 }, uPortalPos: { value: new THREE.Vector3() }, uPortalN: { value: new THREE.Vector3(0, 0, 1) }, uPortalR: { value: 1 },
};
// one material per world (same uniforms), each compiled with only that world's code in it: much lighter on the GPU
const worldMats = FAMILIES.map(f => new THREE.ShaderMaterial({ uniforms: U, defines: { WORLD: f.w }, vertexShader: SH.worldVert, fragmentShader: SH.worldFrag, side: THREE.DoubleSide, depthWrite: false }));   // double-sided like the portal, so both share one compiled program per world
const sky = new THREE.Mesh(new THREE.SphereGeometry(40, 64, 32), worldMats[8]);
sky.frustumCulled = false; sky.renderOrder = -1;
scene.add(sky);

// =====================================================================
// Portal (a wreath of light)
// =====================================================================
const PU = { ...U, uIsPortal: { value: 1 }, uPortalPos: { value: new THREE.Vector3() }, uPortalN: { value: new THREE.Vector3(0, 0, 1) }, uPortalR: { value: 1 }, uMad: { value: 0 }, uScale: { value: 1 }, uFar: { value: 55 }, uFog: { value: 0.04 }, uCollapse: { value: 0 }, uW: { value: 1 }, uSky: { value: 2 }, uSkyMix: { value: 0 }, uDna: { value: new THREE.Vector4() }, uFold: { value: 0 }, uMelt: { value: 0 }, uInvert: { value: 0 } };
const portal = new THREE.Group();
const PORTAL_R = 2.7;
const portalMats = FAMILIES.map(f => new THREE.ShaderMaterial({ uniforms: PU, defines: { WORLD: f.w }, vertexShader: SH.worldVert, fragmentShader: SH.worldFrag, side: THREE.DoubleSide }));
const portalDisc = new THREE.Mesh(new THREE.CircleGeometry(PORTAL_R, 96), portalMats[1]);
portal.add(portalDisc);
const rimMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
const wreathMat = new THREE.MeshLambertMaterial({ color: 0x0b5a26, emissive: 0x021a08 });
const rim1 = new THREE.Mesh(new THREE.TorusGeometry(PORTAL_R + 0.12, 0.28, 10, 96), wreathMat);
const rim2 = new THREE.Mesh(new THREE.TorusGeometry(PORTAL_R + 0.45, 0.03, 8, 6), rimMat);
const rim3 = new THREE.Mesh(new THREE.TorusGeometry(PORTAL_R + 0.7, 0.02, 8, 3), rimMat);
// berries and bulbs around the wreath
const BULBS = 24;
const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 10, 8), bulbMat, BULBS);
{ const m = new THREE.Matrix4(), c = new THREE.Color(), cols = [0xff2222, 0xffd040, 0x30ff60, 0x5070ff, 0xff60c0];
  for (let i = 0; i < BULBS; i++) { const a = i / BULBS * TAU; m.makeTranslation(Math.cos(a) * (PORTAL_R + 0.12), Math.sin(a) * (PORTAL_R + 0.12), 0.3); bulbs.setMatrixAt(i, m); bulbs.setColorAt(i, c.set(cols[i % cols.length])); } }
const bow = new THREE.Group();
{ const bm = new THREE.MeshLambertMaterial({ color: 0xd01020, emissive: 0x300004 });
  for (const s of [-1, 1]) { const loop = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.13, 8, 20), bm); loop.scale.set(1, 0.6, 1); loop.position.set(s * 0.45, 0, 0.3); loop.rotation.z = s * 0.3; bow.add(loop);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.9, 0.06), bm); tail.position.set(s * 0.25, -0.55, 0.3); tail.rotation.z = s * 0.35; bow.add(tail); }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), bm); knot.position.z = 0.32; bow.add(knot);
  bow.position.set(0, -(PORTAL_R + 0.15), 0); }
portal.add(rim1, bulbs, bow);   // (the thin wire rings read as glitches, so they stay out)
portal.visible = false;
portal.userData = { active: false, normal: new THREE.Vector3(), side: 1, next: 1, born: 0 };
scene.add(portal);

// =====================================================================
// Floating candy canes (the "Candy canes" option)
// =====================================================================
const CANES = 36;
const caneCurve = (() => {
  const pts = [];
  for (let i = 0; i <= 8; i++) pts.push(new THREE.Vector3(0, -1.3 + i * 0.2, 0));
  for (let i = 1; i <= 12; i++) { const a = Math.PI - (i / 12) * Math.PI; pts.push(new THREE.Vector3(0.38 + Math.cos(a) * 0.38, 0.3 + Math.sin(a) * 0.38, 0)); }
  pts.push(new THREE.Vector3(0.76, 0.12, 0), new THREE.Vector3(0.76, -0.02, 0));
  return new THREE.CatmullRomCurve3(pts);
})();
const caneMat = new THREE.ShaderMaterial({ vertexShader: SH.caneVert, fragmentShader: SH.caneFrag, side: THREE.DoubleSide,
  uniforms: { uTime: { value: 0 }, uIntensity: { value: 1 }, uMad: { value: 0 } } });
const canes = new THREE.InstancedMesh(new THREE.TubeGeometry(caneCurve, 80, 0.1, 12, false), caneMat, CANES);
canes.frustumCulled = false;
const caneData = Array.from({ length: CANES }, (_, i) => {
  const seed = Math.random();
  canes.setColorAt(i, new THREE.Color(seed, 0, 0));
  return { pos: new THREE.Vector3(0, -999, 0), size: 1, alive: false, ph: Math.random() * 10, seed, spin: 0,
    q: new THREE.Quaternion(), axis: new THREE.Vector3(0, 1, 0), rate: 0.2 };
});
canes.instanceColor.needsUpdate = true;
scene.add(canes);
// blood dripping from the canes once they've turned into weapons
const DRIPS = 500;
const dripPos = new Float32Array(DRIPS * 3), dripBirth = new Float32Array(DRIPS).fill(-1e4);
const dripGeo = new THREE.BufferGeometry();
dripGeo.setAttribute('position', new THREE.BufferAttribute(dripPos, 3));
dripGeo.setAttribute('birth', new THREE.BufferAttribute(dripBirth, 1));
const dripMat = new THREE.ShaderMaterial({ vertexShader: SH.dripVert, fragmentShader: SH.dripFrag, transparent: true, depthWrite: false,
  uniforms: { uNow: { value: 0 }, uScale: { value: innerHeight }, uIntensity: { value: 1 } } });
const drips = new THREE.Points(dripGeo, dripMat); drips.frustumCulled = false; scene.add(drips);
let dripHead = 0;
function emitDrip(p, now) { dripPos.set([p.x, p.y, p.z], dripHead * 3); dripBirth[dripHead] = now; dripHead = (dripHead + 1) % DRIPS; }
const caneAimQ = new THREE.Quaternion(), caneTwistQ = new THREE.Quaternion(), caneDir = new THREE.Vector3(), caneTip = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);

// =====================================================================
// Fairy-light flock: a string of Christmas bulbs come loose
// =====================================================================
const BIRDS = 220;
const birdGeo = new THREE.SphereGeometry(0.035, 8, 6); birdGeo.scale(1, 1, 1.7);
const flockMat = new THREE.ShaderMaterial({ vertexShader: SH.flockVert, fragmentShader: SH.flockFrag,
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  uniforms: { uHue: { value: 0 }, uIntensity: { value: 1 }, uTime: { value: 0 }, uMad: { value: 0 } } });
const flock = new THREE.InstancedMesh(birdGeo, flockMat, BIRDS);
flock.frustumCulled = false;
const birds = Array.from({ length: BIRDS }, (_, i) => {
  flock.setColorAt(i, new THREE.Color(Math.random(), 0, 0));
  const a = Math.random() * TAU;
  return { p: new THREE.Vector3(Math.cos(a) * 4, 1 + Math.random() * 2, Math.sin(a) * 4), v: new THREE.Vector3(),
    ph: Math.random(), r: 2.5 + Math.random() * 3.5, w: (0.25 + Math.random() * 0.4) * (Math.random() < 0.5 ? -1 : 1), h: Math.random() };
});
flock.instanceColor.needsUpdate = true;
rig.add(flock);

// =====================================================================
// Snow (embers in the chimney)
// =====================================================================
const MOTES = 3000;
const motePos = new Float32Array(MOTES * 3), moteSeed = new Float32Array(MOTES);
for (let i = 0; i < MOTES; i++) { motePos.set([(Math.random() * 2 - 1) * 20, (Math.random() * 2 - 1) * 20, (Math.random() * 2 - 1) * 20], i * 3); moteSeed[i] = Math.random(); }
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
moteGeo.setAttribute('seed', new THREE.BufferAttribute(moteSeed, 1));
const moteMat = new THREE.ShaderMaterial({ vertexShader: SH.moteVert, fragmentShader: SH.moteFrag,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 }, uHue: { value: 0 }, uIntensity: { value: 1 }, uScale: { value: innerHeight }, uKick: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uEmber: { value: 0 }, uStorm: { value: 0 } } });
const motes = new THREE.Points(moteGeo, moteMat); motes.frustumCulled = false;
scene.add(motes);

// =====================================================================
// Mirrored light painting (six-fold, so you paint snowflakes)
// =====================================================================
const TRAIL_N = 1400;
const trailMat = new THREE.ShaderMaterial({ vertexShader: SH.trailVert, fragmentShader: SH.trailFrag,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uNow: { value: 0 }, uHue: { value: 0 }, uScale: { value: innerHeight }, uIntensity: { value: 1 } } });
const trailPos = new Float32Array(TRAIL_N * 3), trailBirth = new Float32Array(TRAIL_N).fill(-1e4), trailHand = new Float32Array(TRAIL_N);
const trailGeo = new THREE.BufferGeometry();
trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
trailGeo.setAttribute('birth', new THREE.BufferAttribute(trailBirth, 1));
trailGeo.setAttribute('hand', new THREE.BufferAttribute(trailHand, 1));
for (let k = 0; k < 6; k++) for (const flip of [1, -1]) {
  const pts = new THREE.Points(trailGeo, trailMat);
  pts.frustumCulled = false; pts.rotation.y = k * TAU / 6; pts.scale.x = flip;
  rig.add(pts);
}
let trailHead = 0;
const lastPaint = { left: null, right: null };
function paintAt(hand, local, now) {
  const prev = lastPaint[hand];
  const steps = prev ? Math.min(10, Math.max(1, Math.ceil(prev.distanceTo(local) / 0.015))) : 1;
  for (let s = 1; s <= steps; s++) {
    const pt = prev ? prev.clone().lerp(local, s / steps) : local;
    trailPos.set([pt.x, pt.y, pt.z], trailHead * 3);
    trailBirth[trailHead] = now; trailHand[trailHead] = hand === 'left' ? 1 : 0;
    trailHead = (trailHead + 1) % TRAIL_N;
  }
  lastPaint[hand] = local.clone();
  trailGeo.attributes.position.needsUpdate = trailGeo.attributes.birth.needsUpdate = trailGeo.attributes.hand.needsUpdate = true;
}

// =====================================================================
// Santa's sleigh: it races past now and then (always on the sleigh run)
// =====================================================================
const MAX_DEER = 31;
const sleigh = new THREE.Group(); sleigh.visible = false; sleigh.scale.setScalar(2.2); scene.add(sleigh);
const sleighBody = new THREE.Group(); sleigh.add(sleighBody);   // rolls when it barrel-rolls
// Santa's colours, kept so they can turn as the night goes bad (jolly -> evil)
const santaMats = {
  red: new THREE.MeshLambertMaterial({ color: 0xc00a14, emissive: 0x200002 }),
  gold: new THREE.MeshLambertMaterial({ color: 0xffc040, emissive: 0x402000 }),
  white: new THREE.MeshLambertMaterial({ color: 0xf4f0ea, emissive: 0x202020 }),
  skin: new THREE.MeshLambertMaterial({ color: 0xf0b8a0 }),
};
const SANTA_JOLLY = { red: [0xc00a14, 0x200002], gold: [0xffc040, 0x402000], white: [0xf4f0ea, 0x202020], skin: [0xf0b8a0, 0x000000], deer: 0x7a4a2a, leg: 0x5a3418, ant: 0xe8d8b8 };
const SANTA_EVIL  = { red: [0x2a0204, 0x120000], gold: [0x4a3a30, 0x000000], white: [0x6a6662, 0x050505], skin: [0x9aa890, 0x000000], deer: 0x140c0a, leg: 0x0a0605, ant: 0x3a2a22 };
const glowRedMat = new THREE.MeshBasicMaterial({ color: 0xff1a08 });
const santaEyes = new THREE.Group(); santaEyes.visible = false;
{
  const { red, gold, white, skin } = santaMats;
  const dark = new THREE.MeshLambertMaterial({ color: 0x1a1010 });
  const sack = new THREE.MeshLambertMaterial({ color: 0x7a4a26 });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz); sleighBody.add(m); return m; };
  add(new THREE.BoxGeometry(1.5, 0.7, 2.4), red, 0, 0.75, 0);
  add(new THREE.CylinderGeometry(0.42, 0.42, 1.5, 16), red, 0, 1.05, 1.2, 0, 0, Math.PI / 2);        // the curled front
  add(new THREE.BoxGeometry(1.5, 0.9, 0.25), red, 0, 1.4, -1.05, -0.2);                               // seat back
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.08, 0.08, 3.0), gold, s * 0.65, 0.05, -0.1);
    add(new THREE.TorusGeometry(0.35, 0.04, 6, 14, Math.PI), gold, s * 0.65, 0.4, 1.4, 0, Math.PI / 2, 0);
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 6), gold, s * 0.65, 0.25, 0.6);
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 6), gold, s * 0.65, 0.25, -0.7);
  }
  add(new THREE.SphereGeometry(0.55, 16, 12), red, 0, 1.55, -0.35, 0, 0, 0, 1, 1.05, 0.9);           // Santa
  add(new THREE.TorusGeometry(0.5, 0.07, 6, 20), dark, 0, 1.35, -0.35, Math.PI / 2);                 // belt
  add(new THREE.SphereGeometry(0.28, 14, 10), skin, 0, 2.2, -0.3);
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), glowRedMat); e.position.set(sx * 0.1, 2.27, -0.04); santaEyes.add(e); }
  sleighBody.add(santaEyes);
  add(new THREE.SphereGeometry(0.3, 14, 10), white, 0, 2.02, -0.12, 0, 0, 0, 1, 1.25, 0.8);           // beard
  add(new THREE.ConeGeometry(0.3, 0.6, 14), red, 0, 2.55, -0.4, -0.5);
  add(new THREE.SphereGeometry(0.1, 8, 6), white, 0, 2.75, -0.7);
  add(new THREE.TorusGeometry(0.27, 0.07, 6, 16), white, 0, 2.33, -0.32, Math.PI / 2);
  add(new THREE.SphereGeometry(0.7, 14, 10), sack, 0, 1.6, -1.5, 0, 0, 0, 1, 1.1, 0.9);              // the sack
  add(new THREE.BoxGeometry(0.4, 0.4, 0.4), gold, 0.3, 2.25, -1.55, 0.3, 0.4);
  add(new THREE.BoxGeometry(0.35, 0.3, 0.35), red, -0.3, 2.2, -1.4, 0.2, 0.9);
}
const deerMat = new THREE.MeshLambertMaterial({ color: 0x7a4a2a });
const antlerMat = new THREE.MeshLambertMaterial({ color: 0xe8d8b8 });
const legMat = new THREE.MeshLambertMaterial({ color: 0x5a3418 });
const deerBody = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.32, 0.9, 4, 10).rotateX(Math.PI / 2), deerMat, MAX_DEER);
const deerHead = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.17, 0.35, 4, 8).rotateX(Math.PI / 2 - 0.5), deerMat, MAX_DEER);
const deerNeck = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.18, 0.7, 8), deerMat, MAX_DEER);
const deerLeg = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.04, 0.85, 6).translate(0, -0.42, 0), legMat, MAX_DEER * 4);
const deerAnt = new THREE.InstancedMesh(new THREE.ConeGeometry(0.05, 0.75, 5).translate(0, 0.37, 0), antlerMat, MAX_DEER * 4);
const noseMat = new THREE.MeshBasicMaterial({ color: 0x220a0a });
const deerNose = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), noseMat, MAX_DEER);
const rudolph = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff2010 }));
const rudolphGlow = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff1a08, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
rudolph.add(rudolphGlow);
const deerEyes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 6, 5), glowRedMat, MAX_DEER * 2); deerEyes.visible = false;
const reinsGeo = new THREE.BufferGeometry(); reinsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_DEER * 6), 3));
const reins = new THREE.LineSegments(reinsGeo, new THREE.LineBasicMaterial({ color: 0xffd060 }));
for (const m of [deerBody, deerHead, deerNeck, deerLeg, deerAnt, deerNose, deerEyes]) { m.frustumCulled = false; sleighBody.add(m); }
reins.frustumCulled = false;
sleighBody.add(rudolph, reins);
// glitter trail behind the sleigh
const SPARKS = 900;
const sparkPos = new Float32Array(SPARKS * 3), sparkBirth = new Float32Array(SPARKS).fill(-1e4);
const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
sparkGeo.setAttribute('birth', new THREE.BufferAttribute(sparkBirth, 1));
const sparkMat = new THREE.ShaderMaterial({ vertexShader: SH.sparkVert, fragmentShader: SH.sparkFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uNow: { value: 0 }, uScale: { value: innerHeight }, uIntensity: { value: 1 }, uEvil: { value: 0 } } });
const sparks = new THREE.Points(sparkGeo, sparkMat); sparks.frustumCulled = false; scene.add(sparks);
let sparkHead = 0;
function emitSpark(p, now) { sparkPos.set([p.x + rand(-0.3, 0.3), p.y + rand(-0.3, 0.3), p.z + rand(-0.3, 0.3)], sparkHead * 3); sparkBirth[sparkHead] = now + rand(0, 0.03); sparkHead = (sparkHead + 1) % SPARKS; }

const sl = { active: false, t: 0, dur: 5, from: new THREE.Vector3(), to: new THREE.Vector3(), arc: 0, rows: 4, roll: 0, deer: 9 };
function sleighFlyby() {
  if (sl.active) return;
  headWorld(head); headForward(tmp); tmp.y = 0; if (tmp.lengthSq() < 1e-4) tmp.set(0, 0, -1); tmp.normalize();
  const side = tmp2.crossVectors(tmp, THREE.Object3D.DEFAULT_UP).normalize(), dir = Math.random() < 0.5 ? 1 : -1;
  const mad = state.mad, evil = THREE.MathUtils.smoothstep(mad, 0.45, 0.85);
  sl.evil = evil;
  // offsets from your head: the sleigh keeps pace with you while it crosses your view
  if (evil > 0.5 && Math.random() < 0.55) {
    // late in the night it comes straight at you and skims just over your head
    sl.from.set(0, 0, 0).addScaledVector(tmp, 70).addScaledVector(side, rand(-4, 4)).add(tmp3.set(0, rand(1, 3), 0));
    sl.to.set(0, 0, 0).addScaledVector(tmp, -30).addScaledVector(side, rand(-3, 3)).add(tmp3.set(0, rand(4, 6), 0));
    sl.dur = rand(3.2, 4); sl.arc = 2.5; sl.headOn = true;
  } else {
    const ahead = THREE.MathUtils.lerp(rand(26, 38), rand(16, 22), evil), width = rand(40, 55);
    sl.from.set(0, 0, 0).addScaledVector(tmp, ahead + rand(-6, 6)).addScaledVector(side, -dir * width).add(tmp3.set(0, rand(2, 7), 0));
    sl.to.set(0, 0, 0).addScaledVector(tmp, ahead + rand(-6, 10)).addScaledVector(side, dir * width).add(tmp3.set(0, rand(1, 8), 0));
    sl.dur = rand(4.2, 5.6) * (1 - 0.25 * evil); sl.arc = rand(-4, 6); sl.headOn = false;
  }
  sl.t = 0;
  sl.rows = Math.random() < (mad < 0.3 ? 0 : 0.15 + 0.4 * evil) ? 15 : 4;   // later, far, far too many reindeer
  sl.deer = sl.rows * 2 + 1; sl.roll = mad > 0.3 && Math.random() < 0.15 + 0.35 * evil ? dir : 0;
  // Santa's colours turn from jolly to evil
  const lerpHex = (a, b) => tmpCol.setHex(a).lerp(tmpCol2.setHex(b), evil);
  for (const k of ['red', 'gold', 'white', 'skin']) { santaMats[k].color.copy(lerpHex(SANTA_JOLLY[k][0], SANTA_EVIL[k][0])); santaMats[k].emissive.copy(lerpHex(SANTA_JOLLY[k][1], SANTA_EVIL[k][1])); }
  deerMat.color.copy(lerpHex(SANTA_JOLLY.deer, SANTA_EVIL.deer)); legMat.color.copy(lerpHex(SANTA_JOLLY.leg, SANTA_EVIL.leg)); antlerMat.color.copy(lerpHex(SANTA_JOLLY.ant, SANTA_EVIL.ant));
  santaEyes.visible = deerEyes.visible = evil > 0.35;
  sparkMat.uniforms.uEvil.value = evil;
  reins.material.color.setHex(evil > 0.5 ? 0x501010 : 0xffd060);
  sl.active = true; sleigh.visible = true;
  music.sleighPass(sl.dur, sl.headOn ? 0 : -dir, sl.headOn ? 0 : dir, evil);
}
const tmpCol = new THREE.Color(), tmpCol2 = new THREE.Color();
const dm = new THREE.Matrix4(), dq = new THREE.Quaternion(), dp = new THREE.Vector3(), de = new THREE.Euler(), ds = new THREE.Vector3(1, 1, 1);
function deerPos(i) { if (i === 0) return dp.set(0, 1.0, 4.0 + sl.rows * 2.1); const row = Math.floor((i - 1) / 2), s = (i - 1) % 2 ? 1 : -1; return dp.set(s * 0.75, 1.0, 3.6 + row * 2.1); }
function updateSleigh(dt, now) {
  sparkMat.uniforms.uNow.value = now;
  if (!sl.active) return;
  sl.t += dt;
  const u = sl.t / sl.dur;
  if (u >= 1) { sl.active = false; sleigh.visible = false; return; }
  const pos = tmp.copy(sl.from).lerp(sl.to, u); pos.y += Math.sin(u * Math.PI) * sl.arc;
  const ahead = tmp2.copy(sl.from).lerp(sl.to, Math.min(1, u + 0.01)); ahead.y += Math.sin(Math.min(1, u + 0.01) * Math.PI) * sl.arc;
  ahead.add(tmp3.copy(ahead).sub(pos).multiplyScalar(30)).add(head); pos.add(head);
  sleigh.position.copy(pos); sleigh.lookAt(ahead);
  sleighBody.rotation.z = sl.roll * THREE.MathUtils.smoothstep(u, 0.25, 0.75) * TAU;
  const gal = now * 11;
  let li = 0, ai = 0;
  const rp = reinsGeo.attributes.position.array;
  for (let i = 0; i < MAX_DEER; i++) {
    if (i >= sl.deer) { dm.makeScale(0, 0, 0); for (const m of [deerBody, deerHead, deerNeck, deerNose]) m.setMatrixAt(i, dm); deerEyes.setMatrixAt(i * 2, dm); deerEyes.setMatrixAt(i * 2 + 1, dm); for (let k = 0; k < 4; k++) { deerLeg.setMatrixAt(i * 4 + k, dm); deerAnt.setMatrixAt(i * 4 + k, dm); } rp.fill(0, i * 6, i * 6 + 6); continue; }
    const p = deerPos(i), ph = i * 0.7, bob = Math.sin(gal + ph) * 0.12;
    const bx = p.x, by = p.y + bob, bz = p.z;
    dm.makeTranslation(bx, by, bz); deerBody.setMatrixAt(i, dm);
    dm.compose(dp.set(bx, by + 0.45, bz + 0.62), dq.setFromEuler(de.set(-0.5, 0, 0)), ds.set(1, 1, 1)); deerNeck.setMatrixAt(i, dm);
    dm.makeTranslation(bx, by + 0.85, bz + 0.95); deerHead.setMatrixAt(i, dm);
    dm.makeTranslation(bx, by + 0.72, bz + 1.25); deerNose.setMatrixAt(i, dm);
    dm.makeTranslation(bx - 0.11, by + 0.95, bz + 1.05); deerEyes.setMatrixAt(i * 2, dm); dm.makeTranslation(bx + 0.11, by + 0.95, bz + 1.05); deerEyes.setMatrixAt(i * 2 + 1, dm);
    if (i === 0) rudolph.position.set(bx, by + 0.72, bz + 1.27);
    for (let k = 0; k < 4; k++) {
      const front = k < 2, s = k % 2 ? 1 : -1, sw = Math.sin(gal + ph + (front ? 0 : Math.PI) + (s > 0 ? 0.6 : 0)) * 0.8;
      dm.compose(dp.set(bx + s * 0.18, by - 0.15, bz + (front ? 0.45 : -0.45)), dq.setFromEuler(de.set(sw + (front ? 0.5 : -0.5), 0, 0)), ds.set(1, 1, 1));
      deerLeg.setMatrixAt(li++, dm);
    }
    for (let k = 0; k < 4; k++) {
      const s = k % 2 ? 1 : -1, tip = k >= 2;
      dm.compose(dp.set(bx + s * 0.12, by + 1.05 + (tip ? 0.25 : 0), bz + 0.85 + (tip ? -0.05 : 0)), dq.setFromEuler(de.set(-0.4, 0, s * (tip ? 1.1 : 0.45))), ds.set(1, tip ? 0.6 : 1, 1));
      deerAnt.setMatrixAt(ai++, dm);
    }
    rp.set([0, 1.0, 1.4, bx, by + 0.1, bz - 0.3], i * 6);
  }
  for (const m of [deerBody, deerHead, deerNeck, deerNose, deerLeg, deerAnt, deerEyes]) m.instanceMatrix.needsUpdate = true;
  reinsGeo.attributes.position.needsUpdate = true;
  rudolphGlow.scale.setScalar(1 + 0.25 * Math.sin(now * 9));
  // glitter from the runners and Rudolph's nose
  sleigh.updateMatrixWorld();
  for (let k = 0; k < 4; k++) emitSpark(tmp.set(k % 2 ? 0.65 : -0.65, 0.05, -1.4).applyMatrix4(sleighBody.matrixWorld), now);
  emitSpark(tmp.copy(rudolph.position).applyMatrix4(sleighBody.matrixWorld), now);
  sparkGeo.attributes.position.needsUpdate = sparkGeo.attributes.birth.needsUpdate = true;
}

// =====================================================================
// Head-locked: message card (used only at the very end) + comfort vignette
// =====================================================================
const hudCanvas = document.createElement('canvas'); hudCanvas.width = 1024; hudCanvas.height = 256;
const hudCtx = hudCanvas.getContext('2d');
const hudTex = new THREE.CanvasTexture(hudCanvas);
const hudMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.25), new THREE.MeshBasicMaterial({ map: hudTex, transparent: true, depthTest: false, opacity: 0 }));
hudMesh.position.set(0, -0.22, -1.6); hudMesh.renderOrder = 30;
camera.add(hudMesh);
let hudFade = 0;
function showMessage(text, sub = '') {
  hudCtx.clearRect(0, 0, 1024, 256);
  hudCtx.textAlign = 'center'; hudCtx.textBaseline = 'middle';
  hudCtx.shadowColor = 'rgba(0,0,0,.85)'; hudCtx.shadowBlur = 18; hudCtx.fillStyle = '#fff6ec';
  hudCtx.font = '300 60px system-ui, sans-serif';
  hudCtx.fillText(text.toUpperCase().split('').join(' '), 512, sub ? 100 : 128);
  if (sub) { hudCtx.font = '300 34px system-ui, sans-serif'; hudCtx.fillStyle = '#ffd9b0'; hudCtx.fillText(sub, 512, 178); }
  hudTex.needsUpdate = true; hudFade = 4;
}
const vignetteMat = new THREE.ShaderMaterial({ vertexShader: SH.vignetteVert, fragmentShader: SH.vignetteFrag,
  transparent: true, depthTest: false, depthWrite: false, uniforms: { uAmt: { value: 0 } } });
const vignette = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), vignetteMat);
vignette.position.z = -0.3; vignette.renderOrder = 25;
camera.add(vignette);

// =====================================================================
// Chapters + portals
// =====================================================================
function applyChapter(idx) {
  const ch = CHAPTERS[idx];
  state.chapter = idx; state.chTime = 0; state.sinceAutoPortal = 0; state.nextEvent = rand(10, 18); state.nextSleigh = rand(4, 9);
  U.uW.value = ch.world; sky.material = worldMats[ch.world]; U.uSky.value = ch.sky; state.skyMix = 0; state.skyFading = false;
  const sp = SPACE[ch.world]; U.uScale.value = sp.scale; U.uFar.value = sp.far; U.uFog.value = sp.fog; state.corridorTarget = sp.corridor; U.uChamber.value = sp.chamber;
  // the chimney dives: bake the drop so far into an offset, then start the new slope from here
  const z = rig.position.z;
  DESCENT.yoff += DESCENT.slope * (z - DESCENT.zRef); DESCENT.zRef = z; DESCENT.slope = sp.slope || 0;
  U.uDescent.value.set(DESCENT.slope, DESCENT.zRef, DESCENT.yoff);
  { const k = 0.25 + 0.75 * (ch.mad ?? 1); dna.set(rand(-0.4, 0.4) * k, rand(-1, 1) * k, rand(-1, 1) * k, rand(-1, 1) * k); dnaTarget.copy(dna); }
  state.fold = ch.fold; state.meltBase = state.meltTarget = ch.melt; state.eyesBase = state.eyes = eyeLevel(ch);
  state.invertTarget = 0; state.timeTarget = 1; music.slow(false); state.stormTarget = 0;
  for (const e of caneData) e.alive = false;
  music.setChapter(ch); music.setMelt(state.meltTarget);
}
function headWorld(out) { rig.updateMatrixWorld(); return out.copy(camera.position).applyMatrix4(rig.matrixWorld); }
function headForward(out) { camera.getWorldDirection(out); return out; }
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tmp3 = new THREE.Vector3(), head = new THREE.Vector3();

function nextChapterIndex() {
  if (state.mode === 'journey') return state.chapter + 1;
  CHAPTERS.push(makeChapter(pick(FAMILIES.filter(f => f.w !== CHAPTERS[state.chapter].world && (state.mad > 0.6 || !LATE_ONLY.includes(f.w)))), rand(0.35, 1), state.mad));
  return CHAPTERS.length - 1;
}
function openPortal() {
  if (state.tr.phase === 'in') return;
  if (state.mode === 'journey' && state.chapter >= CHAPTERS.length - 1) { finishJourney(); return; }
  collapseInto(nextChapterIndex());
}
function openPortalAhead() {
  if (portal.userData.active || state.tr.phase !== 'none') return;
  if (state.mode === 'journey' && state.chapter >= CHAPTERS.length - 1) { finishJourney(); return; }
  const next = nextChapterIndex(), ch = CHAPTERS[next];
  { const sp = SPACE[ch.world]; PU.uScale.value = sp.scale; PU.uFar.value = Math.min(sp.far, 90); PU.uFog.value = sp.fog; }
  PU.uMad.value = ch.mad ?? state.mad; PU.uW.value = ch.world; portalDisc.material = portalMats[ch.world]; PU.uSky.value = ch.sky; PU.uFold.value = ch.fold; PU.uMelt.value = ch.melt; PU.uDna.value.set(0, 0, 0, 0);
  headWorld(head);
  if (state.mode === 'journey') {
    const zp = head.z - THREE.MathUtils.clamp(state.curSpeed * 5, 24, 70);
    const [x, y] = pathXY(zp);
    portal.position.set(x, y, zp);
    portal.userData.normal.set(-pathDX(zp), -DESCENT.slope, -1).normalize();
  } else {
    headForward(tmp); tmp.y *= 0.3; tmp.normalize();
    portal.position.copy(head).addScaledVector(tmp, 14);
    portal.userData.normal.copy(tmp);
  }
  portal.lookAt(tmp2.copy(portal.position).add(portal.userData.normal));
  portal.userData.side = Math.sign(tmp3.copy(head).sub(portal.position).dot(portal.userData.normal)) || -1;
  portal.userData.next = next; portal.userData.active = true; portal.userData.born = state.clockNow;
  portal.visible = true;
}
function enterPortal() {
  portal.userData.active = false; portal.visible = false;
  collapseInto(portal.userData.next);
}
const COLLAPSE_IN = 2.0, COLLAPSE_OUT = 2.6;
function collapseInto(next, onSwitch) {
  if (state.tr.phase === 'in') return;
  state.tr = { phase: 'in', c: state.tr.phase === 'out' ? state.tr.c : 0, kind: Math.floor(Math.random() * 4), next, onSwitch };
  portal.userData.active = false; portal.visible = false;
  music.collapseSound(COLLAPSE_IN);
  for (const b of birds) b.v.multiplyScalar(0.3);
}
function updateCollapse(dt) {
  const tr = state.tr;
  if (tr.phase === 'in') {
    tr.c += dt / COLLAPSE_IN;
    if (tr.c >= 1) {
      tr.c = 1; tr.phase = 'out';
      if (tr.onSwitch) tr.onSwitch(); else applyChapter(tr.next);
      state.flash = 0.15; state.waveAge = 0; headWorld(head); U.uWaveOrigin.value.copy(head);
      for (const b of birds) b.v.add(tmp.randomDirection().multiplyScalar(5));
      for (const e of caneData) e.spin = 1;
    }
  } else if (tr.phase === 'out') {
    tr.c -= dt / COLLAPSE_OUT;
    if (tr.c <= 0) { tr.c = 0; tr.phase = 'none'; }
  }
  const c = tr.c;
  U.uCollapse.value = c * c * (3 - 2 * c);
  U.uCollapseKind.value = tr.kind;
}
function finishJourney() {
  collapseInto(0, () => {
    state.mode = 'pilot';
    state.pilotMad = 1; CHAPTERS = [makeChapter(pick(FAMILIES), 0.4, 1)];
    applyChapter(0);
    showMessage('Pilot', 'left stick');
  });
}
function updatePortal(dt) {
  if (!portal.userData.active) return;
  const age = state.clockNow - portal.userData.born;
  const grow = Math.min(1, age / 1.5);
  portal.scale.setScalar(0.01 + grow * (1 + 0.04 * Math.sin(age * 4)));
  PU.uPortalPos.value.copy(portal.position); PU.uPortalN.value.copy(portal.userData.normal); PU.uPortalR.value = PORTAL_R * portal.scale.x;
  rim2.rotation.z += dt * 0.7; rim3.rotation.z -= dt * 0.4; bulbs.rotation.z -= dt * 0.25;
  rimMat.color.setHSL((state.hue + age * 0.2) % 1, 1, 0.6);
  bulbMat.color.setScalar(0.6 + 0.4 * (Math.sin(age * 8) > 0 ? 1 : 0.4));
  const rel = tmp.copy(head).sub(portal.position);
  const along = rel.dot(portal.userData.normal);
  const side = Math.sign(along) || portal.userData.side;
  if (side !== portal.userData.side) {
    const lateral = rel.addScaledVector(portal.userData.normal, -along).length();
    if (state.mode === 'journey' || lateral < PORTAL_R * 1.15) { enterPortal(); return; }
    portal.userData.side = side;
  }
  if (state.mode === 'pilot' && portal.position.distanceTo(head) > 120) { portal.userData.active = false; portal.visible = false; }
}

// =====================================================================
// Powers (yours) and happenings (the world's)
// =====================================================================
function shockwave(originWorld) {
  state.waveAge = 0; U.uWaveOrigin.value.copy(originWorld);
  music.shockSound();
  const local = rig.worldToLocal(tmp.copy(originWorld));
  for (const b of birds) b.v.add(tmp2.copy(b.p).sub(local).normalize().multiplyScalar(9));
  for (const e of caneData) e.spin = 1;
}
function mutate(quiet) {
  const k = 0.35 + 0.65 * state.mad; dnaTarget.set(rand(-1, 1) * k, rand(-1, 1) * k, rand(-1, 1) * k, rand(-1, 1) * k);
  state.hueVel += rand(0.15, 0.45); if (!quiet) state.flash = Math.max(state.flash, 0.3);
  if (!quiet) music.mutateSound();
}
function cycleFold() {
  state.fold = FOLDS[(FOLDS.indexOf(state.fold) + 1) % FOLDS.length];
  state.flash = Math.max(state.flash, 0.3); music.kaleidoSound(state.fold);
}
function toggleMelt() {
  state.meltTarget = state.meltTarget > 0.5 ? 0 : 1; state.meltBase = state.meltTarget;
  music.meltSound(state.meltTarget > 0.5); state.flash = Math.max(state.flash, 0.3);
}
function changeSky() {
  if (state.skyFading) return;
  let s; do { s = Math.floor(Math.random() * SKIES); } while (s === U.uSky.value);
  U.uSky2.value = s; state.skyFading = true; state.skyMix = 0;
}
const HAPPENINGS = {
  mutate: () => mutate(true),
  sky: changeSky,
  fold: () => { state.fold = pick(FOLDS.filter(f => f !== state.fold)); state.flash = Math.max(state.flash, 0.25); },
  melt: () => { state.meltTarget = 1; music.setMelt(1); later(rand(8, 14), () => { state.meltTarget = state.meltBase; music.setMelt(state.meltBase); }); },
  invert: () => { state.invertTarget = 1; music.invertSound(); later(rand(6, 10), () => { state.invertTarget = 0; }); },
  eyeStorm: () => {
    if (state.eyeMode === 'off' || (state.eyeMode === 'some' && (state.eyesBase === 0 || Math.random() < 0.6))) { HAPPENINGS.hueSpin(); return; }
    state.eyes = state.eyeMode === 'lots' ? 1 : 0.6; for (const e of caneData) e.alive = false; later(rand(12, 18), () => { state.eyes = state.eyesBase; });
  },
  hueSpin: () => { state.hueVel += rand(0.8, 1.6); },
  ripple: () => { headWorld(head); headForward(tmp); shockwave(tmp2.copy(head).addScaledVector(tmp, rand(25, 40))); },
  slowmo: () => { state.timeTarget = 0.25; music.slow(true); later(rand(6, 9), () => { state.timeTarget = 1; music.slow(false); }); },
  swarm: () => { headForward(tmp); for (const b of birds) b.v.addScaledVector(tmp, rand(6, 14)).add(tmp2.randomDirection().multiplyScalar(3)); },
  sleigh: () => sleighFlyby(),
  blizzard: () => { if (CHAPTERS[state.chapter].world === 7) { HAPPENINGS.sleigh(); return; } state.stormTarget = 1; music.blizzard(true); later(rand(8, 12), () => { state.stormTarget = 0; music.blizzard(false); }); },
};
const HAPPENING_NAMES = Object.keys(HAPPENINGS);
let lastHappening = '';
function eyeLevel(ch) { return state.eyeMode === 'off' ? 0 : state.eyeMode === 'lots' ? ch.eyes : (ch.eyesSome ?? ch.eyes * 0.3); }
function toggleEyes() { state.eyesHidden = !state.eyesHidden; state.flash = Math.max(state.flash, 0.15); }
// how mad the night has to be before each happening can occur
const HAPPENING_MAD = { sleigh: 0, swarm: 0, blizzard: 0, ripple: 0.1, sky: 0.15, eyeStorm: 0.2, hueSpin: 0.35, mutate: 0.3, fold: 0.45, slowmo: 0.5, melt: 0.55, invert: 0.7 };
function happen() {
  const name = pick(HAPPENING_NAMES.filter(n => n !== lastHappening && state.mad >= (HAPPENING_MAD[n] ?? 0)));
  lastHappening = name; HAPPENINGS[name]();
}

// =====================================================================
// XR input
// =====================================================================
const controllers = [];
for (let i = 0; i < 2; i++) {
  const c = renderer.xr.getController(i);
  c.userData = { hand: null, trigger: false, isHand: false, lastSelect: -9 };
  c.addEventListener('connected', e => { c.userData.hand = e.data.handedness; c.userData.isHand = !!e.data.hand; });
  c.addEventListener('disconnected', () => { c.userData.hand = null; c.userData.trigger = false; });
  c.addEventListener('selectstart', () => {
    const now = state.clockNow, dbl = now - c.userData.lastSelect < 0.4;
    c.userData.lastSelect = now;
    if (c.userData.hand === 'left') {
      if (c.userData.isHand && dbl) openPortal();
      else shockwave(c.getWorldPosition(new THREE.Vector3()));
    } else {
      c.userData.trigger = true; music.summonSound();
      if (c.userData.isHand && dbl) mutate();
    }
  });
  c.addEventListener('selectend', () => { c.userData.trigger = false; });
  rig.add(c); controllers.push(c);
}
const prevButtons = new Map();
const input = { lx: 0, ly: 0, rx: 0, ry: 0, snapReady: true };
function readXRInput() {
  const session = renderer.xr.getSession(); if (session) processInputSources(session.inputSources);
}
function processInputSources(sources) {
  let boost = false; input.lx = input.ly = input.rx = input.ry = 0;
  for (const src of sources) {
    const gp = src.gamepad; if (!gp) continue;
    const dz = v => (Math.abs(v) < 0.15 ? 0 : v);
    const x = dz(gp.axes[2] || 0), y = dz(gp.axes[3] || 0);
    if (src.handedness === 'left') { input.lx = x; input.ly = y; } else if (src.handedness === 'right') { input.rx = x; input.ry = y; }
    if (!src.hand && gp.buttons[1] && gp.buttons[1].pressed) boost = true;
    const key = src.handedness + (src.hand ? '-hand' : ''), prev = prevButtons.get(key) || [];
    const pressed = i => gp.buttons[i] && gp.buttons[i].pressed && !prev[i];
    const buzz = () => { try { const h = gp.hapticActuators && gp.hapticActuators[0]; if (h && h.pulse) { const p = h.pulse(0.7, 70); if (p && p.catch) p.catch(() => {}); } } catch (e) {} };
    if ([4, 5].some(pressed) || (src.handedness === 'right' && !src.hand && pressed(3))) buzz();
    if (src.handedness === 'right') { if (pressed(4)) mutate(); if (pressed(5)) cycleFold(); if (!src.hand && pressed(3)) toggleEyes(); }
    if (src.handedness === 'left') { if (pressed(4)) openPortal(); if (pressed(5)) toggleMelt(); if (!src.hand && pressed(3)) sleighFlyby(); }
    prevButtons.set(key, Array.from(gp.buttons, b => b.pressed));
  }
  state.boostHeld = boost;
}

// =====================================================================
// Desktop preview input
// =====================================================================
let yaw = 0, pitch = 0, drag = null;
const mouse = new THREE.Vector2(), keys = new Set(), raycaster = new THREE.Raycaster();
renderer.domElement.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; renderer.domElement.setPointerCapture(e.pointerId); });
renderer.domElement.addEventListener('pointermove', e => {
  mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  if (!drag) return;
  yaw += (e.clientX - drag.x) * 0.004; pitch += (e.clientY - drag.y) * 0.004;
  pitch = THREE.MathUtils.clamp(pitch, -1.5, 1.5); drag = { x: e.clientX, y: e.clientY };
});
renderer.domElement.addEventListener('pointerup', () => (drag = null));
function mouseWorld(dist) { raycaster.setFromCamera(mouse, camera); return raycaster.ray.origin.clone().addScaledVector(raycaster.ray.direction, dist); }
addEventListener('keydown', e => {
  if (e.repeat || !state.started) return;
  keys.add(e.code);
  if (e.code === 'Digit1') shockwave(mouseWorld(3));
  if (e.code === 'Digit2') mutate();
  if (e.code === 'Digit3') cycleFold();
  if (e.code === 'Digit4') toggleMelt();
  if (e.code === 'Digit5') happen();
  if (e.code === 'Digit6' || e.code === 'KeyR') sleighFlyby();
  if (e.code === 'KeyN' || e.code === 'Space' || e.code === 'KeyX') { e.preventDefault(); openPortal(); }
  if (e.code === 'KeyB') cycleFold();
  if (e.code === 'KeyY') toggleMelt();
  if (e.code === 'KeyA' && state.mode === 'journey') mutate();
  if (e.code === 'KeyF') music.summonSound();
  if (e.code === 'KeyM') music.toggle();
  if (e.code === 'KeyI') toggleEyes();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
  if (!renderer.xr.isPresenting) moteMat.uniforms.uScale.value = trailMat.uniforms.uScale.value = sparkMat.uniforms.uScale.value = dripMat.uniforms.uScale.value = innerHeight;
});
function readDesktopInput() {
  const k = c => (keys.has(c) ? 1 : 0);
  input.lx = k('KeyD') - k('KeyA'); input.ly = k('KeyS') - k('KeyW');
  input.ry = k('KeyQ') - k('KeyE'); input.rx = 0;
  state.boostHeld = keys.has('ShiftLeft') || keys.has('ShiftRight');
}

// =====================================================================
// Start / sessions
// =====================================================================
const overlay = document.getElementById('overlay');
const btnVR = document.getElementById('btnVR'), btnMR = document.getElementById('btnMR'), btnFlat = document.getElementById('btnFlat');
const radio = name => document.querySelector(`input[name="${name}"]:checked`).value;
function readOptions() {
  state.mode = radio('mode'); state.speedSetting = parseFloat(radio('speed'));
  state.comfort = radio('comfort') === 'on'; state.quality = radio('quality');
  state.eyeMode = radio('eyes'); state.eyesHidden = false;
  perf.level = 0; perf.lockUp = false; perf.bounces = 0; perf.upAt = -99; applyPerf();
}

// Frame-rate guard: if the headset can't keep up, quietly lighten the rendering.
const perf = { level: 0, avg: 1 / 72, slow: 0, good: 0, lockUp: false, t: 0, grace: 0, upAt: -99, bounces: 0 };
const PERF_STEPS = { smooth: [64, 52, 42, 34], sharp: [90, 72, 56, 42] };
function applyPerf() {
  U.uSteps.value = PERF_STEPS[state.quality === 'sharp' ? 'sharp' : 'smooth'][perf.level];
  U.uShadows.value = state.quality === 'sharp' && perf.level === 0 ? 1 : 0;
  U.uRefl.value = perf.level < 2 ? 1 : 0;   // ornaments stop reflecting each other before anything else gives
}
function perfWatch(rawDt) {
  if (!renderer.xr.isPresenting || state.paused || rawDt <= 0 || rawDt > 0.2) return;
  perf.t += rawDt;
  const budget = 1 / (perf.rate || 72);
  if (perf.grace > 0) { perf.grace -= rawDt; perf.avg = budget; return; }
  perf.avg += (rawDt - perf.avg) * 0.05;
  if (perf.avg > budget * 1.12) { perf.slow += rawDt; perf.good = 0; } else { perf.good += rawDt; perf.slow = 0; }
  if (perf.slow > 1.5 && perf.level < 3) {
    if (perf.t - perf.upAt < 15 && ++perf.bounces >= 2) perf.lockUp = true;
    perf.level++; perf.slow = perf.good = 0; perf.grace = 2; applyPerf();
  } else if (perf.good > 25 && perf.level > 0 && !perf.lockUp) {
    perf.level--; perf.slow = perf.good = 0; perf.grace = 2; perf.upAt = perf.t; applyPerf();
  }
}

// Pause while the Quest menu is open or the app is hidden.
function setPaused(p) {
  if (state.paused === p) return;
  state.paused = p;
  if (music.ctx) (p ? music.ctx.suspend() : music.ctx.resume()).catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (!renderer.xr.isPresenting) setPaused(document.hidden); });
function begin() {
  overlay.classList.add('hidden'); state.started = true; if (document.activeElement) document.activeElement.blur();
  CHAPTERS = makeJourney(); PATH.amp = PATH.bob = 1; PATH.lift = 0;
  DESCENT.slope = 0; DESCENT.zRef = 0; DESCENT.yoff = 0;
  state.s = 0; state.yawOffset = 0; state.heading = 0; rig.position.set(0, 0, 0); state.vel.set(0, 0, 0); state.timers = [];
  portal.userData.active = false; portal.visible = false; sl.active = false; sleigh.visible = false;
  state.pilotMad = 0; state.mad = state.mode === 'journey' ? 0 : 0.05;
  applyChapter(0); music.start();
}
async function startXR(mode) {
  readOptions();
  renderer.xr.setFramebufferScaleFactor(state.quality === 'sharp' ? 0.8 : 0.6);
  const session = await navigator.xr.requestSession(mode, { optionalFeatures: ['local-floor', 'hand-tracking'] });
  state.passthrough = mode === 'immersive-ar';
  sky.visible = !state.passthrough;
  renderer.setClearColor(0x000000, state.passthrough ? 0 : 1);
  moteMat.uniforms.uScale.value = trailMat.uniforms.uScale.value = sparkMat.uniforms.uScale.value = dripMat.uniforms.uScale.value = 1400;
  await renderer.xr.setSession(session);
  renderer.xr.setFoveation(state.quality === 'sharp' ? 0.6 : 1);
  perf.rate = 72;
  if (session.updateTargetFrameRate && session.supportedFrameRates && [...session.supportedFrameRates].includes(72)) session.updateTargetFrameRate(72).catch(() => {});
  session.addEventListener('visibilitychange', () => setPaused(session.visibilityState !== 'visible'));
  begin();
  if (state.passthrough) { state.mode = 'pilot'; setTimeout(openPortalAhead, 1500); }
  session.addEventListener('end', () => {
    overlay.classList.remove('hidden'); state.started = false; sky.visible = true; state.passthrough = false;
    renderer.setClearColor(0x000000, 1); moteMat.uniforms.uScale.value = trailMat.uniforms.uScale.value = sparkMat.uniforms.uScale.value = dripMat.uniforms.uScale.value = innerHeight;
    music.stop(); setPaused(false);
  });
}
if (navigator.xr) {
  navigator.xr.isSessionSupported('immersive-vr').then(ok => {
    btnVR.disabled = !ok; btnVR.textContent = ok ? 'Enter VR' : (isSecureContext ? 'VR not available here' : 'VR needs HTTPS');
  });
  navigator.xr.isSessionSupported('immersive-ar').then(ok => { btnMR.disabled = !ok; });
} else btnVR.textContent = isSecureContext ? 'VR not available here' : 'VR needs HTTPS';
btnVR.onclick = () => startXR('immersive-vr').catch(err => alert('Could not start VR: ' + err.message));
btnMR.onclick = () => startXR('immersive-ar').catch(err => alert('Could not start mixed reality: ' + err.message));
btnFlat.onclick = () => { readOptions(); begin(); };

// =====================================================================
// Movement
// =====================================================================
function moveJourney(dt) {
  const ch = CHAPTERS[state.chapter];
  state.userSpeed = THREE.MathUtils.clamp(state.userSpeed - input.ly * dt * 0.8, 0.3, 2.5);
  const kind = music.sectionKind, prog = music.sectionProgress;
  const sectionMod = kind === 'break' ? 0.6 : kind === 'build' ? 0.8 + 0.9 * prog : kind === 'strange' ? 0.8 : 1.05;
  const target = (ch.speed * state.speedSetting * state.userSpeed * sectionMod * (1 + 2.5 * state.boost) + state.boost * 3) * (0.3 + 0.7 * state.timeScale);
  state.curSpeed += (target - state.curSpeed) * Math.min(1, dt * 1.2);
  state.s += state.curSpeed * dt;
  const z = -state.s, [x, y] = pathXY(z);
  rig.position.set(x, y - 1.6, z);
  const heading = Math.atan2(pathDX(z), 1);
  state.heading += (heading - state.heading) * Math.min(1, dt * 1.5);
  rig.rotation.y = state.heading + state.yawOffset;
  state.hue = (state.hue + input.ry * dt * 0.1 + 1) % 1;
  state.chTime += dt;
  if (state.chTime > ch.dur - 8 && !portal.userData.active) openPortalAhead();
  if (state.chTime > ch.dur + 10 && state.tr.phase === 'none') { if (state.chapter >= CHAPTERS.length - 1) finishJourney(); else collapseInto(state.chapter + 1); }
}
function movePilot(dt) {
  const maxSpeed = 5 * state.speedSetting * (1 + 3 * state.boost);
  const dir = tmp.set(0, 0, 0);
  const left = controllers.find(c => c.userData.hand === 'left' && !c.userData.isHand);
  if (renderer.xr.isPresenting && left) { left.getWorldDirection(tmp2); tmp2.negate(); } else headForward(tmp2);
  const right = tmp3.crossVectors(tmp2, THREE.Object3D.DEFAULT_UP).normalize();
  dir.addScaledVector(tmp2, -input.ly).addScaledVector(right, input.lx);
  dir.y += -input.ry;
  const target = dir.multiplyScalar(maxSpeed);
  if (state.boost > 0.05 && dir.lengthSq() < 0.01) target.copy(tmp2).multiplyScalar(maxSpeed * state.boost);
  state.vel.lerp(target, Math.min(1, dt * 2.5));
  rig.position.addScaledVector(state.vel, dt);
  state.curSpeed = state.vel.length();
  rig.rotation.y = state.yawOffset;
  state.chTime += dt; state.sinceAutoPortal += dt;
  if (state.sinceAutoPortal > 75 && !portal.userData.active) { openPortalAhead(); state.sinceAutoPortal = 0; }
}
function snapTurn() {
  if (!renderer.xr.isPresenting) return;
  if (Math.abs(input.rx) > 0.7 && input.snapReady) { state.yawOffset -= Math.sign(input.rx) * Math.PI / 6; input.snapReady = false; }
  if (Math.abs(input.rx) < 0.3) input.snapReady = true;
}

// =====================================================================
// Creatures
// =====================================================================
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), s3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, 1), IDQ = new THREE.Quaternion();
function spawnCane(e) {
  if (state.mode === 'journey') {
    const z = head.z - (12 + Math.random() * 110);
    const [x, y] = pathXY(z), a = Math.random() * TAU, r = 6 + Math.random() * 10;
    e.pos.set(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7, z);
  } else {
    tmp2.randomDirection().multiplyScalar(10 + Math.random() * 20);
    e.pos.copy(head).add(tmp2);
  }
  e.size = 0.8 + Math.pow(Math.random(), 2) * 2.4; e.alive = true; e.spin = 0;
  e.q.setFromEuler(de.set(rand(-0.5, 0.5), rand(0, TAU), rand(-0.5, 0.5)));
  e.axis.set(rand(-0.3, 0.3), 1, rand(-0.3, 0.3)).normalize(); e.rate = rand(0.15, 0.4) * (Math.random() < 0.5 ? 1 : -1);
}
function updateCanes(dt) {
  const count = state.eyesHidden ? 0 : Math.round(state.eyes * CANES);
  const sharp = THREE.MathUtils.smoothstep(state.mad, 0.35, 0.7), bloodA = THREE.MathUtils.smoothstep(state.mad, 0.45, 0.85), aim = THREE.MathUtils.smoothstep(state.mad, 0.5, 0.8);
  caneData.forEach((e, i) => {
    if (i >= count) { m4.makeScale(0.0001, 0.0001, 0.0001); canes.setMatrixAt(i, m4); return; }
    const gone = state.mode === 'journey' ? e.pos.z > head.z + 6 : e.pos.distanceTo(head) > 36;
    if (!e.alive || gone) spawnCane(e);
    e.spin = Math.max(0, e.spin - dt * 0.8);
    e.pos.y += Math.sin(state.flow * 0.6 + e.ph) * dt * 0.3;
    e.q.multiply(q4.setFromAxisAngle(e.axis, dt * e.rate * (1 + 6 * e.spin)));
    // late in the night the weapons swing round to point their spikes at you, and creep closer
    if (aim > 0) {
      caneDir.copy(head).sub(e.pos); const dist = caneDir.length(); caneDir.divideScalar(dist || 1);
      caneAimQ.setFromUnitVectors(DOWN, caneDir).multiply(caneTwistQ.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, e.ph + state.clockNow * e.rate));
      e.q.slerp(caneAimQ, Math.min(1, dt * 2.5 * aim));
      if (dist > 5) e.pos.addScaledVector(caneDir, dt * 1.5 * aim);
    }
    const melt = 1 - THREE.MathUtils.smoothstep(U.uCollapse.value, 0.6, 0.93);
    const sz = e.size * (1 + 0.5 * U.uCollapse.value) * melt + 0.0001;
    canes.setMatrixAt(i, m4.compose(e.pos, e.q, s3.set(sz, sz, sz)));
    // blood drips off the spike and the blade's point
    if (bloodA > 0 && Math.random() < dt * 3 * bloodA) {
      const blade = Math.random() < 0.35;
      caneTip.set(blade ? 0.76 : 0, blade ? -0.02 : -1.3 - 0.9 * sharp, 0).multiplyScalar(sz).applyQuaternion(e.q).add(e.pos);
      emitDrip(caneTip, state.clockNow);
    }
  });
  canes.instanceMatrix.needsUpdate = true;
  dripMat.uniforms.uNow.value = state.clockNow;
  dripGeo.attributes.position.needsUpdate = dripGeo.attributes.birth.needsUpdate = true;
}
function updateFlock(dt, now, kick, summonLocal) {
  const hl = camera.position;
  birds.forEach((b, i) => {
    let k, damp;
    if (summonLocal) {
      const a = now * 3 * (b.w > 0 ? 1 : -1) + b.ph * TAU, rr = 0.2 + b.h * 0.6;
      tmp.set(summonLocal.x + Math.cos(a) * rr, summonLocal.y + Math.sin(now * 2 + b.ph * 9) * 0.3, summonLocal.z + Math.sin(a) * rr);
      k = 7; damp = 2.6;
    } else {
      const a = now * b.w + b.ph * TAU;
      tmp.set(hl.x + Math.cos(a) * b.r, hl.y - 0.6 + b.h * 2.5 + Math.sin(now * 0.7 + b.ph * 6) * 0.8, hl.z + Math.sin(a) * b.r);
      k = 1.1; damp = 0.9;
    }
    tmp.sub(b.p).multiplyScalar(k);
    tmp.x += Math.sin(now * 1.3 + i) * 1.5; tmp.y += Math.cos(now * 1.1 + i * 2.3) * 1.5; tmp.z += Math.sin(now * 0.9 + i * 1.7) * 1.5;
    b.v.addScaledVector(tmp, dt).multiplyScalar(1 - damp * dt);
    const sp = b.v.length(); if (sp > 14) b.v.multiplyScalar(14 / sp);
    b.p.addScaledVector(b.v, dt);
    if (sp > 0.01) q4.setFromUnitVectors(FWD, tmp2.copy(b.v).normalize());
    const sc = 1 + 0.5 * kick;
    flock.setMatrixAt(i, m4.compose(b.p, q4, s3.set(sc, sc, sc * (1 + sp * 0.05))));
  });
  flock.instanceMatrix.needsUpdate = true;
}

// =====================================================================
// Main loop
// =====================================================================
const clock = new THREE.Clock();
state.clockNow = 0;
function frame() {
  const rawDt = Math.min(clock.getDelta(), 0.1);
  perfWatch(rawDt);
  const dt = state.paused ? 0 : rawDt, now = (state.clockNow += dt);
  if (!state.paused) { if (renderer.xr.isPresenting) readXRInput(); else readDesktopInput(); }

  if (state.started && !state.paused) {
    snapTurn();
    if (state.mode === 'journey') moveJourney(dt); else movePilot(dt);
    state.nextEvent -= dt;
    if (state.nextEvent <= 0 && state.tr.phase === 'none') { happen(); state.nextEvent = rand(18, 28) - 9 * state.mad; }
    // Santa keeps racing past on the sleigh run
    if (CHAPTERS[state.chapter].world === 8 && state.tr.phase === 'none') { state.nextSleigh -= dt; if (state.nextSleigh <= 0) { sleighFlyby(); state.nextSleigh = rand(11, 17); } }
    updateCollapse(dt);
    for (let i = state.timers.length - 1; i >= 0; i--) if (state.timers[i].at <= now) { const t = state.timers[i]; state.timers.splice(i, 1); t.fn(); }
  }
  headWorld(head);
  const ch = CHAPTERS[state.chapter];
  if (state.started && !state.paused) {
    if (state.mode === 'journey') {
      const u = THREE.MathUtils.clamp(state.chTime / ch.dur, 0, 1);
      state.mad = THREE.MathUtils.lerp(ch.mad ?? 0, ch.madTo ?? ch.mad ?? 0, u);
    } else {
      state.pilotMad = Math.min(1, state.pilotMad + dt / 600);   // Pilot from the start: ten minutes to come apart
      state.mad += (state.pilotMad - state.mad) * Math.min(1, dt * 0.5);
    }
  }
  U.uMad.value = state.mad; caneMat.uniforms.uMad.value = state.mad; flockMat.uniforms.uMad.value = state.mad; music.mad = state.mad;
  state.energy += (ch.energy - state.energy) * Math.min(1, dt * 0.3);
  music.tick(state.energy);

  state.boost += ((state.boostHeld ? 1 : 0) - state.boost) * Math.min(1, dt * 2.5);
  state.timeScale += (state.timeTarget - state.timeScale) * Math.min(1, dt * 1.5);
  state.flow += dt * (0.7 + state.energy * 0.8 + state.boost * 1.5) * state.timeScale;
  state.melt += (state.meltTarget - state.melt) * Math.min(1, dt * 1.6);
  state.invert += (state.invertTarget - state.invert) * Math.min(1, dt * 0.8);
  state.flash = Math.max(0, state.flash - dt * 1.6);
  state.waveAge += dt;
  state.ember += (Math.max(ch.world === 7 ? 1 : 0, THREE.MathUtils.smoothstep(state.mad, 0.6, 0.9) * 0.9) - state.ember) * Math.min(1, dt * 1.5);   // late in the night the snow is ash and embers
  state.storm += (state.stormTarget - state.storm) * Math.min(1, dt * 0.7);
  dna.lerp(dnaTarget, Math.min(1, dt * 0.6));
  state.hue = (state.hue + dt * (0.004 + state.hueVel * 0.25)) % 1;
  state.hueVel *= Math.max(0, 1 - dt * 0.25);
  if (state.skyFading) {
    state.skyMix += dt / 5;
    if (state.skyMix >= 1) { U.uSky.value = U.uSky2.value; state.skyMix = 0; state.skyFading = false; }
  }
  const kickAge = music.kickAge(), kick = Math.exp(-kickAge * 6) * 0.8;

  U.uTime.value = state.flow; U.uHue.value = state.hue; U.uKickAge.value = kickAge; U.uFlash.value = state.flash;
  U.uMelt.value = state.melt; U.uWaveAge.value = state.waveAge; U.uFold.value = state.fold; U.uIntensity.value = state.intensity;
  U.uSkyMix.value = state.skyMix * state.skyMix * (3 - 2 * state.skyMix); U.uInvert.value = state.invert;
  { const sp = SPACE[ch.world], k = Math.min(1, dt * 0.35);
    PATH.amp += (sp.amp - PATH.amp) * k; PATH.bob += (sp.bob - PATH.bob) * k; PATH.lift += (sp.lift - PATH.lift) * k;
    U.uPathAmp.value = PATH.amp; U.uPathBob.value = PATH.bob; U.uPathLift.value = PATH.lift;
    U.uCorridor.value += ((state.corridorTarget || 3.2) - U.uCorridor.value) * Math.min(1, dt * 1.5); }
  { const f = headForward(tmp3); f.y = 0; if (f.lengthSq() > 1e-4) U.uKAxis.value.lerp(f.normalize(), Math.min(1, dt * 2)).normalize(); }
  U.uPathOn.value = state.mode === 'journey' ? 1 : 0; U.uBubble.value = state.mode === 'journey' ? 1.2 : 1.8;

  for (const m of [flockMat, moteMat, trailMat]) { m.uniforms.uHue.value = state.hue; m.uniforms.uIntensity.value = state.intensity * (state.passthrough ? 1.3 : 1); }
  dripMat.uniforms.uIntensity.value = caneMat.uniforms.uIntensity.value = sparkMat.uniforms.uIntensity.value = state.intensity;
  caneMat.uniforms.uTime.value = flockMat.uniforms.uTime.value = moteMat.uniforms.uTime.value = state.flow;
  moteMat.uniforms.uKick.value = kick * 0.6;
  moteMat.uniforms.uEmber.value = state.ember; moteMat.uniforms.uStorm.value = state.storm;
  moteMat.uniforms.uCenter.value.copy(head);
  trailMat.uniforms.uNow.value = now;

  let summonLocal = null;
  if (renderer.xr.isPresenting) {
    for (const c of controllers) {
      const hand = c.userData.hand; if (!hand || hand === 'none') continue;
      if (c.userData.trigger) { paintAt(hand, c.position, now); music.paint[hand] = { x: c.position.x, y: c.position.y }; if (hand === 'right') summonLocal = c.position; }
      else { lastPaint[hand] = null; music.paint[hand] = null; }
    }
  } else if (state.started && keys.has('KeyF')) {
    const local = rig.worldToLocal(mouseWorld(1.8));
    paintAt('right', local, now); music.paint.right = { x: local.x, y: local.y }; summonLocal = local;
  } else { lastPaint.right = null; music.paint.right = null; }

  if (state.started) { updateCanes(dt); updateFlock(dt * state.timeScale, now, kick, summonLocal); updatePortal(dt); updateSleigh(dt, now); }

  sky.position.copy(head);
  vignetteMat.uniforms.uAmt.value = renderer.xr.isPresenting && state.comfort ? THREE.MathUtils.clamp((state.curSpeed - 2.5) / 9, 0, 0.75) : 0;
  if (hudFade > 0) { hudFade -= dt; hudMesh.material.opacity = Math.min(1, hudFade, 4 - hudFade); } else hudMesh.material.opacity = 0;

  if (!renderer.xr.isPresenting) camera.rotation.set(-pitch, -yaw, 0, 'YXZ');
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);
// compile every world's shader up front (while the start screen is showing), so a new world never stalls a frame
{
  const warm = new THREE.Scene(), g = new THREE.PlaneGeometry(0.01, 0.01);
  for (const m of [...worldMats, ...portalMats]) { const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; warm.add(mesh); }
  const done = () => { state.shadersReady = true; };
  if (renderer.compileAsync) renderer.compileAsync(warm, camera).then(done, () => { renderer.compile(warm, camera); done(); });
  else { renderer.compile(warm, camera); done(); }
}

// lets the preview harness peek at what's going on (no effect on the experience)
window.__xmas = { rig, caneData, canes, drips, makeJourney, frame, perfWatch, applyPerf, readOptions, begin, cycleFold, mutate, toggleMelt, renderer, scene, camera, state, music, perf, setPaused, collapseInto, applyChapter, PATH, SPACE, DESCENT, U, PU, processInputSources, controllers, input, sleighFlyby, sl, sleigh,
  get chapter() { return CHAPTERS[state.chapter]; }, chapters: () => CHAPTERS, setChapters: c => { CHAPTERS = c; }, makeChapter, FAMILIES, happen, HAPPENINGS, openPortalAhead, portal, setView: (y, p) => { yaw = y; pitch = p; } };
