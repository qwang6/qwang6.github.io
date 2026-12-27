/* The figure in 3D: turn it, tap a part for its name, pull all 87 pieces apart. model.bin holds positions, indices and normals; model.json says what each piece is. */
import * as T from 'three';
const COL = { w: '#e9e6de', k: '#2b2c31', o: '#ef7a2a', b: '#2a55d8' }, NAME = { w: 'white', k: 'black', o: 'orange', b: 'blue' };
export async function stage(box, { base, onpick, calm }) {
  const [J, bin] = await Promise.all([fetch(base + 'model.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json() }), fetch(base + 'model.bin').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer() })]);
  const R = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }), C = R.domElement; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  const S = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 50, 6000); S.background = new T.Color('#050608');
  const sun = new T.DirectionalLight('#ffe9cf', 3.6); sun.position.set(-420, 640, 460); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -380, right: 380, top: 420, bottom: -330, near: 10, far: 1700 }); sun.shadow.normalBias = 1.2; sun.shadow.radius = 3;
  const rim = new T.DirectionalLight('#7ea6ff', 2.6); rim.position.set(300, 260, -320); const warm = new T.DirectionalLight('#ffab66', 1.1); warm.position.set(-260, 120, -300);
  S.add(sun, sun.target, rim, warm, new T.HemisphereLight('#b9c8ee', '#2b2622', .75)); sun.target.position.set(0, 160, 0);
  const st = new Float32Array(900 * 3); for (let i = 0; i < 900; i++) { const a = Math.random() * 6.283, y = Math.random() * 1.5 - .5, q = 2600; st.set([Math.cos(a) * q, y * q, Math.sin(a) * q], i * 3) } const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(st, 3)); S.add(new T.Points(sg, new T.PointsMaterial({ color: '#cfd8ff', size: 5, transparent: true, opacity: .75 })));
  const fig = new T.Group(); fig.rotation.x = -Math.PI / 2; const spin = new T.Group(); spin.add(fig); S.add(spin);
  const ground = new T.Mesh(new T.CircleGeometry(5000, 64), new T.MeshStandardMaterial({ color: '#2b2926', roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -8.2; ground.receiveShadow = true; S.add(ground); S.fog = new T.Fog('#050608', 1000, 1900);
  const mats = {}, mat = (c, k) => mats[c + k] ||= new T.MeshStandardMaterial({ color: k ? '#0b0b0d' : COL[c], roughness: k ? .18 : .68 });
  let p = 0, q = J.pos, n = J.pos + J.idx; const items = J.parts.map(m => {
    const g = new T.BufferGeometry(), I = new Int16Array(bin, p, m.v * 3), F = new Float32Array(I.length); for (let i = 0; i < I.length; i++) F[i] = I[i] * J.scale; p += m.v * 6;
    g.setAttribute('position', new T.BufferAttribute(F, 3)); g.setIndex(new T.BufferAttribute(new Uint16Array(bin, q, m.i), 1)); q += m.i * 2; g.setAttribute('normal', new T.BufferAttribute(new Int8Array(bin, n, m.v * 3), 3, true)); n += m.v * 3;
    const o = new T.Mesh(g, mat(m.c, m.k)); o.castShadow = o.receiveShadow = true; o.userData = m; o.userData.to = new T.Vector3(...m.o); fig.add(o); return o });
  let open = 0, want = 0, yaw = .42, pitch = .05, vy = 0, W = 0, H = 0, on = false, raf = 0, last = 0, dirty = true, auto = !calm, pick = null, zoom = 1;
  const glow = new T.MeshStandardMaterial({ roughness: .5 });
  const ease = t => t * t * (3 - 2 * t);
  const frame = () => {
    const e = ease(open), tallView = W / H < .8;
    const midY = 104 + 88 * e, halfH = (tallView ? 178 : 128) + (tallView ? 90 : 102) * e, halfW = (tallView ? 92 : 100) + (tallView ? 92 : 190) * e, tan = Math.tan(cam.fov * Math.PI / 360);
    const d = Math.max(halfH / tan, halfW / (tan * W / H)) * zoom, dy = (tallView ? -.13 + .06 * e : -.055 + .04 * e) * d * tan * 2;
    cam.position.set(0, midY + Math.sin(pitch) * d + dy, Math.cos(pitch) * d); cam.lookAt(0, midY + dy, 0); spin.rotation.y = -yaw; S.fog.near = d + 250; S.fog.far = d + 1100;
    for (const o of items) o.position.copy(o.userData.to).multiplyScalar(e);
  };
  const draw = t => { raf = 0; if (!on) return; const dt = Math.min((t - last) / 1000 || .016, .05); last = t; let live = false;
    if (Math.abs(want - open) > .0005) { open += Math.sign(want - open) * Math.min(Math.abs(want - open), dt / (calm ? .01 : 1.7)); live = true }
    if (!down && Math.abs(vy) > .0005) { yaw += vy; vy *= Math.exp(-dt * 4); live = true } if (auto && !down) { yaw = .42 + Math.sin((t - t0) / 4200) * .42; live = true }
    if (live || dirty) { frame(); R.render(S, cam); dirty = false } raf = requestAnimationFrame(draw) };
  const t0 = performance.now(), kick = () => { dirty = true; if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(draw) } };
  const size = () => { W = box.clientWidth; H = box.clientHeight; if (!W || !H) return; R.setSize(W, H); cam.aspect = W / H; cam.updateProjectionMatrix(); kick() };
  C.setAttribute('role', 'img'); C.setAttribute('aria-label', 'The figure in 3D. Use the left and right arrow keys to turn it.'); C.tabIndex = 0; box.querySelector('picture').after(C); const ro = new ResizeObserver(size); ro.observe(box);
  let down = null; const ray = new T.Raycaster(), choose = o => { if (pick) pick.material = mat(pick.userData.c, pick.userData.k); pick = o; if (o) { glow.color.set(o.userData.k ? '#0b0b0d' : COL[o.userData.c]); glow.emissive = new T.Color('#5b7dff'); glow.emissiveIntensity = .55; o.material = glow } onpick(o && `${o.userData.n}, ${NAME[o.userData.c]} ${o.userData.m}`); dirty = true };
  C.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, m: 0 }; auto = false; vy = 0; if (e.pointerType === 'mouse') C.setPointerCapture(e.pointerId) });
  C.addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; down.x = e.clientX; down.y = e.clientY; down.m += Math.abs(dx) + Math.abs(dy); vy = -dx * .006; yaw += vy; if (e.pointerType === 'mouse') pitch = Math.max(-.02, Math.min(.9, pitch + dy * .004)); dirty = true });
  const up = e => { if (!down) return; const tap = down.m < 6 && e.type === 'pointerup'; down = null; if (!tap) return; vy = 0; const b = C.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam); const h = ray.intersectObjects(items)[0]; choose(h && h.object !== pick ? h.object : null) };
  C.addEventListener('pointerup', up); C.addEventListener('pointercancel', up);
  C.addEventListener('keydown', e => { const k = { ArrowLeft: -.12, ArrowRight: .12 }[e.key]; if (k) { auto = false; yaw += k; dirty = true; e.preventDefault() } });
  size(); frame(); R.compile(S, cam);
  return { run(v) { on = v; v ? kick() : raf && (cancelAnimationFrame(raf), raf = 0) }, open(v) { want = v ? 1 : 0; kick() }, shot(o, y, z = .05) { auto = false; open = want = o; yaw = y; pitch = z; frame(); R.render(S, cam) }, choose: i => choose(items[i]) };
}
