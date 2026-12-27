/* Kenroku-en: choose where to start, then walk. The garden itself is js/main.js and loads when the walk starts. */
{
const P = [['kotoji', 'Kotoji lantern', '66% 60%'], ['pond', 'Kasumigaike pond', '50% 50%'], ['niji', 'Rainbow Bridge', '58% 45%'], ['karasaki', 'Karasaki pine', '55% 40%'], ['south', 'South shore', '50% 40%'], ['tei', 'Uchihashi teahouse', '50% 50%'], ['path', 'Bamboo-fence path', '55% 60%'], ['ganko', 'Flying Geese Bridge', '40% 50%'], ['moss', 'Moss garden', '50% 60%']];
const WALL = [['karasaki', 'The Karasaki pine. Ropes hold its branches up through the winter snow.'], ['niji', 'Rainbow Bridge, over a stream shallow enough to count the pebbles'], ['path', 'The path along the pond, between low bamboo fences'], ['tei', 'The Uchihashi teahouse stands over the water on stilts']];
const src = k => `works/kenroku-en/img/${k}.webp`, B = document.body, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let at = 'kotoji', begun = false, from = null, root;

function place(k) {                                     // the big picture shows the chosen place
  at = k; const box = root.querySelector('#kr-pic'), p = P.find(q => q[0] === k); let im = box.querySelector(`[data-k=${k}]`), v = box.querySelector('video');
  if (!im) { im = new Image(); im.alt = ''; im.dataset.k = k; im.src = src(k); im.style.objectPosition = p[2]; box.insertBefore(im, v) }
  for (const b of root.querySelectorAll('#kr-places button')) b.setAttribute('aria-pressed', b.dataset.p === k);
  const put = () => { if (at === k) for (const q of box.querySelectorAll('img')) q.classList.toggle('on', q === im) }; im.decode().then(put, put); v.style.visibility = k === 'kotoji' ? '' : 'hidden';
}
function enter(k, el) {
  from = el; if (k !== at) place(k); const S = document.getElementById('stage'); if (!B.classList.contains('ready')) document.getElementById('load').style.backgroundImage = `url(${src(k)})`;
  B.classList.add('in'); S.hidden = false; for (const v of document.querySelectorAll('video')) v.pause(); for (const q of [document.getElementById('top'), document.getElementById('main')]) q.inert = true;
  self.__paused = false; const fail = e => { const m = document.getElementById('msg'); m.className = 'bad'; m.textContent = 'The garden didn’t load. Please refresh the page and try again.'; console.error(e) };
  if (!begun) { begun = true; self.__startView = k; setTimeout(() => import(new URL('works/kenroku-en/js/main.js', document.baseURI).href).catch(fail), calm ? 0 : 500) } else if (self.__K && self.__ready) self.__K.go(k); else self.__startView = k;
  document.getElementById('c').focus();
}
function leave() {
  if (!B.classList.contains('in')) return; document.exitPointerLock?.(); self.__paused = true; B.classList.remove('in', 'bare'); document.getElementById('stage').hidden = true;
  for (const q of [document.getElementById('top'), document.getElementById('main')]) q.inert = false; for (const v of document.querySelectorAll('video[data-src]')) if (v.seen && !Site.held()) v.play().catch(() => {}); from?.focus({ preventScroll: true });
}

Site.page('kenroku-en', {
  html: `
<style>
#kr .cap{align-items:flex-end}
#kr-pic img{opacity:0;transition:opacity .8s}#kr-pic img.on{opacity:1}
#kr-pic{cursor:pointer;position:absolute;inset:0}
#kr .cap>div{width:min(33em,100%)}
#kr::after{background:radial-gradient(95% 105% at 100% 100%,#0a0b0df2 22%,#0a0b0d00 78%),linear-gradient(#0a0b0db0,#0a0b0d00 20%,#0a0b0d00 48%,#0a0b0de0)}
#kr-places{display:grid;grid-template-columns:repeat(auto-fill,minmax(8.7em,1fr));gap:0 12px;font-size:15.5px;margin-top:10px}
#kr-places button{min-height:42px;text-align:left;white-space:nowrap;font-weight:550;text-shadow:0 1px 12px #000;color:#e4e6e1}
#kr-places button:hover,#kr-places [aria-pressed=true]{color:#fff;text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:6px}
#kr-places [aria-pressed=true]{text-decoration-color:#ff7d52}
#kr .cap h1{font-size:clamp(50px,8.2vw,150px)}
@media(max-width:820px){#kr{height:auto;min-height:0;overflow:visible;background:var(--bg)}#kr-pic{position:relative;inset:auto;height:62svh}#kr::after{inset:0 0 auto;height:62svh}#kr .cap{position:static;padding:20px var(--pad) 30px}#kr .cap h1{font-size:min(14.8vw,104px)}#kr::after{background:linear-gradient(#0a0b0db0,#0a0b0d00 24%)}}
#kr-how{background:#b5401d;color:#fff}
#kr-how dl{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;margin:clamp(28px,4vw,52px) 0 clamp(26px,3.4vw,44px)}
#kr-how dl div{display:flex;flex-direction:column-reverse;justify-content:flex-end;gap:6px}
#kr-how dd{font-size:clamp(64px,10vw,168px);line-height:.88;letter-spacing:-.03em}#kr-how dt{font-size:17px;line-height:1.4;max-width:15em}
#kr-how .two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px 5vw}#kr-how p{font-size:clamp(17px,1.35vw,20px);line-height:1.5;max-width:36em;text-wrap:pretty}
#kr-wall{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px;margin:3px 0}
#kr-wall button{position:relative;display:block;text-align:left;overflow:hidden}
#kr-wall img{width:100%;aspect-ratio:16/10;object-fit:cover;transition:transform .8s}#kr-wall button:hover img{transform:scale(1.025)}
#kr-wall span{position:absolute;inset:auto 0 0;padding:56px var(--pad) 14px;font-weight:550;line-height:1.4;background:linear-gradient(#0a0b0d00,#0a0b0de0);text-wrap:pretty}
@media(max-width:760px){#kr-wall,#kr-how .two{grid-template-columns:minmax(0,1fr)}#kr-how dl{gap:14px}#kr-how dt{font-size:15px}}
</style>
<section class="cover" id="kr" style="--k:#e2633a"><div id="kr-pic"><video muted loop playsinline preload="none" aria-hidden="true" data-src="works/kenroku-en/img/walk.mp4" data-big="works/kenroku-en/img/walk-big.mp4" style="object-position:66% 60%"></video></div>
  <div class="cap"><h1>Kenroku-en</h1><div><p>One of Japan’s three great gardens, on a clear November morning. The reflections move as you walk along the pond, and you can cross both bridges.</p>
    <div id="kr-places" role="group" aria-label="Where to start"></div>
    <div class="act"><button type="button" class="go" id="kr-go">Walk in</button><button type="button" class="pp"></button></div></div></div></section>
<section class="band" id="kr-how"><h2>Built against photographs</h2>
  <dl><div><dt>photographs of the real garden, compared side by side</dt><dd class="num">51</dd></div><div><dt>places to start from</dt><dd class="num">9</dd></div><div><dt>bridges you can cross</dt><dd class="num">2</dd></div></dl>
  <div class="two"><p>Trees, water, ground and buildings are generated by code. Rocks and surfaces start from scans by Poly Haven and ambientCG (CC0). It covers the area around Kasumigaike, the largest pond in the garden.</p>
  <p>The walk is best on a computer with a mouse. On a phone, drag in the lower left to walk and anywhere else to look around. It downloads about 17 MB the first time.</p></div></section>
<div id="kr-wall">${WALL.map(([k, t]) => `<button type="button" data-p="${k}"><img src="${src(k)}" alt="" loading="lazy" style="object-position:${P.find(q => q[0] === k)[2]}"><span>${t}</span></button>`).join('')}</div>`,

  start(r) {
    root = r; r.querySelector('#kr-places').innerHTML = P.map(([k, n]) => `<button type="button" data-p="${k}">${n}</button>`).join(''); place('kotoji');
    r.querySelector('#kr-places').onclick = e => { const b = e.target.closest('[data-p]'); if (b) place(b.dataset.p) };
    r.querySelector('#kr-go').onclick = r.querySelector('#kr-pic').onclick = () => enter(at, r.querySelector('#kr-go'));
    r.querySelector('#kr-wall').onclick = e => { const b = e.target.closest('[data-p]'); if (b) enter(b.dataset.p, b) };
    B.insertAdjacentHTML('beforeend', `<style>
body.in{overflow:hidden}
#stage{position:fixed;inset:0;z-index:20;background:#20302d;overflow:hidden;font-size:16px;line-height:1.5;color:#f2f4f1;animation:kr-open .5s}@keyframes kr-open{from{opacity:0}}
#c{position:fixed;inset:0;width:100%;height:100%;display:block;touch-action:none;outline:none;cursor:grab}
#load{position:fixed;inset:0;transition:opacity 1.4s;z-index:3;background:center/cover}
#load p{position:absolute;left:18px;bottom:26px;padding:7px 16px;border-radius:20px;background:#18201ee0;font-weight:550}#load p:empty{display:none}
#track{position:absolute;left:0;right:0;bottom:0;height:5px;background:#18201e80}#bar{height:100%;background:#ff7d52;transform:scaleX(0);transform-origin:0 0;transition:transform .3s}
.ready #load{opacity:0;pointer-events:none}
#hud{position:fixed;left:0;right:0;bottom:0;padding:34px 14px 12px;display:flex;gap:6px 18px;flex-wrap:wrap;align-items:center;justify-content:space-between;background:linear-gradient(#0000,#000a);pointer-events:none;transition:opacity .6s;text-shadow:0 1px 3px #000a}
#views{display:flex;gap:2px;overflow-x:auto;pointer-events:auto;max-width:100%;scrollbar-width:none}#views::-webkit-scrollbar{display:none}#views button{flex:none}
#hud button,#hud select,#back{font:inherit;color:inherit;background:none;border:0;border-radius:22px;padding:8px 12px;min-height:44px;cursor:pointer;white-space:nowrap}
#hud label{pointer-events:auto;white-space:nowrap}#hud button:hover,#hud select:hover{background:#ffffff2b}#hud option{color:#111}
#back{position:fixed;top:12px;right:14px;z-index:4;background:#18201ee0;padding-inline:20px;font-weight:600}#back:hover{background:#18201e}
#tip{position:fixed;top:12px;left:14px;max-width:calc(100% - 210px);padding:10px 18px;border-radius:22px;background:#18201ee0;transition:opacity 1.4s;pointer-events:none;font-weight:550;text-wrap:pretty}
.moved #tip,.bare #hud,.bare #tip{opacity:0}.bare #hud *,.bare #hud{pointer-events:none}
</style><div id="stage" hidden role="dialog" aria-label="Kenroku-en, walk"><canvas id="c" tabindex="0" aria-label="The garden in 3D"></canvas>
<div id="tip">${matchMedia('(pointer:coarse)').matches ? 'Drag in the lower left to walk, anywhere else to look around' : 'W A S D to walk. Click the picture, then move the mouse to look around. Shift goes faster, H hides the controls.'}</div>
<div id="hud"><div id="views"></div><label>Quality <select id="q"><option value="auto">Automatic</option><option value="low">Smooth</option><option value="mid">Standard</option><option value="high">Fine</option></select></label></div>
<div id="load"><p id="msg">Loading the garden</p><div id="track"><div id="bar"></div></div></div><button type="button" id="back">Leave the garden</button></div>`);
    document.getElementById('back').onclick = leave; self.__paused = true;
  },
  hide: leave,
});
}
