// Shared helpers + the lighting model used by every material in the garden.
import * as THREE from 'three';
export const rngOf = s => { let a = s >>> 0; const f = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.r = (a, b) => a + (b - a) * f(); f.g = () => (f() + f() + f() + f() - 2); f.pick = a => a[Math.floor(f() * a.length)]; return f; };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const H = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export const noise2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return (H(i, j) * (1 - f) + H(i + 1, j) * f) * (1 - g) + (H(i, j + 1) * (1 - f) + H(i + 1, j + 1) * f) * g; };
export const fbm2 = (x, y, o = 4) => { let r = 0, a = .5, s = 0; for (let k = 0; k < o; k++) { r += a * noise2(x, y); s += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 5.7; } return r / s; };

export const SUN = new THREE.Vector3(.835, .475, .28).normalize();          // south-east, 28 degrees
export const U = {                                                            // uniforms shared by reference
  uSun: { value: SUN }, uSunCol: { value: new THREE.Color(26.5, 23.2, 18.2) },
  uHt: { value: null }, uMk: { value: null }, uShM: { value: new THREE.Matrix4() }, uSh: { value: null }, uAO: { value: null },
  uAOmin: { value: new THREE.Vector3() }, uAOsize: { value: new THREE.Vector3(1, 1, 1) },
  uSHc: { value: Array.from({ length: 9 }, () => new THREE.Vector3()) },
  uTime: { value: 0 }, uClip: { value: -1e5 }, uWind: { value: 1 }, uSky: { value: null }, uFogK: { value: .42 }, uShTexel: { value: 1 / 4096 }, uTaps: { value: 8 }, uWx: { value: null }
};
export const SKY_MAX = 12, SKY_G = 2.4, SKY_U = .59716796875;

