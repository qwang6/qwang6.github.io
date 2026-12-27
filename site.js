/* The shell: menu, home page, and one page per work. Works come from works.js.
   A work's page.js calls Site.page(id, { html, start(root), show(root), hide(root) }); it loads the first time the page is opened.
   Addresses: #engine opens a work, #machines shows the works of one kind, #about jumps to the last section of the home page. */
{
const $ = s => document.querySelector(s), main = $('#main'), home = $('#home'), top_ = $('#top');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, thrifty = !!navigator.connection?.saveData, tall = matchMedia('(max-aspect-ratio:4/5)');
const pages = {}, started = new Set(), ofKind = k => WORKS.filter(w => w.kind === k), KINDS_ON = KINDS.filter(([k]) => ofKind(k).length);
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/* ---------- moving pictures: they run only while on screen, and stop for good once paused */
let held = calm || thrifty;
const sharp = () => innerWidth * devicePixelRatio > 2100;       // a big or high-density window gets the 4K file, if the work has one
const wake = v => { if (!v.src) v.src = tall.matches && v.dataset.tall || sharp() && v.dataset.big || v.dataset.src; v.play().catch(() => {}) };
const sight = new IntersectionObserver(L => { for (const e of L) { const v = e.target; v.seen = e.isIntersecting; v.seen && !held && !document.body.classList.contains('in') ? wake(v) : v.pause() } }, { threshold: .3 });
const buttons = () => { for (const b of document.querySelectorAll('.pp')) { b.classList.toggle('off', held); b.setAttribute('aria-label', held ? 'Play the moving pictures' : 'Pause the moving pictures') } };
document.addEventListener('click', e => { if (!e.target.closest('.pp')) return; held = !held; buttons(); for (const v of document.querySelectorAll('video[data-src]')) held ? v.pause() : v.seen && wake(v) });
const watch = root => { for (const v of root.querySelectorAll('video[data-src]')) { v.addEventListener('playing', () => v.classList.add('on'), { once: true }); sight.observe(v) } buttons() };

/* ---------- a work as a full window */
const picture = (w, first) => { const c = w.cover; return `<picture>${c.tallStill ? `<source media="(max-aspect-ratio:4/5)" srcset="${c.tallStill}">` : ''}<img src="${c.still}" ${c.stillBig ? `srcset="${c.still} 1920w,${c.stillBig} 3840w" sizes="max(100vw,178vh)" ` : ''}alt="" ${first ? 'fetchpriority="high"' : 'loading="lazy"'}></picture>${c.loop ? `<video muted loop playsinline preload="none" aria-hidden="true" data-src="${c.loop}"${c.big ? ` data-big="${c.big}"` : ''}${c.tallLoop ? ` data-tall="${c.tallLoop}"` : ''}></video>` : ''}` };
const cover = (w, i, next) => `<section class="cover${next ? ' next' : ''}" data-kind="${w.kind}" style="--k:${w.color};--at:${w.cover.at || '50% 50%'}">${picture(w, !i && !next)}<div class="cap"><h2><a href="#${w.id}">${esc(w.title)}</a></h2><div><p>${esc(w.line)}</p><div class="act"><a class="go" href="#${w.id}" tabindex="-1" aria-hidden="true">${esc(w.go)}</a>${w.cover.loop ? '<button type="button" class="pp"></button>' : ''}</div></div></div></section>`;
$('#covers').innerHTML = WORKS.map((w, i) => cover(w, i)).join(''); watch(home);
top_.innerHTML = '<a href="#" data-to="home">Eric</a>' + KINDS_ON.map(([k, n]) => `<a href="#${ofKind(k).length > 1 ? k : ofKind(k)[0].id}" data-kind="${k}">${n}</a>`).join('') + '<a href="#about">About</a>';

/* ---------- pages */
self.Site = { page: (id, def) => { pages[id] = def }, held: () => held, sight };
const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.append(s) });
let now = null, homeY = 0, turn = 0;
async function open(first) {
  const h = decodeURIComponent(location.hash.slice(1)), w = WORKS.find(q => q.id === h), my = ++turn; let root = home;
  if (now === home) homeY = first ? 0 : keepY;
  if (w) {
    root = document.getElementById('p-' + w.id);
    if (!root) {
      try { if (!pages[w.id]) await load(`works/${w.id}/page.js`) } catch (e) { console.error(e); if (my === turn) location.hash = ''; return }
      if (my !== turn) return;
      root = document.createElement('article'); root.id = 'p-' + w.id; root.hidden = true; const n = WORKS[(WORKS.indexOf(w) + 1) % WORKS.length];
      root.innerHTML = pages[w.id].html + (n !== w ? cover(n, 1, true) : ''); main.append(root)
    }
  }
  const kind = !w && KINDS_ON.some(([k]) => k === h) ? h : '';
  if (now !== root) { if (now && now !== home) pages[now.id.slice(2)]?.hide?.(now); for (const v of main.children) v.hidden = v !== root; now = root }
  if (!w) for (const c of $('#covers').children) c.hidden = !!kind && c.dataset.kind !== kind;
  for (const a of top_.children) { const on = w ? a.dataset.kind === w.kind : kind && a.dataset.kind === kind; on ? a.setAttribute('aria-current', w ? 'page' : 'true') : a.removeAttribute('aria-current') }
  document.title = w ? `${w.title}, Eric’s work` : 'Eric’s work';
  if (w && !started.has(w.id)) { started.add(w.id); watch(root); pages[w.id].start?.(root) } if (w) pages[w.id].show?.(root);
  scrollTo({ top: h === 'about' ? $('#about').offsetTop : w || kind || fresh ? 0 : homeY, behavior: 'instant' }); fresh = false;
  bar(); if (!first) main.focus({ preventScroll: true });
}
// the menu stays in sight: clear over the first picture, on a dark bar everywhere below it
const bar = () => { top_.classList.toggle('bar', scrollY > 40); if (now === home) { const a = $('#about'), here = scrollY + innerHeight * .6 > a.offsetTop && /^(#about)?$/.test(location.hash); const l = top_.lastElementChild; here ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current') } };
let keepY = 0, fresh = false; addEventListener('scroll', () => { if (now === home) keepY = scrollY; bar() }, { passive: true });
history.scrollRestoration = 'manual'; addEventListener('hashchange', () => open());
top_.addEventListener('click', e => { const a = e.target.closest('a'); if (!a) return; fresh = a.dataset.to === 'home'; if (fresh) { e.preventDefault(); if (location.hash) location.hash = ''; else { keepY = 0; for (const c of $('#covers').children) c.hidden = false; scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); fresh = false } } else if (a.hash === location.hash) open() });
open(true);
}
