// Sky, spherical-harmonic ambient, static sun shadow map, sky-visibility volume, final grade.
import * as THREE from 'three';
import { U, mat, SUN, SKY_MAX, SKY_G, SKY_U, LIGHT, lightUniforms, clamp } from './common.js';
import { heightAt } from './layout.js';
export function makeSky() {
  const g = new THREE.PlaneGeometry(2, 2); const m = mat(`out vec3 vD; void main(){ vec4 q=inverse(projectionMatrix)*vec4(position.xy,1.,1.); vD=(inverse(mat4(mat3(viewMatrix)))*vec4(q.xyz/q.w,0.)).xyz; gl_Position=vec4(position.xy,1.,1.); }`,
    `in vec3 vD; uniform float uDisc; void main(){ vec3 d=normalize(vD); vec3 c=skyRad(vec3(d.x,max(d.y,.004),d.z)); float cl=dot(c,vec3(.3,.5,.2)); c=mix(vec3(cl)*vec3(.97,1.,1.02),c,mix(.52,1.16,smoothstep(.03,.50,d.y)))*mix(1.16,.92,smoothstep(.04,.50,d.y)); float a=dot(d,uSun); c+=uSunCol*uDisc*smoothstep(.99988,.99996,a)*30.; oC=vec4(c,1.); }`, { uDisc: { value: 1 } }, { depthWrite: false, depthFunc: THREE.LessEqualDepth });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 50; return me;
}
/** irradiance SH from the sky picture, polynomial form used in shE() */
export function skySH(img) {
  const w = 128, h = 32, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data;
  const L = Array.from({ length: 9 }, () => [0, 0, 0]); const sunAz = Math.atan2(SUN.x, SUN.z); let Eup = [0, 0, 0];
  const add = (dir, rad, dw) => { const [X, Y, Z] = dir; const b = [.282095, .488603 * Y, .488603 * Z, .488603 * X, 1.092548 * X * Y, 1.092548 * Y * Z, .315392 * (3 * Z * Z - 1), 1.092548 * X * Z, .546274 * (X * X - Y * Y)]; for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) L[i][k] += rad[k] * b[i] * dw; };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const el = Math.PI / 2 * (1 - (j + .5) / h), az = ((i + .5) / w - SKY_U) * 2 * Math.PI + sunAz, q = (j * w + i) * 4, dw = Math.cos(el) * (Math.PI / 2 / h) * (2 * Math.PI / w); const r = [0, 1, 2].map(k => Math.pow(d[q + k] / 255, SKY_G) * SKY_MAX); const dir = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)]; add(dir, r, dw); for (let k = 0; k < 3; k++) Eup[k] += r[k] * dir[1] * dw; }
  const alb = [.12, .125, .06], sc = U.uSunCol.value.toArray(); // green-brown ground bounce from below
  for (let j = 0; j < 12; j++) for (let i = 0; i < 24; i++) { const el = -Math.PI / 2 * (j + .5) / 12, az = (i + .5) / 24 * 6.28319, dw = Math.cos(el) * (Math.PI / 24) * (6.28319 / 24); add([Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)], [0, 1, 2].map(k => alb[k] / Math.PI * (Eup[k] + sc[k] * SUN.y * .55)), dw); }
  const A = [3.141593, 2.094395, 2.094395, 2.094395, .785398, .785398, .785398, .785398, .785398], B = [.282095, .488603, .488603, .488603, 1.092548, 1.092548, .315392, 1.092548, .546274];
  L.forEach((v, i) => U.uSHc.value[i].set(...v.map(q => q * A[i] * B[i]))); return Eup;
}
export class SunShadow {
  constructor(size) { this.rt = new THREE.WebGLRenderTarget(size, size, { depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedIntType), colorSpace: THREE.NoColorSpace }); const d = this.rt.depthTexture; d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; U.uSh.value = d; U.uShTexel.value = 1 / size;
    this.cam = new THREE.OrthographicCamera(-71, 71, 47, -47, 5, 210); this.cam.position.set(2, 0, -4).addScaledVector(SUN, 110); this.cam.lookAt(2, 0, -4); this.cam.updateMatrixWorld(); this.cam.updateProjectionMatrix(); U.uShM.value.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse); }
  render(r, scene) { // swap every mesh to its depth-only material
    const sw = []; const plain = SunShadow.plain; scene.traverse(o => { if (o.isMesh) { sw.push([o, o.material, o.visible]); if (o.userData.noShadow) o.visible = false; else o.material = o.userData.depth || (o.isInstancedMesh ? SunShadow.inst : plain); } });
    const au = r.autoClear; r.setRenderTarget(this.rt); r.autoClear = true; r.clear(); r.render(scene, this.cam); r.setRenderTarget(null); r.autoClear = au; for (const [o, m, v] of sw) { o.material = m; o.visible = v; } }
}
const dfs = 'precision highp float; out vec4 oC; void main(){ oC=vec4(1.); }';
SunShadow.plain = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: dfs });
SunShadow.inst = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: 'void main(){ gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: dfs });