export const LIGHT = /* glsl */`
uniform vec3 uSun,uSunCol; uniform mat4 uShM; uniform highp sampler2DShadow uSh; uniform highp sampler3D uAO; uniform vec3 uAOmin,uAOsize,uSHc[9]; uniform float uTime,uClip,uFogK,uShTexel; uniform sampler2D uSky; uniform int uTaps; uniform sampler2D uWx;
#define PI 3.14159265
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float r=0.,a=.5;for(int i=0;i<4;i++){r+=a*vn(p);p=p*2.03+vec2(17.1,5.7);a*=.5;}return r/.9375;}
vec3 skyRad(vec3 d){ float el=asin(clamp(d.y,-1.,1.)); float az=atan(d.x,d.z); 
  float u=fract(${SKY_U.toFixed(6)}+(az-atan(uSun.x,uSun.z))/(2.*PI)); vec2 uv=vec2(u,clamp(el/(PI*.5),.004,.996));
  vec3 c=textureLod(uSky,uv,0.).rgb; return pow(c,vec3(${SKY_G.toFixed(2)}))*${SKY_MAX.toFixed(1)}; }
vec3 shE(vec3 n){ return max(vec3(0), uSHc[0]+uSHc[1]*n.y+uSHc[2]*n.z+uSHc[3]*n.x+uSHc[4]*n.x*n.y+uSHc[5]*n.y*n.z+uSHc[6]*(3.*n.z*n.z-1.)+uSHc[7]*n.x*n.z+uSHc[8]*(n.x*n.x-n.y*n.y)); }
float sunVis(vec3 p,float r,float bias){ vec4 s=uShM*vec4(p,1.); vec3 q=s.xyz*.5+.5; if(any(lessThan(q.xy,vec2(.002)))||any(greaterThan(q.xy,vec2(.998)))) return 1.; q.z-=bias;
  float a=ign(gl_FragCoord.xy)*6.2832; vec2 cs=vec2(cos(a),sin(a)); float v=0.;
  for(int i=0;i<uTaps;i++){ float fi=float(i); float rr=sqrt((fi+.5)/float(uTaps))*r*uShTexel; float t=fi*2.39996; vec2 o=vec2(cos(t),sin(t))*rr; o=vec2(o.x*cs.x-o.y*cs.y,o.x*cs.y+o.y*cs.x); v+=texture(uSh,vec3(q.xy+o,q.z)); }
  return v/float(uTaps); }
vec4 aoAt(vec3 p){ vec3 u=(p-uAOmin)/uAOsize; if(any(lessThan(u.xz,vec2(0)))||any(greaterThan(u.xz,vec2(1)))) return vec4(.72,.5,.5,1.); u.y=clamp(u.y,.02,.98); return texture(uAO,u); }
vec3 ambient(vec3 p,vec3 n,out float vis){ vec4 a=aoAt(p+n*.6); vis=a.r; vec3 b=vec3((a.g-.5)*2.,0.,(a.b-.5)*2.); vec3 m=normalize(n+b*1.6); 
  vec3 e=shE(m); vis=.19+.81*vis; vec3 bounce=vec3(.215,.215,.105)*(.55+vis)*2.3; return e*vis*(.62+.38*vis)*1.18+bounce*(1.-vis*.6); }
// weathering sample: x rock relief, y pits, z lichen, projected on the dominant faces
vec3 wx3(vec3 p,vec3 n,float s){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; p*=s; return texture(uWx,p.zy).xyz*w.x+texture(uWx,p.xz).xyz*w.y+texture(uWx,p.xy).xyz*w.z; }
float ggx(vec3 n,vec3 v,vec3 l,float r){ vec3 h=normalize(v+l); float a=r*r,a2=a*a,nh=max(dot(n,h),0.),d=nh*nh*(a2-1.)+1.; float k=(r+1.)*(r+1.)/8.,nl=max(dot(n,l),0.),nv=max(dot(n,v),1e-3); 
  float f=.04+.96*pow(1.-max(dot(h,v),0.),5.); return a2/(PI*d*d)*f*.25/((nl*(1.-k)+k)*(nv*(1.-k)+k))*nl; }
vec3 aerial(vec3 c,vec3 p){ vec3 d=p-cameraPosition; float l=length(d); float f=1.-exp(-pow(l*uFogK*.00055,1.1)); float s=pow(max(dot(d/l,uSun),0.),6.); return mix(c,vec3(.95,1.10,1.28)*(.92+1.5*s*vec3(1.1,1.,.85)),f); }
vec3 perturb(vec3 N,vec3 p,vec2 uv,vec3 t,float k){ vec3 q0=dFdx(p),q1=dFdy(p); vec2 s0=dFdx(uv),s1=dFdy(uv); vec3 S=normalize(q0*s1.t-q1*s0.t),T=normalize(-q0*s1.s+q1*s0.s); float s=sign(s0.x*s1.y-s1.x*s0.y); t.xy*=k; if(s==0.) return N; return normalize(S*t.x*s+T*t.y*s+N*t.z); }
// tilt a normal by a height field given in metres
vec3 bumpH(vec3 N,vec3 p,float h){ vec3 dx=dFdx(p),dy=dFdy(p); float hx=dFdx(h),hy=dFdy(h); vec3 r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1); vec3 g=sign(det)*(hx*r1+hy*r2); float l=length(g)/max(abs(det),1e-9); g*=min(1.,1.6/max(l,1e-4)); return normalize(abs(det)*N-g); }
vec3 lit(vec3 alb,vec3 n,vec3 p,float rough,float spec,float ao,float shr,float bias){ vec3 v=normalize(cameraPosition-p); float vis; vec3 E=ambient(p,n,vis)*ao; float nl=max(dot(n,uSun),0.); float sh=sunVis(p+n*(.03+.09*(1.-nl)),shr,bias);
  vec3 c=alb/PI*(uSunCol*nl*sh+E); vec3 r=reflect(-v,n); float fr=.04+.45*pow(1.-max(dot(n,v),.22),5.)*(1.-rough); c+=spec*(uSunCol*sh*ggx(n,v,uSun,rough)+shE(r)/PI*fr*vis*ao); return c; }
`;
export const lightUniforms = extra => ({ ...U, ...extra });
export function mat(vs, fs, uniforms = {}, opt = {}) {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: lightUniforms(uniforms), vertexShader: vs, fragmentShader: 'precision highp float; precision highp sampler3D; out vec4 oC;\n' + LIGHT + fs, ...opt });
}
export const CLIP = 'if(vP.y<uClip) discard;';

