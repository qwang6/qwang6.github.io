/* Shiba mech: the figure in 3D (stage.js), the printed parts, the numbers, and what went wrong on the way. */
{
const D = 'works/shiba-mech/', I = D + 'img/', calm = matchMedia('(prefers-reduced-motion:reduce)').matches; let S = null, seen = false, busy = false;
Site.page('shiba-mech', {
  html: `
<style>
#sm-stage{touch-action:pan-y;user-select:none;-webkit-user-select:none}
#sm-stage canvas{position:absolute;inset:0;opacity:0;transition:opacity .9s;cursor:grab;outline-offset:-4px}#sm-stage canvas:active{cursor:grabbing}#sm-stage.on canvas{opacity:1}
#sm-stage .cap h1,#sm-stage .cap p{transition:opacity .5s}#sm-stage.apart .cap h1,#sm-stage.apart .cap p{opacity:0}
#sm-stage .cap{pointer-events:none}#sm-stage .cap button{pointer-events:auto}
#sm-stage .cap h1{font-size:clamp(50px,9.6vw,172px)}
#sm-tag{position:absolute;z-index:3;top:84px;left:var(--pad);max-width:min(20em,28vw);padding:9px 18px;border-radius:22px;background:#f3f1ec;color:#0a0b0d;font-weight:600;line-height:1.35;pointer-events:none}
#sm-tag.hint{background:#0a0b0dc7;color:var(--ink);font-weight:550}
#sm-parts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,22.2vw));gap:3px;margin:3px 0}
#sm-parts figure{position:relative;overflow:hidden;background:#17181b}#sm-parts .t{grid-row:span 2}
#sm-parts img{width:100%;height:100%;object-fit:cover}
#sm-parts figcaption{position:absolute;inset:auto 0 0;padding:52px 20px 14px;font-weight:550;line-height:1.4;background:linear-gradient(#0a0b0d00,#0a0b0de6)}
#sm-real{display:grid;grid-template-columns:repeat(2,minmax(0,1.12fr)) minmax(0,1fr);gap:3px}
#sm-real img{display:block;width:100%;height:auto}
#sm-real>div{align-self:center;padding:clamp(40px,4vw,72px) clamp(20px,2.8vw,48px)}
#sm-real p{font-size:clamp(17px,1.35vw,20px);line-height:1.5;max-width:32em;margin-top:18px;text-wrap:pretty}
#sm-num{background:#2443b8;color:#fff}
#sm-num dl{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px;margin:clamp(28px,4vw,52px) 0 clamp(26px,3.4vw,44px)}
#sm-num dl div{display:flex;flex-direction:column-reverse;justify-content:flex-end;gap:8px}
#sm-num dd{font-size:clamp(54px,8.4vw,140px);line-height:.9;letter-spacing:-.03em}#sm-num dt{font-size:17px;line-height:1.4;max-width:14em}#sm-num small{font-size:.34em;font-weight:600;margin-left:.14em;letter-spacing:0}
#sm-num .two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px 5vw}
#sm-num p,#sm-bad p,#sm-now p{font-size:clamp(17px,1.35vw,20px);line-height:1.5;max-width:36em;text-wrap:pretty}
#sm-bad{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);background:var(--paper);color:var(--pen)}
#sm-bad>img{width:100%;height:100%;object-fit:cover;min-height:340px}
#sm-bad>div{padding:clamp(40px,6vw,92px) var(--pad)}
#sm-bad h3{font-size:clamp(21px,1.8vw,27px);font-weight:700;line-height:1.25;margin:clamp(24px,2.6vw,38px) 0 6px}
@media(max-width:820px){#sm-parts{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:none}#sm-parts .t{grid-row:auto}#sm-parts figure{aspect-ratio:3/4}#sm-parts figure:not(.t){grid-column:1/-1;aspect-ratio:4/3}#sm-parts .t{order:-1}#sm-parts figcaption{padding-inline:14px;font-size:15.5px}
#sm-num dl{grid-template-columns:repeat(2,minmax(0,1fr))}#sm-num .two,#sm-bad{grid-template-columns:minmax(0,1fr)}#sm-real{grid-template-columns:repeat(2,minmax(0,1fr))}#sm-real>div{grid-column:1/-1;padding-inline:var(--pad)}#sm-bad>img{max-height:80vw}#sm-tag{top:auto;left:auto;right:var(--pad);bottom:clamp(24px,4.4vh,48px);max-width:calc(100% - 2*var(--pad) - 172px);font-size:15px}}
</style>
<section class="cover" id="sm-stage" style="--k:#5b7dff;--at:50% 40%"><picture><source media="(max-aspect-ratio:4/5)" srcset="${D}cover-tall.jpg"><img src="${D}cover.jpg" alt="A Shiba dog in the open cockpit of a white, orange and blue mech, standing on the moon"></picture>
  <div id="sm-tag" class="hint" role="status" hidden></div>
  <div class="cap"><h1>Shiba mech</h1><div><p>A Shiba at the controls of a moon-walking mech. It is 20 cm tall and made of 87 printed parts, with shoulders that turn.</p><div class="act"><button type="button" class="go" id="sm-open" aria-pressed="false" hidden>Take it apart</button></div></div></div></section>
<section id="sm-real"><img src="${I}finished-front.jpg" width="1400" height="1950" alt="The finished printed figure from the front: a Shiba at the controls of a white, orange and blue mech, on a black moon base with small crystals and a flag" loading="lazy">
  <img src="${I}finished-side.jpg" width="1400" height="1950" alt="The same figure from the side, one arm turned forward, with the rocket pack and its orange fins on its back" loading="lazy">
  <div><h2>The real one</h2><p>Printed, glued together and standing on a desk in December 2026. There is no paint on it: every color is the color of the plastic.</p><p>The picture at the top of this page is the 3D model. These are photos.</p></div></section>
<div id="sm-parts">
  <figure class="t"><img src="${I}white.jpg" alt="White printed parts laid out on a wooden table below the black moon base" loading="lazy"><figcaption>27 white parts, with the moon base at the top</figcaption></figure>
  <figure><img src="${I}black.jpg" alt="Black printed parts: cockpit, hips, arms, hoses, knee joints and small studs" loading="lazy"><figcaption>30 black parts. The arms and fists are PETG, which is tougher.</figcaption></figure>
  <figure class="t"><img src="${I}orange.jpg" alt="The orange Shiba, two forearm guards, nose cones, fins and small plates" loading="lazy"><figcaption>20 orange parts, the Shiba among them</figcaption></figure>
  <figure><img src="${I}blue.jpg" alt="Blue printed parts: hatch rim, helmet band, two shoulder trims, crystals" loading="lazy"><figcaption>9 blue parts. The big ring frames the cockpit.</figcaption></figure>
</div>
<section class="band" id="sm-num"><h2>One color at a time</h2>
  <dl><div><dt>printed parts, counting the base</dt><dd class="num">87</dd></div><div><dt>plates, each in a single color</dt><dd class="num">7</dd></div><div><dt>of printing on a Bambu Lab P2S, by the slicer’s estimate</dt><dd class="num">23<small>hours</small></dd></div><div><dt>color changes on those plates</dt><dd class="num">0</dd></div></dl>
  <div class="two"><p>Changing color in the middle of a print throws filament away every time. So the figure is cut along its color lines instead: every part is one color, and every plate is one color. Nothing is painted.</p>
  <p>It takes about 820 grams of filament. More than half of that is the base, printed solid so the top-heavy figure doesn’t tip over.</p></div></section>
<section id="sm-bad"><img src="${I}failed.jpg" alt="A print bed with black parts tangled in loose strands of filament" loading="lazy">
  <div><h2>What went wrong</h2>
    <h3>A nozzle came loose and the printer drew spaghetti</h3><p>The second try lost the same nozzle. Its shape was the problem, so it got a wider foot and a sloped inside. The new pair printed cleanly.</p>
    <h3>The belt snapped</h3><p>Two bridges in it were too thin. The belt and the plate under it are now separate pieces.</p>
    <h3>The nose cones wouldn’t let go of their supports</h3><p>A peg underneath held each cone 5 mm above the bed, and the gap filled up with plastic. The new cones sit flat on the bed, and the pegs are printed on their own.</p></div></section>
<section class="band" id="sm-now"><h2>From one picture</h2><p style="margin-top:22px">The model was built with Claude 3D Builds from a single reference picture, then reshaped until every part could be printed and put together by hand.</p></section>`,

  start(r) {
    const box = r.querySelector('#sm-stage'), tag = r.querySelector('#sm-tag'), go = r.querySelector('#sm-open'); let apart = false, t = 0;
    const say = (s, hint) => { clearTimeout(t); tag.hidden = !s; tag.textContent = s || ''; tag.classList.toggle('hint', !!hint) };
    const sync = () => S?.run(seen && !r.hidden);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync() }, { threshold: .05 }).observe(box); this.sync = sync;
    go.onclick = () => { apart = !apart; go.setAttribute('aria-pressed', apart); go.textContent = apart ? 'Put it together' : 'Take it apart'; box.classList.toggle('apart', apart); S.open(apart); if (apart) say('Tap a part to see what it is', true); else { S.choose(-1); say('') } };
    if (busy) return; busy = true;
    import(new URL(D + 'stage.js', document.baseURI).href).then(m => m.stage(box, { base: D, calm, onpick: s => say(s) })).then(s => { S = s; if (self.__smShot) self.__S = s; sync(); requestAnimationFrame(() => requestAnimationFrame(() => { box.classList.add('on'); go.hidden = false; say('Drag to turn it', true); t = setTimeout(() => say(''), 5000) })) }).catch(e => { console.error(e); say('The 3D model didn’t load. The picture and photos below still work.', true) });
  },
  show() { this.sync?.() }, hide() { S?.run(false) },
});
}
