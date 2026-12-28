// Sagrada Família, a 3D scene you can walk into. Picture = sky + distant ring (with real depth) + outdoor splats + indoor splats, joined at the door by the stencil buffer.
import * as THREE from 'three';
import { SparkRenderer, SplatMesh } from '@sparkjsdev/spark';
const $=q=>document.querySelector(q),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ss=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)},PI=Math.PI,TAU=2*PI,V=(x,y,z)=>new THREE.Vector3(x,y,z);
const Q=new URLSearchParams(location.search),DOOR=-31.72,ZF=.75,touch=matchMedia('(pointer:coarse)').matches;
const errs=[];window.__errs=errs;addEventListener('error',e=>errs.push(String(e.message)));addEventListener('unhandledrejection',e=>errs.push(String(e.reason&&e.reason.stack||e.reason)));
// ------------------------------------------------------------------ renderer
const canvas=$('#c'),R=(()=>{try{return new THREE.WebGLRenderer({canvas,antialias:false,stencil:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:Q.has('shot')})}catch(e){$('#pct').textContent='WebGL is turned off in this browser, so the 3D scene can’t open. Turn on graphics acceleration in the browser settings and reload, or use Chrome or Safari.';throw e}})();
R.autoClear=false;R.info.autoReset=true;THREE.Object3D.DEFAULT_UP.set(0,0,1);
const cam=new THREE.PerspectiveCamera(55,1,.05,60000);cam.up.set(0,0,1);
const sFar=new THREE.Scene(),sDoor=new THREE.Scene(),sExt=new THREE.Scene(),sInt=new THREE.Scene(),sTop=new THREE.Scene();
const gain=`
    if (uClip != 0) {      // a line of sight through the doorway: 1 keeps what is on our side of it, 2 keeps what is beyond
        vec4 h = uInv * vec4(vNdc.xy, 1.0, 1.0); vec3 d = h.xyz / h.w - uEye; float t = (uDoor.x - uEye.x) / d.x; vec3 q = uEye + d * t;
        bool through = t > 0.0 && abs(q.y) < 2.06 && q.z > uDoor.y && q.z < uDoor.z; float zs = 2.0 * near * far / (far + near - vNdc.z * (far - near)), zp = t * dot(d, uFwd);
        if (uClip == 1 ? (through && zs > zp + .04) : (!through || zs < zp - .04)) discard;
    }
    rgba.rgb = rgba.rgb * uGain / (1.0 + rgba.rgb * (uGain - 1.0));
    if (encodeLinear) {`;
