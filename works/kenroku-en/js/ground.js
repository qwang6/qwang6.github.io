// Terrain (moss, lawn, gravel, bare soil) and the pond / stream surface.
import * as THREE from 'three';
import { mat, CLIP, U, clamp } from './common.js';
import { G, RES, SIZE, HALF, heightAt } from './layout.js';
export function groundTextures() {
  const ht = new THREE.DataTexture(G.h, RES, RES, THREE.RedFormat, THREE.FloatType); ht.minFilter = ht.magFilter = THREE.LinearFilter; ht.needsUpdate = true;
  const hh = new Uint16Array(G.h.length); for (let i = 0; i < hh.length; i++) hh[i] = THREE.DataUtils.toHalfFloat(G.h[i]); ht.image.data = hh; ht.type = THREE.HalfFloatType; ht.needsUpdate = true;
  const mt = new THREE.DataTexture(G.mask, RES, RES, THREE.RGBAFormat); mt.minFilter = THREE.LinearMipmapLinearFilter; mt.magFilter = THREE.LinearFilter; mt.generateMipmaps = true; mt.needsUpdate = true; return { ht, mt };
}
const K = `${HALF.toFixed(1)}`, KS = `${SIZE.toFixed(1)}`;
// unevenness in metres: footworn dips, hummocks, scanned moss / gravel / soil relief
const RELIEF = /* glsl */`uniform sampler2D tH,tMask,tHt; uniform float uDet;
float Hb(vec2 p){ return texture(tH,(p+${K})/${KS}).r; }
vec4 Mk(vec2 p){ return texture(tMask,(p+${K})/${KS}); }
float lumps(vec2 p,float path){ float a=(fbm(p*.75+4.)-.5)*.17+(fbm(p*2.3+9.)-.5)*.085, b=pow(vn(p*5.3+2.),2.)*.034; float t=(fbm(p*.55+1.)-.5)*.055+(fbm(p*2.9)-.5)*.026-.010*smoothstep(.62,.80,vn(p*3.7+8.)); return mix(a+b,t,path); }
float fineH(vec2 p,vec4 m,float lod){ float mo=textureLod(tHt,p*.42,lod).r, gr=textureLod(tHt,p*.55,lod).g, so=textureLod(tHt,p*.5,lod).b; float g=smoothstep(.40,.62,m.r); return mix(mix((mo-.5)*.050,(so-.5)*.040,smoothstep(.4,.7,m.b)*.7),(gr-.5)*.016,g); }
float keep(vec2 p){ return smoothstep(.02,.35,Hb(p)); }`;
const GROUND_FS = near => /* glsl */`in vec3 vP; in float vF; uniform sampler2D mossC,mossN,lawnC,lawnN,gravC,gravN,soilC,soilN; uniform vec3 uEye; ${RELIEF}
vec3 S(sampler2D t,vec2 u){ return pow(texture(t,u).rgb,vec3(2.2)); }
vec3 S2(sampler2D t,vec2 u,float k){ mat2 r=mat2(.8,.6,-.6,.8); return mix(S(t,u),S(t,r*u*.731+.37),k); }
void main(){ ${CLIP} vec2 p=vP.xz; ${near ? '' : 'if(uDet>.5&&max(abs(p.x-uEye.x),abs(p.y-uEye.z))<12.9) discard;'} vec4 m=Mk(p); float d=distance(cameraPosition,vP);
  float big=fbm(p*.13), mid=fbm(p*.9+7.), sm=fbm(p*4.1+3.), k=smoothstep(.40,.60,fbm(p*.31+3.));
  vec3 moss=S2(mossC,p*.42,k); vec3 mn=texture(mossN,p*.42).xyz*2.-1.; float lum=dot(moss,vec3(.3,.6,.1)); moss=mix(vec3(lum),moss,.90)*vec3(.375,.455,.27);
  moss*=mix(.42,1.22,mid)*mix(.72,1.18,sm); moss=mix(moss,moss*vec3(1.42,.98,.66),smoothstep(.46,.74,big)*.75); 
  // thin, brown and bruised places in the carpet
  float bald=smoothstep(.57,.70,fbm(p*.62+21.)*.62+sm*.42); moss=mix(moss,vec3(dot(moss,vec3(.4,.5,.1)))*vec3(1.05,.76,.48),bald*.62);
  vec3 near=S(mossC,p*1.9); moss*=mix(vec3(1),near/max(vec3(.10),pow(textureLod(mossC,p*1.9,7.).rgb,vec3(2.2))),.75*exp(-d*.10));
  vec3 lawn=S2(lawnC,p*.62,k)*vec3(1.30,1.02,.86); lawn=mix(lawn,vec3(dot(lawn,vec3(.35,.55,.1)))*vec3(1.20,.95,.54),.35+.60*smoothstep(.32,.68,mid)); lawn*=mix(.70,1.15,sm); vec3 ln=texture(lawnN,p*.62).xyz*2.-1.;
  vec3 soil=S2(soilC,p*.5,k)*vec3(.40,.335,.28)*mix(.6,1.2,sm); vec3 sn=texture(soilN,p*.5).xyz*2.-1.;
  // gravel walk: kicked-about stones, sand showing through, damp hollows, dust in the verge
  vec3 grav=S2(gravC,p*.55,k); vec3 gn=texture(gravN,p*.55).xyz*2.-1.; vec3 g2=S(gravC,p*1.37+.3); grav=mix(grav,g2*.95,smoothstep(.45,.6,vn(p*2.1))*.6); float worn=smoothstep(.46,.66,fbm(p*vec2(1.1,.9)+31.)); vec3 sand=vec3(.30,.24,.165)*(.75+.5*vn(p*60.))*(.8+.4*sm);
  grav*=vec3(.80,.725,.615)*mix(.74,1.12,mid)*mix(.82,1.12,sm); grav=mix(grav,sand,worn*.72); float damp=smoothstep(.56,.72,fbm(p*.42+50.)); grav*=mix(1.,.66,damp*.8);
  float hs=dot(moss,vec3(1.)); float so=smoothstep(.36,.58,m.b*.95+(mid-.5)*.8-hs*.25+(sm-.5)*.35);
  vec3 c=mix(moss,lawn,smoothstep(.35,.65,m.g+(mid-.5)*.6)); vec3 n=mix(mn,ln,m.g); c=mix(c,soil,so*.92*(1.-m.g*.6)); n=mix(n,sn,so);
  float gr=smoothstep(.36,.64,m.r+(hs-.35)*-.25+(mid-.5)*.38+(sm-.5)*.42); c=mix(c,grav,gr); n=mix(n,gn,gr); c=mix(c,soil*.85,smoothstep(.0,.5,gr)*smoothstep(1.,.5,gr)*.65);
  float wet=smoothstep(.20,.02,vP.y+(sm-.5)*.08); c*=mix(1.,.42,wet);
  float lit0=smoothstep(.58,.78,vn(p*14.)*.6+vn(p*37.)*.4)*(1.-gr*.85)*smoothstep(.32,.66,fbm(p*.22+19.)); c=mix(c,vec3(.19,.105,.05)*(.45+.9*h21(floor(p*37.))),lit0*.55*exp(-d*.03));
  // normal of the uneven ground itself, then the scanned detail on top
  float e=.035+d*.004; float kp=keep(p); float l0=lumps(p,gr),lx=lumps(p+vec2(e,0),gr),lz=lumps(p+vec2(0,e),gr); float e2=.18; float hx=Hb(p+vec2(e2,0))-Hb(p-vec2(e2,0)),hz=Hb(p+vec2(0,e2))-Hb(p-vec2(0,e2));
  vec3 N=normalize(vec3(-hx/(2.*e2)-(lx-l0)/e*kp,1.,-hz/(2.*e2)-(lz-l0)/e*kp)); float nk=1.7*exp(-d*.03)+.30; N=normalize(vec3(N.x+n.x*nk,N.y,N.z-n.y*nk));
  // low sun rakes over the relief: pebbles and moss cushions shade each other
  float ms=1.; if(d<20.){ float h0=fineH(p,m,0.); vec2 sd=uSun.xz/uSun.y; float oc=0.; for(int i=1;i<=4;i++){ float t=.011*float(i*i)*.5+.004*float(i); oc=max(oc,fineH(p+sd*t,m,0.)-h0-t); } ms=mix(1.,1.-smoothstep(0.,.0055,oc)*.85,exp(-d*.09)); }
  float hc=fineH(p,m,0.); float cav=clamp(.74+hc*mix(14.,28.,gr),.40,1.15)*mix(.72,1.,smoothstep(-.05,.04,l0));
  c*=mix(1.,ms,.62); oC=vec4(aerial(lit(c,N,vP,mix(.92,.5,max(wet,damp*gr*.5)),.30+wet*.8,cav,2.6,.00035),vP),1.); }`;
