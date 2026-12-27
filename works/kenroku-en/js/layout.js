// Plan of the garden around Kasumigaike. +x east, +z south, y=0 is the water level, metres.
import { noise2, fbm2, smooth, clamp, lerp } from './common.js';
export const SIZE = 164, RES = 1024, HALF = SIZE / 2;
export const PLACE = { lantern: [-6.0, -34.4], bridge: [-4.2, -40.6], uchihashi: [-12.0, 10.6], teahouse: [-17.9, 22.2], island: [18, 3], karasaki: [20.5, -32.0] };
// Gankobashi stepping line across the upper stream
export const GANKO = Array.from({ length: 11 }, (_, i) => { const t = i / 10; return [13.6 - 4.4 * t + (i % 2 ? .34 : -.34), -49.4 - 9.6 * t]; });
// standing points of the preset views: name, [x, z], look-at
export const VIEWS = {
  kotoji: ['Kotoji lantern', [1.2, -42.3, 1.9], [-5.6, 1.2, -28]], pond: ['Kasumigaike pond', [1.6, -40.0], [-3, .9, 0]], niji: ['Rainbow Bridge', [-1.4, -57.6], [-3.4, .8, -40]], karasaki: ['Karasaki pine', [26.6, -11.0], [19.0, 3.8, -32]],
  south: ['South shore', [2.2, 50.6, 1.75], [3.2, 1.3, 0]], tei: ['Uchihashi teahouse', [6.5, 44.6, 1.8], [-14, 1.4, 15]], path: ['Bamboo-fence path', [-14.5, -38.2, 1.62], [-34, .7, -20]], ganko: ['Flying Geese Bridge', [5.4, -61.4, 1.75], [14.5, .8, -46]], moss: ['Moss garden', [-19.5, -31.2, 1.55], [-5, .9, -34.5]]
};
// closed outlines (Catmull-Rom)
export const POND = [[-1.2,-38.6],[2.5,-37.6],[6.5,-34.8],[9.5,-30.5],[13,-26.6],[17,-25.6],[20,-27.4],[24,-27.2],[25.5,-23],[25,-17.5],[29,-13],[33.5,-6],[35,3],[34,13],[31,23],[26,32],[20,40],[13,46],[5,49.5],[-3,49],[-9,45],[-12.5,39],[-13.5,33],[-13.6,27],[-14.2,21],[-14.4,15],[-15,9.5],[-20,5],[-25.5,-1],[-28,-9],[-26.5,-17],[-22,-23],[-16.5,-26.6],[-11.8,-28.6],[-8.6,-30.2],[-7.0,-32.8],[-6.7,-35.6],[-7.2,-38.4]];
export const STREAM = [[-1.2,-37.8],[-.9,-41],[-1.6,-43.4],[-1.6,-45.2],[1.2,-47.2],[5,-48.2],[9,-49],[14,-51.4],[20,-55],[27,-60],[33,-67],[37,-76],[34,-78],[29,-70],[23,-63.6],[16,-58.8],[9,-56.4],[3,-56.2],[-3,-56.4],[-8.5,-54.6],[-10.6,-50.8],[-10,-46.6],[-7.9,-43.6],[-7.4,-41],[-7.3,-37.8]];
export const ISLAND = [[10.4,3.6],[11.4,-.4],[15,-2.6],[19.6,-3],[24,-1.6],[26.6,2.2],[26,6.4],[22.6,9.2],[17.6,9.8],[13,8.2]];
export const PATHS = [
  { w: 3.2, p: [[-1.6,-40.3],[1.5,-41.8],[6,-42.6],[13,-42.4],[21,-40.4],[29.5,-35.6],[36,-27],[39.5,-15],[41,-2],[40.6,11],[37.8,24],[32,35.6],[24,45.4],[14,52.4],[3,55.6],[-8,53.6],[-16.6,47],[-22.4,38.8],[-26.4,29],[-26.2,17],[-27,8],[-32.6,-1],[-35,-11],[-32.6,-21.6],[-26,-30],[-17.6,-36.6],[-11.4,-40.4],[-7.2,-40.7]] },
  { w: 3.0, p: [[21,-40.4],[24,-48],[25.5,-55],[31,-60],[42,-60],[54,-58]] },
  { w: 2.6, p: [[-11.4,-40.4],[-15.5,-47],[-15.6,-55],[-9,-61.4],[2,-62],[13,-62.8],[19,-67],[21,-76]] },
  { w: 2.8, p: [[40.6,11],[49,14],[58,12],[70,14]] },
  { w: 2.8, p: [[3,55.6],[4,63],[-2,72]] }, { w: 2.4, p: [[-35,-11],[-44,-14],[-54,-24],[-60,-38]] },
  { w: 4.2, p: [[12,-42.4],[13,-50],[9,-52]] , skip: true },
  { w: 5.4, p: [[24,45.4],[28,42]] }
];
const cr = (P, closed, step) => { const o = [], n = P.length, g = i => closed ? P[(i + n) % n] : P[clamp(i, 0, n - 1)]; for (let i = 0; i < (closed ? n : n - 1); i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), k = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; o.push([0, 1].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } } if (!closed) o.push(P[n - 1]); return o; };
export const curve = cr;
export const SHORE = cr(POND, true, .5), STREAMS = cr(STREAM, true, .5), ISL = cr(ISLAND, true, .5);
export const PATHC = PATHS.filter(p => !p.skip).map(p => ({ w: p.w, c: cr(p.p, false, .6) }));

