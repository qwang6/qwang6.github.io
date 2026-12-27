import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from './vendor/DRACOLoader.js';

const GLB_URL = './xf35t.glb';
const SPEC_URL = './spec.json';

const N1_TAGS = ['SM_15_Spinner_Cone', 'SM_15_Fan_Blades'];
const N2_TAGS = ['SM_15_HP_Compressor_Rotors', 'SM_15_Turbine_Rotors', 'SM_15_Center_Shaft'];
const MORPH_TAGS = ['SM_50_Vectoring_Petals', 'SM_50_Inner_Petals', 'SM_50_Actuator_Pushrods'];

// Three.js Y-up coordinate mapping from Blender (X,Y,Z) -> (X,Z,-Y):
// Nose = x:0, Twin Nozzles = x:15.67, Starboard Engine (+Y_bl) = z:-0.78, Port Engine (-Y_bl) = z:+0.78, Center Y = 1.62, Floor Y = 0.0
const CAM_PRESETS = {
  engine_macro: { pos: [16.65, 4.45, 0.35],  tgt: [13.55, 1.62, -0.05], openBays: true },
  nozzle_macro: { pos: [17.75, 2.42, 2.55],  tgt: [14.90, 1.62, 0.08],  openBays: true, abMin: 100 },
  front_3q:     { pos: [-4.4, 2.85, 10.4],   tgt: [6.4, 1.55, 0.0],     openBays: false },
  rear_ab:      { pos: [24.8, 3.05, 10.6],   tgt: [12.0, 1.62, 0.0],    openBays: false, abMin: 100 },
  cockpit:      { pos: [0.85, 2.42, 3.55],   tgt: [4.35, 1.66, 0.25],   openBays: false },
  gear_macro:   { pos: [2.25, 1.05, 3.35],   tgt: [5.45, 0.72, 0.42],   openBays: false },
  top:          { pos: [8.6, 24.5, 0.2],     tgt: [8.6, 1.62, 0.0],     openBays: false },
  side:         { pos: [9.8, 2.25, 22.8],    tgt: [9.8, 1.68, 0.0],     openBays: false },
};

// ---------------------------------------------------------------------------
// 0. 20.0s 5-Act Cinema Director Trajectory (Engine Macro -> Igniter & AB Boom
//    -> 210° Orbit Around Screaming Engines -> Bay Seal Pullback -> Hero Reveal!)
//    Three.js Y-up coords = Blender (X, Z, -Y)
// ---------------------------------------------------------------------------
const CINEMA_DURATION = 20.0;
const CINEMA_KEYS = [
  { t: 0.0,  pos: [16.05, 3.85,  0.35], tgt: [13.45, 1.62,  0.00], fov: 44, rpm: 20,  bays: 1.0 },
  { t: 2.6,  pos: [16.75, 3.25,  1.65], tgt: [13.70, 1.62,  0.10], fov: 42, rpm: 28,  bays: 1.0 },
  { t: 4.3,  pos: [17.65, 2.32,  2.55], tgt: [14.85, 1.62,  0.06], fov: 40, rpm: 42,  bays: 1.0 },
  { t: 5.38, pos: [18.08, 2.24,  2.42], tgt: [15.00, 1.62,  0.02], fov: 39.5, rpm: 44, bays: 1.0 },
  { t: 5.75, pos: [18.26, 2.20,  2.30], tgt: [15.08, 1.62,  0.00], fov: 39, rpm: 100, bays: 1.0 },
  { t: 7.4,  pos: [21.20, 2.75,  1.65], tgt: [15.10, 1.62,  0.00], fov: 40, rpm: 100, bays: 1.0 },
  { t: 9.4,  pos: [18.95, 3.45, -3.65], tgt: [13.95, 1.62, -0.08], fov: 41, rpm: 100, bays: 1.0 },
  { t: 11.5, pos: [16.85, 5.65, -3.40], tgt: [13.25, 1.65,  0.00], fov: 42, rpm: 100, bays: 1.0 },
  { t: 13.2, pos: [18.40, 5.40,  4.40], tgt: [12.20, 1.65,  0.00], fov: 41, rpm: 96,  bays: 0.85 },
  { t: 15.2, pos: [23.80, 3.40,  9.80], tgt: [11.40, 1.65,  0.00], fov: 39, rpm: 88,  bays: 0.0 },
  { t: 17.2, pos: [12.20, 3.05, 17.50], tgt: [ 8.80, 1.65,  0.00], fov: 38, rpm: 42,  bays: 0.0 },
  { t: 18.8, pos: [ 1.60, 2.85, 14.80], tgt: [ 7.20, 1.62,  0.00], fov: 38, rpm: 24,  bays: 0.0 },
  { t: 20.0, pos: [-4.60, 2.70, 10.50], tgt: [ 6.60, 1.58,  0.00], fov: 39, rpm: 22,  bays: 0.0 },
];

const CINEMA_ACTS = [
  { t0: 0.0,  t1: 3.6,  badge: 'ACT I',   title: 'TWIN TF-X350 ENGINE MACRO' },
  { t0: 3.6,  t1: 6.4,  badge: 'ACT II',  title: 'SPOOL-UP & AFTERBURNER IGNITION' },
  { t0: 6.4,  t1: 12.8, badge: 'ACT III', title: 'ORBITING SCREAMING ENGINES' },
  { t0: 12.8, t1: 16.4, badge: 'ACT IV',  title: 'BAY SEAL & FULL PULLBACK' },
  { t0: 16.4, t1: 20.1, badge: 'ACT V',   title: 'XF-35T VALKYRIE HERO REVEAL' },
];

// Centripetal-like non-uniform Catmull-Rom interpolation across arbitrary timestamped keyframes
function evalCatmullRomVec3(keys, field, t, outVec) {
  const n = keys.length;
  if (t <= keys[0].t) { outVec.set(...keys[0][field]); return outVec; }
  if (t >= keys[n - 1].t) { outVec.set(...keys[n - 1][field]); return outVec; }
  let i = 0;
  while (i < n - 2 && t > keys[i + 1].t) i++;
  const k0 = keys[Math.max(0, i - 1)];
  const k1 = keys[i];
  const k2 = keys[i + 1];
  const k3 = keys[Math.min(n - 1, i + 2)];
  const u = THREE.MathUtils.clamp((t - k1.t) / Math.max(1e-4, k2.t - k1.t), 0, 1);
  const u2 = u * u, u3 = u2 * u;
  const dt1 = Math.max(1e-4, k2.t - k1.t);
  const dt0 = Math.max(1e-4, k2.t - k0.t);
  const dt2 = Math.max(1e-4, k3.t - k1.t);
  const res = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const p0 = k0[field][c], p1 = k1[field][c], p2 = k2[field][c], p3 = k3[field][c];
    // Finite-difference tangent scaled by local interval prevents overshoot on unequal time spacing!
    const m1 = (i === 0 ? (p2 - p1) : ((p2 - p0) / dt0) * dt1);
    const m2 = (i === n - 2 ? (p2 - p1) : ((p3 - p1) / dt2) * dt1);
    const h00 = 2 * u3 - 3 * u2 + 1;
    const h10 = u3 - 2 * u2 + u;
    const h01 = -2 * u3 + 3 * u2;
    const h11 = u3 - u2;
    res[c] = h00 * p1 + h10 * m1 + h01 * p2 + h11 * m2;
  }
  outVec.set(res[0], res[1], res[2]);
  return outVec;
}

function evalCinemaScalar(keys, field, t) {
  const n = keys.length;
  if (t <= keys[0].t) return keys[0][field];
  if (t >= keys[n - 1].t) return keys[n - 1][field];
  let i = 0;
  while (i < n - 2 && t > keys[i + 1].t) i++;
  const u = THREE.MathUtils.clamp((t - keys[i].t) / Math.max(1e-4, keys[i + 1].t - keys[i].t), 0, 1);
  const s = u * u * (3 - 2 * u);
  return THREE.MathUtils.lerp(keys[i][field], keys[i + 1][field], s);
}