/** Sky visibility volume: foliage and buildings are splatted as density, rays are marched to the sky. */
export class SkyVolume {
  constructor(half = 76, ny = 26, y0 = -1.5) { this.nx = 2 * half; this.ny = ny; this.h = half; this.y0 = y0; this.d = new Float32Array(this.nx * this.nx * ny); }
  blob(x, y, z, rx, ry, rz, k) { const { nx, ny, h, y0, d } = this; const ex = Math.max(rx, .8), ey = Math.max(ry, .8), ez = Math.max(rz, .8), q = k * rx * ry * rz / (ex * ey * ez); for (let j = Math.max(0, Math.floor(y - ey - y0)); j <= Math.min(ny - 1, y + ey - y0); j++) for (let l = Math.max(0, Math.floor(z - ez + h)); l <= Math.min(nx - 1, z + ez + h); l++) for (let i = Math.max(0, Math.floor(x - ex + h)); i <= Math.min(nx - 1, x + ex + h); i++) { const a = (i + .5 - h - x) / ex, b = (j + .5 + y0 - y) / ey, c = (l + .5 - h - z) / ez, r = a * a + b * b + c * c; if (r < 1.2) d[i + nx * (j + ny * l)] += q * clamp(1.6 - 1.4 * r); } }
  box(x0, y0, z0, x1, y1, z1, k) { for (let y = y0; y < y1; y += .8) for (let z = z0; z < z1; z += .8) for (let x = x0; x < x1; x += .8) { const i = Math.floor(x + this.h), j = Math.floor(y - this.y0), l = Math.floor(z + this.h); if (i >= 0 && i < this.nx && l >= 0 && l < this.nx && j >= 0 && j < this.ny) this.d[i + this.nx * (j + this.ny * l)] = k; } }
  bake() {
    const { nx, ny, h, y0, d } = this, dirs = []; const n = 26; for (let i = 0; i < n; i++) { const u = (i + .5) / n, y = Math.sqrt(1 - u * .985), r = Math.sqrt(1 - y * y), a = i * 2.39996; dirs.push([r * Math.cos(a), y, r * Math.sin(a)]); }
    const H = new Float32Array(nx * nx); for (let l = 0; l < nx; l++) for (let i = 0; i < nx; i++) H[l * nx + i] = heightAt(i + .5 - h, l + .5 - h);
    const o = new Uint8Array(nx * nx * ny * 4), steps = [.7, .9, 1.1, 1.4, 1.8, 2.3, 3, 4, 5.4, 7]; let k = 0;
    for (let l = 0; l < nx; l++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, k += 4) { let s = 0, bx = 0, bz = 0; const X = i + .5, Y = Math.max(j + .5, H[l * nx + i] - y0 + .4), Z = l + .5;
      for (const q of dirs) { let t = 0, od = 0; for (const st of steps) { t += st; const x = X + q[0] * t | 0, y = Y + q[1] * t | 0, z = Z + q[2] * t | 0; if (y >= ny) break; if (x < 0 || z < 0 || x >= nx || z >= nx) { od += y < 9 ? 1.2 : 0; break; } if (y + 1 + y0 < H[z * nx + x]) { od = 9; break; } od += d[x + nx * (y + ny * z)] * st; if (od > 5) break; } const v = Math.exp(-od); s += v; bx += v * q[0]; bz += v * q[2]; }
      o[k] = 255 * s / n; const w = Math.max(s, .5); o[k + 1] = 127.5 + 127.5 * clamp(bx / w * 1.4, -1, 1); o[k + 2] = 127.5 + 127.5 * clamp(bz / w * 1.4, -1, 1); o[k + 3] = 255; }
    this.o = o; const t = new THREE.Data3DTexture(o, nx, ny, nx); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; U.uAO.value = t; U.uAOmin.value.set(-h, y0, -h); U.uAOsize.value.set(nx, ny, nx);
  }
}
SkyVolume.prototype.at = function (x, y, z) { const i = clamp(Math.floor(x + this.h), 0, this.nx - 1), j = clamp(Math.floor(y - this.y0), 0, this.ny - 1), l = clamp(Math.floor(z + this.h), 0, this.nx - 1); return this.o[(i + this.nx * (j + this.ny * l)) * 4] / 255; };
export class Post {
  constructor() {
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const vs = 'out vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }', M = (fs, u) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: u, vertexShader: vs, fragmentShader: 'precision highp float; in vec2 vU; out vec4 oC;\n' + fs });
    this.down = M('uniform sampler2D t; uniform vec2 px; uniform float th; void main(){ vec3 c=vec3(0); for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){ vec3 s=min(textureLod(t,vU+vec2(i,j)*px,0.).rgb,vec3(14.)); c+=s*(i==0?2.:1.)*(j==0?2.:1.);} c/=16.; float l=max(c.r,max(c.g,c.b)); oC=vec4(c*(th>0.?max(l-th,0.)/max(l,1e-4):1.),1.); }', { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
    this.final = M(/* glsl */`uniform sampler2D t,b0,b1,b2; uniform vec2 px; uniform float uE,uT,uSharp; 
      float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      vec3 curve(vec3 x){ x=max(x,0.); // camera-like S curve: deep toe, long shoulder
        vec3 y=x*.72; return clamp((y*(2.51*y+.03))/(y*(2.43*y+.59)+.14),0.,1.); }
      void main(){ vec3 c=textureLod(t,vU,0.).rgb; vec3 n=textureLod(t,vU+vec2(0,px.y),0.).rgb+textureLod(t,vU-vec2(0,px.y),0.).rgb+textureLod(t,vU+vec2(px.x,0),0.).rgb+textureLod(t,vU-vec2(px.x,0),0.).rgb; 
        vec3 lo=min(c,vec3(6)),ln=min(n*.25,vec3(6)); lo=log2(lo+.02); ln=log2(ln+.02); c=mix(c,max(exp2(lo+(lo-ln)*uSharp)-.02,0.),step(c.g,6.));
        c+=textureLod(b0,vU,0.).rgb*.030+textureLod(b1,vU,0.).rgb*.035+textureLod(b2,vU,0.).rgb*.040; 
        vec2 q=vU-.5; c*=1.-dot(q,q)*.38; c*=uE; 
        c=curve(c); { float l=dot(c,vec3(.25,.65,.10)),t=mix(.0050,.0036,smoothstep(.68,1.0,uE)); c=clamp(mix(c*max(l-t,0.)/max(l,1e-4),max(c-t,0.),.35)*1.072,0.,1.); } float m=dot(c,vec3(.25,.65,.10)); 
        c=mix(vec3(m),c,.98); c*=mix(vec3(1.05,1.0,.80),vec3(1.,1.,1.02),smoothstep(0.,.16,m)); // shadows stay olive, whites neutral
        c=pow(max(c,0.),vec3(1./2.2)); float g=ign(gl_FragCoord.xy+fract(uT)*vec2(71.,113.))-.5; c+=g*.016*(1.-m*.6); oC=vec4(c,1.); }`, { t: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, px: { value: new THREE.Vector2() }, uE: { value: .68 }, uT: U.uTime, uSharp: { value: .36 } });
  }
  size(w, h) { for (const r of [this.rt, ...(this.b || [])]) r && r.dispose(); const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; this.rt = new THREE.WebGLRenderTarget(w, h, { ...o, samples: this.samples ?? 4 }); this.b = [4, 12, 36].map(k => new THREE.WebGLRenderTarget(Math.max(8, w / k | 0), Math.max(8, h / k | 0), { ...o, depthBuffer: false })); this.w = w; this.h = h; }
  render(r, target = null) { const d = this.down.uniforms, f = this.final.uniforms; let src = this.rt; r.autoClear = false; this.quad.material = this.down; this.b.forEach((b, i) => { d.t.value = src.texture; d.px.value.set(1.2 / src.width * (i ? 1 : 1.2), 1.2 / src.height * (i ? 1 : 1.2)); d.th.value = i ? 0 : 1.6; r.setRenderTarget(b); r.render(this.scene, this.cam); src = b; });
    this.quad.material = this.final; f.t.value = this.rt.texture; f.b0.value = this.b[0].texture; f.b1.value = this.b[1].texture; f.b2.value = this.b[2].texture; f.px.value.set(1 / this.w, 1 / this.h); r.setRenderTarget(target); r.render(this.scene, this.cam); }
}