const U={uInv:{value:new THREE.Matrix4()},uEye:{value:V(0,0,0)},uFwd:{value:V(0,0,1)},uDoor:{value:V(DOOR,ZF-.02,ZF+5.16)}};
function spark(){
  const g={value:1},c={uClip:{value:0},uInv:U.uInv,uEye:U.uEye,uFwd:U.uFwd,uDoor:U.uDoor},s=new SparkRenderer({renderer:R,maxStdDev:Math.sqrt(8),accumExtSplats:true,sortRadial:true,minSortIntervalMs:0,extraUniforms:{uGain:g,...c},enableLod:false});
  const m=s.material;m.fragmentShader=m.fragmentShader.replace('uniform float falloff;','uniform float falloff;\nuniform float uGain;\nuniform int uClip;\nuniform mat4 uInv;\nuniform vec3 uEye, uFwd, uDoor;').replace('if (encodeLinear) {',gain);m.stencilRef=1;m.stencilFunc=THREE.EqualStencilFunc;m.stencilFail=m.stencilZFail=m.stencilZPass=THREE.KeepStencilOp;m.stencilWrite=false;m.depthTest=true;m.depthWrite=false;m.needsUpdate=true;s.uGain=g;s.uClip=c.uClip;return s;
}
const kE=spark(),kI=spark();sExt.add(kE);sInt.add(kI);
// ------------------------------------------------------------------ sky
const GRADE=`vec3 grade(vec3 c){c=max(vec3(.93*c.r+.05*c.g+.02*c.b,.03*c.r+.94*c.g+.03*c.b,.01*c.r+.05*c.g+.94*c.b),0.);vec3 y=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);vec3 o=mix(12.92*y,1.055*pow(max(y,1e-6),vec3(1./2.4))-.055,step(.0031308,y));float l=dot(o,vec3(.2126,.7152,.0722));return clamp(l+1.12*(o-l),0.,1.);}`;
const uSky={T:{value:null},L:{value:null},t:{value:0},g:{value:1}};
const sky=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),new THREE.ShaderMaterial({side:THREE.BackSide,depthTest:false,depthWrite:false,uniforms:uSky,vertexShader:`varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
  fragmentShader:`precision highp float;varying vec3 d;uniform sampler2D T,L;uniform float t,g;${GRADE}
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){vec3 v=normalize(d);float e=degrees(asin(clamp(v.z,-1.,1.)));float k=e<=10.?max(e,0.)/10.*.5:.5+(e-10.)/80.*.5;vec3 c=texture2D(L,vec2(k*(255./256.)+.5/256.,.5)).rgb;float pz=max(v.z,0.)+.07;vec2 q=vec2(v.x/pz+t*.006,v.y/pz-t*.003);float ci=0.,a=1.;
  for(int o=0;o<6;o++){float f=exp2(float(o));vec2 u=vec2((q.x*.83-q.y*.56)*f*5.+float(o)*37.,(q.x*.56+q.y*.83)*f*1.3+float(o)*91.+ci*.8);ci+=a*(texture2D(T,(u+.5)/512.).r*7.2-3.6);a*=.56;}
  float cz=pow(clamp((ci-.55)/2.6,0.,1.),1.5)*.36*clamp((e-2.5)/6.,0.,1.);c=c*(1.-cz)+cz*vec3(1.35,1.42,1.5)*.5586;c=grade(c);c=c*g/(1.+c*(g-1.));c+=(h(gl_FragCoord.xy)-.5)/255.;gl_FragColor=vec4(c,1.);}`}));
sky.frustumCulled=false;sky.renderOrder=-10;sFar.add(sky);
// the ground under everything, so that no gap ever shows the void
const disc=new THREE.Mesh(new THREE.CircleGeometry(1500,64),new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{g:uSky.g},vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float g;void main(){vec3 c=vec3(.60,.53,.47);c=c*g/(1.+c*(g-1.));gl_FragColor=vec4(c,1.);}'}));disc.position.z=8;disc.renderOrder=-5;sFar.add(disc);
// ------------------------------------------------------------------ door: a mask, not a picture
const mask=new THREE.Mesh(new THREE.PlaneGeometry(4.16,5.24),new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,depthTest:false,side:THREE.DoubleSide,stencilWrite:true,stencilRef:1,stencilFunc:THREE.AlwaysStencilFunc,stencilZPass:THREE.ReplaceStencilOp}));
mask.rotation.set(PI/2,-PI/2,0,'ZYX');mask.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0,1,0),V(0,0,1),V(1,0,0)));mask.position.set(DOOR,0,ZF+2.6);sDoor.add(mask);
mask.material.color.setRGB(.035,.030,.026);
// ------------------------------------------------------------------ loading
const prog={};let ready=false;
function bar(){let a=0,b=0;for(const k in prog){a+=prog[k][0];b+=prog[k][1]}const p=b?a/b:0;$('#bar i').style.transform=`scaleX(${p})`;$('#pct').textContent=`${(a/1048576).toFixed(0)} / ${(b/1048576).toFixed(0)} MB`;}
async function get(url,key,size){prog[key]=prog[key]||[0,size||1];const r=await fetch(url);if(!r.ok)throw new Error(url+' '+r.status);const n=+r.headers.get('content-length')||size||0;if(n&&!size)prog[key][1]=n;if(!r.body)return r.arrayBuffer();const rd=r.body.getReader(),ch=[];let got=0;for(;;){const{done,value}=await rd.read();if(done)break;ch.push(value);got+=value.length;prog[key][0]=size?Math.min(got,size):got;bar()}prog[key][0]=prog[key][1];bar();const o=new Uint8Array(got);let q=0;for(const c of ch){o.set(c,q);q+=c.length}return o.buffer;}
const img=async(u,key,size)=>{const b=await get(u,key,size);return createImageBitmap(new Blob([b]),{premultiplyAlpha:'none',colorSpaceConversion:'none',imageOrientation:'none'})};
const pixels=b=>{const c=document.createElement('canvas');c.width=b.width;c.height=b.height;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(b,0,0);return x.getImageData(0,0,c.width,c.height).data};
let D,M={},ext,inn,path=[],HM=null;
async function splats(dir){      // SOG: a json and a few webp images
  const m=M[dir];if(!m)return null;const base=`data/${M.at[dir]}/`,meta=new Uint8Array(await get(base+'meta.json',dir+'m',m.files['meta.json']));
  const fs=Object.keys(m.files).filter(f=>f!=='meta.json'),bs=await Promise.all(fs.map(f=>get(base+f,dir+f,m.files[f])));      // plain files on the server, one stored zip in memory
  const s=new SplatMesh({fileBytes:zip([['meta.json',meta,m.crc['meta.json']],...fs.map((f,i)=>[f,new Uint8Array(bs[i]),m.crc[f]])]),fileType:'pcsogszip',extSplats:true,raycastable:false});await s.initialized;return s;
}
function zip(list){const te=new TextEncoder(),out=[],cd=[];let o=0;for(const[n,b,r]of list){const nm=te.encode(n),h=new DataView(new ArrayBuffer(30)),c=new DataView(new ArrayBuffer(46));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint32(14,r,true);h.setUint32(18,b.length,true);h.setUint32(22,b.length,true);h.setUint16(26,nm.length,true);c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint32(16,r,true);c.setUint32(20,b.length,true);c.setUint32(24,b.length,true);c.setUint16(28,nm.length,true);c.setUint32(42,o,true);out.push(new Uint8Array(h.buffer),nm,b);cd.push(new Uint8Array(c.buffer),nm);o+=30+nm.length+b.length}
  const q=cd.reduce((a,x)=>a+x.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,list.length,true);e.setUint16(10,list.length,true);e.setUint32(12,q,true);e.setUint32(16,o,true);const all=[...out,...cd,new Uint8Array(e.buffer)],r=new Uint8Array(o+q+22);let k=0;for(const x of all){r.set(x,k);k+=x.length}return r}
const tiers={fine:{set:'',dpr:2},smooth:{set:'_s',dpr:1.35}};let tier=Q.get('q')||(()=>{try{return localStorage.getItem('sf-q')}catch{return null}})()||'smooth';const quality=()=>tiers[tier]||tiers.fine;
async function farRing(){
  const f=M.far;if(!f)return;const n=f.tiles,w=f.w,h=f.h,W=n*w,px=await pixels(await img('data/far_depth.png','fb',f.depth)),P=new Float32Array(W*h*3),k0=Math.log(f.r0),k1=Math.log(f.r1);      // distance of every direction, seen from 150 m above the church
  for(let j=0;j<h;j++){const e=f.el0+j*f.del_,ce=Math.cos(e),se=Math.sin(e);for(let i=0;i<W;i++){const o=j*W+i,r=Math.exp((px[o*4]*256+px[o*4+1])/65535*(k1-k0)+k0),a=f.az0+i*f.daz;P[o*3]=r*ce*Math.cos(a);P[o*3+1]=r*ce*Math.sin(a);P[o*3+2]=150+r*se}}
  await Promise.all([...Array(n).keys()].map(async k=>{const b=await img(`data/far_${k}.webp`,'f'+k,f.size[k]),t=new THREE.Texture(b);t.flipY=false;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=8;t.needsUpdate=true;
    const N=(w+1)*h,p=new Float32Array(N*3),u=new Float32Array(N*2),ix=[];for(let j=0;j<h;j++)for(let i=0;i<=w;i++){const o=j*(w+1)+i,s=(j*(n*w)+((k*w+i)%(n*w)))*3;p[o*3]=P[s];p[o*3+1]=P[s+1];p[o*3+2]=P[s+2];u[o*2]=f.u0+i*f.du;u[o*2+1]=f.v0+j*f.dv;if(i<w&&j<h-1)ix.push(o,o+1,o+w+1,o+1,o+w+2,o+w+1)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('uv',new THREE.BufferAttribute(u,2));g.setIndex(ix);
    const m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide,uniforms:{T:{value:t},g:uSky.g},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 u;uniform sampler2D T;uniform float g;void main(){vec4 c=texture2D(T,u);if(c.a<.02)discard;c.rgb=c.rgb*g/(1.+c.rgb*(g-1.));gl_FragColor=c;}'}));m.frustumCulled=false;m.renderOrder=0;sFar.add(m);}));
}
// the three great chimneys by the river mouth, as real solids
{const m=new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:{g:uSky.g},vertexShader:'varying vec3 n;varying float z;void main(){n=normalize(normal);z=position.z;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 n;varying float z;uniform float g;void main(){float l=clamp(dot(normalize(n),vec3(-.7096,.1769,.6820)),0.,1.);vec3 c=mix(vec3(.52,.60,.68),vec3(.90,.88,.84),pow(l,.7));c=mix(c,vec3(.70,.82,.92),.20);c=c*g/(1.+c*(g-1.));gl_FragColor=vec4(c,1.);}'});
for(const k of[-1,0,1]){const a=new THREE.LatheGeometry([[17,0],[11,30],[8.5,90],[7.2,196],[7.8,198],[7.8,202],[0,202]].map(q=>new THREE.Vector2(...q)),28);a.rotateX(PI/2);const o=new THREE.Mesh(a,m);o.position.set(4880+70*k,-2330,0);o.renderOrder=2;o.name='chimney';sFar.add(o);const b=new THREE.BoxGeometry(32,28,68);const q=new THREE.Mesh(b,m);q.position.set(4880+70*k,-2308,34);q.renderOrder=2;sFar.add(q)}
const t=m.clone();t.uniforms={g:uSky.g};t.fragmentShader=m.fragmentShader.replace('vec3(.90,.88,.84)','vec3(.70,.73,.76)').replace('vec3(.52,.60,.68)','vec3(.40,.50,.62)');for(const x of[-45,60]){const o=new THREE.Mesh(new THREE.BoxGeometry(30,30,154),t);o.position.set(x,-2530,77);o.renderOrder=2;sFar.add(o)}}
// ------------------------------------------------------------------ the square: a crisp surface under the cloud
let GH=null;
async function square(){const f=M.ground;if(!f)return;const px=await pixels(await img('data/ground_h.png','gh',9000)),a=new Float32Array(f.w*f.h);for(let i=0;i<a.length;i++)a[i]=px[i*4]/255;GH={...f,a};
  await Promise.all(Object.keys(f.files).map(async k=>{const[size,tw,th]=f.files[k],[x0,x1,y0,y1]=f.box[k],t=new THREE.Texture(await img(`data/ground_${k}.webp`,'g'+k,size));t.flipY=false;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=16;t.needsUpdate=true;
    const nx=Math.round((x1-x0)*2),ny=Math.round((y1-y0)*2),p=[],u=[],ix=[];for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const x=lerp(x0,x1,i/nx),y=lerp(y1,y0,j/ny);p.push(x,y,high(x,y));u.push(i/nx,j/ny);if(i<nx&&j<ny){const o=j*(nx+1)+i;ix.push(o,o+nx+1,o+1,o+1,o+nx+1,o+nx+2)}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(ix);
    const m=new THREE.Mesh(g,new THREE.ShaderMaterial({side:THREE.FrontSide,depthFunc:THREE.AlwaysDepth,depthWrite:true,uniforms:{T:{value:t},g:uSky.g},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 u;uniform sampler2D T;uniform float g;void main(){vec3 c=texture2D(T,u).rgb;c=c*g/(1.+c*(g-1.));gl_FragColor=vec4(c,1.);}'}));m.frustumCulled=false;m.renderOrder=k[0]==='a'?6:5;m.name='square';sFar.add(m)}))}
function high(x,y){const f=GH;if(!f)return null;const i=clamp((x-f.x0)/(f.x1-f.x0)*f.w-.5,0,f.w-1.001),j=clamp((f.y1-y)/(f.y1-f.y0)*f.h-.5,0,f.h-1.001),a=Math.floor(i),b=Math.floor(j),u=i-a,v=j-b,q=(i,j)=>f.a[j*f.w+i];return(q(a,b)*(1-u)+q(a+1,b)*u)*(1-v)+(q(a,b+1)*(1-u)+q(a+1,b+1)*u)*v}
// ------------------------------------------------------------------ the polished floor: crisp stone, the light of the windows on it, and their reflection
const sFloor=new THREE.Scene(),uF={g:{value:1},P0:{value:null},P1:{value:null},e:{value:V(0,0,0)}};
async function hallFloor(){const f=M.floor;if(!f)return;const tex=async(u,k,s,mip=true)=>{const t=new THREE.Texture(await img(u,k,s));t.flipY=false;t.generateMipmaps=mip;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=16;t.needsUpdate=true;return t};
  const[p0,p1]=await Promise.all([0,1].map(i=>tex(`data/probe_${i}.webp`,'pr'+i,f.probes[i])));p0.wrapS=p1.wrapS=THREE.RepeatWrapping;uF.P0.value=p0;uF.P1.value=p1;
  await Promise.all(Object.keys(f.files).map(async k=>{const[size,x0,x1,Y0,y1]=f.files[k],t=await tex(`data/${k}.webp`,k,size),y0=Y0<-22?Y0-.35:Y0,vb=(y1-y0)/(y1-Y0),g=new THREE.BufferGeometry(),w=(x,y)=>[y-9,-x,ZF];      // the hall's own axes -> the world
    g.setAttribute('position',new THREE.Float32BufferAttribute([...w(x0,y1),...w(x1,y1),...w(x1,y0),...w(x0,y0)],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,vb,0,vb],2));g.setIndex([0,1,2,0,2,3]);
    const m=new THREE.Mesh(g,new THREE.ShaderMaterial({side:THREE.DoubleSide,depthFunc:THREE.AlwaysDepth,uniforms:{T:{value:t},...uF},vertexShader:'varying vec2 u;varying vec3 w;void main(){u=uv;w=vec3(-position.y,position.x+9.,position.z-.75);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 u;varying vec3 w;uniform sampler2D T,P0,P1;uniform float g;uniform vec3 e;
    vec3 look(sampler2D P,vec3 q,vec3 c,float l){vec3 d=normalize(q-c);return textureLod(P,vec2(.5+(1.5707963-atan(d.y,d.x))/6.2831853,.5-asin(d.z)/3.1415927),l).rgb;}
    void main(){vec3 c=texture2D(T,u).rgb,v=normalize(w-e),r=vec3(v.xy,-v.z);float co=max(r.z,.02),F=.03+.52*pow(1.-co,4.4);
      vec3 lo=vec3(-21.9,-22.6,0.),hi=vec3(21.9,97.,44.),s=mix(lo,hi,step(vec3(0.),r)),t3=(s-w)/(r+vec3(equal(r,vec3(0.)))*1e-6);float t=min(t3.x,min(t3.y,t3.z));vec3 q=w+r*t;float l=2.2+min(t*.045,1.8);
      vec3 R=mix(look(P0,q,vec3(0.,2.,4.),l),look(P1,q,vec3(0.,44.,4.),l),smoothstep(12.,34.,w.y));
      float k=0.;vec2 d=normalize(r.xy+1e-5);for(int i=0;i<4;i++){float X=i==0?-15.:i==1?-7.5:i==2?7.5:15.,ra=(i==0||i==3)?.95:1.35,a=(X-w.x)/(abs(d.x)<1e-3?1e-3:d.x);if(a<.6)continue;float y=clamp(floor((w.y+d.y*a)/7.5+.5)*7.5,-22.5,67.5),o=abs((X-w.x)*d.y-(y-w.y)*d.x),h=a*r.z/max(length(r.xy),1e-3);k=max(k,(1.-smoothstep(ra*.75,ra*1.15+a*.02,o))*step(h,24.)*smoothstep(.6,1.6,a));}
      R=mix(R,vec3(.40,.38,.36),k*.86);c=c*(1.-F*.55)+R*F*.92;c=min(c,1.);c=c*g/(1.+c*(g-1.));gl_FragColor=vec4(c,1.);}`}));m.frustumCulled=false;sFloor.add(m)}))}