// ---------------------------------------------------------------------------
// 0b. Zero-Dependency Offline Procedural Web Audio Twin-Jet & Ignition Synth
//     Synthesizes dual-detuned N1/N2 turbine whine, piezo igniter ticks,
//     concussive sub-bass afterburner light-off BOOM, supersonic Mach crackle,
//     hydraulic bay-door seal, and real-time 3D stereo panning & distance attenuation!
// ---------------------------------------------------------------------------
class TwinJetAudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.ready = false;
    this.lastAbState = false;
  }

  unlock() {
    if (!this.enabled) return false;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      if (!this.ctx) {
        this.ctx = new AC();
        this._buildGraph();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ready;
    } catch {
      return false;
    }
  }

  _buildGraph() {
    const ctx = this.ctx;
    const sr = ctx.sampleRate;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0;

    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -10;
    this.comp.knee.value = 14;
    this.comp.ratio.value = 6;
    this.comp.attack.value = 0.004;
    this.comp.release.value = 0.14;

    this.airFilter = ctx.createBiquadFilter();
    this.airFilter.type = 'lowpass';
    this.airFilter.frequency.value = 14000;

    this.panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (this.panner) {
      this.airFilter.connect(this.panner);
      this.panner.connect(this.comp);
    } else {
      this.airFilter.connect(this.comp);
    }
    this.comp.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    // 1. Pre-bake 3.0s seamless pink/brown exhaust noise + stochastic supersonic Mach crackle buffers
    const len = Math.floor(sr * 3.0);
    const pinkBuf = ctx.createBuffer(1, len, sr);
    const pData = pinkBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      pData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + w * 0.5362) * 0.11;
    }

    const crackleBuf = ctx.createBuffer(1, len, sr);
    const cData = crackleBuf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      // Authentic F-35/Raptor supersonic asymmetric shock-cell tearing crackle!
      const r = Math.random();
      const spike = r > 0.986 ? (Math.random() * 2.2 - 0.5) : (Math.random() * 0.24 - 0.12);
      cData[i] = Math.max(-1, Math.min(1, spike));
    }

    // 2. Sub-bass exhaust rumble + core jet roar + supersonic crackle loops
    const makeLoop = (buf) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.start();
      return src;
    };

    this.rumbleFilter = ctx.createBiquadFilter();
    this.rumbleFilter.type = 'lowpass';
    this.rumbleFilter.frequency.value = 150;
    this.rumbleFilter.Q.value = 1.4;
    this.rumbleGain = ctx.createGain();
    this.rumbleGain.gain.value = 0.0;
    makeLoop(pinkBuf).connect(this.rumbleFilter);
    this.rumbleFilter.connect(this.rumbleGain);
    this.rumbleGain.connect(this.airFilter);

    this.roarFilter = ctx.createBiquadFilter();
    this.roarFilter.type = 'bandpass';
    this.roarFilter.frequency.value = 460;
    this.roarFilter.Q.value = 0.75;
    this.roarGain = ctx.createGain();
    this.roarGain.gain.value = 0.0;
    makeLoop(pinkBuf).connect(this.roarFilter);
    this.roarFilter.connect(this.roarGain);
    this.roarGain.connect(this.airFilter);

    this.crackleFilter = ctx.createBiquadFilter();
    this.crackleFilter.type = 'bandpass';
    this.crackleFilter.frequency.value = 2850;
    this.crackleFilter.Q.value = 0.85;
    this.crackleGain = ctx.createGain();
    this.crackleGain.gain.value = 0.0;
    makeLoop(crackleBuf).connect(this.crackleFilter);
    this.crackleFilter.connect(this.crackleGain);
    this.crackleGain.connect(this.airFilter);

    // 3. Dual slightly-detuned N1 & N2 turbine harmonic whine oscillators (twin-engine beating!)
    this.whineFilter = ctx.createBiquadFilter();
    this.whineFilter.type = 'bandpass';
    this.whineFilter.frequency.value = 1400;
    this.whineFilter.Q.value = 1.8;
    this.whineGain = ctx.createGain();
    this.whineGain.gain.value = 0.0;
    this.whineFilter.connect(this.whineGain);
    this.whineGain.connect(this.airFilter);

    this.n1L = ctx.createOscillator(); this.n1L.type = 'triangle';
    this.n1R = ctx.createOscillator(); this.n1R.type = 'triangle';
    this.n2L = ctx.createOscillator(); this.n2L.type = 'sawtooth';
    this.n2R = ctx.createOscillator(); this.n2R.type = 'sine';
    const n2Gain = ctx.createGain(); n2Gain.gain.value = 0.35;
    this.n1L.connect(this.whineFilter);
    this.n1R.connect(this.whineFilter);
    this.n2L.connect(n2Gain);
    this.n2R.connect(n2Gain);
    n2Gain.connect(this.whineFilter);
    this.n1L.start(); this.n1R.start(); this.n2L.start(); this.n2R.start();

    this._noiseBuf = pinkBuf;
    this.ready = true;
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (this.ready && this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(this.enabled ? 0.68 : 0.0, now, 0.08);
    }
  }

  triggerIgniterTicks() {
    if (!this.enabled || !this.ready || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    for (let k = 0; k < 5; k++) {
      const t = now + k * 0.068;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2900 + k * 140, t);
      osc.frequency.exponentialRampToValueAtTime(920, t + 0.022);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.024);
      osc.connect(g);
      g.connect(this.comp);
      osc.start(t);
      osc.stop(t + 0.028);
    }
  }

  triggerAfterburnerBoom() {
    if (!this.enabled || !this.ready || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // 1. Sub-bass concussive light-off punch (128 Hz -> 34 Hz!)
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(128, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.58);
    subG.gain.setValueAtTime(0.001, now);
    subG.gain.linearRampToValueAtTime(0.95, now + 0.018);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    sub.connect(subG);
    subG.connect(this.comp);
    sub.start(now);
    sub.stop(now + 0.82);

    // 2. Explosive fuel-air flash whoosh burst
    const flash = ctx.createBufferSource();
    flash.buffer = this._noiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(1150, now);
    flt.frequency.exponentialRampToValueAtTime(240, now + 0.85);
    const flG = ctx.createGain();
    flG.gain.setValueAtTime(0.001, now);
    flG.gain.linearRampToValueAtTime(1.15, now + 0.025);
    flG.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
    flash.connect(flt);
    flt.connect(flG);
    flG.connect(this.comp);
    flash.start(now);
    flash.stop(now + 0.96);
  }

  triggerBaySealSound() {
    if (!this.enabled || !this.ready || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    // Soft aerospace hydraulic servo sweep + mechanical latch lock thump at end
    const servo = ctx.createOscillator();
    const sG = ctx.createGain();
    servo.type = 'sawtooth';
    servo.frequency.setValueAtTime(260, now);
    servo.frequency.linearRampToValueAtTime(185, now + 1.35);
    const sFlt = ctx.createBiquadFilter();
    sFlt.type = 'bandpass';
    sFlt.frequency.value = 540;
    sFlt.Q.value = 3.5;
    sG.gain.setValueAtTime(0.001, now);
    sG.gain.linearRampToValueAtTime(0.055, now + 0.12);
    sG.gain.exponentialRampToValueAtTime(0.001, now + 1.45);
    servo.connect(sFlt); sFlt.connect(sG); sG.connect(this.comp);
    servo.start(now); servo.stop(now + 1.50);

    // Mechanical titanium latch lock thump
    const th = ctx.createOscillator();
    const thG = ctx.createGain();
    th.type = 'sine';
    th.frequency.setValueAtTime(92, now + 1.38);
    th.frequency.exponentialRampToValueAtTime(36, now + 1.54);
    thG.gain.setValueAtTime(0.001, now + 1.38);
    thG.gain.linearRampToValueAtTime(0.32, now + 1.40);
    thG.gain.exponentialRampToValueAtTime(0.001, now + 1.58);
    th.connect(thG); thG.connect(this.comp);
    th.start(now + 1.38); th.stop(now + 1.62);
  }

  triggerFlameOutPop() {
    if (!this.enabled || !this.ready || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(84, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.34);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.42, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g); g.connect(this.comp);
    osc.start(now); osc.stop(now + 0.42);
  }

  update(rpmNorm, abNorm, camPos, camRight, active) {
    if (!this.ready || !this.ctx) return;
    const now = this.ctx.currentTime;
    const targetMaster = (this.enabled && active) ? 0.68 : 0.0;
    this.masterGain.gain.setTargetAtTime(targetMaster, now, 0.08);
    if (!this.enabled || !active) return;

    // Distance & 3D stereo pan relative to twin nozzles center (Three.js [15.4, 1.62, 0.0])
    const dx = 15.4 - camPos.x;
    const dy = 1.62 - camPos.y;
    const dz = 0.0 - camPos.z;
    const dist = Math.max(1.8, Math.hypot(dx, dy, dz));
    const att = THREE.MathUtils.clamp(4.4 / (dist + 1.4), 0.18, 1.15);

    if (this.panner) {
      const dotR = (dx * camRight.x + dy * camRight.y + dz * camRight.z) / dist;
      this.panner.pan.setTargetAtTime(THREE.MathUtils.clamp(dotR * 0.68, -0.75, 0.75), now, 0.06);
    }

    // Distance air absorption: crisp crackle close up, warm deep thunder when pulled far back
    const airCut = THREE.MathUtils.lerp(13500, 3200, THREE.MathUtils.clamp((dist - 3.0) / 18.0, 0, 1));
    this.airFilter.frequency.setTargetAtTime(airCut, now, 0.08);

    // Dual-engine spool harmonics
    const f1 = 220 + rpmNorm * 820;
    const f2 = 760 + rpmNorm * 2450;
    this.n1L.frequency.setTargetAtTime(f1, now, 0.05);
    this.n1R.frequency.setTargetAtTime(f1 * 1.018, now, 0.05);
    this.n2L.frequency.setTargetAtTime(f2, now, 0.05);
    this.n2R.frequency.setTargetAtTime(f2 * 1.024, now, 0.05);
    this.whineFilter.frequency.setTargetAtTime(850 + rpmNorm * 2200, now, 0.06);
    this.whineGain.gain.setTargetAtTime((0.028 + rpmNorm * 0.055) * (1.0 - abNorm * 0.42) * att, now, 0.06);

    // Exhaust rumble + roar + supersonic Mach crackle
    this.rumbleFilter.frequency.setTargetAtTime(110 + rpmNorm * 90 + abNorm * 140, now, 0.06);
    this.rumbleGain.gain.setTargetAtTime((0.14 + rpmNorm * 0.28 + Math.pow(abNorm, 0.75) * 0.95) * att, now, 0.05);

    this.roarFilter.frequency.setTargetAtTime(280 + rpmNorm * 320 + abNorm * 420, now, 0.06);
    this.roarGain.gain.setTargetAtTime((0.06 + rpmNorm * 0.24 + Math.pow(abNorm, 0.8) * 0.82) * att, now, 0.05);

    this.crackleFilter.frequency.setTargetAtTime(2200 + abNorm * 1650, now, 0.05);
    this.crackleGain.gain.setTargetAtTime(Math.pow(abNorm, 1.15) * 0.56 * att, now, 0.04);

    // Automatic light-off boom when user manually pushes throttle into afterburner!
    const isAb = abNorm > 0.06;
    if (isAb && !this.lastAbState) {
      this.triggerAfterburnerBoom();
    }
    this.lastAbState = isAb;
  }
}

// ---------------------------------------------------------------------------
// 1. V09 concept_06-Grade High-Contrast 1024x512 Aerospace Studio Softbox HDRI
//    Deep dark studio negative-fill void (0.016) + crisp high-intensity overhead &
//    grazing softbox ribbons (150:1 dynamic range!) -> liquid-metal specular sweeps!
// ---------------------------------------------------------------------------
function createHangarStudioEnv(renderer) {
  const W = 1024;
  const H = 512;
  const data = new Uint16Array(W * H * 4);
  const toHalf = THREE.DataUtils.toHalfFloat;

  const rectBox = (a, b, a0, b0, ha, hb, feather = 0.34) => {
    const da = Math.abs(a - a0) / ha;
    const db = Math.abs(b - b0) / hb;
    const sm = (t) => {
      const u = Math.max(0.0, Math.min(1.0, (1.0 - t) / feather));
      return u * u * (3.0 - 2.0 * u);
    };
    return sm(da) * sm(db) * (0.72 + 0.28 * Math.exp(-0.65 * (da * da + db * db)));
  };

  for (let py = 0; py < H; py++) {
    const phi = ((py + 0.5) / H - 0.5) * Math.PI;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    for (let px = 0; px < W; px++) {
      const theta = ((px + 0.5) / W) * Math.PI * 2.0;
      const dx = Math.cos(theta) * cosP;
      const dy = sinP;
      const dz = Math.sin(theta) * cosP;

      // Deep dark aerospace studio negative-fill void (critical for solid, gleaming, high-contrast metallic reflections!)
      let r = 0.016, g = 0.018, b = 0.022;
      if (dy > 0.02) {
        const cf0 = Math.max(0.0, Math.min(1.0, (dy - 0.02) / 0.22));
        const cf = cf0 * cf0 * (3.0 - 2.0 * cf0);
        const cx = dx / Math.max(0.22, dy);
        const cz = dz / Math.max(0.22, dy);

        // 1. Primary Hero Overhead Front-Left Scrim Softbox Ribbon (calibrated peak 3.35 -> gleaming metal without silver-white wing blowout!)
        const keyPanel = rectBox(cx, cz, -0.15, 0.88, 2.70, 0.34, 0.42) * cf;
        r += keyPanel * 3.35 * 1.01;
        g += keyPanel * 3.35 * 1.00;
        b += keyPanel * 3.35 * 0.98;

        // 2. Crisp Overhead Rear-Right Cool Rim Softbox Ribbon (ignites sharp metallic bevels on tails, nozzle shrouds, bay ribs & twin engines!)
        const rimPanel = rectBox(cx, cz, 0.22, -0.95, 2.80, 0.30, 0.42) * cf;
        r += rimPanel * 2.95 * 0.88;
        g += rimPanel * 2.95 * 0.97;
        b += rimPanel * 2.95 * 1.12;

        // 3. Deeper overhead zenith negative-fill trough (gives stainless tubes & curved engines crisp dark-vs-bright concept_06 bands!)
        const zenithGlow = Math.exp(-(cx * cx * 0.56 + cz * cz * 1.35)) * 0.16 * cf;
        r += zenithGlow * 0.94;
        g += zenithGlow * 0.98;
        b += zenithGlow * 1.05;
      }

      // 4. Crisp Grazing Horizon Metallic Reflector Strips (gives cylindrical engines, nozzle shrouds & fuselage chines true concept_06 satin wrap!)
      const stripF =
        Math.exp(-Math.pow((dy - 0.18) / 0.095, 2.0)) *
        Math.exp(-Math.pow((dz - 0.80) / 0.52, 2.0)) *
        (0.60 + 0.40 * Math.exp(-Math.pow((dx + 0.20) / 0.90, 2.0)));
      r += stripF * 1.85 * 1.02;
      g += stripF * 1.85 * 1.00;
      b += stripF * 1.85 * 0.96;

      const stripR =
        Math.exp(-Math.pow((dy - 0.21) / 0.095, 2.0)) *
        Math.exp(-Math.pow((dz + 0.80) / 0.52, 2.0));
      r += stripR * 1.65 * 0.87;
      g += stripR * 1.65 * 0.96;
      b += stripR * 1.65 * 1.11;

      // Subtle low horizon cyclorama bounce band right at equator (sculpts downward-canted vertical tails, lower chines & open bay door undersides!)
      const eqBounce = Math.exp(-Math.pow((dy + 0.04) / 0.12, 2.0)) * 0.36;
      r += eqBounce * 0.90;
      g += eqBounce * 0.96;
      b += eqBounce * 1.08;

      // 5. Controlled dark studio floor bounce below horizon (rich dark gunmetal reflection troughs, NEVER pitch-black open bay doors or port tail!)
      if (dy <= 0.02) {
        const ff = Math.max(0.0, Math.min(1.0, (0.02 - dy) / 0.14));
        const fv = 0.085 + 0.085 * Math.exp(-Math.pow(dy + 0.22, 2.0) * 4.5);
        r = r * (1.0 - ff) + fv * 0.90 * ff;
        g = g * (1.0 - ff) + fv * 0.96 * ff;
        b = b * (1.0 - ff) + fv * 1.08 * ff;
      }

      const idx = (py * W + px) * 4;
      data[idx] = toHalf(Math.min(18.0, Math.max(0.0, r)));
      data[idx + 1] = toHalf(Math.min(18.0, Math.max(0.0, g)));
      data[idx + 2] = toHalf(Math.min(18.0, Math.max(0.0, b)));
      data[idx + 3] = toHalf(1.0);
    }
  }

  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(tex);
  tex.dispose();
  pmrem.dispose();
  return rt;
}

// ---------------------------------------------------------------------------
// 2. HDR Selective Bloom + ACES Filmic Composite (uThreshold = 3.15 -> Zero metal fog!)
// ---------------------------------------------------------------------------
class StudioBloomPipeline {
  constructor(renderer, width, height) {
    this.renderer = renderer;
    this.enabled = false;
    this.bloomStrength = 0.32;
    this.exposure = 1.18;

    const isWebGL2 = renderer.capabilities.isWebGL2;
    const hasFloat = isWebGL2 && (
      renderer.extensions.has('EXT_color_buffer_float') ||
      renderer.extensions.has('EXT_color_buffer_half_float')
    );
    if (!hasFloat) return;

    try {
      const pr = renderer.getPixelRatio();
      const rtW = Math.max(2, Math.floor(width * pr));
      const rtH = Math.max(2, Math.floor(height * pr));
      const hW = Math.max(2, Math.floor(rtW * 0.5));
      const hH = Math.max(2, Math.floor(rtH * 0.5));
      const qW = Math.max(2, Math.floor(rtW * 0.25));
      const qH = Math.max(2, Math.floor(rtH * 0.25));

      const maxSamples = Math.min(4, renderer.capabilities.maxSamples || 0);
      this.sceneRT = new THREE.WebGLRenderTarget(rtW, rtH, {
        type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
        depthBuffer: true, samples: maxSamples,
      });
      const bOpts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
      this.halfA = new THREE.WebGLRenderTarget(hW, hH, bOpts);
      this.halfB = new THREE.WebGLRenderTarget(hW, hH, bOpts);
      this.qA = new THREE.WebGLRenderTarget(qW, qH, bOpts);
      this.qB = new THREE.WebGLRenderTarget(qW, qH, bOpts);

      this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      this.fsQuad = new THREE.PlaneGeometry(2, 2);
      const fsVert = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

      this.brightMat = new THREE.ShaderMaterial({
        vertexShader: fsVert,
        fragmentShader: `
          uniform sampler2D tDiffuse;
          uniform float uThreshold;
          uniform float uKnee;
          varying vec2 vUv;
          void main() {
            vec3 raw = texture2D(tDiffuse, vUv).rgb;
            vec3 c = vec3(
              (isnan(raw.r) || isinf(raw.r)) ? 0.0 : clamp(raw.r, 0.0, 14.0),
              (isnan(raw.g) || isinf(raw.g)) ? 0.0 : clamp(raw.g, 0.0, 14.0),
              (isnan(raw.b) || isinf(raw.b)) ? 0.0 : clamp(raw.b, 0.0, 14.0)
            );
            float br = max(c.r, max(c.g, c.b));
            float rq = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
            rq = (rq * rq) / max(4.0 * uKnee, 1e-4);
            float w = max(rq, br - uThreshold) / max(br, 1e-4);
            gl_FragColor = vec4(c * max(0.0, w), 1.0);
          }
        `,
        uniforms: { tDiffuse: { value: null }, uThreshold: { value: 5.60 }, uKnee: { value: 0.60 } },
        depthTest: false, depthWrite: false,
      });

      this.blurMat = new THREE.ShaderMaterial({
        vertexShader: fsVert,
        fragmentShader: `
          uniform sampler2D tDiffuse;
          uniform vec2 uDirection;
          varying vec2 vUv;
          void main() {
            vec3 s = texture2D(tDiffuse, vUv).rgb * 0.227027;
            s += texture2D(tDiffuse, vUv + uDirection * 1.384615).rgb * 0.316216;
            s += texture2D(tDiffuse, vUv - uDirection * 1.384615).rgb * 0.316216;
            s += texture2D(tDiffuse, vUv + uDirection * 3.230769).rgb * 0.070270;
            s += texture2D(tDiffuse, vUv - uDirection * 3.230769).rgb * 0.070270;
            gl_FragColor = vec4(s, 1.0);
          }
        `,
        uniforms: { tDiffuse: { value: null }, uDirection: { value: new THREE.Vector2(1 / hW, 0) } },
        depthTest: false, depthWrite: false,
      });

      this.compositeMat = new THREE.ShaderMaterial({
        vertexShader: fsVert,
        fragmentShader: `
          uniform sampler2D tScene;
          uniform sampler2D tBloomTight;
          uniform sampler2D tBloomWide;
          uniform float uBloomStrength;
          uniform float uExposure;
          varying vec2 vUv;
          vec3 acesFilmic(vec3 x) {
            return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
          }
          float hash21(vec2 p) {
            vec3 p3 = fract(vec3(p.xyx) * 0.1031);
            p3 += dot(p3, p3.yzx + 33.33);
            return fract((p3.x + p3.y) * p3.z);
          }
          vec3 safeRgb(vec3 raw) {
            return vec3(
              (isnan(raw.r) || isinf(raw.r)) ? 0.0 : clamp(raw.r, 0.0, 14.0),
              (isnan(raw.g) || isinf(raw.g)) ? 0.0 : clamp(raw.g, 0.0, 14.0),
              (isnan(raw.b) || isinf(raw.b)) ? 0.0 : clamp(raw.b, 0.0, 14.0)
            );
          }
          void main() {
            vec2 d = vUv - 0.5;
            vec3 hdr = safeRgb(texture2D(tScene, vUv).rgb);
            vec3 bt = safeRgb(texture2D(tBloomTight, vUv).rgb);
            vec3 bw = safeRgb(texture2D(tBloomWide, vUv).rgb);
            vec3 col = acesFilmic((hdr + (bt * 0.54 + bw * 0.64) * uBloomStrength) * uExposure);
            col *= clamp(1.0 - dot(d, d) * 0.20, 0.80, 1.0);
            vec3 bf = vec3(0.0018, 0.0020, 0.0024);
            col = bf + col * (1.0 - bf);
            float gr = (hash21(gl_FragCoord.xy) + hash21(gl_FragCoord.xy + vec2(127.1, 311.7)) - 1.0) * 0.0020;
            gl_FragColor = vec4(clamp(col + vec3(gr), 0.0, 1.0), 1.0);
            #include <colorspace_fragment>
          }
        `,
        uniforms: {
          tScene: { value: this.sceneRT.texture },
          tBloomTight: { value: this.halfA.texture },
          tBloomWide: { value: this.qA.texture },
          uBloomStrength: { value: this.bloomStrength },
          uExposure: { value: this.exposure },
        },
        depthTest: false, depthWrite: false,
      });

      this.fsMesh = new THREE.Mesh(this.fsQuad, this.compositeMat);
      this.fsScene = new THREE.Scene();
      this.fsScene.add(this.fsMesh);
      this.enabled = true;
    } catch {
      this.enabled = false;
    }
  }

  resize(width, height) {
    if (!this.enabled) return;
    const pr = this.renderer.getPixelRatio();
    const rtW = Math.max(2, Math.floor(width * pr));
    const rtH = Math.max(2, Math.floor(height * pr));
    this.sceneRT.setSize(rtW, rtH);
    this.halfA.setSize(Math.max(2, Math.floor(rtW * 0.5)), Math.max(2, Math.floor(rtH * 0.5)));
    this.halfB.setSize(Math.max(2, Math.floor(rtW * 0.5)), Math.max(2, Math.floor(rtH * 0.5)));
    this.qA.setSize(Math.max(2, Math.floor(rtW * 0.25)), Math.max(2, Math.floor(rtH * 0.25)));
    this.qB.setSize(Math.max(2, Math.floor(rtW * 0.25)), Math.max(2, Math.floor(rtH * 0.25)));
  }

  render(scene, camera) {
    if (!this.enabled) {
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = this.exposure;
      this.renderer.render(scene, camera);
      return;
    }
    const r = this.renderer;
    r.toneMapping = THREE.NoToneMapping;
    r.setRenderTarget(this.sceneRT);
    r.clear();
    r.render(scene, camera);

    this.fsMesh.material = this.brightMat;
    this.brightMat.uniforms.tDiffuse.value = this.sceneRT.texture;
    r.setRenderTarget(this.halfA);
    r.render(this.fsScene, this.fsCam);

    const blurPass = (src, dst, dx, dy) => {
      this.fsMesh.material = this.blurMat;
      this.blurMat.uniforms.tDiffuse.value = src.texture;
      this.blurMat.uniforms.uDirection.value.set(dx, dy);
      r.setRenderTarget(dst);
      r.render(this.fsScene, this.fsCam);
    };
    const hw = this.halfA.width, hh = this.halfA.height;
    blurPass(this.halfA, this.halfB, 1.4 / hw, 0);
    blurPass(this.halfB, this.halfA, 0, 1.4 / hh);
    blurPass(this.halfA, this.qB, 2.2 / this.qA.width, 0);
    blurPass(this.qB, this.qA, 0, 2.2 / this.qA.height);
    blurPass(this.qA, this.qB, 3.0 / this.qA.width, 0);
    blurPass(this.qB, this.qA, 0, 3.0 / this.qA.height);

    this.fsMesh.material = this.compositeMat;
    this.compositeMat.uniforms.uBloomStrength.value = this.bloomStrength;
    this.compositeMat.uniforms.uExposure.value = this.exposure;
    r.setRenderTarget(null);
    r.render(this.fsScene, this.fsCam);
  }
}

// ---------------------------------------------------------------------------
// 3. SpaceX Raptor Method-of-Characteristics Volumetric Plume Instance (v18!)
//    Instantiated TWICE (Port Z=-0.72 & Starboard Z=+0.72, uniform scale 1.24!)
// ---------------------------------------------------------------------------
const PLUME_NOISE_GLSL = `
  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float vnoise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x), mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x), mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }
  float fbm3(vec3 p) {
    float v = 0.0, amp = 0.54;
    for (int i = 0; i < 4; i++) {
      v += amp * vnoise(p);
      p = p * 2.06 + vec3(13.7, 7.3, 5.1);
      amp *= 0.48;
    }
    return v;
  }
  float ign(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }
`;

class RaptorPlumeInstance {
  constructor(parent, mountPos, scale = 1.24, phaseOffset = 0.0) {
    this.group = new THREE.Group();
    this.group.position.copy(mountPos);
    this.group.scale.setScalar(scale);
    parent.add(this.group);
    this.phaseOffset = phaseOffset;

    this.uniforms = {
      uTime: { value: 0 },
      uRpm: { value: 0.22 },
      uAb: { value: 0.0 },
      uFade: { value: 1.0 },
      uExitRadius: { value: 0.26 },
      uCamLocal: { value: new THREE.Vector3() },
    };

    const boxW = 4.65;
    const boxR = 0.46;
    const boxGeo = new THREE.BoxGeometry(boxW, boxR * 2, boxR * 2);
    boxGeo.translate(boxW * 0.5, 0.0, 0.0);

    const volMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      vertexShader: `
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uRpm;
        uniform float uAb;
        uniform float uFade;
        uniform float uExitRadius;
        uniform vec3 uCamLocal;
        varying vec3 vLocalPos;
        ${PLUME_NOISE_GLSL}

        void main() {
          vec3 bMin = vec3(0.0, -0.46, -0.46);
          vec3 bMax = vec3(4.65, 0.46, 0.46);
          vec3 ro = uCamLocal;
          vec3 rd = normalize(vLocalPos - uCamLocal);
          vec3 invRd = 1.0 / (rd + sign(rd) * 1e-6 + vec3(1e-7));
          vec3 t0s = (bMin - ro) * invRd;
          vec3 t1s = (bMax - ro) * invRd;
          vec3 tS = min(t0s, t1s);
          vec3 tB = max(t0s, t1s);
          float tEnter = max(0.0, max(tS.x, max(tS.y, tS.z)));
          float tExit = min(tB.x, min(tB.y, tB.z));
          if (tExit <= tEnter + 1e-4) discard;

          float abPow = pow(uAb, 0.65);
          float dryActive = smoothstep(0.14, 0.45, uRpm);
          float plumeLen = mix(0.85, 4.50, pow(uAb, 0.62));
          float speed = 28.0 + uRpm * 34.0 + uAb * 26.0;
          float cellLen = 0.64 + 0.14 * uAb;

          const int STEPS = 60;
          float dt = (tExit - tEnter) / float(STEPS);
          float t = tEnter + dt * ign(gl_FragCoord.xy + fract(uTime * 19.7) * 128.0);

          vec3 accum = vec3(0.0);
          float trans = 1.0;

          for (int i = 0; i < STEPS; i++) {
            vec3 p = ro + rd * t;
            t += dt;
            if (p.x < 0.0 || p.x > plumeLen) continue;
            float u = p.x / plumeLen;
            float r = length(p.yz);
            if (r > 0.45) continue;

            float turbGrow = smoothstep(0.14, 0.78, u);
            float nStreak = fbm3(vec3(p.x * 0.55 - uTime * speed * 0.82, p.y * 14.5, p.z * 14.5));
            float nBillow = fbm3(vec3(p.x * 2.2 - uTime * speed * 1.15, p.y * 16.0 + nStreak * 1.7, p.z * 16.0 - nStreak * 1.7));
            float nFine   = fbm3(vec3(p.x * 1.1 - uTime * speed * 1.40, p.y * 28.0 - nBillow * 1.3, p.z * 28.0 + nBillow * 1.3));
            float streakMod = 0.64 + 0.72 * (nStreak * 0.65 + nFine * 0.35);

            float cellCoord = (p.x * (1.0 + 0.24 * u)) / cellLen + 0.012 * sin(uTime * 64.0 + p.x * 3.5) * u;
            float cellIdx = floor(cellCoord);
            float cPhase = fract(cellCoord + (nStreak - 0.5) * 0.16 * turbGrow + (nBillow - 0.5) * 0.10 * turbGrow);

            float cellCoherence = exp(-cellIdx * 0.32) * (1.0 - smoothstep(0.45, 0.84, u));
            float waist = 1.0 - 0.065 * cellCoherence * sin(cPhase * 3.14159265) * abPow;
            float envShape = mix(0.86, 1.14, smoothstep(0.0, 0.64, u)) * (1.0 - 0.60 * pow(smoothstep(0.64, 1.0, u), 1.30));
            float rJet = max(0.035, uExitRadius * envShape * waist);

            float rEff = max(0.0, r - ((nBillow - 0.48) * 0.46 + (nFine - 0.5) * 0.18) * turbGrow * rJet);
            float rNorm = rEff / rJet;
            if (rNorm > 1.26) continue;

            float entryRamp = smoothstep(0.0, 0.035, p.x);
            float envMask = 1.0 - smoothstep(0.85, 1.15, rNorm);
            float tailFade = pow(1.0 - smoothstep(0.46, 1.0, u), 1.15);

            float jetProfile = pow(1.0 - smoothstep(0.0, 1.04, rNorm), 0.58);
            float exitBlast = exp(-u * 5.2) * pow(1.0 - smoothstep(0.0, 0.96, rNorm), 0.55) * 3.4;
            float axialCore = exp(-pow(rNorm / (0.46 + 0.16 * turbGrow), 2.0)) * (1.0 - 0.35 * turbGrow);
            float coreDens = abPow * (jetProfile * 1.95 + axialCore * 1.65 + exitBlast) * streakMod * entryRamp * tailFade * envMask;

            float shearWall = exp(-pow((rNorm - 0.87) / (0.10 + 0.14 * turbGrow), 2.0));
            float shearDens = abPow * shearWall * (1.55 - 0.65 * turbGrow) * streakMod * entryRamp * tailFade * envMask;

            float shockDecay = exp(-cellIdx * 0.34) * (1.0 - smoothstep(0.48, 0.84, u));
            float stageGate = smoothstep(cellIdx * 0.08, cellIdx * 0.08 + 0.14, uAb);
            float axDist = cPhase < 0.42 ? (0.42 - cPhase) / 0.42 : (cPhase - 0.42) / 0.58;
            float dDia = rNorm * 1.05 + axDist * 0.96;

            float diamondFill = pow(1.0 - smoothstep(0.0, 1.04, dDia), 1.35);
            float diamondNose = pow(1.0 - smoothstep(0.0, 0.56, dDia), 1.8) * (0.85 + 0.30 * nStreak);
            float machFacet = exp(-pow((dDia - 0.82) / (0.12 + 0.10 * turbGrow), 2.0)) * (1.0 - smoothstep(0.84, 1.04, rNorm));
            float crossWave = exp(-pow(abs(rNorm - axDist * 0.92) / (0.11 + 0.10 * turbGrow), 2.0)) * (1.0 - smoothstep(0.86, 1.05, rNorm));

            float gasTex = mix(0.80 + 0.42 * nStreak, 0.50 + 0.95 * nStreak * (0.55 + 0.45 * nFine), turbGrow);
            float flicker = 0.94 + 0.06 * sin(uTime * 52.0 + cellIdx * 2.7);
            float shockFillDens  = abPow * diamondFill * 3.8 * shockDecay * stageGate * entryRamp * gasTex * flicker;
            float shockNoseDens  = abPow * diamondNose * 4.6 * shockDecay * stageGate * entryRamp * gasTex * flicker;
            float shockFacetDens = abPow * (machFacet * 2.2 + crossWave * 1.35) * shockDecay * stageGate * entryRamp * streakMod;

            float mixAx = smoothstep(0.32, 0.76, u) * (1.0 - smoothstep(0.86, 1.0, u));
            float innerEngulf = smoothstep(0.56, 0.88, u);
            float mixRadMask = mix(smoothstep(0.58, 0.94, rNorm), 1.0 - smoothstep(0.0, 1.08, rNorm) * 0.16, innerEngulf) * envMask;
            float flameFilaments = smoothstep(0.28, 0.84, nStreak * 0.52 + nBillow * 0.28 + nFine * 0.20);
            float flamePeaks = pow(smoothstep(0.32, 0.86, nBillow * 0.54 + nFine * 0.46), 1.15);
            float airMixDens = abPow * mixAx * mixRadMask * (flameFilaments * 1.65 + flamePeaks * 2.85);

            float dryDens = dryActive * (1.0 - smoothstep(0.0, 0.25, uAb)) * 0.45 * (shearWall * 0.7 + jetProfile * 0.5) * exp(-p.x * 2.4);

            vec3 coreCol   = mix(vec3(0.95, 1.65, 3.85), vec3(0.22, 0.56, 2.85), smoothstep(0.02, 0.34, u));
            vec3 shearCol  = mix(vec3(0.68, 0.28, 2.25), vec3(1.38, 0.44, 1.55), smoothstep(0.18, 0.68, u));
            vec3 facetCol  = mix(vec3(1.05, 1.65, 3.65), vec3(2.15, 1.45, 2.65), smoothstep(0.15, 0.72, u));
            vec3 fillCol   = mix(vec3(2.35, 2.30, 3.45), vec3(2.95, 1.65, 1.45), smoothstep(0.10, 0.68, u));
            vec3 noseCol   = mix(vec3(4.6, 5.2, 7.2), vec3(4.4, 3.0, 2.4), smoothstep(0.18, 0.70, u));
            vec3 airMixCol = mix(vec3(3.15, 1.15, 0.26), vec3(1.85, 0.40, 0.10), smoothstep(0.38, 0.96, rNorm));
            vec3 dryCol    = vec3(0.32, 0.58, 1.75);

            vec3 emit = (
              dryCol * dryDens + coreCol * coreDens + shearCol * shearDens +
              facetCol * shockFacetDens + fillCol * shockFillDens + noseCol * shockNoseDens + airMixCol * airMixDens
            ) * uFade;

            float sigma = (coreDens * 0.16 + shearDens * 0.12 + shockFillDens * 0.14 + shockNoseDens * 0.14 + airMixDens * 0.22);
            accum += trans * emit * dt;
            trans *= exp(-sigma * dt * 0.34);
            if (trans < 0.06) break;
          }
          gl_FragColor = vec4(accum, clamp(1.0 - trans, 0.0, 1.0));
        }
      `,
    });

    this.volMesh = new THREE.Mesh(boxGeo, volMat);
    this.volMesh.frustumCulled = false;
    this.volMesh.raycast = () => {};
    this.group.add(this.volMesh);
  }

  update(elapsed, rpmNorm, abNorm, nozzleMorph, explodeFactor, viewMode, camera, baseWorldPos) {
    const fade = (1.0 - THREE.MathUtils.smoothstep(explodeFactor, 0.04, 0.30)) * (viewMode === 'pbr' ? 1.0 : 0.0);
    this.group.visible = fade > 0.005 && rpmNorm > 0.04;
    if (!this.group.visible) return;

    this.group.position.copy(baseWorldPos);
    this.group.updateMatrixWorld(true);
    this.uniforms.uTime.value = elapsed + this.phaseOffset;
    this.uniforms.uRpm.value = rpmNorm;
    this.uniforms.uAb.value = abNorm;
    this.uniforms.uFade.value = fade;
    this.uniforms.uExitRadius.value = THREE.MathUtils.lerp(0.285, 0.232, nozzleMorph);
    this.uniforms.uCamLocal.value.copy(camera.position);
    this.volMesh.worldToLocal(this.uniforms.uCamLocal.value);
  }
}