export const eye = { value: new THREE.Vector3() }, detail = { value: 1 };
export function makeTerrain(T, tx) {
  const n = 420, s = SIZE / n, P = new Float32Array((n + 1) ** 2 * 3), I = new Uint32Array(n * n * 6); let k = 0;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = -HALF + i * s, z = -HALF + j * s; P.set([x, heightAt(x, z), z], k * 3); k++; }
  k = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; I.set([a, c, b, b, c, d], k); k += 6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
  const uni = () => ({ tMask: { value: tx.mt }, tH: { value: tx.ht }, tHt: { value: T.height }, uEye: eye, uDet: detail, mossC: { value: T.moss_c }, mossN: { value: T.moss_n }, lawnC: { value: T.lawn_c }, lawnN: { value: T.lawn_n }, gravC: { value: T.gravel_c }, gravN: { value: T.gravel_n }, soilC: { value: T.soil_c }, soilN: { value: T.soil_n } });
  const VN = `float ign(vec2 p){return 0.;} float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);} float fbm(vec2 p){float r=0.,a=.5;for(int i=0;i<4;i++){r+=a*vn(p);p=p*2.03+vec2(17.1,5.7);a*=.5;}return r/.9375;}`;
  const far = new THREE.Mesh(g, mat(`out vec3 vP; out float vF; ${VN} ${RELIEF} void main(){ vP=position; vec4 m=Mk(vP.xz); vP.y+=lumps(vP.xz,smoothstep(.4,.6,m.r))*keep(vP.xz); vF=0.; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`, GROUND_FS(false), uni(), { side: THREE.DoubleSide })); far.frustumCulled = false;
  // walker's patch: centimetre grid that follows the camera
  const q = 300, Q = new Float32Array((q + 1) ** 2 * 3), J = new Uint32Array(q * q * 6); k = 0; const w = u => Math.sign(u) * (Math.abs(u) * .22 + Math.pow(Math.abs(u), 2) * .78) * 13.3;
  for (let j = 0; j <= q; j++) for (let i = 0; i <= q; i++) Q.set([w(i / q * 2 - 1), Math.max(Math.abs(i / q * 2 - 1), Math.abs(j / q * 2 - 1)), w(j / q * 2 - 1)], 3 * k++);
  k = 0; for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { const a = j * (q + 1) + i, b = a + 1, c = a + q + 1, d = c + 1; J.set([a, c, b, b, c, d], k); k += 6; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(Q, 3)); pg.setIndex(new THREE.BufferAttribute(J, 1));
  const patch = new THREE.Mesh(pg, mat(`out vec3 vP; out float vF; uniform vec3 uEye; ${VN} ${RELIEF} void main(){ vec2 p=position.xz+uEye.xz; float r=position.y; vec4 m=Mk(p); float f=1.-smoothstep(.80,.98,r); float sp=.02+.17*r*r; float lod=clamp(log2(sp*430.)-.5,0.,6.); vP=vec3(p.x,Hb(p)+lumps(p,smoothstep(.4,.6,m.r))*keep(p)+fineH(p,m,lod)*f*keep(p)-.012*(1.-f),p.y); vF=f; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`, GROUND_FS(true), uni())); patch.frustumCulled = false; patch.userData.noShadow = true;
  // living nap on moss and turf: tiny sprigs in tiles that wrap around the walker
  const R = 9, blades = 620, bp = new Float32Array(blades * 9), ba = new Float32Array(blades * 12); let sd = 5; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647; for (let i = 0; i < blades; i++) { const x = rnd(), z = rnd(), a = rnd() * 6.283, t = rnd(), l = rnd(); for (let v = 0; v < 3; v++) { bp.set([x, v === 2 ? 1 : 0, z], (i * 3 + v) * 3); ba.set([a, v === 2 ? 0 : v * 2 - 1, t, l], (i * 3 + v) * 4); } }
  const fg = new THREE.InstancedBufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(bp, 3)); fg.setAttribute('aux', new THREE.BufferAttribute(ba, 4)); const off = []; for (let i = -R; i < R; i++) for (let j = -R; j < R; j++) if (Math.hypot(i + .5, j + .5) < R) off.push(i, j); fg.setAttribute('off', new THREE.InstancedBufferAttribute(new Float32Array(off), 2)); fg.instanceCount = off.length / 2;
  const fuzz = new THREE.Mesh(fg, mat(`precision highp float; in vec4 aux; in vec2 off; out vec3 vP,vN,vC; uniform vec3 uEye; uniform sampler2D mossC,lawnC; uniform float uTime; ${VN} ${RELIEF} void main(){ vec2 cell=floor(uEye.xz)+off; float hh=h21(cell+.5); vec2 q=position.xz; if(hh>.5) q=q.yx; if(fract(hh*7.)>.5) q.x=1.-q.x; vec2 p=cell+q; float d=distance(p,uEye.xz); vec4 m=Mk(p); float path=smoothstep(.30,.42,m.r+(fbm(p*.9+7.)-.5)*.38+(fbm(p*4.1+3.)-.5)*.42); float bald=smoothstep(.54,.70,fbm(p*.62+21.)*.62+fbm(p*4.1+3.)*.42); float lawn=smoothstep(.35,.65,m.g); float len=mix(.010+.018*aux.w,.018+.034*aux.w,lawn)*(1.-path)*(1.-bald*.8)*keep(p)*smoothstep(${R}.,${R - 3}.,d)*step(.10,Hb(p)); float y=Hb(p)+lumps(p,0.)*keep(p)+fineH(p,m,1.)*(1.-smoothstep(9.,12.5,d)); vec2 dr=vec2(cos(aux.x),sin(aux.x)); float w=mix(.0021,.0016,lawn)*(1.+d*.22); vec2 bend=dr.yx*vec2(1.,-1.)*(.35+.7*aux.z)*len; vP=vec3(p.x,y-.003,p.y); if(position.y>.5) vP+=vec3(bend.x,len,bend.y); else vP.xz+=dr*w*aux.y*step(1e-4,len); if(len<.002) vP.y-=1.; vec3 mc=pow(textureLod(mossC,p*.42,3.).rgb,vec3(2.2))*vec3(.46,.58,.30), lc=pow(textureLod(lawnC,p*.62,4.).rgb,vec3(2.2))*vec3(1.6,1.25,.95); vC=mix(mc,mix(lc,vec3(.20,.155,.075),.35+.4*aux.z),lawn)*mix(.42,1.5,position.y)*(.6+.8*aux.z)*mix(.6,1.2,fbm(p*.9+7.)); vN=normalize(vec3(bend.x*8.,1.,bend.y*8.)); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    `in vec3 vP,vN,vC; void main(){ if(vP.y<.02) discard; float vis; vec3 n=normalize(vN); vec3 E=ambient(vP,n,vis); float sh=sunVis(vP+vec3(0,.03,0),2.6,.0004); vec3 v=normalize(cameraPosition-vP); float bk=pow(clamp(dot(-v,uSun),0.,1.),2.); vec3 o=vC/PI*(uSunCol*sh*(clamp((dot(n,uSun)+.25)/1.25,0.,1.)+.5*bk)+E); oC=vec4(aerial(o,vP),1.); }`, uni(), { side: THREE.DoubleSide })); fuzz.frustumCulled = false; fuzz.userData.noShadow = true;
  return { far, patch, fuzz };
}
/** tileable ripple slope map built from a sum of directional waves */
export function rippleMap(n = 256) {
  const a = new Float32Array(n * n * 2); let seed = 9; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const W = [];
  for (let i = 0; i < 90; i++) { const k = Math.round(2 + 40 * R() ** 1.7), t = (R() - .5) * 2.6 + .5; const kx = Math.round(k * Math.cos(t)), ky = Math.round(k * Math.sin(t)); const kk = Math.hypot(kx, ky); if (!kk) continue; W.push([kx, ky, R() * 6.283, 1 / Math.pow(kk, 1.25)]); }
  let s2 = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let dx = 0, dy = 0; for (const w of W) { const c = Math.cos((w[0] * x + w[1] * y) / n * 6.28318 + w[2]) * w[3]; dx += c * w[0]; dy += c * w[1]; } const i = (y * n + x) * 2; a[i] = dx; a[i + 1] = dy; s2 += dx * dx + dy * dy; }
  const q = 1 / Math.sqrt(s2 / (n * n)) * .28, d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { d[i * 4] = clamp(a[i * 2] * q + .5) * 255; d[i * 4 + 1] = clamp(a[i * 2 + 1] * q + .5) * 255; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
export function makeWater(T, tx, refl) {
  const g = new THREE.PlaneGeometry(76, 136, 1, 1); g.rotateX(-Math.PI / 2); g.translate(6, 0, -14);
  const m = mat(`out vec3 vP; out vec4 vR; uniform mat4 uRM; void main(){ vP=position; vR=uRM*vec4(position,1.); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, /* glsl */`
in vec3 vP; in vec4 vR; uniform sampler2D tRefl,tRip,tH,pebC,pebN; uniform float uStream;
float H(vec2 p){ return texture(tH,(p+${HALF.toFixed(1)})/${SIZE.toFixed(1)}).r; }
vec2 rip(vec2 p,float s,vec2 v){ return texture(tRip,p*s+v*uTime).xy-.502; }
void main(){ vec2 p=vP.xz; float h=H(p); if(h>.012) discard; vec3 V=cameraPosition-vP; float d=length(V); V/=d;
  float stream=smoothstep(-37.5,-41.5,p.y); float shore=smoothstep(-.02,-.28,h);
  // breeze patches: glassy near banks, ruffled lanes further out
  float gust=smoothstep(.38,.72,fbm(p*vec2(.045,.075)+vec2(uTime*.012,uTime*.007))); 
  float a=mix(.0085,.034,gust)*mix(.45,1.,shore); a=mix(a,.055,stream);
  vec2 flow=stream*vec2(.0,.05);
  vec2 n=rip(p,.09,vec2(.006,.009)+flow)*.45+rip(p.yx,.31,vec2(-.013,.011)+flow)*.65+rip(p,.92,vec2(.03,-.024)+flow*2.)*.80*exp(-d*.022)+rip(p.yx,2.3,vec2(-.05,.04)+flow*3.)*.55*exp(-d*.06); n*=a;
  vec3 N=normalize(vec3(-n.x,1.,-n.y));
  float nv=max(dot(N,V),0.02); float F=.02+.90*pow(1.-nv,6.0)*mix(.62,1.,smoothstep(5.,26.,d));
  // mirrored scene, blurred along the view column like long exposure on small ripples
  vec2 uv=vR.xy/vR.w; vec3 vdir=normalize(vec3(-V.x,0.,-V.z)); vec2 side=vec2(-vdir.z,vdir.x);
  float along=dot(N.xz,vdir.xz), across=dot(N.xz,side); vec2 off=vec2(across*.55,-along*1.35)*mix(.55,1.,smoothstep(1.,9.,d))/(1.+d*.012); vec3 R=vec3(0); float j=ign(gl_FragCoord.xy); float blur=(a*.30+.0022)*smoothstep(2.,34.,d);
  for(int i=0;i<5;i++){ float t=(float(i)+j)/5.-.5; vec2 q=uv+off+vec2(t*blur*.16,t*blur); R+=textureLod(tRefl,clamp(q,vec2(.001),vec2(.999)),0.).rgb; } R*=.2; float Rl=dot(R,vec3(.3,.5,.2)); R=mix(vec3(Rl),R,.80)*vec3(.98,.98,.90);
  // refraction down to the bed
  vec3 Vt=refract(-V,N,.752); float dep=max(-h,.02); vec2 b=p; for(int i=0;i<3;i++){ b=p+Vt.xz/max(-Vt.y,.25)*dep; dep=clamp(-H(b),.02,1.6); }
  float path=dep/max(-Vt.y,.3)+dep/.80; 
  vec3 bed=pow(texture(pebC,b*mix(.42,.46,stream),-.7).rgb,vec3(2.2)); { float bl=dot(bed,vec3(.3,.6,.1)); bed*=mix(1.,smoothstep(.03,.20,bl)*1.45+.12,stream*.85); bed*=mix(vec3(1.),vec3(.86,.92,.72),stream); } vec3 bn=texture(pebN,b*mix(.42,.46,stream),-.7).xyz*2.-1.; bn.xy*=1.+.9*stream; float silt=mix(smoothstep(.10,.55,dep),.0,stream); float al=fbm(b*1.3);
  bed=mix(bed*vec3(.50,.375,.25)*mix(.6,1.15,al),vec3(.045,.045,.020)*(.7+.6*al),silt); 
  float ca=1.-abs(vn(b*7.+n*30.+uTime*.25)-vn(b*7.+4.-uTime*.2))*2.4; ca=pow(max(ca,0.),5.)*smoothstep(.02,.16,dep)*exp(-dep*2.5);
  float vis; vec3 bN=normalize(vec3(bn.x,1.4,-bn.y)); vec3 E=ambient(vec3(b.x,.1,b.y),vec3(0,1,0),vis); float sh=sunVis(vec3(b.x,-dep*.5,b.y),4.,.0006); 
  vec3 bc=bed/PI*(E*.8+uSunCol*sh*max(dot(bN,uSun),0.)*.85*(1.+1.6*ca)); vec3 ext=mix(vec3(1.55,.95,1.75),vec3(.65,.75,1.25),stream); vec3 T=exp(-ext*path);
  float shw=sunVis(vP,6.,.0006); vec3 body=vec3(.0096,.0122,.0080)*(1.-.75*stream)*(E*.75+uSunCol*uSun.y*(.25+.75*shw)*.55)/PI*1.7;
  vec3 under=bc*T+body*(1.-exp(-path*1.4));
  vec3 c=mix(under,R,F); float film=smoothstep(.60,.80,fbm(p*vec2(.55,.8)+n*3.)*.65+vn(p*26.)*.25+vn(p*71.)*.18)*smoothstep(-1.1,-.05,h)*(1.-stream); c=mix(c,vec3(.20,.18,.12)*(E*.3+uSunCol*uSun.y*shw*.3),film*.20);
  vec3 hv=normalize(V+uSun); float sp=pow(max(dot(N,hv),0.),900.)*F*shw; c+=uSunCol*sp*10.;
  oC=vec4(aerial(c,vP),1.); }`, { tRefl: { value: refl.texture }, tRip: { value: rippleMap() }, tH: { value: tx.ht }, pebC: { value: T.pebble_c }, pebN: { value: T.pebble_n }, uRM: { value: new THREE.Matrix4() }, uStream: { value: 0 } });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; return me;
}