// ------------------------------------------------------------------ birds over the towers
const birds=(()=>{const N=13,g=new THREE.BufferGeometry(),p=new Float32Array(N*3*4*3);g.setAttribute('position',new THREE.BufferAttribute(p,3));const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0x14171c,side:THREE.DoubleSide,transparent:true,opacity:.8,depthTest:false}));m.frustumCulled=false;const B=[...Array(N)].map((_,i)=>{const r=k=>{const s=Math.sin(i*91.7+k*37.3)*43758.5;return s-Math.floor(s)};return{a:r(1)*TAU,R:70+r(2)*46,h:112+r(3)*44,w:.15+r(4)*.10,f:r(5)*6,l:3.2+r(6)*1.4}});
  return{m,tick(t){let q=0;const put=v=>{p[q++]=v.x;p[q++]=v.y;p[q++]=v.z};for(const b of B){const a=b.a+b.w*t,c=V(b.R*Math.cos(a)-6,b.R*.85*Math.sin(a)+8,b.h+3*Math.sin(t*.7+b.f)),v=V(-Math.sin(a),.85*Math.cos(a),.05).normalize(),s=V(v.y,-v.x,0),fl=Math.sin(t*b.l*3.4+b.f)*(Math.sin(t*.9+b.f*2)>-.2?.6:.12);for(const k of[-1,1]){const e=c.clone().addScaledVector(s,k*.72).add(V(0,0,.42*fl+.16)).addScaledVector(v,.14),w=c.clone().addScaledVector(s,k*1.65).add(V(0,0,.55*fl+.1)).addScaledVector(v,-.34),x=c.clone().addScaledVector(v,.2),y=c.clone().addScaledVector(v,-.14),z=e.clone().addScaledVector(v,-.34);put(x);put(e);put(y);put(e);put(w);put(z)}}g.attributes.position.needsUpdate=true}}})();sTop.add(birds.m);