// ---------------------------------------------------------------------------
// 4. Main Interactive Showcase Controller
// ---------------------------------------------------------------------------
class StealthFighterShowcase {
  constructor() {
    this.canvas = document.getElementById('viewport');
    this.loadingOverlay = document.getElementById('loading-overlay');
    this.loadingBar = document.getElementById('loading-bar');
    this.loadingStatus = document.getElementById('loading-status');

    this.ready = false;
    this.targetRpm = 22;
    this.currentRpm = 22;
    this.targetExplode = 0;
    this.currentExplode = 0;
    // Start in Engine Macro Close-Up with gullwing bays OPEN so user inspects BOTH detailed TF-X350 engines FIRST!
    this.baysOpen = true;
    this.currentBayLift = 1.0;
    this.gearDown = true;
    this.viewMode = 'pbr';
    this.tourTimer = null;

    this.parts = [];
    this.allMeshes = [];
    this.sectionColorMats = new Map();
    this.afterburnerMats = new Set();
    this.gearParts = [];
    this.bayDoorParts = [];
    this.contactShadowGroup = null;

    this.camAnim = null;
    this.cinema = {
      active: false,
      paused: false,
      time: 0.0,
      igniterFired: false,
      boomFired: false,
      baySealFired: false,
      flameOutFired: false,
    };
    this.audio = new TwinJetAudioEngine();
    this._cinemaPos = new THREE.Vector3();
    this._cinemaTgt = new THREE.Vector3();
    this._camRight = new THREE.Vector3();
    this._clock = new THREE.Clock();
    this._raycaster = new THREE.Raycaster();
    this._pointer = new THREE.Vector2();
    this._downPos = { x: 0, y: 0 };

    this.initScene();
    this.bindUI();
    this.exposeDebug();
    this.loadAssets();
    this.animate();
  }

