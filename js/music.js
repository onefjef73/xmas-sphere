// Xmas Sphere generative music. Built on Dreamsphere's engine and its mastering
// chain (sub bass, hall reverb, glue, exciter, soft saturation, limiter).
// Each world gets a STYLE (music box, lullaby, sleigh ride, toy march, eggnog dub,
// elf glitch, carol trance). Inside a style a new section is rolled every 4–8 bars.
// Melodies are either original motifs or public-domain carols, played straight or
// warped: minor, whole-tone, slowed, backwards, or a fourth away from the chords.

const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11],
  lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10], wholetone: [0, 2, 4, 6, 8, 10], hungarian: [0, 2, 3, 6, 7, 8, 11],
};
export const SCALE_NAMES = ['major', 'major', 'minor', 'harmonic', 'lydian', 'mixolydian', 'dorian', 'phrygian', 'wholetone', 'hungarian'];

// Public-domain carols: [semitones above the key note, length in 16th notes]. null = rest.
const CAROLS = {
  jingle: { minor: false, n: [[4,4],[4,4],[4,8],[4,4],[4,4],[4,8],[4,4],[7,4],[0,6],[2,2],[4,16],[5,4],[5,4],[5,6],[5,2],[5,4],[4,4],[4,4],[4,2],[4,2],[4,4],[2,4],[2,4],[4,4],[2,8],[7,8],
    [4,4],[4,4],[4,8],[4,4],[4,4],[4,8],[4,4],[7,4],[0,6],[2,2],[4,16],[5,4],[5,4],[5,6],[5,2],[5,4],[4,4],[4,4],[4,2],[4,2],[7,4],[7,4],[5,4],[2,4],[0,16]] },
  deck: { minor: false, n: [[7,6],[5,2],[4,4],[2,4],[0,4],[2,4],[4,4],[0,4],[2,2],[4,2],[5,2],[2,2],[4,6],[2,2],[0,4],[-1,4],[0,8],
    [7,6],[5,2],[4,4],[2,4],[0,4],[2,4],[4,4],[0,4],[2,2],[4,2],[5,2],[2,2],[4,6],[2,2],[0,4],[-1,4],[0,8],
    [2,6],[4,2],[5,4],[2,4],[4,6],[5,2],[7,4],[2,4],[4,2],[6,2],[7,4],[9,2],[11,2],[12,4],[11,4],[9,4],[7,8],
    [7,6],[5,2],[4,4],[2,4],[0,4],[2,4],[4,4],[0,4],[9,2],[9,2],[9,2],[9,2],[7,6],[5,2],[4,4],[2,4],[0,8]] },
  wish: { minor: false, meter: 12, pickup: 4, n: [[-5,4],[0,4],[0,2],[2,2],[0,2],[-1,2],[-3,4],[-3,4],[-3,4],[2,4],[2,2],[4,2],[2,2],[0,2],[-1,4],[-5,4],[-5,4],
    [4,4],[4,2],[5,2],[4,2],[2,2],[0,4],[-3,4],[-5,2],[-5,2],[-3,4],[2,4],[-1,4],[0,8],[null,4]] },
  silent: { minor: false, meter: 12, n: [[7,3],[9,1],[7,2],[4,6],[7,3],[9,1],[7,2],[4,6],[14,4],[14,2],[11,6],[12,4],[12,2],[7,6],
    [9,4],[9,2],[12,3],[11,1],[9,2],[7,3],[9,1],[7,2],[4,6],[9,4],[9,2],[12,3],[11,1],[9,2],[7,3],[9,1],[7,2],[4,6],
    [14,4],[14,2],[17,3],[14,1],[11,2],[12,6],[16,6],[12,3],[7,1],[4,2],[7,3],[5,1],[2,2],[0,12]] },
  shchedryk: { minor: true, meter: 12, n: [[3,4],[2,2],[3,2],[0,4],[3,4],[2,2],[3,2],[0,4],[3,4],[2,2],[3,2],[0,4],[3,4],[2,2],[3,2],[0,4],
    [10,4],[9,2],[10,2],[7,4],[10,4],[9,2],[10,2],[7,4],[8,4],[7,2],[8,2],[5,4],[7,4],[5,2],[7,2],[3,4]] },
  wenceslas: { minor: false, n: [[0,4],[0,4],[0,4],[2,4],[0,4],[0,4],[-5,8],[-3,4],[-5,4],[-3,4],[-1,4],[0,8],[0,8],
    [7,4],[5,4],[4,4],[2,4],[4,4],[2,4],[0,8],[-3,4],[-5,4],[-3,4],[-1,4],[0,8],[0,8]] },
  joy: { minor: false, n: [[12,4],[11,3],[9,1],[7,6],[5,2],[4,4],[2,4],[0,6],[7,2],[9,6],[9,2],[11,6],[11,2],[12,14],[null,2],
    [12,2],[12,2],[11,2],[9,2],[7,2],[7,3],[5,1],[4,2],[12,2],[12,2],[11,2],[9,2],[7,2],[7,3],[5,1],[4,2],[4,2],[4,2],[4,2],[4,2],[4,1],[5,1],[7,6],[5,1],[4,1],[2,2],[2,2],[2,2],[2,1],[4,1],[5,6],[4,1],[2,1],[0,2],[12,4],[9,2],[7,3],[5,1],[4,2],[5,2],[4,4],[2,4],[0,8]] },
  godrest: { minor: true, pickup: 4, n: [[0,4],[0,4],[7,4],[7,4],[5,4],[3,4],[2,4],[0,4],[-2,4],[0,4],[2,4],[3,4],[5,4],[7,12],
    [0,4],[0,4],[7,4],[7,4],[5,4],[3,4],[2,4],[0,4],[-2,4],[0,4],[2,4],[3,4],[5,4],[7,12],
    [7,4],[8,4],[5,4],[7,4],[8,4],[10,4],[12,4],[7,4],[5,4],[3,4],[0,4],[2,4],[3,4],[5,4],[7,8]] },
  adeste: { minor: false, pickup: 4, n: [[0,4],[0,8],[-5,4],[0,4],[2,8],[-5,8],[4,4],[2,4],[4,4],[5,4],[4,8],[2,4],[0,4],[0,8],[-1,4],[-3,4],[-1,4],[0,4],[2,4],[4,4],[-1,8],[-3,6],[-5,2],[-5,16]] },
};
export const CAROLS_FOR_TEST = () => CAROLS;
const CAROL_NAMES = Object.keys(CAROLS);
const TRANSFORMS = ['straight', 'straight', 'straight', 'minor', 'wholetone', 'aug', 'retro', 'lydian', 'phrygian', 'shift', 'flip'];
// how the carols get bent as the night goes mad (madness 0..1)
function transformFor(mad, pick) {
  if (mad < 0.35) return 'straight';
  if (mad < 0.6) return pick(['straight', 'straight', 'straight', 'aug', 'minor']);
  if (mad < 0.8) return pick(['straight', 'minor', 'minor', 'aug', 'lydian', 'phrygian', 'retro', 'flip']);
  return pick(['minor', 'minor', 'phrygian', 'wholetone', 'aug', 'retro', 'shift', 'flip', 'straight']);
}
// the chords that carry each carol: for every half bar, the triad that best fits the tune
const CHORDS = {
  major: [[0, [0, 4, 7], 1.0], [4, [7, 11, 2, 5], 0.4], [3, [5, 9, 0], 0.3], [5, [9, 0, 4], 0.1], [1, [2, 5, 9], 0.05]],
  minor: [[0, [0, 3, 7], 1.0], [4, [7, 11, 2, 5], 0.4], [3, [5, 8, 0], 0.3], [5, [8, 0, 3], 0.15], [2, [3, 7, 10], 0.1], [6, [10, 2, 5], 0.1]],
};
function harmonise(c) {
  const meter = c.meter || 16, win = meter === 12 ? 12 : 8, off = c.pickup || 0;
  const wins = [];
  let pos = 0;
  for (const [semi, d] of c.n) {
    if (semi !== null) {
      const pc = ((semi % 12) + 12) % 12;
      for (let k = 0; k < d; k++) {
        const w = Math.floor((pos + k - off + 1e4 * win) / win) - 1e4;
        (wins[w + 1] = wins[w + 1] || { first: pc, wt: new Map() });
        const m = wins[w + 1].wt; m.set(pc, (m.get(pc) || 0) + 1);
      }
    }
    pos += d;
  }
  const table = c.minor ? CHORDS.minor : CHORDS.major;
  const chordOf = wins.map((w, i) => {
    if (!w) return 0;
    let best = 0, bestScore = -1;
    for (const [cd, tones, bias] of table) {
      const fit = pc => tones.indexOf(pc) < 0 ? 0 : tones.indexOf(pc) === 3 ? 0.5 : 1;   // a 7th counts half
      let sc = bias + 1.5 * fit(w.first);
      for (const [pc, n] of w.wt) sc += n * fit(pc);
      if (sc > bestScore) { bestScore = sc; best = cd; }
    }
    return best;
  });
  // the last half bar always lands home
  if (chordOf.length) chordOf[chordOf.length - 1] = 0;
  pos = 0;
  return c.n.map(([semi, d]) => { const w = Math.floor((pos - off + 1e4 * win) / win) - 1e4; pos += d; return chordOf[w + 1] ?? 0; });
}
for (const c of Object.values(CAROLS)) c.cds = harmonise(c);