// ------------------------------------------------------------------ standing, walking, circling
const S={mode:'orbit',pos:V(-329.9,242.9,111.9),yaw:-.65,pitch:-.05,fov:52,v:V(0,0,0),orb:{az:2.507,el:.13,r:400,z:72},orbT:null,h:1.72,hT:1.72};S.orbT={...S.orb};
const cols=[];for(const s of[-1,1]){for(let k=-3;k<=7;k++){cols.push([s*7.5,k*7.5,1.2]);cols.push([s*15,k*7.5,.83])}cols.push([s*7.5,60,1.5],[s*7.5,67.5,1.5])}for(let k=0;k<8;k++){const a=k*PI/7;cols.push([11*Math.cos(a),75+11*Math.sin(a),1.2])}
const toIn=p=>[-p.y,p.x+9,p.z-ZF],hallAt=p=>p.x>DOOR&&Math.abs(p.y)<23.5&&p.z<58,insideNow=p=>S.mode!=='orbit'&&hallAt(p);
function collide(p,o){      // p is changed so that one never walks through stone
  if(p.x>DOOR-.2&&inn){let[x,y]=toIn(p);const zi=p.z-ZF;if(y<-20.9)x=clamp(x,-1.55,1.55);else{x=clamp(x,-20.6,20.6);y=clamp(y,Math.abs(x)<1.55?-30:-20.4,79)}
    if(y>75){const r=Math.hypot(x,y-75);if(r>20){x*=20/r;y=75+(y-75)*20/r}}
    for(const[cx,cy,r]of cols){const dx=x-cx,dy=y-cy,d=Math.hypot(dx,dy),m=r+.5;if(d<m){const k=m/Math.max(d,1e-3);x=cx+dx*k;y=cy+dy*k}}
    if(zi<3&&y>18.2&&y<49.6){const a=Math.abs(x);if(a>1.35&&a<6.5){const s=Math.sign(x);x=a-1.35<6.5-a?s*1.35:s*6.5}}
    p.x=y-9;p.y=-x;
  }else{p.x=clamp(p.x,-112,inn?DOOR+.4:-33.2);p.y=clamp(p.y,-62,62);
    if(p.x>-34.6&&Math.abs(p.y)>1.5){if(o&&o.x<-34.6)p.x=-34.6;else p.y=clamp(p.y,-1.5,1.5)}
    if(HM&&S.h<9){const g=p=>{const i=Math.round((p.x-HM.x0)/HM.d),j=Math.round((p.y-HM.y0)/HM.d);return i<0||j<0||i>=HM.w||j>=HM.h?0:HM.a[j*HM.w+i]};if(o&&g(p)&&!g(o)){const a=p.clone();a.y=o.y;const b=p.clone();b.x=o.x;if(!g(a))p.copy(a);else if(!g(b))p.copy(b);else p.copy(o)}}}
  return p}