  initScene() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.bloomPipeline = new StudioBloomPipeline(this.renderer, w, h);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d0f13);
    this.scene.fog = new THREE.FogExp2(0x0d0f13, 0.010);

    this.envRT = createHangarStudioEnv(this.renderer);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 1.24;

    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.08, 160);
    this.camera.position.set(...CAM_PRESETS.engine_macro.pos);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.target.set(...CAM_PRESETS.engine_macro.tgt);
    this.controls.minDistance = 0.75;
    this.controls.maxDistance = 42.0;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.update();

    // V09b concept_06-caliber dark aerospace studio lighting (crisp specular rolloff + sculpted lower-chine bounce, ZERO blowout!)
    this.scene.add(new THREE.HemisphereLight(0xb8cce4, 0x262d38, 0.28));

    this.keyLight = new THREE.DirectionalLight(0xfcfdff, 1.48);
    this.keyLight.position.set(-4.0, 12.5, 9.5);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.radius = 3.5;
    this.keyLight.shadow.camera.near = 1.0;
    this.keyLight.shadow.camera.far = 36.0;
    this.keyLight.shadow.camera.left = -12;
    this.keyLight.shadow.camera.right = 12;
    this.keyLight.shadow.camera.top = 12;
    this.keyLight.shadow.camera.bottom = -12;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.target.position.set(7.8, 1.5, 0.0);
    this.scene.add(this.keyLight, this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0xc8deff, 1.65);
    this.rimLight.position.set(19.0, 8.5, -10.0);
    this.rimLight.target.position.set(9.5, 1.6, 0.0);
    this.scene.add(this.rimLight, this.rimLight.target);

    // Sculptural studio floor bounce fill (keeps downward-canted port vertical tail & lower nose chine rich gunmetal!)
    this.floorBounce = new THREE.DirectionalLight(0x88a2c4, 0.46);
    this.floorBounce.position.set(8.5, -3.5, 14.5);
    this.floorBounce.target.position.set(9.0, 2.2, 0.0);
    this.scene.add(this.floorBounce, this.floorBounce.target);

    // Crisp overhead CNC-inspection studio key on open twin TF-X350 engines (ZERO white hose clipping!)
    this.baySpot = new THREE.SpotLight(0xf4f8ff, 0.0, 16.0, Math.PI * 0.36, 0.72, 1.3);
    this.baySpot.position.set(14.2, 7.6, 2.6);
    this.baySpot.target.position.set(13.6, 1.6, 0.0);
    this.scene.add(this.baySpot, this.baySpot.target);

    // Upward grazing CNC-bay fill light illuminating the open bay doors' milled titanium waffle underside!
    this.bayDoorFill = new THREE.SpotLight(0xd8e6ff, 0.0, 14.0, Math.PI * 0.44, 0.80, 1.3);
    this.bayDoorFill.position.set(17.8, 2.0, 2.4);
    this.bayDoorFill.target.position.set(12.8, 3.2, 0.0);
    this.scene.add(this.bayDoorFill, this.bayDoorFill.target);

    // Twin Aft Blue-Violet Plasma Spill SpotLights (mounted at Z = ±0.78!)
    this.plumeLightL = new THREE.SpotLight(0x6e98ff, 0.0, 18.0, Math.PI * 0.48, 0.88, 1.4);
    this.plumeLightL.position.set(15.85, 1.62, -0.78);
    this.plumeLightL.target.position.set(20.5, 0.0, -0.78);
    this.scene.add(this.plumeLightL, this.plumeLightL.target);

    this.plumeLightR = new THREE.SpotLight(0x6e98ff, 0.0, 18.0, Math.PI * 0.48, 0.88, 1.4);
    this.plumeLightR.position.set(15.85, 1.62, 0.78);
    this.plumeLightR.target.position.set(20.5, 0.0, 0.78);
    this.scene.add(this.plumeLightR, this.plumeLightR.target);

    // Realistic Lockheed Aerospace Hangar Concrete Slab Floor at Y = 0.00 (matches T_Hangar_Floor_* concrete slab seams!)
    const texLoader = new THREE.TextureLoader();
    const flAlb = texLoader.load('./textures/T_Hangar_Floor_Albedo.webp');
    flAlb.colorSpace = THREE.SRGBColorSpace;
    flAlb.wrapS = flAlb.wrapT = THREE.RepeatWrapping;
    flAlb.repeat.set(8, 8);
    flAlb.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const flOrm = texLoader.load('./textures/T_Hangar_Floor_ORM.webp');
    flOrm.wrapS = flOrm.wrapT = THREE.RepeatWrapping;
    flOrm.repeat.set(8, 8);
    const flNrm = texLoader.load('./textures/T_Hangar_Floor_Normal.webp');
    flNrm.wrapS = flNrm.wrapT = THREE.RepeatWrapping;
    flNrm.repeat.set(8, 8);

    const aCanvas = document.createElement('canvas');
    aCanvas.width = 256; aCanvas.height = 256;
    const actx = aCanvas.getContext('2d');
    const ag = actx.createRadialGradient(128, 128, 30, 128, 128, 124);
    ag.addColorStop(0.0, '#ffffff');
    ag.addColorStop(0.50, '#eaeaea');
    ag.addColorStop(0.78, '#4a4a4a');
    ag.addColorStop(1.0, '#000000');
    actx.fillStyle = ag;
    actx.fillRect(0, 0, 256, 256);
    const aTex = new THREE.CanvasTexture(aCanvas);

    this.floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(56, 56),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff, map: flAlb, roughnessMap: flOrm, normalMap: flNrm, normalScale: new THREE.Vector2(0.55, 0.55),
        alphaMap: aTex, transparent: true,
        roughness: 1.0, metalness: 0.0, specularIntensity: 0.28, envMapIntensity: 0.36,
      })
    );
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.position.set(8.2, 0.0, 0.0);
    this.floorMesh.receiveShadow = true;
    this.scene.add(this.floorMesh);

    // Tight dark ground-contact AO blobs directly beneath all 3 rubber treads (gives photographic weight on concrete!)
    const csCanv = document.createElement('canvas');
    csCanv.width = 128; csCanv.height = 128;
    const csCtx = csCanv.getContext('2d');
    const csg = csCtx.createRadialGradient(64, 64, 8, 64, 64, 58);
    csg.addColorStop(0.0, 'rgba(0,0,0,0.95)');
    csg.addColorStop(0.48, 'rgba(0,0,0,0.58)');
    csg.addColorStop(1.0, 'rgba(0,0,0,0.0)');
    csCtx.fillStyle = csg;
    csCtx.fillRect(0, 0, 128, 128);
    const csTex = new THREE.CanvasTexture(csCanv);
    const csMat = new THREE.MeshBasicMaterial({ map: csTex, transparent: true, depthWrite: false });
    this.contactShadowGroup = new THREE.Group();
    for (const [cx, cz, sx, sz] of [[4.21, 0.0, 0.95, 0.72], [9.95, -1.54, 1.35, 1.05], [9.95, 1.54, 1.35, 1.05]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), csMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(cx, 0.005, cz);
      m.raycast = () => {};
      this.contactShadowGroup.add(m);
    }
    this.scene.add(this.contactShadowGroup);

    this.aircraftRoot = new THREE.Group();
    this.scene.add(this.aircraftRoot);

    // TWIN synchronized SpaceX Raptor volumetric plumes mounted cleanly at Z = ±0.78!
    this.plumeBaseL = new THREE.Vector3(12.55 + 2.38 * 1.24, 1.62, -0.78);
    this.plumeBaseR = new THREE.Vector3(12.55 + 2.38 * 1.24, 1.62, 0.78);
    this.plumeL = new RaptorPlumeInstance(this.aircraftRoot, this.plumeBaseL, 1.24, 0.0);
    this.plumeR = new RaptorPlumeInstance(this.aircraftRoot, this.plumeBaseR, 1.24, 1.73);

    this.bpHullMat = new THREE.MeshStandardMaterial({
      color: 0x0a2240, emissive: 0x0a294d, emissiveIntensity: 0.45,
      roughness: 0.6, metalness: 0.2, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide,
    });
    this.bpEdgeMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75 });
  }

  async loadAssets() {
    try {
      this.setLoad(12, 'Loading XF-35T airframe specification...');
      const specResp = await fetch(SPEC_URL);
      this.spec = await specResp.json();
      for (const sec of this.spec.sections) {
        const [r, g, b] = sec.color_code;
        this.sectionColorMats.set(sec.id, new THREE.MeshStandardMaterial({
          color: new THREE.Color(r, g, b), roughness: 0.42, metalness: 0.18,
        }));
      }

      this.setLoad(25, 'Loading the aircraft (airframe + 2× TF-X350 engines)...');
      const loader = new GLTFLoader();
      const draco = new DRACOLoader();
      draco.setDecoderPath('../../draco/');
      loader.setDRACOLoader(draco);
      const gltf = await new Promise((resolve, reject) => {
        loader.load(
          GLB_URL,
          resolve,
          (xhr) => {
            if (xhr.total > 0) this.setLoad(25 + Math.round((xhr.loaded / xhr.total) * 65), `Streaming GLB (${Math.round((xhr.loaded / xhr.total) * 100)}%)...`);
          },
          reject
        );
      });

      this.setLoad(94, 'Calibrating Have Glass V RAM shaders, canopy glass & twin Raptor plumes...');
      this.setupModel(gltf.scene);
      this.setLoad(100, 'Ready');
      this.ready = true;
      setTimeout(() => this.loadingOverlay.classList.add('hidden'), 140);
    } catch (err) {
      console.error('Failed to load XF-35T showcase:', err);
      this.setLoad(100, `Error: ${err.message}`);
    }
  }

  setLoad(pct, msg) {
    if (this.loadingBar) this.loadingBar.style.width = `${pct}%`;
    if (this.loadingStatus) this.loadingStatus.textContent = msg;
  }

  upgradeMat(srcMat) {
    if (!srcMat || !srcMat.isMeshStandardMaterial) return srcMat;
    const name = srcMat.name || '';
    const phys = new THREE.MeshPhysicalMaterial({
      name,
      color: srcMat.color ? srcMat.color.clone() : new THREE.Color(0xffffff),
      map: srcMat.map || null,
      roughness: srcMat.roughness,
      roughnessMap: srcMat.roughnessMap || null,
      metalness: srcMat.metalness,
      metalnessMap: srcMat.metalnessMap || null,
      normalMap: srcMat.normalMap || null,
      normalScale: srcMat.normalScale ? srcMat.normalScale.clone() : new THREE.Vector2(1, 1),
      emissive: srcMat.emissive ? srcMat.emissive.clone() : new THREE.Color(0x000000),
      emissiveIntensity: srcMat.emissiveIntensity ?? 1.0,
      vertexColors: Boolean(srcMat.vertexColors),
      side: srcMat.side,
      anisotropy: 0.0,
    });

    for (const tex of [phys.map, phys.roughnessMap, phys.metalnessMap, phys.normalMap]) {
      if (tex) tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    }

    if (name.includes('HaveGlassV')) {
      // V11 Photographic Weathered Two-Tone Have Glass V (satin metallic-flake composite matching fighter_hero_ref, ZERO plastic/chrome blowout!)
      phys.color.setRGB(0.84, 0.87, 0.92);
      phys.envMapIntensity = 0.92;
      phys.clearcoat = 0.06;
      phys.clearcoatRoughness = 0.38;
      phys.normalScale.set(0.74, 0.74);
    } else if (name.includes('Canopy_Gold_ITO')) {
      // Smoked neutral champagne-bronze thin-film ITO stealth canopy (matches fighter_hero_ref.jpg, ZERO yellow plastic candy!)
      phys.color.setHex(0x2e2519);
      phys.metalness = 0.08;
      phys.roughness = 0.03;
      phys.transparent = true;
      phys.opacity = 0.28;
      phys.clearcoat = 0.72;
      phys.clearcoatRoughness = 0.06;
      phys.ior = 1.52;
      phys.specularColor = new THREE.Color(0xdec08a);
      phys.specularIntensity = 0.90;
      phys.envMapIntensity = 1.25;
      phys.depthWrite = false;
      phys.vertexColors = false;
      phys.side = THREE.FrontSide;
    } else if (name.includes('HUD_Glass')) {
      phys.color.setHex(0x34d399);
      phys.emissive.setHex(0x10b981);
      phys.emissiveIntensity = 0.65;
      phys.transparent = true;
      phys.opacity = 0.34;
      phys.vertexColors = false;
      phys.depthWrite = false;
    } else if (name.includes('Cockpit_MFD_Glow')) {
      phys.emissiveIntensity = 0.65;
      phys.vertexColors = false;
    } else if (name.includes('Slime_Formation')) {
      phys.color.setHex(0x5a7f42);
      phys.emissive.setHex(0x7be058);
      phys.emissiveIntensity = 0.82;
      phys.vertexColors = false;
    } else if (name.includes('Nav_Red')) {
      phys.emissive.setHex(0xff2211);
      phys.emissiveIntensity = 5.5;
      phys.vertexColors = false;
    } else if (name.includes('Nav_Green')) {
      phys.emissive.setHex(0x14ff5a);
      phys.emissiveIntensity = 5.5;
      phys.vertexColors = false;
    } else if (name.includes('Taxi_LED') || name.includes('Ejection_Yellow') || name.includes('Gear_Chrome') || name.includes('Gold_MDC')) {
      phys.vertexColors = false;
      if (name.includes('Gold_MDC')) {
        phys.color.setHex(0xc29842);
        phys.metalness = 0.90;
        phys.roughness = 0.24;
      }
    } else if (name.includes('EOTS_Sapphire')) {
      // Deep smoked obsidian sapphire EOTS optical turret (matches fighter_hero_ref, ZERO bright yellow block!)
      phys.color.setHex(0x14171c);
      phys.metalness = 0.24;
      phys.roughness = 0.025;
      phys.clearcoat = 1.0;
      phys.clearcoatRoughness = 0.02;
      phys.specularColor = new THREE.Color(0xdcb870);
      phys.vertexColors = false;
      phys.envMapIntensity = 1.35;
    } else if (name.includes('Bay_Thermal_Blanket')) {
      // Diamond-quilted metallic gold Kapton foil texture inside twin engine bay!
      phys.color.setRGB(1.06, 1.00, 0.90);
      phys.envMapIntensity = 1.45;
      phys.normalScale.set(1.25, 1.25);
    } else if (name.includes('Gunmetal_Vent')) {
      phys.color.setRGB(0.020, 0.023, 0.028);
      phys.metalness = 0.22;
      phys.roughness = 0.80;
      phys.envMapIntensity = 0.30;
    } else if (name.includes('Warning_Red')) {
      phys.color.setRGB(0.46, 0.045, 0.040);
      phys.metalness = 0.06;
      phys.roughness = 0.42;
    } else if (name.includes('Engine_Bay_Titanium')) {
      // V10 Ultra-fine CNC-milled billet aerospace titanium (ZERO concrete clouds, sleek milled sheen!)
      phys.color.setRGB(0.86, 0.89, 0.94);
      phys.envMapIntensity = 1.34;
      phys.normalScale.set(0.56, 0.56);
    } else if (name.includes('Aft_Titanium_Shroud')) {
      // V10 Hairline circumferential lathe-turned dark Inconel/titanium shroud, stinger & keel spine!
      phys.color.setRGB(0.92, 0.95, 0.99);
      phys.envMapIntensity = 1.44;
      phys.normalScale.set(0.62, 0.62);
    } else if (name.includes('Canopy_Frame') || name.includes('Wheel_Hub_Alloy')) {
      phys.color.setRGB(0.90, 0.93, 0.97);
      phys.envMapIntensity = 1.36;
      phys.normalScale.set(0.52, 0.52);
    } else if (name.includes('RAM_Dark_Gunmetal')) {
      // Weathered dark stealth charcoal matching V11 Have Glass V belly & gear doors!
      phys.color.setRGB(0.055, 0.060, 0.068);
      phys.metalness = 0.34;
      phys.roughness = 0.48;
      phys.envMapIntensity = 0.88;
    } else if (name.includes('Titanium_Brushed')) {
      // V10 concept_06-grade raw CNC satin silver-titanium (crisp unclipped highlights!)
      phys.color.setRGB(1.06, 1.09, 1.13);
      phys.roughness = Math.min(phys.roughness, 0.84);
      phys.envMapIntensity = 1.42;
      phys.normalScale.set(0.30, 0.30);
      this.injectAerospacePatinaShader(phys);
    } else if (name.includes('Titanium_Gunmetal')) {
      // Forged aerospace dark slate-titanium compressor/fan casing (rich concept_06 dark steel vs bright flange contrast!)
      phys.color.setRGB(1.08, 1.12, 1.17);
      phys.envMapIntensity = 1.52;
      phys.normalScale.set(0.28, 0.28);
      this.injectAerospacePatinaShader(phys);
    } else if (name.includes('Inconel_Dark')) {
      // Precision heat-cycled pewter-nickel Inconel 718 combustor superalloy!
      phys.color.setRGB(1.06, 1.06, 1.10);
      phys.envMapIntensity = 1.50;
      phys.normalScale.set(0.28, 0.28);
      this.injectAerospacePatinaShader(phys);
    } else if (name.includes('Steel_Flange') || name.includes('Titanium_Blade')) {
      // Razor-crisp gleaming machined stainless clamp bands, flanges, bolts & fan blades (tight dark/bright specular bands!)
      phys.color.setRGB(0.84, 0.87, 0.92);
      phys.roughness = Math.min(phys.roughness, 0.74);
      phys.envMapIntensity = 1.48;
      phys.normalScale.set(0.24, 0.24);
      this.injectAerospacePatinaShader(phys);
    } else if (name.includes('Titanium_HeatTint')) {
      // Operational heat-tempered satin titanium/Inconel exhaust vectoring feathers!
      phys.color.setRGB(1.16, 1.16, 1.20);
      phys.envMapIntensity = 1.50;
      phys.normalScale.set(0.32, 0.32);
      this.injectAerospacePatinaShader(phys);
    } else if (name.includes('Cast_Aluminum')) {
      phys.color.setRGB(1.02, 1.04, 1.08);
      phys.roughness = 0.84;
      phys.envMapIntensity = 1.38;
      phys.normalScale.set(0.22, 0.22);
      this.injectAerospacePatinaShader(phys);
    } else if (name.includes('Stainless_Braided') || name.includes('Braided_Steel')) {
      // Crisp braided metallic stainless wire weave (grounded steel contrast, ZERO chalky white hoses!)
      phys.color.setRGB(0.64, 0.67, 0.72);
      phys.roughness = Math.min(phys.roughness, 0.76);
      phys.envMapIntensity = 1.40;
      phys.normalScale.set(0.46, 0.46);
    } else if (name.includes('Carbon_Nozzle')) {
      // Deep charred matte CMC ceramic inner divergent flaps
      phys.roughness = Math.max(phys.roughness, 0.74);
      phys.normalScale.set(0.36, 0.36);
      phys.envMapIntensity = 0.18;
    } else if (name.includes('Afterburner_Liner')) {
      phys.color.setRGB(0.08, 0.08, 0.09);
      phys.roughness = 0.72;
      phys.metalness = 0.35;
      phys.emissive.setHex(0xff7722);
      phys.emissiveIntensity = 1.0;
      this.injectAfterburnerThroatShader(phys);
      this.afterburnerMats.add(phys);
    } else {
      phys.envMapIntensity = 1.25;
    }
    return phys;
  }

  injectAfterburnerThroatShader(mat) {
    if (mat.userData._abThroatInjected) return;
    mat.userData._abThroatInjected = true;
    if (!this._abThroatUniform) this._abThroatUniform = { value: 0.0 };
    const uAbPow = this._abThroatUniform;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uAbThroat = uAbPow;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vThroatPos;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvThroatPos = transformed / 1.24;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uAbThroat;
           varying vec3 vThroatPos;`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           // Procedural fighter afterburner throat: concentric white-hot annular flameholder rings + 48 corrugated acoustic liner flutes + dark carbon lip!
           float rT = length(vThroatPos.yz);
           float angT = atan(vThroatPos.z, vThroatPos.y);
           float flutes = 0.62 + 0.38 * sin(angT * 48.0);
           float axRibs = 0.78 + 0.22 * sin(vThroatPos.x * 58.0);
           // Deep throat core brightens inward (near flameholder x=1.98..2.18) and cools into charred dark ceramic right at aft lip (x > 2.28)!
           float axialHeat = (1.0 - smoothstep(2.14, 2.38, vThroatPos.x)) * smoothstep(1.60, 1.90, vThroatPos.x);
           // Two razor-crisp glowing concentric annular flameholder rings (matching Cycles VFX_Flameholder!)
           float ring1 = exp(-pow((rT - 0.145) / 0.015, 2.0)) * smoothstep(1.92, 2.08, vThroatPos.x);
           float ring2 = exp(-pow((rT - 0.215) / 0.014, 2.0)) * smoothstep(1.92, 2.08, vThroatPos.x);
           float rings = (ring1 * 1.45 + ring2 * 1.25);
           // Corrugated incandescent liner wall glow + subtle dark center turbine boss shadow
           float wallGlow = smoothstep(0.11, 0.26, rT) * flutes * axRibs * (0.28 + 0.72 * axialHeat);
           vec3 linerCol = mix(vec3(0.95, 0.22, 0.03), vec3(1.55, 0.68, 0.16), axialHeat * flutes);
           vec3 ringCol  = vec3(3.2, 2.1, 0.85);
           totalEmissiveRadiance = (linerCol * wallGlow * 1.35 + ringCol * rings * 1.15) * uAbThroat;
          `
        );
    };
    mat.customProgramCacheKey = () => 'xf35t-ab-throat-v10';
    mat.needsUpdate = true;
  }

  injectAerospacePatinaShader(mat) {
    if (mat.userData._patinaInjected) return;
    mat.userData._patinaInjected = true;
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAeroLocalPos;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAeroLocalPos = transformed / 1.24;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vAeroLocalPos;
           float aeroHash(vec3 p) {
             p = fract(p * 0.1031);
             p += dot(p, p.yzx + 33.33);
             return fract((p.x + p.y) * p.z);
           }
           float aeroNoise(vec3 p) {
             vec3 i = floor(p), f = fract(p);
             f = f * f * (3.0 - 2.0 * f);
             return mix(
               mix(mix(aeroHash(i), aeroHash(i + vec3(1,0,0)), f.x),
                   mix(aeroHash(i + vec3(0,1,0)), aeroHash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(aeroHash(i + vec3(0,0,1)), aeroHash(i + vec3(1,0,1)), f.x),
                   mix(aeroHash(i + vec3(0,1,1)), aeroHash(i + vec3(1,1,1)), f.x), f.y),
               f.z
             );
           }
           float aeroPatina2(vec3 p) {
             return 0.66 * aeroNoise(p) + 0.34 * aeroNoise(p * 2.35 + vec3(7.1, 3.7, 5.3));
           }`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float aeroN = aeroPatina2(vAeroLocalPos * vec3(5.0, 9.0, 9.0));
           float fx = abs(fract((vAeroLocalPos.x - 0.02) / 0.44 + 0.5) - 0.5) * 0.44;
           float flangeSeam = (1.0 - smoothstep(0.006, 0.032, fx)) * smoothstep(0.32, 0.48, vAeroLocalPos.x);
           float hotZone = smoothstep(1.32, 1.88, vAeroLocalPos.x) * (1.0 - smoothstep(1.92, 2.30, vAeroLocalPos.x));
           float aftSoot = smoothstep(2.05, 2.52, vAeroLocalPos.x) * (0.60 + 0.40 * aeroN);
           diffuseColor.rgb *= mix(0.985, 1.015, aeroN);
           diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.86, 0.88, 0.91), flangeSeam * 0.16);
           diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.04, 1.00, 0.95), hotZone * 0.28);
           diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.76, 0.75, 0.76), aftSoot * 0.26);
          `
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           roughnessFactor = clamp(
             roughnessFactor + (aeroN - 0.5) * 0.045 + flangeSeam * 0.04 + aftSoot * 0.08,
             0.14,
             0.90
           );
          `
        );
    };
    mat.customProgramCacheKey = () => 'xf35t-aero-patina-v9';
    mat.needsUpdate = true;
  }

  setupModel(root) {
    this.aircraftRoot.add(root);
    const matCache = new Map();
    const getUpgraded = (m) => {
      if (!m) return m;
      if (!matCache.has(m)) matCache.set(m, this.upgradeMat(m));
      return matCache.get(m);
    };

    const descMap = new Map();
    for (const sec of this.spec.sections) {
      for (const p of sec.parts) descMap.set(p.name, p.desc || '');
    }

    // Group ALL multi-material primitives under their direct top-level GLB node (exact 67 parts: 15 airframe + 52 twin engines!)
    const topNodes = new Map();
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      let holder = obj;
      while (holder.parent && holder.parent !== root) {
        holder = holder.parent;
      }
      if (!topNodes.has(holder)) topNodes.set(holder, []);
      topNodes.get(holder).push(obj);
    });

    let totalTris = 0;
    for (const [node, meshes] of topNodes.entries()) {
      const name = node.name.replace(/\.\d+$/, '');
      const ud = node.userData || {};
      const secId = ud.section_id || (name.startsWith('ENG_') ? 'F50' : 'F10');
      const rawExp = ud.explode_vec || [0, 0, 0];
      // Convert Blender explode_vec (X,Y,Z) -> Three.js (X,Z,-Y)
      const explodeVec = new THREE.Vector3(rawExp[0], rawExp[2], -rawExp[1]);
      const bayHingeRad = typeof ud.bay_hinge_rad === 'number' ? ud.bay_hinge_rad : 0.0;
      const bayHingePitchRad = typeof ud.bay_hinge_pitch_rad === 'number' ? ud.bay_hinge_pitch_rad : 0.0;

      const isN1 = N1_TAGS.some((t) => name.includes(t));
      const isN2 = N2_TAGS.some((t) => name.includes(t));
      const isMorph = MORPH_TAGS.some((t) => name.includes(t));

      const rec = {
        name,
        sectionId: secId,
        desc: descMap.get(name) || (name.startsWith('ENG_L_') ? 'Starboard (+Y) TF-X350 flight turbofan subsystem' : name.startsWith('ENG_R_') ? 'Port (-Y) TF-X350 flight turbofan subsystem' : 'XF-35T stealth airframe assembly'),
        node,
        basePos: node.position.clone(),
        baseRotX: node.rotation.x,
        baseRotZ: node.rotation.z,
        explodeVec,
        bayHingeRad,
        bayHingePitchRad,
        meshes,
        isN1,
        isN2,
        isMorph,
      };

      for (const m of meshes) {
        m.castShadow = !name.includes('Canopy');
        m.receiveShadow = true;
        m.userData.partRecord = rec;
        if (Array.isArray(m.material)) {
          m.material = m.material.map(getUpgraded);
          m.userData.origMaterials = [...m.material];
        } else {
          m.material = getUpgraded(m.material);
          m.userData.origMaterial = m.material;
        }
        const idx = m.geometry.index;
        totalTris += idx ? idx.count / 3 : m.geometry.attributes.position.count / 3;
        this.allMeshes.push(m);
      }

      if (name === 'SM_F15_Dorsal_Door_L' || name === 'SM_F15_Dorsal_Door_R') this.bayDoorParts.push(rec);
      if (name === 'SM_F60_Nose_Landing_Gear' || name === 'SM_F62_Main_Landing_Gear') this.gearParts.push(rec);
      this.parts.push(rec);
    }

    this.totalTris = Math.round(totalTris);
    const geomEl = document.getElementById('tele-geom');
    if (geomEl) geomEl.textContent = `${this.parts.length} PARTS · ${this.totalTris.toLocaleString()} TRIS`;
  }

  setViewMode(mode) {
    this.viewMode = mode;
    document.querySelectorAll('#view-mode-group .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
    this.floorMesh.visible = mode === 'pbr';

    for (const part of this.parts) {
      for (const m of part.meshes) {
        if (mode === 'pbr') {
          m.material = m.userData.origMaterials || m.userData.origMaterial;
          if (m.userData.bpLines) m.userData.bpLines.visible = false;
        } else if (mode === 'blueprint') {
          m.material = this.bpHullMat;
          if (!m.userData.bpLines && !part.name.startsWith('ENG_')) {
            const eg = new THREE.EdgesGeometry(m.geometry, 26);
            const ls = new THREE.LineSegments(eg, this.bpEdgeMat);
            ls.raycast = () => {};
            m.add(ls);
            m.userData.bpLines = ls;
          }
          if (m.userData.bpLines) m.userData.bpLines.visible = true;
        } else {
          m.material = this.sectionColorMats.get(part.sectionId) || this.sectionColorMats.get('F10');
          if (m.userData.bpLines) m.userData.bpLines.visible = false;
        }
      }
    }
  }

  animateCamTo(presetName, durationMs = 420) {
    const p = CAM_PRESETS[presetName];
    if (!p) return;
    document.querySelectorAll('#cam-presets .mini-btn').forEach((b) => b.classList.toggle('active', b.dataset.cam === presetName));
    this.controls.enableDamping = false;
    this.camAnim = {
      startMs: performance.now(),
      dur: durationMs,
      sPos: this.camera.position.clone(),
      ePos: new THREE.Vector3(...p.pos),
      sTgt: this.controls.target.clone(),
      eTgt: new THREE.Vector3(...p.tgt),
    };
  }

  bindUI() {
    window.addEventListener('resize', () => {
      const w = window.innerWidth, h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.bloomPipeline.resize(w, h);
    });

    document.getElementById('view-mode-group').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-mode]');
      if (btn) this.setViewMode(btn.dataset.mode);
    });

    const rpmSlider = document.getElementById('rpm-slider');
    const setRpm = (val) => {
      this.targetRpm = THREE.MathUtils.clamp(Number(val), 0, 100);
      rpmSlider.value = String(this.targetRpm);
      document.getElementById('rpm-readout').textContent = `${Math.round(this.targetRpm)}%`;
    };
    rpmSlider.addEventListener('input', (e) => setRpm(e.target.value));
    document.querySelectorAll('.preset-row .mini-btn').forEach((b) => b.addEventListener('click', () => setRpm(b.dataset.rpm)));

    const expSlider = document.getElementById('explode-slider');
    const expBtn = document.getElementById('btn-explode');
    const setExp = (val) => {
      this.targetExplode = THREE.MathUtils.clamp(Number(val), 0, 100) / 100;
      expSlider.value = String(Math.round(this.targetExplode * 100));
      document.getElementById('explode-readout').textContent = `${Math.round(this.targetExplode * 100)}%`;
      expBtn.classList.toggle('active', this.targetExplode > 0.05);
    };
    expSlider.addEventListener('input', (e) => setExp(e.target.value));
    expBtn.addEventListener('click', () => setExp(this.targetExplode > 0.2 ? 0 : 100));

    const bayBtn = document.getElementById('btn-open-bays');
    const setBaysUI = (open) => {
      this.baysOpen = Boolean(open);
      bayBtn.classList.toggle('active', this.baysOpen);
      bayBtn.textContent = this.baysOpen ? 'Close Engine Bays' : 'Open Engine Bays';
    };
    bayBtn.addEventListener('click', () => setBaysUI(!this.baysOpen));

    const gearBtn = document.getElementById('btn-gear');
    gearBtn.addEventListener('click', () => {
      this.gearDown = !this.gearDown;
      gearBtn.classList.toggle('active', this.gearDown);
      gearBtn.textContent = this.gearDown ? 'Gear Down' : 'Gear Up (Flight)';
      for (const gp of this.gearParts) gp.node.visible = this.gearDown;
    });

    const cancelTour = () => {
      if (this.tourTimer) {
        clearTimeout(this.tourTimer);
        this.tourTimer = null;
      }
      this.stopCinema();
    };

    // Audio toggle pill
    const audioBtn = document.getElementById('btn-audio-toggle');
    if (audioBtn) {
      audioBtn.addEventListener('click', () => {
        const next = !this.audio.enabled;
        this.audio.setEnabled(next);
        if (next) this.audio.unlock();
        audioBtn.classList.toggle('active', next);
        audioBtn.textContent = next ? '🔊 Sound on' : '🔇 Muted';
      });
    }

    // Unlock audio cleanly on throttle interaction so manual throttle sweeps also play live twin-jet roar!
    rpmSlider.addEventListener('pointerdown', () => this.audio.unlock());
    document.querySelectorAll('.preset-row .mini-btn').forEach((b) => b.addEventListener('click', () => this.audio.unlock()));

    // 1-Click 20s 5-Act Cinema Director Animation (Engine Macro -> Igniter & AB Boom -> 210° Orbit -> Bay Seal -> Full Fighter Reveal!)
    const tourBtn = document.getElementById('btn-cinematic-tour');
    if (tourBtn) {
      tourBtn.addEventListener('click', () => {
        if (this.cinema.active && !this.cinema.paused) {
          this.stopCinema();
          return;
        }
        this.startCinema(setExp, setRpm, setBaysUI);
      });
    }

    const pauseBtn = document.getElementById('btn-cinema-pause');
    if (pauseBtn) {
      pauseBtn.addEventListener('click', () => {
        if (!this.cinema.active) return;
        this.cinema.paused = !this.cinema.paused;
        pauseBtn.textContent = this.cinema.paused ? '▶ Resume' : '⏸ Pause';
      });
    }
    const replayBtn = document.getElementById('btn-cinema-replay');
    if (replayBtn) {
      replayBtn.addEventListener('click', () => this.startCinema(setExp, setRpm, setBaysUI));
    }
    const exitBtn = document.getElementById('btn-cinema-exit');
    if (exitBtn) {
      exitBtn.addEventListener('click', () => this.stopCinema());
    }
    const trackEl = document.getElementById('cinema-track');
    if (trackEl) {
      trackEl.addEventListener('click', (e) => {
        if (!this.cinema.active) return;
        const rect = trackEl.getBoundingClientRect();
        const frac = THREE.MathUtils.clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
        this.seekCinema(frac * CINEMA_DURATION);
      });
    }

    // Hand back orbit controls seamlessly whenever user grabs viewport during cinema playback
    this.canvas.addEventListener('pointerdown', () => {
      if (this.cinema.active) this.stopCinema();
    });

    this._uiHelpers = { setExp, setRpm, setBaysUI };

    document.getElementById('btn-reset').addEventListener('click', () => {
      cancelTour();
      setExp(0);
      setRpm(22);
      setBaysUI(true);
      this.camera.fov = 40;
      this.camera.updateProjectionMatrix();
      this.animateCamTo('engine_macro', 380);
    });

    document.getElementById('cam-presets').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-cam]');
      if (!btn) return;
      cancelTour();
      const c = btn.dataset.cam;
      const spec = CAM_PRESETS[c];
      if (spec && typeof spec.openBays === 'boolean') setBaysUI(spec.openBays);
      if (spec && spec.abMin && this.targetRpm < 75) setRpm(spec.abMin);
      else if (c === 'engine_macro' || c === 'front_3q' || c === 'cockpit' || c === 'gear_macro') {
        if (this.targetRpm > 45) setRpm(22);
      }
      this.animateCamTo(c, 520);
    });

    this.canvas.addEventListener('wheel', (e) => {
      if (e.shiftKey) {
        e.preventDefault();
        setRpm(this.targetRpm + (e.deltaY < 0 ? 4 : -4));
      }
    }, { passive: false });

    this.canvas.addEventListener('pointerdown', (e) => { this._downPos = { x: e.clientX, y: e.clientY }; });
    this.canvas.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - this._downPos.x, e.clientY - this._downPos.y) > 5 || !this.ready) return;
      const rect = this.canvas.getBoundingClientRect();
      this._pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      this._raycaster.setFromCamera(this._pointer, this.camera);
      const hits = this._raycaster.intersectObjects(this.allMeshes.filter((m) => m.visible), false);
      const insp = document.getElementById('part-inspector');
      if (hits.length > 0 && hits[0].object.userData.partRecord) {
        const rec = hits[0].object.userData.partRecord;
        document.getElementById('insp-sec').textContent = rec.sectionId;
        document.getElementById('insp-name').textContent = rec.name;
        document.getElementById('insp-desc').textContent = rec.desc;
        insp.classList.remove('hidden');
      } else {
        insp.classList.add('hidden');
      }
    });
    document.getElementById('insp-close').addEventListener('click', () => {
      document.getElementById('part-inspector').classList.add('hidden');
    });
  }

  startCinema(setExp, setRpm, setBaysUI) {
    this.camAnim = null;
    if (setExp) setExp(0);
    this.targetExplode = 0;
    this.currentExplode = 0;
    if (!this.gearDown) {
      this.gearDown = true;
      for (const gp of this.gearParts) gp.node.visible = true;
    }
    if (this.viewMode !== 'pbr') this.setViewMode('pbr');
    if (setBaysUI) setBaysUI(true);
    if (setRpm) setRpm(20);
    this.currentRpm = 20;
    this.currentBayLift = 1.0;

    this.cinema = {
      active: true,
      paused: false,
      time: 0.0,
      igniterFired: false,
      boomFired: false,
      baySealFired: false,
      flameOutFired: false,
    };
    this.audio.lastAbState = false;
    this.audio.unlock();

    document.body.classList.add('cinema-active');
    const hud = document.getElementById('cinema-hud');
    if (hud) hud.classList.remove('hidden');
    const btn = document.getElementById('btn-cinematic-tour');
    if (btn) btn.textContent = '⏹ Stop the tour';
    const pauseBtn = document.getElementById('btn-cinema-pause');
    if (pauseBtn) pauseBtn.textContent = '⏸ Pause';
    this.applyCinemaFrame(0.0, false);
  }

  stopCinema() {
    if (!this.cinema.active) return;
    this.cinema.active = false;
    this.cinema.paused = false;
    document.body.classList.remove('cinema-active');
    const hud = document.getElementById('cinema-hud');
    if (hud) hud.classList.add('hidden');
    const btn = document.getElementById('btn-cinematic-tour');
    if (btn) btn.textContent = '▶ Cinematic tour (with sound)';
    this.controls.enableDamping = true;
  }

  seekCinema(tSec) {
    const t = THREE.MathUtils.clamp(tSec, 0, CINEMA_DURATION);
    this.cinema.time = t;
    this.cinema.igniterFired = t > 5.05;
    this.cinema.boomFired = t > 5.48;
    this.cinema.baySealFired = t > 13.0;
    this.cinema.flameOutFired = t > 16.8;
    this.applyCinemaFrame(t, false);
  }

  applyCinemaFrame(t, allowTriggers = true) {
    evalCatmullRomVec3(CINEMA_KEYS, 'pos', t, this._cinemaPos);
    evalCatmullRomVec3(CINEMA_KEYS, 'tgt', t, this._cinemaTgt);

    // Subtle filmic micro-camera vibration during afterburner ignition light-off boom (t = 5.45 .. 6.85s)!
    if (t >= 5.45 && t <= 7.0) {
      const env = Math.exp(-(t - 5.45) * 2.4) * 0.042;
      this._cinemaPos.x += Math.sin(t * 78.0) * env;
      this._cinemaPos.y += Math.cos(t * 94.0) * env * 1.15;
      this._cinemaPos.z += Math.sin(t * 63.0 + 1.2) * env;
    }

    const fov = evalCinemaScalar(CINEMA_KEYS, 'fov', t);
    const rpm = evalCinemaScalar(CINEMA_KEYS, 'rpm', t);
    const bayLift = evalCinemaScalar(CINEMA_KEYS, 'bays', t);

    this.camera.position.copy(this._cinemaPos);
    this.controls.target.copy(this._cinemaTgt);
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    this.controls.update();

    this.targetRpm = rpm;
    this.currentRpm = rpm;
    this.baysOpen = bayLift > 0.5;
    this.currentBayLift = bayLift;
    this.targetExplode = 0;
    this.currentExplode = 0;

    // Sync HUD controls & Cinema Director timeline bar
    const rpmSlider = document.getElementById('rpm-slider');
    if (rpmSlider) rpmSlider.value = String(Math.round(rpm));
    const rpmRead = document.getElementById('rpm-readout');
    if (rpmRead) rpmRead.textContent = `${Math.round(rpm)}%`;
    const fillEl = document.getElementById('cinema-fill');
    if (fillEl) fillEl.style.width = `${(t / CINEMA_DURATION) * 100}%`;
    const timeEl = document.getElementById('cinema-time');
    if (timeEl) timeEl.textContent = `${t.toFixed(1)}s / ${CINEMA_DURATION.toFixed(1)}s`;
    const act = CINEMA_ACTS.find((a) => t >= a.t0 && t < a.t1) || CINEMA_ACTS[CINEMA_ACTS.length - 1];
    const badgeEl = document.getElementById('cinema-act-badge');
    const capEl = document.getElementById('cinema-caption');
    if (badgeEl) badgeEl.textContent = act.badge;
    if (capEl) capEl.textContent = act.title;

    if (allowTriggers) {
      if (!this.cinema.igniterFired && t >= 5.05) {
        this.cinema.igniterFired = true;
        this.audio.triggerIgniterTicks();
      }
      if (!this.cinema.boomFired && t >= 5.46) {
        this.cinema.boomFired = true;
        this.audio.triggerAfterburnerBoom();
        this.audio.lastAbState = true;
      }
      if (!this.cinema.baySealFired && t >= 13.0) {
        this.cinema.baySealFired = true;
        this.audio.triggerBaySealSound();
      }
      if (!this.cinema.flameOutFired && t >= 16.8) {
        this.cinema.flameOutFired = true;
        this.audio.triggerFlameOutPop();
        this.audio.lastAbState = false;
      }
    }
  }

  animate = () => {
    requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, this._clock.getDelta());
    const elapsed = this._clock.elapsedTime;

    if (this.cinema.active) {
      if (!this.cinema.paused) {
        this.cinema.time += dt;
        if (this.cinema.time >= CINEMA_DURATION) {
          this.applyCinemaFrame(CINEMA_DURATION, true);
          this.stopCinema();
          if (this._uiHelpers) {
            this._uiHelpers.setBaysUI(false);
            this._uiHelpers.setRpm(22);
          }
        } else {
          this.applyCinemaFrame(this.cinema.time, true);
        }
      }
    } else if (this.camAnim) {
      const u = Math.min(1, (performance.now() - this.camAnim.startMs) / this.camAnim.dur);
      const ease = 1 - Math.pow(1 - u, 3);
      this.camera.position.lerpVectors(this.camAnim.sPos, this.camAnim.ePos, ease);
      this.controls.target.lerpVectors(this.camAnim.sTgt, this.camAnim.eTgt, ease);
      this.controls.update();
      if (u >= 1) {
        this.camera.position.copy(this.camAnim.ePos);
        this.controls.target.copy(this.camAnim.eTgt);
        this.controls.update();
        this.controls.enableDamping = true;
        this.camAnim = null;
      }
    } else {
      this.controls.update();
    }

    if (!this.cinema.active) {
      this.currentRpm += (this.targetRpm - this.currentRpm) * (1 - Math.exp(-8.0 * dt));
      this.currentExplode += (this.targetExplode - this.currentExplode) * (1 - Math.exp(-7.0 * dt));
      this.currentBayLift += ((this.baysOpen ? 1.0 : 0.0) - this.currentBayLift) * (1 - Math.exp(-7.5 * dt));
    }

    const rpmNorm = this.currentRpm / 100;
    const abActive = this.currentRpm > 45;
    const abNorm = abActive ? (this.currentRpm - 45) / 55 : 0;
    const pulse = abActive ? 1 + 0.12 * Math.sin(elapsed * 31.0) + 0.06 * Math.cos(elapsed * 49.0) : 1.0;

    // Update live 3D spatial twin-jet procedural audio (active during cinema playback OR when unmuted after user unlock)
    this._camRight.setFromMatrixColumn(this.camera.matrixWorld, 0).normalize();
    this.audio.update(rpmNorm, abNorm, this.camera.position, this._camRight, this.ready && !this.cinema.paused);

    // Subtle lift when Gear Up (Flight mode) + tight ground-contact tire AO shadows
    const targetAirY = this.gearDown ? 0.0 : 0.95 + 0.06 * Math.sin(elapsed * 1.6);
    this.aircraftRoot.position.y += (targetAirY - this.aircraftRoot.position.y) * (1 - Math.exp(-5.0 * dt));
    if (this.contactShadowGroup) {
      this.contactShadowGroup.visible = this.viewMode === 'pbr' && this.gearDown && this.aircraftRoot.position.y < 0.06;
    }

    // Twin Raptor blue-violet plasma floor spill lights + overhead maintenance bay spotlight
    const spill = this.viewMode === 'pbr' ? Math.pow(abNorm, 1.05) * 42.0 * pulse * (1 - THREE.MathUtils.smoothstep(this.currentExplode, 0.05, 0.35)) : 0.0;
    this.plumeLightL.intensity = spill;
    this.plumeLightR.intensity = spill;
    // Dynamically gate HDR bloom strictly to active afterburner plasma (0.0 at IDLE/DRY -> ZERO canopy halo arcs!)
    this.bloomPipeline.bloomStrength = this.viewMode === 'pbr' ? THREE.MathUtils.smoothstep(abNorm, 0.0, 0.25) * 0.30 : 0.0;
    this.baySpot.intensity = this.viewMode === 'pbr' ? Math.max(this.currentBayLift, this.currentExplode) * 1.85 : 0.0;
    this.bayDoorFill.intensity = this.viewMode === 'pbr' ? this.currentBayLift * (1.0 - this.currentExplode) * 2.4 : 0.0;

    if (this._abThroatUniform) {
      this._abThroatUniform.value = (0.08 + rpmNorm * 0.26 + Math.pow(abNorm, 1.05) * 1.25) * pulse;
    }
    for (const m of this.afterburnerMats) {
      m.emissiveIntensity = 1.0;
    }

    // Update TWIN SpaceX Raptor volumetric plumes
    this.plumeL.update(elapsed, rpmNorm, abNorm, rpmNorm, this.currentExplode, this.viewMode, this.camera, this.plumeBaseL);
    this.plumeR.update(elapsed, rpmNorm, abNorm, rpmNorm, this.currentExplode, this.viewMode, this.camera, this.plumeBaseR);

    if (this.ready) {
      const n1Omega = rpmNorm * 18.0;
      const n2Omega = n1Omega * 1.45;
      for (const part of this.parts) {
        part.node.position.copy(part.basePos).addScaledVector(part.explodeVec, this.currentExplode);
        if (part.bayHingePitchRad !== 0.0) {
          // Forward-hinged clamshell bay doors swing UP & FORWARD cleanly clear of BOTH vertical tails!
          part.node.rotation.z = part.baseRotZ + part.bayHingePitchRad * this.currentBayLift * (1.0 - this.currentExplode);
        } else if (part.bayHingeRad !== 0.0) {
          part.node.rotation.x = part.baseRotX + part.bayHingeRad * this.currentBayLift * (1.0 - this.currentExplode);
        }
        if (part.isN1) part.node.rotation.x = (part.node.rotation.x + n1Omega * dt) % (Math.PI * 2);
        else if (part.isN2) part.node.rotation.x = (part.node.rotation.x + n2Omega * dt) % (Math.PI * 2);
        if (part.isMorph) {
          for (const m of part.meshes) {
            if (m.morphTargetInfluences && m.morphTargetInfluences.length > 0) {
              const idx = m.morphTargetDictionary?.Converged ?? 0;
              m.morphTargetInfluences[idx] = rpmNorm;
            }
          }
        }
      }

      // Update live telemetry HUD
      const rpmVal = Math.round(rpmNorm * 15550);
      document.getElementById('tele-n2').textContent = `2 × ${this.currentRpm.toFixed(1)}% · ${rpmVal.toLocaleString()} RPM`;
      document.getElementById('tele-nozzle').textContent = `${Math.round(rpmNorm * 100)}% CONVERGED · SYNC`;
      const egt = Math.round(410 + rpmNorm * 580 + abNorm * 980);
      const stPill = document.getElementById('status-pill');
      const abBadge = document.getElementById('ab-badge');
      if (abActive) {
        const stg = abNorm > 0.85 ? 'MAX AB (TWIN RAPTOR)' : `AB STG ${Math.min(4, Math.ceil(abNorm * 4))}`;
        document.getElementById('tele-ab').textContent = `${stg} · ${egt} °C`;
        stPill.textContent = stg;
        stPill.classList.add('ab-active');
        abBadge.textContent = stg;
        abBadge.classList.add('afterburner');
      } else {
        const dryLbl = this.currentRpm > 35 ? 'MIL POWER · DRY' : 'IDLE · DRY';
        document.getElementById('tele-ab').textContent = `DRY · ${egt} °C`;
        stPill.textContent = dryLbl;
        stPill.classList.remove('ab-active');
        abBadge.textContent = dryLbl;
        abBadge.classList.remove('afterburner');
      }
    }

    this.bloomPipeline.render(this.scene, this.camera);
  };

  exposeDebug() {
    const self = this;
    window.__FIGHTER_DEBUG__ = {
      get ready() { return self.ready; },
      get partCount() { return self.parts.length; },
      get totalTris() { return self.totalTris; },
      get rpm() { return Number(self.currentRpm.toFixed(2)); },
      get explode() { return Number(self.currentExplode.toFixed(3)); },
      get baysOpen() { return self.baysOpen; },
      get bayLift() { return Number(self.currentBayLift.toFixed(3)); },
      get twinPlumesVisible() { return Boolean(self.plumeL.group.visible && self.plumeR.group.visible); },
      setCamera(pos, tgt) {
        self.camAnim = null;
        self.camera.position.set(pos[0], pos[1], pos[2]);
        self.controls.target.set(tgt[0], tgt[1], tgt[2]);
        self.controls.update();
      },
      setRpm(v) {
        const sl = document.getElementById('rpm-slider');
        sl.value = String(v);
        sl.dispatchEvent(new Event('input', { bubbles: true }));
      },
      setBaysOpen(flag) {
        self.baysOpen = Boolean(flag);
        self.currentBayLift = self.baysOpen ? 1.0 : 0.0;
      },
      setExplode(v) {
        const sl = document.getElementById('explode-slider');
        sl.value = String(Math.round(v * 100));
        sl.dispatchEvent(new Event('input', { bubbles: true }));
      },
      setViewMode(m) { self.setViewMode(m); },
      startCinema() {
        self.startCinema(self._uiHelpers?.setExp, self._uiHelpers?.setRpm, self._uiHelpers?.setBaysUI);
      },
      seekCinema(t) {
        if (!self.cinema.active) self.startCinema(self._uiHelpers?.setExp, self._uiHelpers?.setRpm, self._uiHelpers?.setBaysUI);
        self.cinema.paused = true;
        self.seekCinema(t);
      },
      stopCinema() { self.stopCinema(); },
      get cinemaActive() { return self.cinema.active; },
      get cinemaTime() { return Number(self.cinema.time.toFixed(2)); },
    };
  }
}

new StealthFighterShowcase();