const N = RES, S = N / SIZE; export const px = x => (x + HALF) * S, toW = i => (i + .5) / S - HALF;
function edt(mask) { // exact euclidean distance to nearest true cell, metres
  const INF = 1e12, f = new Float64Array(N * N); for (let i = 0; i < N * N; i++) f[i] = mask[i] ? 0 : INF; const d = new Float64Array(N), v = new Int32Array(N), z = new Float64Array(N + 1), t = new Float64Array(N);
  const pass = (get, set) => { for (let i = 0; i < N; i++) t[i] = get(i); let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < N; q++) { let s; do { const r = v[k]; s = (t[q] + q * q - t[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < N; q++) { while (z[k + 1] < q) k++; const e = q - v[k]; set(q, e * e + t[v[k]]); } };
  for (let x = 0; x < N; x++) pass(y => f[y * N + x], (y, w) => { f[y * N + x] = w; }); for (let y = 0; y < N; y++) pass(x => f[y * N + x], (x, w) => { f[y * N + x] = w; });
  const o = new Float32Array(N * N); for (let i = 0; i < N * N; i++) o[i] = Math.sqrt(f[i]) / S; return o;
}
function raster(draw) { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.fillStyle = g.strokeStyle = '#fff'; g.lineJoin = g.lineCap = 'round'; draw(g); const d = g.getImageData(0, 0, N, N).data, o = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) o[i] = d[i * 4]; return o; }
const poly = (g, P) => { g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](px(p[0]), px(p[1]))); g.closePath(); g.fill(); };
export const G = {};
export function buildGround() {
  const pondM = raster(g => { poly(g, SHORE); g.fillStyle = '#000'; poly(g, ISL); }), strM = raster(g => poly(g, STREAMS));
  const pathM = raster(g => { for (const p of PATHC) { g.lineWidth = p.w * S; g.beginPath(); p.c.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](px(q[0]), px(q[1]))); g.stroke(); } });
  const wet = new Uint8Array(N * N), dry = new Uint8Array(N * N), pw = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) { const w = pondM[i] > 127 || strM[i] > 127; wet[i] = w ? 1 : 0; dry[i] = w ? 0 : 1; pw[i] = pondM[i] > 127 ? 1 : 0; }
  const dOut = edt(wet), dIn = edt(dry), dPathIn = edt(Uint8Array.from(pathM, v => v > 127 ? 0 : 1)), dPathOut = edt(Uint8Array.from(pathM, v => v > 127 ? 1 : 0)), dPond = edt(pw);
  const h = new Float32Array(N * N), sd = new Float32Array(N * N), mask = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, X = toW(x), Z = toW(y), d = dOut[i] - dIn[i]; sd[i] = d; const pd = dPathOut[i] - dPathIn[i]; let H;
    if (d > 0) {
      const rough = fbm2(X * .11 + 3, Z * .11 + 9, 4) - .5, fine = fbm2(X * .55, Z * .55, 3) - .5;
      H = .10 + .46 * (1 - Math.exp(-d / .55)) + .38 * smooth(.5, 9, d) + rough * 1.15 * smooth(1.5, 9, d) + fine * .16 * smooth(.4, 3, d);
      const hill = (cx, cz, r, a) => a * Math.exp(-((X - cx) ** 2 + (Z - cz) ** 2) / (r * r)); H += hill(-52, 14, 19, 9.5) + hill(-60, -20, 18, 4.5) + hill(-24, 60, 15, 2.6) + hill(62, 40, 20, 3.0) + hill(56, -14, 14, 1.5) + hill(-14, -31.5, 5, .35);
      const rr = Math.hypot(X, Z), ang = Math.atan2(X, -Z); H += 2.6 * smooth(58, 80, rr) * (1 - .8 * smooth(.55, .30, Math.abs(ang - .62))); const id = Math.hypot((X - 18.4) / 7.6, (Z - 3.2) / 5.6); if (id < 1.25) H += 1.05 * (1 - smooth(0, 1.15, id));
      const pk = 1 - smooth(-.2, 2.6, pd); H = lerp(H, .56 + .38 * smooth(.5, 9, d) * .8 + rough * .7 * smooth(1.5, 9, d) + hill(-52, 14, 19, 9.5) * .8 + hill(-24, 60, 15, 2.6) * .8 + hill(-60, -20, 18, 4.5) * .9 + hill(62, 40, 20, 3) * .8, pk * .9);
    } else { const stream = 1 - smooth(0, 3.2, dPond[i]) < .5 || (Z < -40.8), dd = -d; H = stream ? -.02 - .24 * (1 - Math.exp(-dd / .7)) - .10 * fbm2(X * .5, Z * .5, 3) : -.04 - 1.35 * (1 - Math.exp(-dd / 2.6)); }
    h[i] = H;
    const e = noise2(X * 1.7, Z * 1.7) * .5 + noise2(X * 5.1, Z * 5.1) * .25; mask[i * 4] = 255 * smooth(.34, -.30, pd + (e - .36) * .8);
    // moss under trees and on banks, clipped lawn in the open east/south
    const lawn = smooth(.44, .56, fbm2(X * .035 + 2, Z * .035 + 7, 3) + .24 * smooth(22, 36, X) + .18 * smooth(40, 52, Z) - .30 * smooth(-4, -16, X) - .5 * smooth(8, 0, Math.hypot(X - 18, Z - 3) - 9) - .1); mask[i * 4 + 1] = 255 * lawn;
    mask[i * 4 + 2] = 255 * clamp(smooth(.50, .72, fbm2(X * .32 + 40, Z * .32 + 11, 4)) * .9 + smooth(.75, .1, d) * .8 * (d > 0 ? 1 : 0)); mask[i * 4 + 3] = 255 * clamp(d / 8 + .5);
  }
  Object.assign(G, { h, sd, mask, dPath: dPathOut, dPathIn, dPond }); return G;
}
const samp = (a, x, z) => { let u = clamp(px(x) - .5, 0, N - 1.001), v = clamp(px(z) - .5, 0, N - 1.001); const i = u | 0, j = v | 0; u -= i; v -= j; const k = j * N + i; return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + N] * (1 - u) + a[k + N + 1] * u) * v; };
export const heightAt = (x, z) => samp(G.h, x, z), shoreAt = (x, z) => samp(G.sd, x, z), pathAt = (x, z) => samp(G.dPath, x, z) - samp(G.dPathIn, x, z);