const ground=p=>p.x>DOOR-.2?ZF+(toIn(p)[1]>66&&Math.abs(p.y)<9.5?clamp((toIn(p)[1]-66)*.45,0,1.08):0):GH&&p.x<-34.5?high(p.x,p.y):ZF*ss(p.x,-61,-57.5);
const keys={},ptr=new Map();let look=[0,0],stick=null,pinch=0,fly=null,tour=null,idle=0;
addEventListener('keydown',e=>{if(e.target.matches('input'))return;keys[e.code]=1;if(e.code==='Escape')stop();if(/Arrow|Space/.test(e.code))e.preventDefault();wake()});addEventListener('keyup',e=>{keys[e.code]=0});addEventListener('blur',()=>{for(const k in keys)keys[k]=0});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);ptr.set(e.pointerId,{x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,t:performance.now()});if(ptr.size===2){const[a,b]=[...ptr.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y)}wake()});
canvas.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;if(Math.hypot(p.x-p.x0,p.y-p.y0)>4&&(tour||fly))stop();if(ptr.size===2){const[a,b]=[...ptr.values()],d=Math.hypot(a.x-b.x,a.y-b.y);zoom(-(d-pinch)*3);pinch=d;return}if(e.buttons===2){lift(dy*.4);return}look[0]+=dx;look[1]+=dy;wake()});
const up=e=>{const p=ptr.get(e.pointerId);ptr.delete(e.pointerId);if(p&&performance.now()-p.t<280&&Math.hypot(p.x-p.x0,p.y-p.y0)<6&&S.mode==='walk'&&!fly&&!tour)step(e.clientX,e.clientY)};canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',e=>ptr.delete(e.pointerId));
canvas.addEventListener('wheel',e=>{e.preventDefault();stop();zoom(e.deltaMode?e.deltaY*24:e.deltaY);wake()},{passive:false});
function zoom(d){if(S.mode==='orbit')S.orbT.r=clamp(S.orbT.r*Math.exp(d*.0011),62,420);else{const f=dir();S.v.addScaledVector(V(f.x,f.y,0).normalize(),-d*.035)}}
function lift(d){if(S.mode==='orbit')S.orbT.z=clamp(S.orbT.z+d*.5,12,150);else S.hT=clamp(S.hT+d*.04,1.0,inHall()?26:14)}
const inHall=()=>S.pos.x>DOOR+3,dir=()=>V(Math.cos(S.yaw)*Math.cos(S.pitch),Math.sin(S.yaw)*Math.cos(S.pitch),Math.sin(S.pitch));
function step(cx,cy){      // tap the floor to walk there
  const r=new THREE.Raycaster();r.setFromCamera(new THREE.Vector2(cx/innerWidth*2-1,1-cy/innerHeight*2),cam);const d=r.ray.direction,z=ground(S.pos);if(d.z>-.03)return;const t=(S.pos.z-z-.0)/-d.z,q=S.pos.clone().addScaledVector(d,Math.min(t,26));const n=26,p=[S.pos.clone()];let o=S.pos.clone();for(let i=1;i<=n;i++){const a=o.clone();a.x+=(q.x-o.x)/(n-i+1);a.y+=(q.y-o.y)/(n-i+1);collide(a,o);p.push(a.clone());o=a}
  const L=p.reduce((s,a,i)=>i?s+a.distanceTo(p[i-1]):0,0);if(L<.4)return;fly={k:0,T:clamp(L/3.4,.8,6),at:u=>{const e=u*u*(3-2*u)*(p.length-1),i=Math.min(Math.floor(e),p.length-2);const a=p[i].clone().lerp(p[i+1],e-i);a.z=ground(a)+S.h;return{pos:a}}};ring(q)}
const rg=$('#ring');function ring(q){const p=q.clone();p.z=ground(p);p.project(cam);rg.style.left=(p.x+1)/2*100+'%';rg.style.top=(1-p.y)/2*100+'%';rg.classList.remove('on');void rg.offsetWidth;rg.classList.add('on')}
function stop(){if(tour){music(false)}tour=null;fly=null;document.body.classList.remove('touring');S.fovT=null;settle()}
function settle(){      // whatever just drove the camera, hand it back without a jump
  const p=S.pos,was=S.mode;const H=was!=='orbit'&&hallAt(p);if(!H&&(p.x<-112||p.x>DOOR||p.z>30||Math.abs(p.y)>62)){S.mode='orbit';const f=dir(),h=Math.hypot(p.x,p.y);S.orb.az=Math.atan2(p.y,p.x);const t=clamp(-(p.x*f.x+p.y*f.y)/Math.max(f.x*f.x+f.y*f.y,1e-4),1,900);S.orb.z=clamp(p.z+f.z*t,5,160);S.orb.r=Math.hypot(h,p.z-S.orb.z);S.orb.el=Math.atan2(p.z-S.orb.z,h);S.orbT={...S.orb};S.off=wrap(S.yaw-(S.orb.az+PI));S.offP=S.pitch+S.orb.el}else{S.mode='walk';S.h=S.hT=clamp(p.z-ground(p),1,34)}ui()}
