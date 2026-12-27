/* Engine 01: the live 3D stage (engine.js), how it was made, and the five designs that were not built. */
{
const E = [
  { id: 'spike', n: 'Spike-inlet, variable cycle', c: '#ff5a1f', at: '42% 50%', d: 'A meter-long cone reaches out past the intake, and a hexagonal space truss wraps the whole body.' },
  { id: 'turbofan', n: 'High-bypass turbofan', c: '#ee3a30', at: '44% 50%', d: 'A fan more than two meters across, with the whole engine hanging from a gantry.' },
  { id: 'cans', n: 'Can-annular turbojet', c: '#e8ebf1', at: '52% 50%', d: 'Ten combustion cans, all out in the open, held in a triangular tube truss.' },
  { id: 'openrotor', n: 'Contra-rotating open rotor', c: '#4a8dff', at: '58% 50%', d: 'Eleven curved blades and nine more behind them turn in opposite directions, carried by a pylon on one side.' },
  { id: 'vector', n: 'Flat vectoring nozzle', c: '#1cc2ae', at: '64% 50%', d: 'A rectangular nozzle that tilts its thrust up and down, on a trolley that rolls along rails.' }];

Site.page('engine', {
  html: `
<section id="engine-stage" aria-label="An engine you can turn, light and take apart"></section>
<style>
#making{background:var(--paper);color:var(--pen)}
#facts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px;margin:clamp(28px,4vw,52px) 0 clamp(20px,3vw,36px)}
#facts div{display:flex;flex-direction:column-reverse;justify-content:flex-end;gap:8px}
#facts dt{font-size:15.5px;color:#3f4248;line-height:1.4;max-width:15em}
#facts dd{font-size:clamp(44px,6.4vw,104px);line-height:.95;letter-spacing:-.02em}
#facts small{font-size:.36em;font-weight:600;margin-left:.18em;letter-spacing:0}
#making img{width:100%;margin:8px 0 clamp(20px,3vw,40px)}
#steps{padding:0;list-style:none;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:24px}
#steps h3{font-size:19px;font-weight:700;border-top:3px solid var(--pen);padding-top:12px;line-height:1.3}
#steps p{font-size:16px;line-height:1.5;margin-top:6px}
@media(max-width:1000px){#steps{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:760px){#facts{grid-template-columns:repeat(2,minmax(0,1fr))}#making img{width:calc(100% + 24px);max-width:none;margin-inline:-12px}}
@media(max-width:480px){#steps{grid-template-columns:minmax(0,1fr)}}
</style>
<section class="band" id="making">
  <h2>Dimensions first, then shapes</h2>
  <dl id="facts">
    <div><dt>separate parts</dt><dd class="num">220</dd></div>
    <div><dt>pairs of parts checked for clearance</dt><dd class="num">849</dd></div>
    <div><dt>tightest clearance, at the compressor blade tips</dt><dd class="num">1.99<small>mm</small></dd></div>
    <div><dt>triangles in the full model</dt><dd class="num">2.95<small>million</small></dd></div>
  </dl>
  <img src="works/engine/img/sections.webp" alt="Side view of the engine colored by zone: casing, rotors, support frame, lines, accessories and nozzle" loading="lazy">
  <ol id="steps">
    <li><h3>Pick a design</h3><p>Six different layouts came first. The one that comes apart most cleanly won.</p></li>
    <li><h3>Lock the sizes</h3><p>One data file holds every part’s volume, position and joints, and collisions are checked with math before anything is modeled.</p></li>
    <li><h3>Model by zone</h3><p>Python builds the six zones separately. None of them may leave its locked volume.</p></li>
    <li><h3>Review it blind</h3><p>An AI reviewer that knew nothing about the project hunted for flaws, and each zone was reworked.</p></li>
    <li><h3>Move it to the web</h3><p>Down to 350,000 triangles, with shading baked in and the materials rewritten as live shaders.</p></li>
  </ol>
</section>
<style>
#concepts{padding-inline:0;padding-bottom:0}
#concepts .in{padding:0 var(--pad)}
#head{display:flex;align-items:end;gap:12px;margin-bottom:24px}
#head>div{flex:1}#head p{margin-top:12px;color:var(--dim);min-height:4.8em;max-width:44em}#head strong{color:var(--ink);font-weight:650}
.arrow{width:48px;height:48px;border-radius:50%;background:var(--ink);color:#0a0b0d;font-size:20px;line-height:1;flex:none;margin-bottom:8px}
.arrow:hover{background:var(--c)}
#reel{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;margin-bottom:3px}
#reel::-webkit-scrollbar,.tabs::-webkit-scrollbar{display:none}
#reel img{flex:0 0 100%;width:100%;aspect-ratio:16/8;object-fit:cover;scroll-snap-align:start}
.tabs{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none;margin-bottom:14px}
.tabs button{flex:1 0 auto;min-height:48px;padding:10px 14px 6px 0;text-align:left;font-weight:550;color:var(--dim);white-space:nowrap;border-top:3px solid #ffffff38}
.tabs button:hover{color:var(--ink)}.tabs button[aria-pressed=true]{color:var(--ink);border-color:var(--k)}
@media(max-width:620px){#prev{display:none}#reel img{aspect-ratio:4/3}}
</style>
<section class="band" id="concepts"><div class="in">
  <div id="head"><div><h2>Five that weren’t built</h2><p aria-live="polite"><strong id="cn"></strong><br><span id="cd"></span></p></div>
    <button type="button" class="arrow" id="prev" aria-label="Previous design">←</button><button type="button" class="arrow" id="next" aria-label="Next design">→</button></div>
  <div class="tabs" id="tabs"></div></div>
  <div id="reel" tabindex="0" role="region" aria-label="Five concept designs, scroll sideways"></div>
</section>
<style>#credit{background:var(--c);color:#14110a}#credit p{max-width:30em;font-size:clamp(20px,2.2vw,30px);line-height:1.35;font-weight:550;text-wrap:pretty}</style>
<section class="band" id="credit"><p>Shapes come from Python. Materials and flame are procedural, the stills are rendered in Blender, and the live page runs on Three.js. Every engine here is fictional and matches no real model.</p></section>`,

  async start(root) {
    const $ = s => root.querySelector(s), css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'works/engine/engine.css'; document.head.append(css);
    const js = document.createElement('script'); js.src = 'works/engine/engine.js'; js.onload = () => EngineStage($('#engine-stage'), { base: 'works/engine/' }); document.head.append(js);
    const reel = $('#reel'), tabs = $('#tabs'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches; let cur = 0, lock = 0;
    reel.innerHTML = E.map(e => `<img src="works/engine/img/${e.id}.jpg" srcset="works/engine/img/${e.id}-s.jpg 960w,works/engine/img/${e.id}.jpg 1920w" sizes="100vw" alt="Concept render of the ${e.n.toLowerCase()} design in a test cell" style="object-position:${e.at}" loading="lazy">`).join('');
    tabs.innerHTML = E.map((e, i) => `<button type="button" data-i="${i}" style="--k:${e.c}">${e.n}</button>`).join('');
    const show = i => { cur = i; $('#cn').textContent = E[i].n; $('#cd').textContent = E[i].d; for (const b of tabs.children) { const on = +b.dataset.i === i; b.setAttribute('aria-pressed', on); if (on) tabs.scrollTo({ left: b.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }) } };
    const go = i => { i = (i + E.length) % E.length; show(i); lock = Date.now() + 700; reel.scrollTo({ left: i * reel.clientWidth, behavior: calm ? 'auto' : 'smooth' }) };
    reel.addEventListener('scroll', () => { if (Date.now() < lock || !reel.clientWidth) return; const i = Math.round(reel.scrollLeft / reel.clientWidth); if (i !== cur && E[i]) show(i) }, { passive: true });
    addEventListener('resize', () => { lock = Date.now() + 200; reel.scrollTo({ left: cur * reel.clientWidth }) });
    tabs.onclick = e => { const b = e.target.closest('button'); if (b) go(+b.dataset.i) }; $('#prev').onclick = () => go(cur - 1); $('#next').onclick = () => go(cur + 1);
    reel.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); go(cur + d) } });
    show(0);
  },
});
}