export const STYLES = {
  musicbox:  { bpm: [66, 80],   meters: [12, 16],         kit: null,     bass: ['drone', 'none'],        leads: ['musicbox', 'celesta', 'musicbox', 'choir'], carol: 0.85, wind: 0.16 },
  lullaby:   { bpm: [52, 62],   meters: [12],             kit: null,     bass: ['sub', 'drone'],         leads: ['glass', 'musicbox', 'choir', 'celesta'],    carol: 0.8,  wind: 0.2, prefer: ['silent', 'shchedryk', 'godrest', 'adeste'] },
  sleigh:    { bpm: [124, 134], meters: [16],             kit: 'sleigh', bass: ['walk', 'oompah'],       leads: ['glock', 'bells', 'brass', 'toypiano'],      carol: 0.8,  wind: 0.03 },
  toymarch:  { bpm: [100, 116], meters: [16, 12],         kit: 'march',  bass: ['oompah'],               leads: ['toypiano', 'glock', 'whistle', 'brass'],    carol: 0.65, wind: 0.04 },
  eggnog:    { bpm: [68, 78],   meters: [16],             kit: 'dub',    bass: ['dubline', 'sub'],       leads: ['tubular', 'skank', 'choir', 'celesta'],     carol: 0.6,  wind: 0.06 },
  elfglitch: { bpm: [118, 148], meters: [14, 10, 16, 12], kit: 'glitch', bass: ['acid', 'wobble', 'sub'], leads: ['hoho', 'musicbox', 'chirp', 'glock'],      carol: 0.5,  wind: 0.03 },
  carolpsy:  { bpm: [136, 144], meters: [16],             kit: 'psy',    bass: ['roll', 'roll', 'acid'], leads: ['bells', 'arp', 'choir', 'glock'],           carol: 0.7,  wind: 0.02 },
};
export const STYLE_NAMES = Object.keys(STYLES);
const MELODIC = new Set(['musicbox', 'celesta', 'glock', 'bells', 'tubular', 'toypiano', 'brass', 'whistle', 'glass', 'arp', 'choir']);
const VOWELS = { a: [800, 1150, 2900], e: [400, 1600, 2700], i: [350, 2300, 3000], o: [450, 800, 2830], u: [325, 700, 2530] };
const VOWEL_KEYS = Object.keys(VOWELS);
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function euclid(k, n, rot = 0) { const p = []; for (let i = 0; i < n; i++) p.push(((((i + rot) % n) * k) % n) < k ? 1 : 0); return p; }

function transformSemi(s, kind, minorCarol) {
  if (s === null) return null;
  const o = Math.floor(s / 12), r = s - 12 * o;
  const map = kind === 'minor' ? (minorCarol ? {} : { 4: 3, 9: 8, 11: 10 })
    : kind === 'phrygian' ? (minorCarol ? { 2: 1 } : { 2: 1, 4: 3, 9: 8, 11: 10 })
    : kind === 'lydian' ? (minorCarol ? { 3: 4, 5: 6, 8: 9, 10: 11 } : { 5: 6 })
    : kind === 'flip' ? (minorCarol ? { 3: 4, 8: 9, 10: 11 } : { 4: 3, 9: 8 })
    : {};
  let rr = map[r] ?? r;
  if (kind === 'wholetone' && rr % 2) rr += 1;
  return 12 * o + rr;
}

export class Music {
  constructor() {
    this.ctx = null; this.on = false;
    this.root = 50; this.scale = 'major'; this.style = 'musicbox'; this.bpm = 76; this.energy = 0.3;
    this.barStep = 0; this.gstep = 0; this.next = 0; this.kicks = []; this.paint = { left: null, right: null };
    this.section = null; this.sectionBar = 0; this.forceNew = false; this.prevLead = 60; this.lastLead = ''; this.melt = 0; this.slowed = false;
    this.carol = 'jingle'; this.chScale = 'major'; this.storm = 0; this.mad = 0; this.laughFree = 0;
  }
  r(a = 0, b = 1) { return a + (b - a) * Math.random(); }
  pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  deg(d) { const sc = SCALES[this.scale], n = sc.length, o = Math.floor(d / n); return this.root + sc[((d % n) + n) % n] + 12 * o; }
  get sd() { return 60 / this.bpm / 4; }