const wrap=a=>{a=(a+PI)%TAU;return(a<0?a+TAU:a)-PI};
// ------------------------------------------------------------------ places and the guided walk
const O=(az,r,h,z,name,fov=50)=>({name,orb:{az,r,z,el:Math.asin(clamp((h-z)/r,-1,1))},fov}),W=(x,y,h,yaw,pitch,name,fov=72)=>({name,walk:V(x,y,h),yaw,pitch,fov});
const places=[O(2.507,400,112,78,'Overview',44),O(-2.72,300,150,70,'Sea',50),O(1.0,330,96,66,'Nativity facade',46),O(-1.05,320,170,60,'Hills',52),W(-88,-3,1.75,.07,.31,'Square',70),W(-47,0,1.75,0,.42,'Passion door',80),W(-26,0,1.72,0,.20,'Entrance',80),W(-4,3.9,1.72,0,.62,'Columns',84),W(10.5,0,1.72,0,1.45,'Vault',86),W(0,-10,1.72,-PI/2+.15,.24,'Stained glass',80),W(54,0,1.72,0,.30,'Altar',80)];
function goto(i){const p=places[i];stop();const a={pos:S.pos.clone(),yaw:S.yaw,pitch:S.pitch,fov:S.fov};let b;
  if(p.orb){const o=p.orb,c=Math.cos(o.el);b={pos:V(o.r*c*Math.cos(o.az),o.r*c*Math.sin(o.az),o.z+o.r*Math.sin(o.el)),yaw:wrap(o.az+PI),pitch:-o.el,fov:p.fov}}else{const q=p.walk.clone();q.z=ground(q)+p.walk.z;b={pos:q,yaw:p.yaw,pitch:p.pitch,fov:p.fov}}
  const io=insideNow(a.pos)!==(!!p.walk&&hallAt(b.pos)),far=a.pos.distanceTo(b.pos);const land=()=>{S.mode=p.orb?'orbit':'walk';S.pos.copy(b.pos);S.yaw=b.yaw;S.pitch=b.pitch;S.fov=b.fov;fly=null;settle();if(p.orb){S.off=S.offP=0;S.orbT={...p.orb};S.orb={...p.orb}}else{S.h=S.hT=p.walk.z}};
  if(io||far>90&&!(p.orb&&S.mode==='orbit')){veil(land)}
  else if(p.orb&&S.mode==='orbit'){S.off=S.off||0;S.orb.az=wrap(S.orb.az);S.orbT={...p.orb,az:S.orb.az+wrap(p.orb.az-S.orb.az)};S.fovT=p.fov}
  else{const dy=wrap(b.yaw-a.yaw);fly={k:0,T:clamp(far/9,1.4,5),at:u=>{const e=u*u*(3-2*u);return{pos:a.pos.clone().lerp(b.pos,e),yaw:a.yaw+dy*e,pitch:lerp(a.pitch,b.pitch,e),fov:lerp(a.fov,b.fov,e)}},end:land}}
  ui()}