// ----- generic instanced scatter with per-pass culling and LOD buckets
const _s = new THREE.Sphere(), _f = new THREE.Frustum(), _m = new THREE.Matrix4();
export class Scatter {
  constructor(name) { this.name = name; this.lods = []; this.items = []; this.group = new THREE.Group(); this.maxDist = 1e9; this.shadow = true; this.reflect = true; }
  /** parts: [{geometry, material, depthMaterial}] shown up to distance `far` */
  addLod(parts, far) { this.lods.push({ parts, far }); return this; }
  add(m, tint, radius, cy = 0) { this.items.push({ m, t: tint, r: radius, c: new THREE.Vector3(0, cy, 0).applyMatrix4(m) }); return this; }
  build() {
    const n = Math.max(1, this.items.length);
    this.sets = this.lods.map(l => { const im = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16), it = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); im.setUsage(THREE.DynamicDrawUsage); it.setUsage(THREE.DynamicDrawUsage);
      const meshes = l.parts.map(p => { const g = p.geometry.clone(); g.setAttribute('iT', it); const me = new THREE.InstancedMesh(g, p.material, n); me.instanceMatrix = im; me.frustumCulled = false; me.userData.depth = p.depthMaterial || null; me.matrixAutoUpdate = false; this.group.add(me); return me; }); return { im, it, meshes, far: l.far, key: '' }; });
    return this;
  }
  prepare(cam, frustum, bias = 1, all = false) {
    const cnt = this.sets.map(() => 0), sig = this.sets.map(() => 0), p = cam.position;
    const n = this.items.length; let ord = null; if (!all && n < 500) { // near to far, so close crowns hide the ones behind them early
      ord = this.ord || (this.ord = Array.from({ length: n }, (_, i) => i)); for (const it of this.items) it.d = it.c.distanceToSquared(p); ord.sort((a, b) => this.items[a].d - this.items[b].d); }
    for (let q = 0; q < n; q++) { const i = ord ? ord[q] : q, it = this.items[i]; let k = 0;
      if (!all) { const d = (it.c.distanceTo(p) - it.r * .5) * bias; if (d > this.maxDist) continue; _s.center.copy(it.c); _s.radius = it.r; if (!frustum.intersectsSphere(_s)) continue; while (k < this.sets.length - 1 && d > this.sets[k].far) k++; }
      const s = this.sets[k], j = cnt[k]++; sig[k] = (sig[k] * 31 + i + 1) | 0; it.m.toArray(s.im.array, j * 16); it.t.toArray(s.it.array, j * 4); }
    this.sets.forEach((s, k) => { const key = cnt[k] + ':' + sig[k]; if (key !== s.key) { s.key = key; s.im.needsUpdate = s.it.needsUpdate = true; } for (const m of s.meshes) { m.count = cnt[k]; m.visible = cnt[k] > 0; } });
  }
}
export const frustumOf = cam => _f.clone().setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
export const INST = /* glsl */`in vec4 iT;`;
export function mergeGeo(list) { // position,normal,uv,(aux) with index
  let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), T = new Float32Array(nv * 2), I = new Uint32Array(ni); const hasA = list.every(g => g.attributes.aux); const A = hasA ? new Float32Array(nv * 4) : null; let v = 0, k = 0;
  for (const g of list) { const c = g.attributes.position.count; P.set(g.attributes.position.array.subarray(0, c * 3), v * 3); N.set(g.attributes.normal.array.subarray(0, c * 3), v * 3); if (g.attributes.uv) T.set(g.attributes.uv.array.subarray(0, c * 2), v * 2); if (hasA) A.set(g.attributes.aux.array.subarray(0, c * 4), v * 4); if (g.index) { for (let i = 0; i < g.index.count; i++) I[k++] = g.index.array[i] + v; } else for (let i = 0; i < c; i++) I[k++] = i + v; v += c; }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setAttribute('uv', new THREE.BufferAttribute(T, 2)); if (hasA) o.setAttribute('aux', new THREE.BufferAttribute(A, 4)); o.setIndex(new THREE.BufferAttribute(I, 1)); return o;
}