  // ------------------------------------------------------------------ setup
  // ctx can be passed in (an OfflineAudioContext, for testing the mix without playing it)
  init(ctxIn) {
    const ctx = this.ctx = ctxIn || new (window.AudioContext || window.webkitAudioContext)();
    const comp = this.mixIn = ctx.createGain();
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 28; hp.Q.value = 0.7;
    const mud = ctx.createBiquadFilter(); mud.type = 'peaking'; mud.frequency.value = 300; mud.Q.value = 0.9; mud.gain.value = -3.5;
    const lows = ctx.createBiquadFilter(); lows.type = 'lowshelf'; lows.frequency.value = 75; lows.gain.value = 2.5;
    const pres = ctx.createBiquadFilter(); pres.type = 'peaking'; pres.frequency.value = 2800; pres.Q.value = 0.8; pres.gain.value = 1.5;
    const harsh = ctx.createBiquadFilter(); harsh.type = 'peaking'; harsh.frequency.value = 6500; harsh.Q.value = 1.2; harsh.gain.value = -2.5;   // bells live up here: tame them
    const air = ctx.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 9000; air.gain.value = 3;
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -18; glue.knee.value = 10; glue.ratio.value = 2; glue.attack.value = 0.02; glue.release.value = 0.16;
    const makeup = this.makeup = ctx.createGain(); makeup.gain.value = 1.3;
    const sat = ctx.createWaveShaper(), sc = new Float32Array(2048);
    for (let i = 0; i < 2048; i++) { const x = i / 1023.5 - 1; sc[i] = Math.tanh(x * 1.3) / Math.tanh(1.3); }
    sat.curve = sc; sat.oversample = '2x';
    const lim = this.lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
    // the last line of defence: a gentle ceiling that can never go past 0.98
    const ceil = ctx.createWaveShaper(), cc = new Float32Array(4096);
    for (let i = 0; i < 4096; i++) { const x = (i / 2047.5 - 1) * 2; cc[i] = Math.abs(x) < 0.85 ? x : Math.sign(x) * (0.85 + 0.13 * Math.tanh((Math.abs(x) - 0.85) / 0.13)); }
    ceil.curve = cc;
    const pre = ctx.createGain(); pre.gain.value = 0.5;     // the ceiling's curve spans ±2, so it's fed at half scale
    const post = ctx.createGain(); post.gain.value = 1;
    this.out = ctx.createGain(); this.out.gain.value = 0;
    comp.connect(hp).connect(mud).connect(lows).connect(pres).connect(harsh).connect(air).connect(glue).connect(makeup).connect(sat).connect(lim).connect(this.out).connect(pre).connect(ceil).connect(post).connect(ctx.destination);
    // keep a tap for meters in tests
    this.master = post;
    const exHp = ctx.createBiquadFilter(); exHp.type = 'highpass'; exHp.frequency.value = 2200;
    const exSat = ctx.createWaveShaper(), ec = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; ec[i] = Math.tanh(x * 6); }
    exSat.curve = ec; exSat.oversample = '2x';
    const exHp2 = ctx.createBiquadFilter(); exHp2.type = 'highpass'; exHp2.frequency.value = 5000;
    const exG = ctx.createGain(); exG.gain.value = 0.1;
    air.connect(exHp).connect(exSat).connect(exHp2).connect(exG).connect(glue);
    const wDelay = ctx.createDelay(0.1); wDelay.delayTime.value = 0.015;
    const wl = ctx.createOscillator(); wl.frequency.value = 0.37;
    this.wDepth = ctx.createGain(); this.wDepth.gain.value = 0.0006;
    wl.connect(this.wDepth).connect(wDelay.delayTime); wl.start();
    this.mf = ctx.createBiquadFilter(); this.mf.type = 'lowpass'; this.mf.frequency.value = 18000; this.mf.Q.value = 2;
    this.bus = ctx.createGain(); this.bus.gain.value = 0.75;
    this.bus.connect(this.mf).connect(wDelay).connect(comp);
    const crush = ctx.createWaveShaper(), n = 2048, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; curve[i] = Math.round(x * 5) / 5; }
    crush.curve = curve; this.gbus = ctx.createGain(); this.gbus.gain.value = 0.7; this.gbus.connect(crush).connect(this.bus);
    const conv = ctx.createConvolver(); conv.buffer = this.makeHall(ctx, 3.6);
    const rvHp = ctx.createBiquadFilter(); rvHp.type = 'highpass'; rvHp.frequency.value = 220;
    const rvLp = ctx.createBiquadFilter(); rvLp.type = 'lowpass'; rvLp.frequency.value = 8000;
    this.rev = ctx.createGain(); this.rev.gain.value = 0.55; this.rev.connect(rvHp).connect(rvLp).connect(conv).connect(comp);
    const delay = this.delay = ctx.createDelay(2); delay.delayTime.value = this.sd * 3;
    const fb = ctx.createGain(); fb.gain.value = 0.45;
    const dlp = ctx.createBiquadFilter(); dlp.type = 'bandpass'; dlp.frequency.value = 1400; dlp.Q.value = 0.5;
    const dpan = ctx.createStereoPanner();
    const pl = ctx.createOscillator(), pg = ctx.createGain(); pl.frequency.value = 0.21; pg.gain.value = 0.85;
    pl.connect(pg).connect(dpan.pan); pl.start();
    const dHp = ctx.createBiquadFilter(); dHp.type = 'highpass'; dHp.frequency.value = 280;
    delay.connect(fb).connect(dlp).connect(delay); dlp.connect(dHp).connect(dpan).connect(comp); dHp.connect(this.rev);
    this.dsend = ctx.createGain(); this.dsend.gain.value = 0.4; this.dsend.connect(delay);
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noise = nb;
    // choir-ish pad
    this.padF = ctx.createBiquadFilter(); this.padF.type = 'lowpass'; this.padF.frequency.value = 900; this.padF.Q.value = 2;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.043; lg.gain.value = 400;
    lfo.connect(lg).connect(this.padF.frequency); lfo.start();
    this.padFormant = ctx.createBiquadFilter(); this.padFormant.type = 'peaking'; this.padFormant.frequency.value = 800; this.padFormant.Q.value = 3; this.padFormant.gain.value = 7;
    const pfl = ctx.createOscillator(), pfg = ctx.createGain(); pfl.frequency.value = 0.09; pfg.gain.value = 350;
    pfl.connect(pfg).connect(this.padFormant.frequency); pfl.start();
    this.duck = ctx.createGain(); this.duck.connect(this.bus);
    this.padG = ctx.createGain(); this.padG.gain.value = 0.4;
    const padHp = ctx.createBiquadFilter(); padHp.type = 'highpass'; padHp.frequency.value = 150; padHp.Q.value = 0.6;
    this.padF.connect(this.padFormant).connect(padHp).connect(this.padG); this.padG.connect(this.duck); this.padG.connect(this.rev);
    this.pad = [];
    for (let i = 0; i < 4; i++) for (const [type, det, pan] of [['sawtooth', -9, -0.7], ['sawtooth', 9, 0.7], ['sine', 4, 0]]) {
      const o = ctx.createOscillator(); o.type = type; o.detune.value = det;
      const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 4.6 + Math.random() * 0.8; vg.gain.value = 6; vib.connect(vg).connect(o.detune); vib.start();
      const g = ctx.createGain(); g.gain.value = (type === 'sawtooth' ? 0.016 : 0.06) / (1 + i * 0.3);
      const p = ctx.createStereoPanner(); p.pan.value = pan * (0.6 + 0.4 * (i % 2));
      o.connect(g).connect(p).connect(this.padF); o.start(); this.pad.push({ o, i });
    }
    const so = ctx.createOscillator(); so.frequency.value = 55;
    const so2 = ctx.createOscillator(); so2.type = 'triangle'; so2.frequency.value = 110;
    const s2g = ctx.createGain(); s2g.gain.value = 0.18;
    const subSh = ctx.createWaveShaper(), sv = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; sv[i] = Math.tanh(x * 2.4); }
    subSh.curve = sv; subSh.oversample = '2x';
    const subLp = ctx.createBiquadFilter(); subLp.type = 'lowpass'; subLp.frequency.value = 260; subLp.Q.value = 0.5;
    this.subG = ctx.createGain(); this.subG.gain.value = 0;
    so.connect(subSh); so2.connect(s2g).connect(subSh); subSh.connect(subLp).connect(this.subG).connect(this.duck);
    so.start(); so2.start(); this.subO = [so, so2];
    const ao = ctx.createOscillator(); ao.type = 'sawtooth';
    const af = ctx.createBiquadFilter(); af.type = 'lowpass'; af.Q.value = 14; af.frequency.value = 300;
    const ag = ctx.createGain(); ag.gain.value = 0;
    ao.connect(af).connect(ag); ag.connect(this.bus); ag.connect(this.dsend); ao.start();
    this.acid = { o: ao, f: af, g: ag };
    // snowy wind: louder in the quiet styles and in a blizzard
    const wind = ctx.createBufferSource(); wind.buffer = nb; wind.loop = true; wind.playbackRate.value = 0.6;
    const wf = this.windF = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 700; wf.Q.value = 0.9;
    const wlfo = ctx.createOscillator(), wlg = ctx.createGain(); wlfo.frequency.value = 0.06; wlg.gain.value = 380;
    wlfo.connect(wlg).connect(wf.frequency); wlfo.start();
    const gust = ctx.createGain(); gust.gain.value = 0.6;
    const gl = ctx.createOscillator(), glg = ctx.createGain(); gl.frequency.value = 0.13; glg.gain.value = 0.4; gl.connect(glg).connect(gust.gain); gl.start();
    this.windG = ctx.createGain(); this.windG.gain.value = 0;
    wind.connect(wf).connect(gust).connect(this.windG); wind.start();
    this.windG.connect(this.bus); this.windG.connect(this.rev);

    this.setPad(0, true);
    this.next = ctx.currentTime + 0.1;
  }
  makeHall(ctx, secs) {
    const sr = ctx.sampleRate, len = Math.floor(sr * secs), ir = ctx.createBuffer(2, len, sr), pre = Math.floor(sr * 0.022);
    for (let c = 0; c < 2; c++) {
      const ch = ir.getChannelData(c); let lp = 0;
      for (let k = 0; k < 14; k++) { const at = pre + Math.floor(sr * (0.004 + Math.random() * 0.07)); ch[at] += (Math.random() < 0.5 ? -1 : 1) * 0.5 * Math.pow(0.88, k); }
      for (let i = pre; i < len; i++) {
        const x = (i - pre) / sr, env = Math.exp(-6.9 * x / (secs * 0.85)) * Math.min(1, x / 0.03);
        const cut = 0.55 - 0.45 * Math.min(1, x / secs);
        lp += cut * ((Math.random() * 2 - 1) - lp);
        ch[i] += lp * env * 0.6;
      }
    }
    return ir;
  }
  setSub(midi, level) {
    if (!this.ctx) return;
    let m = midi; while (m > 40) m -= 12; while (m < 28) m += 12;
    const t = this.ctx.currentTime, f = mtof(m);
    this.subO[0].frequency.setTargetAtTime(f, t, 0.04); this.subO[1].frequency.setTargetAtTime(f * 2, t, 0.04);
    this.subG.gain.setTargetAtTime(level, t, 0.15);
  }
  start(ctxIn) { if (!this.ctx) this.init(ctxIn); if (this.ctx.resume) { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => {}); } this.out.gain.setTargetAtTime(0.6, this.ctx.currentTime, 1.0); this.on = true; }
  stop() { if (this.ctx) this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3); this.on = false; }
  toggle() { this.on ? this.stop() : this.start(); }
  setChapter(ch) {
    this.root = ch.root; this.chScale = ch.scale; this.scale = ch.scale; this.style = ch.style; this.world = ch.world;
    const S = STYLES[ch.style] || STYLES.musicbox;
    const [lo, hi] = S.bpm; this.bpm = Math.round(this.r(lo, hi));
    this.carol = ch.carol || this.pick(this.carolPool(S));
    this.forceNew = true; if (this.ctx) this.setPad(0);
  }
  // early in the night only the bright, major-key carols; the minor ones wait until things turn
  carolPool(S) {
    let pool = S.prefer && Math.random() < 0.7 ? S.prefer : CAROL_NAMES;
    if (this.mad < 0.3) { const bright = pool.filter(n => !CAROLS[n].minor); pool = bright.length ? bright : CAROL_NAMES.filter(n => !CAROLS[n].minor); }
    return pool;
  }
  setMelt(m) { this.melt = m; this.applyWarble(); }
  applyWarble() {
    if (!this.ctx) return;
    const strange = this.section && (this.section.kind === 'strange' || this.section.tape);
    this.wDepth.gain.setTargetAtTime(0.0006 + this.melt * 0.004 + (strange ? 0.003 : 0) + (this.slowed ? 0.004 : 0), this.ctx.currentTime, 0.5);
  }
  setPad(cd, instant) {
    const notes = [this.deg(cd) - 12, this.deg(cd + 2) - 12, this.deg(cd + 4) - 12, this.deg(cd + 7)];
    for (const v of this.pad) v.o.frequency.setTargetAtTime(mtof(notes[v.i]), this.ctx.currentTime, instant ? 0.01 : 0.8);
  }

  // --------------------------------------------------------------- sections
  buildMelody(s) {
    const c = CAROLS[this.carol];
    let kind = transformFor(this.mad, a => this.pick(a));
    let notes = c.n.map(([semi, d], i) => ({ semi: transformSemi(semi, kind, c.minor), d, cd: c.cds[i] }));
    if (kind === 'aug') notes = notes.map(x => ({ semi: x.semi, d: x.d * 2 }));
    if (kind === 'retro') notes = notes.slice().reverse();
    // harmony that fits the warp
    const harm = { straight: c.minor ? 'minor' : 'major', aug: c.minor ? 'minor' : 'major', retro: c.minor ? 'minor' : 'major', shift: c.minor ? 'minor' : 'major',
      minor: 'harmonic', wholetone: 'wholetone', lydian: 'lydian', phrygian: 'phrygian', flip: c.minor ? 'major' : 'minor' }[kind];
    this.scale = harm;
    s.melShift = kind === 'shift' ? this.pick([5, 7, -5, 6]) : 0;    // 'shift': the tune drifts a fourth or a tritone away from its chords
    s.melKind = kind;
    // a few starting points so long carols don't always start at the top
    const starts = [0]; let acc = 0; notes.forEach((x, i) => { if (i && acc % 32 === 0) starts.push(i); acc += x.d; });
    const st = this.mad < 0.5 || Math.random() < 0.6 ? 0 : this.pick(starts);   // early on, carols always start at the top
    notes = notes.slice(st).concat(notes.slice(0, st));
    const on = new Map(); let pos = 0;
    for (const x of notes) { if (x.semi !== null) on.set(pos, x); pos += x.d; }
    s.melOn = on; s.melLen = Math.ceil(pos / s.barLen) * s.barLen; s.melStart = null; s.curCd = notes[0].cd || 0;
    // play the whole carol through before moving on
    s.pickup = st === 0 && kind !== 'retro' && c.pickup ? c.pickup * (kind === 'aug' ? 2 : 1) : 0;   // a pickup note lands at the end of a bar, as written
    if (s.kind !== 'strange') s.bars = Math.max(s.bars, Math.ceil(s.melLen / s.barLen) + (s.pickup ? 1 : 0));
  }
  newSection() {
    const S = STYLES[this.style] || STYLES.musicbox, rnd = () => Math.random(), prev = this.section;
    let kind = 'main';
    if (!this.forceNew) {
      const x = rnd();
      if (prev && prev.kind === 'build') kind = 'main';
      else if (S.kit && x < 0.15) kind = 'break';
      else if (S.kit && x < 0.3 && this.energy > 0.4) kind = 'build';
      else if (x < 0.3 + 0.12 * this.mad && this.mad > 0.4) kind = 'strange';
    }
    // the tune: early in the night always a carol; later sometimes an original motif
    const carolP = this.mad < 0.5 ? 1 : S.carol;
    const isCarol = kind !== 'break' && Math.random() < carolP;
    if (isCarol && !this.forceNew && Math.random() < 0.6) { const others = this.carolPool(S).filter(n => n !== this.carol); if (others.length) this.carol = this.pick(others); }
    const L = isCarol ? (CAROLS[this.carol].meter || 16) : this.pick(S.meters);
    const s = { kind, kit: S.kit, barLen: L, bars: kind === 'build' ? 4 : this.pick([4, 4, 8, 8, 6]) };
    if (!this.forceNew) { const [lo, hi] = S.bpm; this.bpm = Math.max(lo, Math.min(hi, this.bpm + this.pick([-6, -3, 0, 3, 6]))); }
    s.kick = rnd() < 0.6 ? euclid(L >= 16 ? 4 : 3, L) : euclid(this.pick([3, 5, 7]), L, Math.floor(rnd() * 3));
    s.snare = euclid(this.pick([1, 2, 3]), L, Math.floor(L / 4));
    s.hands = euclid(this.pick([5, 7, 9]), L, 1);
    s.hat = euclid(this.pick([4, 6, 7, 9, 11]), L, 2);
    s.stutter = Array.from({ length: L }, () => rnd() < 0.12);
    s.percLen = this.pick([5, 7, 9, 11, 13]);
    s.perc = euclid(Math.max(2, Math.round(s.percLen * this.r(0.3, 0.6))), s.percLen, Math.floor(rnd() * 3));
    s.percVoice = this.pick(['tick', 'wood', 'zap', 'drip']);
    s.dubKick2 = rnd() < 0.5;
    s.bass = kind === 'break' ? this.pick(['drone', 'none']) : this.pick(S.bass);
    s.acid = Array.from({ length: 16 }, () => ({ on: rnd() < 0.7, d: this.pick([0, 0, 0, 2, 4, 7, -3, 1, 5]), oct: rnd() < 0.2 ? 1 : 0, slide: rnd() < 0.3, acc: rnd() < 0.3 }));
    s.dubline = euclid(this.pick([3, 5]), L, 1); s.dubNotes = Array.from({ length: L }, () => this.pick([0, 0, 4, -3, 2, 7]));
    s.wobRate = this.pick([2, 3, 4, 6]);
    const pool = isCarol ? S.leads.filter(l => MELODIC.has(l)) : S.leads;
    const leads = pool.filter(l => l !== this.lastLead);
    s.lead = this.pick(leads.length ? leads : pool); this.lastLead = s.lead;
    s.lead2 = rnd() < 0.45 ? this.pick(S.leads.filter(l => l !== s.lead)) : null;
    s.ratio = this.pick([1.41, 2.76, 3.5, 4.0, 2.0]);
    s.rate = this.pick([1, 2, 2, 3, 4]);
    // the tune: a carol (often warped) or an original motif
    this.scale = this.chScale;
    s.carol = isCarol;
    if (s.carol) this.buildMelody(s);
    let d = this.pick([0, 2, 4]);
    s.motif = Array.from({ length: this.pick([5, 6, 7, 8, 11, 12, 13]) }, () => {
      d += this.pick([-2, -1, 1, 1, 2, 3, -3, 0, 5, -4]); d = Math.max(-3, Math.min(13, d));
      return { d, on: rnd() < 0.7, v: this.pick(VOWEL_KEYS) };
    });
    s.prog = this.pick([[0, 3, 4, 0], [0, 5, 3, 4], [0, 3, 0, 4], [0, 4, 5, 3], [0, this.pick([1, 2, 5]), 3, 4]]);
    s.swing = (this.style === 'eggnog' || this.style === 'toymarch') ? this.pick([0, 0.15, 0.22]) : (this.style === 'sleigh' && rnd() < 0.4 ? 0.12 : 0);
    s.tape = kind === 'strange' || (this.mad > 0.45 && rnd() < 0.25 * this.mad);     // a worn-out tape: the pitch wobbles (only once things turn)
    s.drunk = (this.style === 'musicbox' || this.style === 'lullaby' || this.style === 'elfglitch' ? this.r(0, 35) : this.r(0, 8)) * Math.max(0, (this.mad - 0.3) / 0.7);   // cents out of tune, an old music box going wrong
    if (this.ctx) this.padF.frequency.setTargetAtTime(this.r(400, 2200), this.ctx.currentTime, 2);
    if (!this.forceNew && rnd() < 0.2 && !s.carol) { this.root += this.pick([5, -2, 3, -5, 7, 1]); if (this.root > 58) this.root -= 12; if (this.root < 44) this.root += 12; }
    this.forceNew = false;
    this.section = s; this.sectionBar = 0;
    this.applyWarble();
    if (kind === 'build') this.riser(this.next, s.bars * L * this.sd);
    if (kind === 'strange' && rnd() < 0.5) this.reverseSwell(this.next, L * this.sd, this.deg(4) + 12);
  }
  get sectionKind() { return this.section ? this.section.kind : 'main'; }
  get sectionProgress() { return this.section ? this.sectionBar / this.section.bars : 0; }

  // -------------------------------------------------------------- scheduler
  tick(energy) {
    if (!this.ctx) return;
    this.energy = energy;
    const now = this.ctx.currentTime;
    this.delay.delayTime.setTargetAtTime(this.sd * 3, now, 0.5);
    const S = STYLES[this.style] || STYLES.musicbox;
    this.padG.gain.setTargetAtTime(S.kit ? 0.4 - 0.2 * energy : 0.55, now, 0.8);
    this.windG.gain.setTargetAtTime((S.wind || 0.04) + this.storm * 0.45, now, 1.2);
    if (this.next < now - 0.5) this.next = now + 0.05;
    while (this.next < now + 0.15) {
      if (this.barStep === 0 && (!this.section || this.forceNew || this.sectionBar >= this.section.bars)) this.newSection();
      const i = this.barStep;
      let t = this.next;
      if (this.section.swing && i % 2 === 1) t += this.sd * this.section.swing;
      this.play(i, t, this.gstep);
      this.next += this.sd; this.gstep++; this.barStep++;
      if (this.barStep >= this.section.barLen) { this.barStep = 0; this.sectionBar++; }
    }
    while (this.kicks.length > 8) this.kicks.shift();
  }
  play(i, t, gs) {
    const s = this.section, L = s.barLen;
    // with a carol playing, the chords follow the carol's own harmony
    let melNote = null;
    if (s.carol && MELODIC.has(s.lead)) {
      if (s.melStart === null) s.melStart = gs + (s.pickup ? L - s.pickup : 0);
      const mp = gs - s.melStart;
      melNote = mp >= 0 ? s.melOn.get(mp % s.melLen) || null : null;
      if (melNote && melNote.cd !== undefined) s.curCd = melNote.cd;
    }
    const carolChords = s.carol && MELODIC.has(s.lead);
    const cd = carolChords ? s.curCd : s.prog[Math.floor(this.sectionBar / 2) % 4];
    const chordChange = carolChords ? cd !== s.lastCd : (i === 0 && this.sectionBar % 2 === 0);
    if (chordChange) { this.setPad(cd); s.lastCd = cd; }
    if (i === 0 || (carolChords && chordChange)) {
      const lvl = s.kind === 'break' ? 0.05
        : { none: 0.09, sub: 0.04, drone: 0.05, dubline: 0.04, roll: 0.03, acid: 0.03, wobble: 0.035, walk: 0.03, oompah: 0.03 }[s.bass] ?? 0.05;
      this.setSub(this.deg(cd) - 24, lvl * ((STYLES[this.style] || {}).kit ? 1 : 0.45));
    }
    this.drums(s, i, t, gs);
    if (s.kind !== 'strange' || Math.random() < 0.6) {
      const root = this.deg(cd) - 24;
      if (s.bass === 'roll' && i % 4 !== 0) this.bassPluck(t, root);
      if (s.bass === 'acid') { const a = s.acid[i % 16]; if (a.on) this.acidNote(t, this.deg(cd + a.d) - 24 + 12 * a.oct, a.slide, a.acc); }
      if (s.bass === 'wobble' && i % 8 === 0) this.wobble(t, root, this.sd * Math.min(8, L - i), s.wobRate * this.bpm / 120);
      if (s.bass === 'drone' && i === 0 && this.sectionBar % 2 === 0) this.drone(t, root + 12, this.sd * L * 2);
      if (s.bass === 'sub' && i === 0) this.sub(t, root + 12, this.sd * L * 0.9);
      if (s.bass === 'dubline' && s.dubline[i]) this.sub(t, this.deg(cd + s.dubNotes[i]) - 12, this.sd * 3);
      if (s.bass === 'walk' && i % 4 === 0) this.tuba(t, this.deg(cd + [0, 2, 4, 5][(i / 4) % 4]) - 12, this.sd * 3.2, 0.13);
      if (s.bass === 'oompah' && i % 8 === 0) this.tuba(t, this.deg(cd + (i % 16 === 8 ? 4 : 0)) - 12, this.sd * 3, 0.15);
    }
    // the tune
    if (carolChords) {
      const note = melNote;
      if (note) {
        const midi = this.root + note.semi + s.melShift + 12;
        this.voice(s.lead, t, midi, note.d * this.sd, 1, s);
        this.prevLead = midi;
        if (s.lead2 && MELODIC.has(s.lead2) && Math.random() < 0.5) this.voice(s.lead2, t, midi + (Math.random() < 0.5 ? 12 : -12), note.d * this.sd, 0.45, s);
      }
    } else {
      this.lead(s.lead, s, i, t, gs, cd, s.rate, 1);
      if (s.lead2) this.lead(s.lead2, s, i, t, gs + 3, cd + 2, s.rate * 2, 0.6);
    }
    if (s.lead === 'hoho' || s.lead2 === 'hoho') { if (i === 0 && this.sectionBar % 2 === 1) this.hoho(t, this.deg(cd) - 12, s.kind === 'strange' || this.style === 'elfglitch'); }
    // late in the night, a wrong Santa laughs: from the dark, from below, right at your ear.
    // In the field of Santas they never stop.
    if (i === 0 && t > this.laughFree) {
      let kinds = null, p = 0;
      if (this.world === 11) { kinds = ['choir', 'deep', 'whisper', 'slowdown', 'reverse', 'stutter', 'choir']; p = 0.6; }
      else if (this.world === 7 && this.mad > 0.8) { kinds = ['deep', 'deep', 'slowdown', 'reverse', 'whisper']; p = 0.35; }   // something laughing down the chimney
      else if (this.mad > 0.65) { kinds = ['deep', 'whisper', 'slowdown', 'reverse']; p = 0.12 + 0.2 * (this.mad - 0.65) / 0.35; }
      if (kinds && Math.random() < p) { this.scaryHoho(t, this.pick(kinds)); this.laughFree = t + 3.5; }
    }
    this.paintNotes(i, t, cd);
  }
  paintNotes(i, t, cd) {
    for (const hand of ['left', 'right']) {
      const p = this.paint[hand];
      if (p && i % 2 === 0) {
        const d = Math.round(Math.max(0, Math.min(14, (p.y - 0.7) * 7)));
        this.musicBox(t, this.deg(cd + d) + 24, 0.07, Math.max(-1, Math.min(1, p.x * 0.6)));
        if (i % 4 === 0) this.jingle(t, 0.05, Math.max(-1, Math.min(1, p.x * 0.6)));
      }
    }
  }
  collapseSound(dur) {
    if (!this.ctx) return; const t = this.now(), c = this.ctx;
    this.mf.frequency.cancelScheduledValues(t);
    this.mf.frequency.setValueAtTime(18000, t); this.mf.frequency.exponentialRampToValueAtTime(180, t + dur);
    this.mf.frequency.setValueAtTime(18000, t + dur + 0.02);
    this.wDepth.gain.setTargetAtTime(0.008, t, dur * 0.3); this.wDepth.gain.setTargetAtTime(0.0006, t + dur, 0.5);
    const s = c.createBufferSource(), hf = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; hf.type = 'highpass'; hf.frequency.value = 3000;
    g.gain.setValueAtTime(0.0005, t); g.gain.exponentialRampToValueAtTime(0.25, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.02);
    s.connect(hf).connect(g); g.connect(this.mixIn); g.connect(this.rev); s.start(t); s.stop(t + dur + 0.05);
    for (let k = 0; k < 14; k++) this.jingle(t + dur * (k / 14) * (k / 14), 0.02 + 0.05 * k / 14, this.r(-0.8, 0.8));   // bells accelerate down the drain
    // the snow squall: a music box climbs a bright major arpeggio early in the night;
    // later it falls through a minor, then a diminished, line instead
    const arp = this.mad < 0.4 ? [0, 4, 7, 12, 16, 19, 24, 28] : this.mad < 0.7 ? [24, 19, 15, 12, 7, 3, 0, -5] : [24, 21, 18, 15, 12, 9, 6, 3];
    arp.forEach((iv, k) => this.musicBox(t + dur * (0.15 + 0.8 * k / arp.length), this.root + 24 + iv, 0.05, this.r(-0.5, 0.5)));
    // only when the night has gone mad does the old downward synth swoop come back
    if (this.mad > 0.7) [1, 1.5, 2.01].forEach(m => {
      const o = c.createOscillator(), og = c.createGain(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(mtof(this.root + 24) * m, t); o.frequency.exponentialRampToValueAtTime(30 * m, t + dur);
      og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(0.05, t + dur * 0.8); og.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(og); og.connect(this.mixIn); og.connect(this.rev); o.start(t); o.stop(t + dur + 0.05);
    });
    const te = t + dur;
    const boom = c.createOscillator(), bg = c.createGain();
    boom.frequency.setValueAtTime(90, te); boom.frequency.exponentialRampToValueAtTime(24, te + 2.2);
    this.env(bg, te, 0.15 + 0.35 * this.mad, 0.005, 2.4); boom.connect(bg).connect(this.mixIn); boom.start(te); boom.stop(te + 2.6);
    // the new world arrives on a chord of bells: bright and major early, minor later, a cold tritone at the end
    const chord = this.mad < 0.4 ? [0, 4, 7] : this.mad < 0.75 ? [0, 3, 7] : [0, 3, 6];
    chord.forEach((iv, k) => this.celesta(te + k * 0.04, this.root + 24 + iv, 0.06, (k - 1) * 0.5));
    this.tubular(te, this.root + 12, 0.16);
    this.tubular(te + 0.02, this.root + 12 + (this.mad < 0.75 ? 7 : 6), 0.1);
    for (let k = 0; k < 6; k++) this.jingle(te + k * 0.03, 0.08, this.r(-1, 1));
  }
  drums(s, i, t, gs) {
    const e = this.energy, L = s.barLen, prog = this.sectionProgress;
    if (!s.kit) { if (this.style === 'musicbox' && i % 4 === 0 && Math.random() < 0.3) this.jingle(t, 0.025, this.r(-0.6, 0.6)); return; }
    if (s.kind === 'build') { const every = prog > 0.75 ? 1 : prog > 0.5 ? 2 : 4; if (i % every === 0) { this.snare(t, 0.1 + 0.3 * prog, 1 + prog); this.jingle(t, 0.03 + 0.05 * prog); } }
    if (s.kind === 'break') { if (s.hands[i] && Math.random() < 0.5) this.jingle(t, 0.05, this.r(-0.7, 0.7)); return; }
    if (s.kind === 'strange' && Math.random() < 0.35) return;
    switch (s.kit) {
      case 'sleigh':
        if (e > 0.2 && i % 4 === 0) this.kick(t);
        if (e > 0.4 && (i === 4 || i === 12)) this.clap(t);
        if (i % 2 === 0) this.jingle(t, i % 4 === 0 ? 0.07 : 0.045);
        else if (e > 0.7) this.jingle(t, 0.022);
        if (e > 0.5 && i % 4 === 2) this.hat(t, 0.1, 0.07);
        break;
      case 'march':
        if (i === 0 || i === 8) this.kick(t, 0.8);
        if (i === 4 || i === 12) this.snare(t, 0.28, 1.1);
        if (i >= L - 3) this.snare(t, 0.12 + 0.04 * (i - L + 3), 1.15);
        if (i % 4 === 2) this.perc('wood', t);
        if (i % 2 === 0) this.jingle(t, 0.035);
        break;
      case 'psy':
        if (e > 0.22 && i % 4 === 0) this.kick(t);
        if (e > 0.4 && i % 4 === 2) this.jingle(t, 0.06);
        if (e > 0.6 && i % 2 === 1) this.hat(t, 0.03, 0.06);
        if (i === L - 1 && this.sectionBar % 4 === 3) this.snare(t, 0.3, 1.3);
        if (s.perc[gs % s.percLen]) this.perc(s.percVoice, t);
        break;
      case 'dub':
        if (i === 0 || (s.dubKick2 && i === 10)) this.kick(t);
        if (i === 8) this.snare(t, 0.32, 0.8, true);
        if (i === 4 || i === 12) { this.jingle(t, 0.05); }
        if (s.hat[i] && e > 0.3) this.hat(t, 0.02, 0.04);
        if (s.perc[gs % s.percLen] && Math.random() < 0.4) this.perc('drip', t);
        break;
      case 'glitch':
        if (s.kick[i]) this.kick(t);
        if (s.snare[i]) this.snare(t, 0.28, this.r(0.8, 1.6), false, true);
        if (s.perc[gs % s.percLen]) this.perc('zap', t, true);
        if (s.stutter[i]) for (let k = 0; k < 4; k++) this.jingle(t + k * this.sd / 4, 0.03, this.r(-1, 1), true);
        else if (s.hat[i]) this.jingle(t, 0.035);
        break;
    }
  }
  // play one melody note on a named voice
  voice(v, t, midi, dur, volMul, s) {
    const vol = (0.6 + 0.4 * this.energy) * volMul * 2.0;
    const cents = s ? (Math.random() - 0.5) * 2 * s.drunk : 0;
    const m = midi + cents / 100;
    switch (v) {
      case 'musicbox': this.musicBox(t, m + 12, 0.075 * vol); break;
      case 'celesta': this.celesta(t, m + 12, 0.07 * vol); break;
      case 'glock': this.glock(t, m + 12, 0.06 * vol); break;
      case 'bells': this.bell(t, m, 0.075 * vol, s ? s.ratio : 3.5); break;
      case 'tubular': this.tubular(t, m - 12, 0.09 * vol); break;
      case 'toypiano': this.toyPiano(t, m + 12, 0.075 * vol); break;
      case 'brass': this.brass(t, m - 12, Math.max(0.12, dur * 0.85), 0.07 * vol); break;
      case 'whistle': this.whistle(t, m + 12, Math.max(0.1, dur * 0.9), 0.05 * vol); break;
      case 'glass': this.glass(t, this.prevLead, m, Math.max(0.2, dur), 0.06 * vol); break;
      case 'choir': this.choir(t, m - 12, Math.max(0.25, dur * 0.95), this.pick(['a', 'o', 'u']), this.pick(['o', 'a']), 0.11 * vol); break;
      default: this.pluck(t, m, 0.07 * vol);
    }
  }
  lead(voice, s, i, t, gs, cd, rate, volMul) {
    const vol = (0.6 + 0.4 * this.energy) * volMul * 2.0;
    if (voice === 'skank') { if (i % 4 === 2) this.stab(t, cd, 0.1 * vol); return; }
    if (voice === 'hoho') return;
    if (gs % rate !== 0) return;
    const idx = Math.floor(gs / rate) % s.motif.length, m = s.motif[idx];
    if (!m.on) return;
    const lift = this.sectionBar % 4 === 3 ? 2 : 0;
    const midi = this.deg(cd + m.d + lift) + 12;
    if (voice === 'chirp') { this.chirp(t); if (idx % 3 === 0) this.glock(t, midi + 12, 0.04); }
    else if (voice === 'choir') { if (idx % 2 === 0) this.choir(t, midi - 12, this.sd * rate * 3, m.v, this.pick(VOWEL_KEYS), 0.13 * vol); }
    else this.voice(voice, t, midi, this.sd * rate, volMul, s);
    this.prevLead = midi;
  }
  kickAge() {
    if (!this.ctx) return 99;
    const now = this.ctx.currentTime; let last = -99;
    for (const k of this.kicks) if (k <= now) last = k;
    return now - last;
  }

  // ------------------------------------------------------------ instruments
  env(g, t, peak, a, d) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + a + d); }
  noiseSrc(t, dur) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.start(t, Math.random() * 1.5, dur + 0.05); return s; }
  dest(glitchy) { return glitchy ? this.gbus : this.bus; }

  // ------------------------------------------------------- the scary ho ho hos
  // one syllable of a wrong Santa: an aspirated 'h', then a growled 'o' that sags in pitch,
  // with vocal fry (a fast flutter in the voice), a little distortion and a long reverb tail
  santaSyllable(t, midi, dur, vol, o = {}) {
    const c = this.ctx, pan = c.createStereoPanner(), out = c.createGain();
    pan.pan.value = o.pan ?? 0; out.gain.value = 1;
    out.connect(pan); pan.connect(this.mixIn); pan.connect(this.rev);
    if (o.dry) { const dry = c.createGain(); dry.gain.value = 0.6; out.connect(dry).connect(this.mixIn); }
    const f0 = mtof(midi), f1 = mtof(midi - (o.sag ?? 2));
    // the 'h'
    const hb = c.createBiquadFilter(), hg = c.createGain(); hb.type = 'bandpass'; hb.frequency.value = o.whisper ? 1400 : 900; hb.Q.value = 0.9;
    this.env(hg, t, vol * (o.whisper ? 0.9 : 0.35), 0.01, 0.09); this.noiseSrc(t, 0.12).connect(hb).connect(hg).connect(out);
    const tv = t + 0.05;
    const voice = c.createGain();
    if (o.whisper) {
      // breath only: noise through the 'o' formants
      const src = this.noiseSrc(tv, dur + 0.1); src.connect(voice);
    } else {
      const oscs = [];
      for (const [type, det, lvl] of [['sawtooth', -7, 0.5], ['sawtooth', 8, 0.5], ['square', 0, 0.25]]) {
        const osc = c.createOscillator(), og = c.createGain(); osc.type = type; osc.detune.value = det; og.gain.value = lvl;
        osc.frequency.setValueAtTime(f0, tv); osc.frequency.exponentialRampToValueAtTime(f1, tv + dur);
        osc.connect(og).connect(voice); osc.start(tv); osc.stop(tv + dur + 0.15); oscs.push(osc);
      }
      // vocal fry: the voice flutters ~30 times a second
      if (o.fry) {
        const lfo = c.createOscillator(), lg = c.createGain(), base = c.createGain(); lfo.type = 'square'; lfo.frequency.value = 28 + Math.random() * 10;
        lg.gain.value = 0.5 * o.fry; base.gain.value = 1 - 0.5 * o.fry;
        const vca = c.createGain(); vca.gain.value = 0; base.connect(vca.gain); lfo.connect(lg).connect(vca.gain);
        const one = c.createConstantSource(); one.offset.value = 1; one.connect(base); one.start(tv); one.stop(tv + dur + 0.15);
        lfo.start(tv); lfo.stop(tv + dur + 0.15);
        const pre = voice; const v2 = c.createGain(); pre.connect(vca).connect(v2);
        return this._santaOut(t, tv, dur, vol, v2, out, o);
      }
    }
    return this._santaOut(t, tv, dur, vol, voice, out, o);
  }
  _santaOut(t, tv, dur, vol, voice, out, o) {
    const c = this.ctx, g = c.createGain(), shift = o.formant ?? 1;
    // the vowel 'o', its formants lowered for a bigger, wronger throat
    const fm = c.createGain();
    VOWELS.o.forEach((fr, k) => {
      const bp = c.createBiquadFilter(), bg = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = fr * shift; bp.Q.value = 7 + k * 3;
      bg.gain.value = [1.2, 0.6, 0.25][k]; voice.connect(bp).connect(bg).connect(fm);
    });
    let last = fm;
    if (o.dist) { const ws = c.createWaveShaper(), cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; cv[i] = Math.tanh(x * (1 + 4 * o.dist)); } ws.curve = cv; last = fm.connect(ws); }
    // envelope: normal, or swelling backwards and cut dead
    if (o.reverse) { g.gain.setValueAtTime(0.0001, tv); g.gain.exponentialRampToValueAtTime(vol, tv + dur); g.gain.linearRampToValueAtTime(0, tv + dur + 0.02); }
    else { g.gain.setValueAtTime(0, tv); g.gain.linearRampToValueAtTime(vol, tv + 0.03); g.gain.setValueAtTime(vol * 0.9, tv + dur * 0.6); g.gain.linearRampToValueAtTime(0, tv + dur + 0.08); }
    last.connect(g).connect(out);
  }
  // kinds: deep (a huge slow demon laugh), choir (a crowd of Santas out of sync), whisper (right at your ear),
  // slowdown (a laugh that sags and slows like a dying tape), reverse (swells backwards and cuts), stutter (glitches, then cuts)
  scaryHoho(t, kind) {
    if (!this.ctx) return;
    const low = 31 + ((this.root % 12) + 12) % 12 / 3;   // around G1–B1: far below any real voice
    const side = Math.random() < 0.5 ? -1 : 1;
    // the music drops away while he laughs, so the laugh lands in a sudden hush
    const len = { deep: 2.0, choir: 1.4, whisper: 1.3, slowdown: 3.8, reverse: 1.9, stutter: 1.2 }[kind] || 2;
    this.bus.gain.cancelScheduledValues(t); this.bus.gain.setTargetAtTime(0.28, t, 0.06); this.bus.gain.setTargetAtTime(0.75, t + len, 0.5);
    const L = 2.6;   // laugh level
    switch (kind) {
      case 'deep':
        for (let k = 0; k < 3; k++) this.santaSyllable(t + k * 0.62, low + 2 - k * 0.5, 0.42, 0.22 * L, { sag: 3, fry: 0.8, dist: 0.6, formant: 0.75, pan: 0 });
        break;
      case 'choir': {
        const n = 5;
        for (let v = 0; v < n; v++) {
          const off = Math.random() * 0.25, pitch = low + 12 + [0, 1, 6, 13, -1][v], gap = 0.32 + Math.random() * 0.08, pan = -0.9 + 1.8 * v / (n - 1);
          for (let k = 0; k < 3; k++) this.santaSyllable(t + off + k * gap, pitch - k * 0.4, 0.22, 0.08 * L, { sag: 1.5, fry: 0.4, dist: 0.3, formant: 0.9, pan });
        }
        break;
      }
      case 'whisper':
        for (let k = 0; k < 3; k++) this.santaSyllable(t + k * 0.38, 60, 0.2, 0.16 * L, { whisper: true, pan: side * 0.95, dry: true, formant: 1.1 });
        break;
      case 'slowdown': {
        let tt = t;
        for (let k = 0; k < 6; k++) { const gap = 0.24 * Math.pow(1.32, k); this.santaSyllable(tt, low + 14 - k * 2.4, 0.16 * Math.pow(1.25, k), 0.15 * L * 1.7, { sag: 2 + k, fry: 0.3 + k * 0.1, dist: 0.4, formant: 1 - k * 0.05, pan: side * 0.5 }); tt += gap; }
        break;
      }
      case 'reverse':
        for (let k = 0; k < 3; k++) this.santaSyllable(t + k * 0.55, low + 7, 0.45, 0.16 * L * 2.2, { sag: -3, fry: 0.5, dist: 0.5, formant: 0.8, reverse: true, pan: side * 0.3 });
        break;
      case 'stutter': {
        let tt = t;
        for (let k = 0; k < 9; k++) { this.santaSyllable(tt, low + 12 + (k % 3), 0.07, 0.12 * L, { sag: 0.5, fry: 0.2, dist: 0.8, formant: 0.95, pan: side * (k % 2 ? 0.6 : -0.6) }); tt += 0.16 * Math.pow(0.86, k); }
        break;
      }
    }
  }
  // sleigh bells: a cluster of tiny inharmonic bells and a hiss of metal
  jingle(t, vol, pan, glitchy) {
    const c = this.ctx, g = c.createGain(), p = c.createStereoPanner();
    p.pan.value = pan ?? this.r(-0.5, 0.5); g.connect(p); p.connect(this.dest(glitchy)); p.connect(this.rev);
    g.gain.value = vol;
    for (let k = 0; k < 3; k++) {
      const tt = t + k * this.r(0.004, 0.014), f = this.r(3800, 6400);
      const o = c.createOscillator(), o2 = c.createOscillator(), og = c.createGain();
      o.frequency.value = f; o2.frequency.value = f * 1.483;
      this.env(og, tt, 0.55, 0.001, this.r(0.07, 0.16));
      o.connect(og); o2.connect(og); og.connect(g);
      o.start(tt); o2.start(tt); o.stop(tt + 0.2); o2.stop(tt + 0.2);
    }
    const f = c.createBiquadFilter(), ng = c.createGain(); f.type = 'highpass'; f.frequency.value = 7000;
    this.env(ng, t, 0.6, 0.001, 0.05); this.noiseSrc(t, 0.07).connect(f).connect(ng).connect(g);
  }
  kick(t, vol = 1) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.06); o.frequency.exponentialRampToValueAtTime(45, t + 0.3);
    this.env(g, t, vol * 0.8, 0.001, 0.38); o.connect(g).connect(this.bus); o.start(t); o.stop(t + 0.45);
    const f = c.createBiquadFilter(), cg = c.createGain(); f.type = 'highpass'; f.frequency.value = 2500;
    this.env(cg, t, 0.2 * vol, 0.0005, 0.012); this.noiseSrc(t, 0.02).connect(f).connect(cg).connect(this.bus);
    const d = this.duck.gain, depth = 1 - 0.7 * Math.min(1, vol);
    d.cancelScheduledValues(t); d.setValueAtTime(1, t); d.linearRampToValueAtTime(depth, t + 0.008); d.setTargetAtTime(1, t + 0.03, 0.09);
    this.kicks.push(t);
  }
  clap(t) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.9;
    this.env(g, t, 0.35, 0.002, 0.16); this.noiseSrc(t, 0.25).connect(f).connect(g); g.connect(this.bus); g.connect(this.rev);
  }
  snare(t, vol, pitch, throwDelay, glitchy) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'bandpass'; f.frequency.value = 1800 * pitch; f.Q.value = 1.2;
    this.env(g, t, vol, 0.001, 0.1); this.noiseSrc(t, 0.14).connect(f).connect(g);
    g.connect(this.dest(glitchy)); g.connect(this.rev);
    if (throwDelay) g.connect(this.dsend);
  }
  hat(t, dur, vol, glitchy) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner();
    f.type = 'highpass'; f.frequency.value = 7500; p.pan.value = this.r(-0.4, 0.4);
    this.env(g, t, vol, 0.001, dur); this.noiseSrc(t, dur).connect(f).connect(g).connect(p).connect(this.dest(glitchy));
  }
  perc(voice, t, glitchy) {
    const c = this.ctx, g = c.createGain(), p = c.createStereoPanner();
    p.pan.value = this.r(-0.8, 0.8); g.connect(p); p.connect(this.dest(glitchy)); p.connect(this.dsend);
    if (voice === 'tick') {
      const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 9000;
      this.env(g, t, 0.13, 0.001, 0.015); this.noiseSrc(t, 0.03).connect(f).connect(g);
    } else if (voice === 'wood') {
      const o = c.createOscillator(); o.frequency.value = this.pick([620, 830, 990, 1240]);
      this.env(g, t, 0.15, 0.001, 0.05); o.connect(g); o.start(t); o.stop(t + 0.1);
    } else if (voice === 'zap') {
      const o = c.createOscillator(); o.type = 'square';
      o.frequency.setValueAtTime(this.r(1200, 2400), t); o.frequency.exponentialRampToValueAtTime(70, t + 0.07);
      this.env(g, t, 0.04, 0.001, 0.07); o.connect(g); o.start(t); o.stop(t + 0.1);
    } else {
      const o = c.createOscillator();
      o.frequency.setValueAtTime(this.r(500, 800), t); o.frequency.exponentialRampToValueAtTime(this.r(1600, 2600), t + 0.07);
      this.env(g, t, 0.1, 0.002, 0.09); o.connect(g); g.connect(this.rev); o.start(t); o.stop(t + 0.12);
    }
  }
  bassPluck(t, midi) {
    const c = this.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = mtof(midi);
    f.type = 'lowpass'; f.Q.value = 7; f.frequency.setValueAtTime(400 + 2400 * this.energy, t); f.frequency.exponentialRampToValueAtTime(160, t + 0.09);
    this.env(g, t, 0.16, 0.003, 0.11); o.connect(f).connect(g).connect(this.bus); o.start(t); o.stop(t + 0.16);
  }
  // a tuba-ish oom-pah
  tuba(t, midi, dur, vol) {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = mtof(midi); o2.frequency.value = mtof(midi) * 0.5;
    const g2 = c.createGain(); g2.gain.value = 0.3; o2.connect(g2).connect(f);
    f.type = 'lowpass'; f.Q.value = 2; f.frequency.setValueAtTime(250, t); f.frequency.linearRampToValueAtTime(900, t + 0.04); f.frequency.exponentialRampToValueAtTime(350, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.03); g.gain.setTargetAtTime(0, t + dur * 0.6, dur * 0.2);
    o.connect(f).connect(g).connect(this.duck); o.start(t); o2.start(t); o.stop(t + dur + 0.3); o2.stop(t + dur + 0.3);
  }
  acidNote(t, midi, slide, acc) {
    const a = this.acid, f = mtof(midi), sd = this.sd;
    a.o.frequency.cancelScheduledValues(t);
    if (slide) a.o.frequency.setTargetAtTime(f, t, 0.035); else a.o.frequency.setValueAtTime(f, t);
    a.f.frequency.cancelScheduledValues(t);
    a.f.frequency.setValueAtTime(250 + (acc ? 3000 : 1300) * (0.4 + this.energy * 0.6), t);
    a.f.frequency.setTargetAtTime(220, t + 0.01, acc ? 0.12 : 0.06);
    a.g.gain.cancelScheduledValues(t);
    a.g.gain.setTargetAtTime(acc ? 0.13 : 0.09, t, 0.004);
    a.g.gain.setTargetAtTime(0, t + sd * (slide ? 0.98 : 0.7), 0.02);
  }
  wobble(t, midi, dur, rate) {
    const c = this.ctx, o1 = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; o1.frequency.value = mtof(midi); o2.frequency.value = mtof(midi) * 1.004;
    f.type = 'lowpass'; f.Q.value = 9; f.frequency.value = 350;
    const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = rate; lg.gain.value = 900;
    l.connect(lg).connect(f.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.1, t + 0.02); g.gain.setValueAtTime(0.1, t + dur - 0.05); g.gain.linearRampToValueAtTime(0, t + dur);
    o1.connect(f); o2.connect(f); f.connect(g).connect(this.bus);
    for (const o of [o1, o2, l]) { o.start(t); o.stop(t + dur + 0.05); }
  }
  drone(t, midi, dur) {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain();
    o.frequency.value = mtof(midi); o2.type = 'triangle'; o2.frequency.value = mtof(midi + 7.02);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.08, t + dur * 0.3); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g); o2.connect(g); g.connect(this.bus); g.connect(this.rev);
    for (const x of [o, o2]) { x.start(t); x.stop(t + dur + 0.05); }
  }
  sub(t, midi, dur) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), sh = c.createWaveShaper();
    const cv = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 127.5 - 1; cv[i] = Math.tanh(x * 2.2); } sh.curve = cv;
    o.frequency.setValueAtTime(mtof(midi) * 1.5, t); o.frequency.exponentialRampToValueAtTime(mtof(midi), t + 0.06);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.005); g.gain.setTargetAtTime(0, t + dur * 0.7, dur * 0.15);
    o.connect(sh).connect(g).connect(this.bus); o.start(t); o.stop(t + dur + 0.4);
  }
  // sine partials with their own decays: the basis of the bell family
  partials(t, f, list, vol, pan, sendRev = 1) {
    const c = this.ctx, g = c.createGain(), p = c.createStereoPanner();
    p.pan.value = pan ?? this.r(-0.6, 0.6); g.gain.value = vol;
    g.connect(p); p.connect(this.bus); if (sendRev) p.connect(this.rev); p.connect(this.dsend);
    let end = t;
    for (const [mul, amp, dec] of list) {
      const fr = f * mul; if (fr > 16000) continue;
      const o = c.createOscillator(), og = c.createGain();
      o.frequency.value = fr; this.env(og, t, amp, 0.002, dec);
      o.connect(og).connect(g); o.start(t); o.stop(t + dec + 0.05); end = Math.max(end, t + dec);
    }
    return end;
  }
  musicBox(t, midi, vol, pan) {
    const f = mtof(midi);
    this.partials(t, f, [[1, 1, 1.5], [3.01, 0.22, 0.4], [5.43, 0.1, 0.18], [8.2, 0.05, 0.08]], vol, pan);
    const c = this.ctx, fl = c.createBiquadFilter(), g = c.createGain();          // the comb's tick
    fl.type = 'bandpass'; fl.frequency.value = 3200; fl.Q.value = 2;
    this.env(g, t, vol * 0.25, 0.0005, 0.012); this.noiseSrc(t, 0.02).connect(fl).connect(g).connect(this.bus);
  }
  celesta(t, midi, vol, pan) { this.partials(t, mtof(midi), [[1, 1, 1.1], [2, 0.3, 0.5], [4, 0.12, 0.2]], vol, pan); }
  glock(t, midi, vol, pan) { this.partials(t, mtof(midi), [[1, 1, 0.9], [2.76, 0.35, 0.35], [5.4, 0.18, 0.15], [8.93, 0.08, 0.07]], vol, pan); }
  toyPiano(t, midi, vol, pan) {
    const f = mtof(midi);
    this.partials(t, f, [[1, 1, 0.55], [2.0, 0.4, 0.3], [3.9, 0.35, 0.12], [6.2, 0.12, 0.05]], vol, pan);
  }
  tubular(t, midi, vol, pan) { this.partials(t, mtof(midi), [[1, 0.7, 3.5], [2.0, 0.5, 2.6], [3.0, 0.35, 1.8], [4.2, 0.3, 1.3], [5.4, 0.18, 0.9], [6.8, 0.1, 0.6]], vol, pan); }
  bell(t, midi, vol, ratio, pan, decay = 2.4) {
    const c = this.ctx, car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), g = c.createGain(), p = c.createStereoPanner();
    const f = mtof(midi);
    car.frequency.value = f; mod.frequency.value = f * ratio;
    mg.gain.setValueAtTime(f * ratio * 1.6, t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + decay * 0.66);
    mod.connect(mg).connect(car.frequency);
    p.pan.value = pan ?? this.r(-0.7, 0.7);
    this.env(g, t, vol, 0.002, decay);
    car.connect(g).connect(p); p.connect(this.bus); p.connect(this.rev); p.connect(this.dsend);
    car.start(t); mod.start(t); car.stop(t + decay + 0.2); mod.stop(t + decay + 0.2);
  }
  brass(t, midi, dur, vol) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner();
    f.type = 'lowpass'; f.Q.value = 1.5;
    f.frequency.setValueAtTime(400, t); f.frequency.linearRampToValueAtTime(2600, t + 0.06); f.frequency.setTargetAtTime(1200, t + 0.08, dur * 0.4);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.04); g.gain.setValueAtTime(vol * 0.8, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.12);
    p.pan.value = this.r(-0.3, 0.3);
    [-7, 7, 0].forEach(det => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(midi); o.detune.value = det; o.connect(f); o.start(t); o.stop(t + dur + 0.15); });
    f.connect(g).connect(p); p.connect(this.bus); p.connect(this.rev);
  }
  whistle(t, midi, dur, vol) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner();
    o.frequency.value = mtof(midi);
    const vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = 5.6; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(mtof(midi) * 0.012, t + dur * 0.5);
    vib.connect(vg).connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.04); g.gain.setValueAtTime(vol, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.08);
    const bf = c.createBiquadFilter(), bg = c.createGain(); bf.type = 'bandpass'; bf.frequency.value = mtof(midi) * 2; bf.Q.value = 8; bg.gain.value = vol * 0.6;
    this.noiseSrc(t, dur + 0.1).connect(bf).connect(bg).connect(g);
    p.pan.value = this.r(-0.4, 0.4);
    o.connect(g).connect(p); p.connect(this.bus); p.connect(this.rev); p.connect(this.dsend);
    o.start(t); vib.start(t); o.stop(t + dur + 0.1); vib.stop(t + dur + 0.1);
  }
  // Santa (or something wearing him): ho, ho, ho
  hoho(t, midi, glitchy) {
    let m = midi; while (m > 48) m -= 12; while (m < 38) m += 12;
    const n = glitchy && Math.random() < 0.5 ? 6 : 3, gap = glitchy ? this.r(0.12, 0.28) : 0.34;
    for (let k = 0; k < n; k++) {
      const tt = t + k * gap, c = this.ctx;
      const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 1.2;
      this.env(g, tt, 0.06, 0.005, 0.06); this.noiseSrc(tt, 0.08).connect(f).connect(g).connect(this.dest(glitchy));
      this.choir(tt + 0.03, m - (glitchy ? k * 0.7 : 0), 0.16, 'o', 'u', 0.2, glitchy);
    }
  }
  grain(t, midi, vol) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner();
    o.frequency.value = mtof(midi); p.pan.value = this.r(-1, 1);
    this.env(g, t, vol, 0.01, 0.25); o.connect(g).connect(p); p.connect(this.rev); p.connect(this.dsend); p.connect(this.bus);
    o.start(t); o.stop(t + 0.3);
  }
  stab(t, cd, vol) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 1.5;
    this.env(g, t, vol, 0.002, 0.12); f.connect(g); g.connect(this.bus); g.connect(this.dsend);
    [0, 2, 4].forEach(k => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(this.deg(cd + k)); o.connect(f); o.start(t); o.stop(t + 0.2); });
  }
  choir(t, midi, dur, v1, v2, vol, glitchy) {
    const c = this.ctx, g = c.createGain(), mix = c.createGain();
    const oscs = [-10, 0, 11].map(det => {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(midi); o.detune.value = det;
      const vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = 5 + Math.random(); vg.gain.value = 9;
      vib.connect(vg).connect(o.detune); vib.start(t); vib.stop(t + dur + 0.8);
      o.connect(mix); return o;
    });
    VOWELS[v1].forEach((fr, k) => {
      const bp = c.createBiquadFilter(), bg = c.createGain();
      bp.type = 'bandpass'; bp.Q.value = 9 + k * 3;
      bp.frequency.setValueAtTime(fr, t); bp.frequency.exponentialRampToValueAtTime(VOWELS[v2][k], t + Math.max(0.05, dur));
      bg.gain.value = [1, 0.55, 0.3][k];
      mix.connect(bp).connect(bg).connect(g);
    });
    const a = Math.min(0.25, dur * 0.3);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setValueAtTime(vol, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + (glitchy ? 0.03 : 0.6));
    g.connect(this.dest(glitchy)); g.connect(this.rev);
    for (const o of oscs) { o.start(t); o.stop(t + dur + 0.8); }
  }
  glass(t, fromMidi, midi, dur, vol) {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner();
    o.frequency.setValueAtTime(mtof(fromMidi), t); o.frequency.exponentialRampToValueAtTime(mtof(midi), t + Math.min(0.3, dur * 0.35));
    o2.frequency.setValueAtTime(mtof(fromMidi) * 2.01, t); o2.frequency.exponentialRampToValueAtTime(mtof(midi) * 2.01, t + Math.min(0.3, dur * 0.35));
    const g2 = c.createGain(); g2.gain.value = 0.3; o2.connect(g2).connect(g);
    p.pan.value = this.r(-0.6, 0.6);
    this.env(g, t, vol, 0.03, dur + 0.6); o.connect(g).connect(p); p.connect(this.bus); p.connect(this.rev); p.connect(this.dsend);
    o.start(t); o2.start(t); o.stop(t + dur + 0.8); o2.stop(t + dur + 0.8);
  }
  chirp(t) {
    const c = this.ctx;
    for (let k = 0; k < 3; k++) {
      const tt = t + k * this.r(0.03, 0.08), o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner();
      o.frequency.setValueAtTime(this.r(1500, 3000), tt); o.frequency.exponentialRampToValueAtTime(this.r(3500, 6000), tt + 0.03);
      o.frequency.exponentialRampToValueAtTime(this.r(900, 1800), tt + 0.07);
      p.pan.value = this.r(-1, 1); this.env(g, tt, 0.04, 0.002, 0.07);
      o.connect(g).connect(p); p.connect(this.bus); p.connect(this.rev); o.start(tt); o.stop(tt + 0.1);
    }
  }
  pluck(t, midi, vol) {
    const c = this.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner();
    o.type = 'triangle'; o.frequency.value = mtof(midi); p.pan.value = this.r(-0.5, 0.5);
    f.type = 'lowpass'; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.25);
    this.env(g, t, vol, 0.004, 0.3); o.connect(f).connect(g).connect(p);
    p.connect(this.bus); p.connect(this.dsend); p.connect(this.rev); o.start(t); o.stop(t + 0.4);
  }
  riser(t, dur) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'bandpass'; f.Q.value = 4; f.frequency.setValueAtTime(200, t); f.frequency.exponentialRampToValueAtTime(8000, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.17, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.05);
    const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.connect(f).connect(g); g.connect(this.bus);
    s.start(t); s.stop(t + dur + 0.1);
    [0, 12, 24].forEach(o => {
      const os = c.createOscillator(), og = c.createGain();
      os.frequency.setValueAtTime(mtof(this.root - 12 + o), t); os.frequency.exponentialRampToValueAtTime(mtof(this.root + o + 12), t + dur);
      og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(0.025, t + dur); og.gain.linearRampToValueAtTime(0, t + dur + 0.05);
      os.connect(og); og.connect(this.bus); og.connect(this.rev); os.start(t); os.stop(t + dur + 0.1);
    });
  }
  reverseSwell(t, dur, midi) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = mtof(midi); f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(5000, t + dur);
    g.gain.setValueAtTime(0.0005, t); g.gain.exponentialRampToValueAtTime(0.1, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.03);
    o.connect(f).connect(g); g.connect(this.bus); g.connect(this.rev); o.start(t); o.stop(t + dur + 0.1);
  }
  gong(t, vol = 0.3) {
    const c = this.ctx, f = mtof(this.root - 12);
    const car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), g = c.createGain();
    car.frequency.value = f; mod.frequency.value = f * 1.414;
    mg.gain.setValueAtTime(f * 6, t); mg.gain.exponentialRampToValueAtTime(f * 0.2, t + 4);
    mod.connect(mg).connect(car.frequency);
    this.env(g, t, vol, 0.005, 4.5); car.connect(g); g.connect(this.bus); g.connect(this.rev);
    for (const o of [car, mod]) { o.start(t); o.stop(t + 5); }
  }

  // ------------------------------------------------- sounds for your powers
  now() { return this.ctx ? this.ctx.currentTime + 0.01 : 0; }
  shockSound() {
    if (!this.ctx) return; const t = this.now(), c = this.ctx;
    this.gong(t, 0.25);
    this.tubular(t, this.root, 0.14);
    for (let k = 0; k < 10; k++) this.jingle(t + k * 0.025 + Math.random() * 0.02, 0.09 * (1 - k / 12), this.r(-1, 1));
    const sub = c.createOscillator(), sg = c.createGain();
    sub.frequency.setValueAtTime(90, t); sub.frequency.exponentialRampToValueAtTime(30, t + 1.2);
    this.env(sg, t, 0.6, 0.003, 1.4); sub.connect(sg).connect(this.bus); sub.start(t); sub.stop(t + 1.5);
  }
  mutateSound() {
    if (!this.ctx) return; const t = this.now();
    this.reverseSwell(t, 0.9, this.deg(4) + 12);
    [0, 2, 4, 7, 9].forEach((d, k) => this.musicBox(t + 0.9 + k * 0.07, this.deg(d) + 24, 0.07));
  }
  kaleidoSound(n) { if (!this.ctx) return; const t = this.now(); for (let k = 0; k < Math.max(3, n); k++) this.celesta(t + k * 0.05, this.deg(k * 2) + 24, 0.06); }
  meltSound(on) { if (!this.ctx) return; this.glass(this.now(), this.root + (on ? 24 : 0), this.root + (on ? 0 : 24), 1.2, 0.1); this.setMelt(on ? 1 : 0); }
  summonSound() { if (!this.ctx) return; const t = this.now(); for (let k = 0; k < 4; k++) this.jingle(t + k * 0.06, 0.07, this.r(-0.4, 0.4)); }
  invertSound() { if (this.ctx) this.reverseSwell(this.now(), 0.8, this.deg(6) + 12); }
  blizzard(on) { this.storm = on ? 1 : 0; if (on && this.ctx) this.reverseSwell(this.now(), 2.5, this.deg(0)); }
  // Santa's sleigh racing past: bells sweep across you with a Doppler drop, and a "ho ho ho"
  sleighPass(dur, panFrom, panTo, evil = 0) {
    if (!this.ctx) return; const t = this.now(), c = this.ctx;
    const p = c.createStereoPanner(), g = c.createGain(), f = c.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.setValueAtTime(3000, t); f.frequency.linearRampToValueAtTime(14000, t + dur * 0.5); f.frequency.linearRampToValueAtTime(3500, t + dur);
    p.pan.setValueAtTime(panFrom * 0.9, t); p.pan.linearRampToValueAtTime(panTo * 0.9, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + dur * 0.48); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    f.connect(g).connect(p); p.connect(this.bus); p.connect(this.rev);
    const keep = this.bus; this.bus = f;            // route the jingles through the moving panner
    for (let x = 0; x < dur; x += 0.075 + Math.random() * 0.03) this.jingle(t + x, 0.06, 0);
    this.bus = keep;
    // jolly "ho ho ho" early on; later a low, broken laugh
    if (evil > 0.5) { this.scaryHoho(t + dur * 0.38, this.pick(['deep', 'slowdown', 'deep'])); this.laughFree = this.now() + 4; }
    else this.hoho(t + dur * 0.42, this.root - 12, false);
  }
  slow(on) {
    this.slowed = on; if (!this.ctx) return;
    this.mf.frequency.setTargetAtTime(on ? 700 : 18000, this.ctx.currentTime, on ? 0.6 : 0.4);
    this.applyWarble();
  }
}