function veil(f){const v=$('#veil');v.classList.add('on');setTimeout(()=>{f();setTimeout(()=>v.classList.remove('on'),260)},420)}
function startTour(from=0){if(!path.length)return;stop();const run=()=>{S.mode='walk';tour={t:from};document.body.classList.add('touring');music(true);ui()};veil(run)}
function tourAt(t){const n=path.length-1,f=clamp(t/D.step,0,n),i=Math.min(Math.floor(f),n-1),u=f-i,a=path[Math.max(i-1,0)],b=path[i],c=path[i+1],d=path[Math.min(i+2,n)],h=k=>{const m0=(c[k]-a[k])/2,m1=(d[k]-b[k])/2,u2=u*u,u3=u2*u;return(2*u3-3*u2+1)*b[k]+(u3-2*u2+u)*m0+(-2*u3+3*u2)*c[k]+(u3-u2)*m1};return{pos:V(h(0),h(1),h(2)),yaw:h(3)+PI/2,pitch:h(4),roll:h(5),lens:h(6),sl:h(7),end:f>=n}}
// ------------------------------------------------------------------ sound
const au=$('#music');let snd=false,vol=0;function music(on){snd=on&&!muted;if(snd){au.play().catch(()=>{})}}let muted=false;$('#bs').onclick=()=>{muted=false;snd=!snd;if(snd)au.play().catch(()=>{});else muted=true;ui()};
// ------------------------------------------------------------------ interface
const dock=$('#places');places.forEach((p,i)=>{const b=document.createElement('button');b.textContent=p.name;b.onclick=()=>goto(i);dock.append(b);p.b=b});
$('#bt').onclick=()=>tour?stop():startTour();$('#bf').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen().catch(()=>{});$('#bq').onclick=()=>{try{localStorage.setItem('sf-q',tier==='fine'?'smooth':'fine')}catch{}location.reload()};$('#bq').title=tier==='fine'?'Now: full detail. Click for the lighter version.':'Now: lighter version. Click for full detail (about 150 MB).';$('#bq span').textContent=tier==='fine'?'Full detail':'Light';
function ui(){document.body.dataset.mode=S.mode;$('#bt').setAttribute('aria-pressed',!!tour);$('#bt span').textContent=tour?'Stop':'Tour';$('#bs').setAttribute('aria-pressed',snd);$('#hint').innerHTML=S.mode==='orbit'?(touch?'Drag to circle · Pinch to zoom':'Drag to circle · Scroll to zoom · Right-drag to rise · Choose “Passion door” to go in'):(touch?'Drag to look · Tap the floor or use the stick to walk':'Drag to look · Click the floor to walk there · WASD to walk · Q / E to go down or up')}
let hintT;function wake(){idle=0;document.body.classList.remove('quiet');clearTimeout(hintT);hintT=setTimeout(()=>document.body.classList.add('quiet'),5200)}addEventListener('pointermove',wake);
const jo=$('#stick');jo.addEventListener('pointerdown',e=>{jo.setPointerCapture(e.pointerId);stick=[0,0];stop()});jo.addEventListener('pointermove',e=>{if(!stick)return;const r=jo.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/(r.width/2),y=(e.clientY-r.top-r.height/2)/(r.height/2),l=Math.max(1,Math.hypot(x,y));stick=[x/l,-y/l];jo.firstElementChild.style.transform=`translate(${x/l*30}px,${y/l*30}px)`});for(const t of['pointerup','pointercancel'])jo.addEventListener(t,()=>{stick=null;jo.firstElementChild.style.transform=''});
// ------------------------------------------------------------------ each frame
let dpr=1,W0=0,H0=0,ema=16,slow=0;const cap=()=>Math.min(devicePixelRatio||1,quality().dpr);dpr=cap();
function size(){const w=innerWidth,h=innerHeight;if(w===W0&&h===H0&&R.getPixelRatio()===dpr)return;W0=w;H0=h;R.setPixelRatio(dpr);R.setSize(w,h,false)}
function adapt(dt){ema+=(dt-ema)*.06;slow=ema>30?slow+1:ema<15.5?slow-1:slow*.9;if(slow>45&&dpr>.6){dpr=Math.max(.6,dpr*.86);slow=0}else if(slow<-240&&dpr<cap()){dpr=Math.min(cap(),dpr*1.12);slow=0}}
let last=performance.now(),T=0;
function move(dt){
  if(tour){tour.t+=dt;const q=tourAt(tour.t);S.pos.copy(q.pos);S.yaw=q.yaw;S.pitch=q.pitch;S.roll=q.roll;S.lens=q.lens;S.sl=q.sl;if(q.end){tour=null;document.body.classList.remove('touring');S.fov=80;settle();S.pitch=1.42;music(false);ui()}return}
  S.roll=0;S.lens=0;
  if(fly){fly.k+=dt/fly.T;const q=fly.at(Math.min(fly.k,1));S.pos.copy(q.pos);if(q.yaw!==undefined){S.yaw=q.yaw;S.pitch=q.pitch;S.fov=q.fov}else{S.yaw-=look[0]*.0032;S.pitch=clamp(S.pitch+look[1]*.0032,-1.2,1.5);look=[0,0]}if(fly.k>=1){const e=fly.end;fly=null;e&&e()}return}
  if(S.fovT){S.fov+=(S.fovT-S.fov)*(1-Math.exp(-dt*2.2));if(Math.abs(S.fovT-S.fov)<.05)S.fovT=null}
  const sp=(keys.ShiftLeft||keys.ShiftRight?2.6:1),mx=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+(stick?stick[0]:0),my=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)+(stick?stick[1]:0),mz=(keys.KeyE||keys.Space?1:0)-(keys.KeyQ?1:0);if(mx||my||mz)wake();
  if(S.mode==='orbit'){const o=S.orb,t=S.orbT;t.az-=look[0]*.0042+mx*-dt*.5;t.el=clamp(t.el+look[1]*.0032,-.35,1.25);look=[0,0];t.r=clamp(t.r*Math.exp(-my*dt*.8),62,420);t.z=clamp(t.z+mz*dt*34*sp,12,150);if(idle>26&&!Q.has('shot')&&!ptr.size){t.az+=dt*.018}
    const k=1-Math.exp(-dt*(S.fovT?1.9:6));for(const q in t)o[q]+=(t[q]-o[q])*k;let c=Math.cos(o.el),z=o.z+o.r*Math.sin(o.el);const r=o.r*c,lo=r<330?34:30;if(z<lo){z=lo}if(z>262)z=262;const rr=Math.max(r,z<150?70:52);S.pos.set(rr*Math.cos(o.az),rr*Math.sin(o.az),z);S.off=(S.off||0)*Math.exp(-dt*1.6);S.offP=(S.offP||0)*Math.exp(-dt*1.6);S.yaw=o.az+PI+S.off;S.pitch=Math.atan2(o.z-z,rr)+S.offP}
  else{S.yaw-=look[0]*.0032*(S.fov/75);S.pitch=clamp(S.pitch+look[1]*.0032*(S.fov/75),-1.3,1.55);look=[0,0];const f=V(Math.cos(S.yaw),Math.sin(S.yaw),0),r=V(f.y,-f.x,0),a=V(0,0,0).addScaledVector(f,my).addScaledVector(r,mx);if(a.length()>1)a.normalize();S.v.addScaledVector(a,dt*26*sp).multiplyScalar(Math.exp(-dt*7.5));S.hT=clamp(S.hT+mz*dt*7*sp,1.,inHall()?26:14);S.h+=(S.hT-S.h)*(1-Math.exp(-dt*5));const o=S.pos.clone(),p=o.clone().addScaledVector(S.v,dt);collide(p,o);const g=ground(p)+S.h;S.pos.set(p.x,p.y,lerp(S.pos.z,g,1-Math.exp(-dt*12)));if(S.pos.x>DOOR-4&&S.pos.x<DOOR+3)S.hT=Math.min(S.hT,3.4)}
}
function place(){const w=W0/H0;cam.aspect=w;let f=S.fov;if(S.lens){f=2*Math.atan(18/S.lens/Math.max(w,.8))*180/PI}else if(w<1)f=Math.min(2*Math.atan(Math.tan(f*PI/360)/Math.pow(w,.55))*180/PI,96);
  cam.fov=f;cam.position.copy(S.pos);const d=dir(),u=Math.abs(S.pitch)>1.35?V(-Math.cos(S.yaw)*Math.sign(S.pitch),-Math.sin(S.yaw)*Math.sign(S.pitch),0):V(0,0,1);cam.up.copy(u);cam.lookAt(cam.position.clone().add(d));if(S.roll)cam.rotateZ(S.roll);cam.near=insideNow(S.pos)||S.pos.x>-120?.08:1;cam.updateProjectionMatrix();if(S.lens&&S.sl){cam.projectionMatrix.elements[9]+=S.sl*cam.projectionMatrix.elements[5];cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()}cam.updateMatrixWorld()}
