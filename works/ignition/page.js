/* Ignition: the ten-second film and five stills, all rendered in Blender Cycles. */
Site.page('ignition', {
  html: `
<style>
#film{height:min(100svh,56.25vw);min-height:0}
#film::after{background:linear-gradient(#0a0b0db0,#0a0b0d00 18%)}#film .pp{position:absolute;z-index:2;right:var(--pad);bottom:22px}
#ig{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px 6vw;align-items:start}
#ig h1{font-size:clamp(54px,10vw,170px);font-stretch:116%;letter-spacing:-.045em;line-height:.86;margin-left:-.05em}
#ig p{font-size:clamp(18px,1.5vw,22px);line-height:1.5;max-width:32em;text-wrap:pretty}#ig p+p{margin-top:14px}
#wall{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px;margin-bottom:3px}
#wall figure{position:relative;overflow:hidden}
#wall img{width:100%;aspect-ratio:16/10;object-fit:cover}
#wall figure:first-child{grid-column:1/-1}#wall figure:first-child img{aspect-ratio:16/9}
#wall figcaption{position:absolute;inset:auto 0 0;padding:52px var(--pad) 14px;font-weight:550;line-height:1.4;background:linear-gradient(#0a0b0d00,#0a0b0de6);text-wrap:pretty}
@media(max-width:760px){#ig,#wall{grid-template-columns:minmax(0,1fr)}#wall figure:first-child img{aspect-ratio:4/3;object-position:62% 50%}#film{height:auto;min-height:0;aspect-ratio:4/3}}
</style>
<section class="cover" id="film" style="--k:#ff7a3c;--at:50% 50%"><img src="works/ignition/film-poster.jpg" srcset="works/ignition/film-poster.jpg 1920w,works/ignition/film-poster-4k.jpg 3840w" sizes="100vw" alt="The engine’s intake and fan, in a dark test cell"><video muted loop playsinline preload="none" data-src="works/ignition/film.mp4" data-big="works/ignition/film-4k.mp4" aria-label="Ten-second film: the camera circles from the spinning fan to the nozzle, the nozzle closes, the afterburner lights, the nozzle opens again"></video><button type="button" class="pp"></button></section>
<section class="band"><div id="ig"><h1>Ignition</h1><div><p>From a slow-turning fan to full afterburner in ten seconds. There is no sound.</p><p>This is the full engine, all 2.95 million triangles of it, rendered with Blender’s Cycles on an M5 Ultra. The film is 240 frames in 4K and took 2 hours and 40 minutes.</p><p>The version you can take apart in the browser is <a href="#engine">Engine 01</a>.</p></div></div></section>
<div id="wall">
  <figure><img src="works/ignition/render-hero.jpg" srcset="works/ignition/render-hero-s.jpg 1100w,works/ignition/render-hero.jpg 1920w,works/ignition/render-hero-4k.jpg 3840w" sizes="100vw" alt="The engine at full afterburner, with a string of bright spots in the flame" loading="lazy"><figcaption>Full afterburner. The string of bright spots is shock waves: supersonic gas squeezing and swelling again and again outside the nozzle.</figcaption></figure>
  <figure><img src="works/ignition/render-intake.jpg" alt="Wide fan blades and a cone with a white curve inside a polished intake lip" loading="lazy"><figcaption>The intake, with 21 wide fan blades and a sound-absorbing wall</figcaption></figure>
  <figure><img src="works/ignition/render-mid.jpg" alt="Lines, clamps and two black control boxes along the middle of the engine" loading="lazy"><figcaption>Midsection: lines, clamps, control boxes and the gold heat blanket</figcaption></figure>
  <figure><img src="works/ignition/render-nozzle.jpg" alt="Gold, violet and blue oxide colors on the outer nozzle petals" loading="lazy"><figcaption>The 18 outer petals, colored by oxidation at high temperature</figcaption></figure>
  <figure><img src="works/ignition/render-belly.jpg" alt="Gearbox, oil tank, crossed struts and wiring under the engine" loading="lazy"><figcaption>Underneath: gearbox on the left, oil tank on the right, adjustable struts in front</figcaption></figure>
</div>` });