const vis=(o=>{const fr=new THREE.Frustum(),m=new THREE.Matrix4(),b=new THREE.Box3(V(DOOR-.1,-2.1,ZF),V(DOOR+.1,2.1,ZF+5.3));return()=>{fr.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));return fr.intersectsBox(b)}})();
const floorOn=on=>sFloor.traverse(o=>{if(o.isMesh){o.material.stencilWrite=on;o.material.stencilRef=1;o.material.stencilFunc=on?THREE.EqualStencilFunc:THREE.AlwaysStencilFunc}});
function draw(){
  size();place();const x=S.pos.x,hall=insideNow(S.pos),ad=ss(x,-41,-19),door=vis();R.setClearColor(hall?0x2c2926:0x9db8cc,1);R.clear(true,true,true);
  kI.uGain.value=hall?1:lerp(.42,1,ad);uF.g.value=kI.uGain.value;uF.e.value.set(...toIn(S.pos));const g=hall?lerp(1.25,2.6,ss(x,DOOR,-14)):lerp(1,1.25,ad);kE.uGain.value=g;uSky.g.value=g;uSky.t.value=T;U.uInv.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).invert();U.uEye.value.copy(cam.position);cam.getWorldDirection(U.uFwd.value);kE.uClip.value=!door||S.pos.x<-160&&!hall?0:hall?2:1;kI.uClip.value=!door?0:hall?1:2;if(!hall&&S.pos.x>DOOR)kE.uClip.value=0;const st=(m,on)=>{m.material.stencilWrite=on};
  if(!hall){R.render(sFar,cam);if(door&&S.pos.x<DOOR){R.clearStencil();mask.material.colorWrite=true;R.render(sDoor,cam);mask.material.colorWrite=false;if(inn&&x>-150){st(kI,true);floorOn(true);R.render(sFloor,cam);floorOn(false);R.render(sInt,cam)}R.clearStencil()}st(kE,false);if(ext)R.render(sExt,cam);birds.m.visible=S.pos.z>20&&!!ext;if(birds.m.visible){birds.tick(T);R.render(sTop,cam)}}
  else{if(door){R.render(sDoor,cam);sFar.traverse(o=>{if(o.isMesh){const m=o.material;m.stencilWrite=true;m.stencilRef=1;m.stencilFunc=THREE.EqualStencilFunc}});R.render(sFar,cam);sFar.traverse(o=>{if(o.isMesh)o.material.stencilWrite=false});if(ext){st(kE,true);R.render(sExt,cam)}R.clearStencil()}st(kI,false);if(inn){R.render(sFloor,cam);R.render(sInt,cam)}}
}
const REST=+Q.get('rest')||60;
// No more than 60 pictures a second, and none after a minute without input: a page left open must not keep the graphics card busy.
function tick(now){requestAnimationFrame(tick);if(now-last<12)return;let dt=Math.min((now-last)/1000,.1);last=now;idle+=dt;if(idle>REST&&ready&&!tour&&!fly&&!snd&&vol<.01&&!Q.has('shot')){window.__resting=true;return}window.__resting=false;T+=dt;move(dt);draw();if(document.visibilityState==='visible'&&!Q.has('shot'))adapt(dt*1000);vol+=((snd?.55:0)-vol)*Math.min(1,dt*1.5);au.volume=clamp(vol,0,1);if(!snd&&vol<.01&&!au.paused)au.pause()}
// for checking: draw exactly one view and stop
window.sf={S,move,goto,startTour,tourAt,places,step,collide,ground,async view(o){Object.assign(S,{lens:0,sl:0,roll:0,mode:'walk'},o);if(o.p)S.pos.set(...o.p);if(!hallAt(S.pos))S.mode='orbit';for(let i=0;i<(o.n||6);i++){draw();await new Promise(r=>setTimeout(r,o.w||120))}return errs.slice()},get state(){return{ready,ext:!!ext,inn:!!inn,dpr,ema}},kE,kI,R,cam,draw};
// ------------------------------------------------------------------ go
async function main(){
  M=await(await fetch('data/manifest.json')).json();D=await(await fetch('data/scene.json')).json();path=D.path;const set=d=>M[d+quality().set]?d+quality().set:d;if(!M.int){document.body.classList.add('outside');places.forEach(p=>{if(p.walk&&p.walk.x>DOOR)p.b.hidden=true});$('#bt').hidden=true}for(const d of['ext','int'])for(const f in(M[set(d)]||{files:{}}).files)prog[set(d)+(f==='meta.json'?'m':f)]=[0,M[set(d)].files[f]];if(M.far){prog.fb=[0,M.far.depth];M.far.size.forEach((s,k)=>prog['f'+k]=[0,s])}
  const n=256,L=new Float32Array(n*4);for(let i=0;i<n;i++){const k=i/(n-1),e=k<=.5?k*20:10+(k-.5)*160;let j=D.el.findIndex(v=>v>=e);j=Math.max(j,1);const u=clamp((e-D.el[j-1])/(D.el[j]-D.el[j-1]),0,1);for(let c=0;c<3;c++)L[i*4+c]=lerp(D.sky[j-1][c],D.sky[j][c],u);L[i*4+3]=1}
  const lt=new THREE.DataTexture(L,n,1,THREE.RGBAFormat,THREE.FloatType);lt.minFilter=lt.magFilter=R.extensions.has('OES_texture_float_linear')?THREE.LinearFilter:THREE.NearestFilter;lt.needsUpdate=true;uSky.L.value=lt;const ct=new THREE.Texture(await createImageBitmap(await(await fetch('data/cirrus.png')).blob(),{colorSpaceConversion:'none'}));ct.wrapS=ct.wrapT=THREE.RepeatWrapping;ct.flipY=false;ct.generateMipmaps=true;ct.minFilter=THREE.LinearMipmapLinearFilter;ct.needsUpdate=true;uSky.T.value=ct;
  if(M.walk){const p=await pixels(await img('data/walk.png','w',3000)),a=new Uint8Array(M.walk.w*M.walk.h);for(let i=0;i<a.length;i++)a[i]=p[i*4]>99?1:0;HM={...M.walk,a}}
  if(M.ground)for(const k in M.ground.files)prog['g'+k]=[0,M.ground.files[k][0]];size();farRing().catch(e=>errs.push(String(e)));const sq=square().catch(e=>errs.push(String(e)));
  const e=splats(set('ext')).then(s=>{ext=s;if(s){sExt.add(s)}});if(M.floor){for(const k in M.floor.files)prog[k]=[0,M.floor.files[k][0]];M.floor.probes.forEach((s,k)=>prog['pr'+k]=[0,s])}const fl=hallFloor().catch(e=>errs.push(String(e)));const i=Promise.all([splats(set('int')),fl]).then(([s])=>{if(s){s.quaternion.setFromAxisAngle(V(0,0,1),-PI/2);s.position.set(-9,0,ZF);sInt.add(s);inn=s}});
  await Promise.all([e,sq]);begin();await i;ready=true;$('#load').classList.add('gone')}
function begin(){ui();if(!Q.has('shot'))requestAnimationFrame(t=>{last=t;tick(t)});setTimeout(()=>{document.body.classList.add('live');wake()},Q.has('shot')?0:1400);if(Q.has('go'))goto(+Q.get('go'))}
main().catch(e=>{errs.push(String(e.stack||e));$('#pct').textContent='Couldn’t load: '+e.message});
