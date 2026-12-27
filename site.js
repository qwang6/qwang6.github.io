/* The shell: menu, home page, Work page, and one page per work. Works come from works.js.
   A work's page.js calls Site.page(id, { html, start(root), show(root), hide(root) }); it loads the first time the page is opened.
   Addresses: #engine opens a work. #work is every work; #work/prints one kind; ?year=2026, ?q=words and so on narrow it further. #about is the end of the home page. */
{
const $ = s => document.querySelector(s), main = $('#main'), home = $('#home'), index = $('#index'), top_ = $('#top');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, thrifty = !!navigator.connection?.saveData, tall = matchMedia('(max-aspect-ratio:4/5)');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const year = w => (w.date || '').slice(0, 4), ALL = [...WORKS].sort((a, b) => (b.date || '').localeCompare(a.date || '')), byId = new Map(WORKS.map(w => [w.id, w]));
const kindName = new Map(KINDS), ofKind = k => ALL.filter(w => w.kind === k), KINDS_ON = KINDS.filter(([k]) => ofKind(k).length), YEARS = [...new Set(ALL.map(year))].filter(Boolean);
const front = (self.FRONT || []).map(id => byId.get(id)).filter(Boolean), FIRST = front.length ? front : ALL.slice(0, 5);
const pages = {}, started = new Set();

/* ---------- moving pictures: they run only while on screen, and stop for good once paused */
let held = calm || thrifty;
const sharp = () => innerWidth * devicePixelRatio > 2100;       // a big or high-density window gets the 4K file, if the work has one
const wake = v => { if (!v.src) v.src = tall.matches && v.dataset.tall || sharp() && v.dataset.big || v.dataset.src; v.play().catch(() => {}) };
const sight = new IntersectionObserver(L => { for (const e of L) { const v = e.target; v.seen = e.isIntersecting; v.seen && !held && !document.body.classList.contains('in') ? wake(v) : v.pause() } }, { threshold: .3 });
const buttons = () => { for (const b of document.querySelectorAll('.pp')) { b.classList.toggle('off', held); b.setAttribute('aria-label', held ? 'Play the moving pictures' : 'Pause the moving pictures') } };
document.addEventListener('click', e => { if (!e.target.closest('.pp')) return; held = !held; buttons(); for (const v of document.querySelectorAll('video[data-src]')) held ? v.pause() : v.seen && wake(v) });
const watch = root => { for (const v of root.querySelectorAll('video[data-src]')) { v.addEventListener('playing', () => v.classList.add('on'), { once: true }); sight.observe(v) } buttons() };

/* ---------- small pictures: works/<id>/thumb.webp, or the cover if there is none */
const thumb = w => `<img src="works/${w.id}/thumb.webp" data-w="${w.id}" alt="" width="1080" height="720" loading="lazy" decoding="async">`;
document.addEventListener('error', e => { const i = e.target, w = i.dataset && byId.get(i.dataset.w); if (w && !i.src.endsWith(w.cover.still)) i.src = w.cover.still }, true);

/* ---------- a work as a full window */
const picture = (w, first) => { const c = w.cover; return `<picture>${c.tallStill ? `<source media="(max-aspect-ratio:4/5)" srcset="${c.tallStill}">` : ''}<img src="${c.still}" ${c.stillBig ? `srcset="${c.still} 1920w,${c.stillBig} 3840w" sizes="max(100vw,178vh)" ` : ''}alt="" ${first ? 'fetchpriority="high"' : 'loading="lazy"'}></picture>${c.loop ? `<video muted loop playsinline preload="none" aria-hidden="true" data-src="${c.loop}"${c.big ? ` data-big="${c.big}"` : ''}${c.tallLoop ? ` data-tall="${c.tallLoop}"` : ''}></video>` : ''}` };
const cover = (w, i, next) => `<section class="cover${next ? ' next' : ''}" style="--k:${w.color};--at:${w.cover.at || '50% 50%'}">${picture(w, !i && !next)}<div class="cap"><h2${w.title.length > 10 ? ` class="long" style="--n:${w.title.length}"` : ''}><a href="#${w.id}">${esc(w.title)}</a></h2><div><p>${esc(w.line)}</p><div class="act"><a class="go" href="#${w.id}" tabindex="-1" aria-hidden="true">${esc(w.go)}</a>${w.cover.loop ? '<button type="button" class="pp"></button>' : ''}</div></div></div></section>`;
const after = w => { const same = ofKind(w.kind), L = same.length > 1 ? same : ALL, n = L[(L.indexOf(w) + 1) % L.length], k = kindName.get(w.kind);
  return (n !== w ? cover(n, 1, true) : '') + `<nav class="more" aria-label="More work">${same.length > 1 ? `<a href="#work/${w.kind}">All ${same.length} in ${esc(k)}</a>` : ''}<a href="#work">All ${ALL.length} works</a></nav>` };

/* ---------- menu and home page. The menu stays the same however many works there are. */
top_.innerHTML = `<div class="in"><a class="me" href="#">Eric</a><a id="crumb" hidden></a></div><a href="#work" id="to-work">Work<span class="num">${ALL.length}</span></a><a href="#about" id="to-about">About</a><button type="button" id="seek" aria-label="Search the works" title="Search the works ( / )"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.8"/><path d="m15.8 15.8 5 5"/></svg></button>`;
$('#covers').innerHTML = FIRST.map((w, i) => cover(w, i)).join('');
const row = (href, name, L) => `<a href="${href}" style="--k:${L[0].color}"><span>${esc(name)}</span><span class="num">${L.length}</span><span class="pics">${L.slice(0, 3).reverse().map(thumb).join('')}</span></a>`;
$('#kinds').innerHTML = row('#work', 'All work', ALL) + KINDS_ON.map(([k, n]) => row('#work/' + k, n, ofKind(k))).join('');
watch(home);

/* ---------- the Work page */
const q = $('#q'), out = $('#out'), res = $('#res'), peek = $('#peek'), byYear = $('#by-year'), cards = new Map();
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f’']/g, '').toLowerCase(), fold = s => plain(s) + ' ' + plain(s).replace(/[-–/.]/g, '');
const words = new Map(ALL.map(w => [w, { t: ' ' + fold(w.title), all: ' ' + fold([w.title, w.line, kindName.get(w.kind) || '', w.tags || '', w.date || ''].join(' ')).replace(/[^\p{L}\p{N}-]+/gu, ' ') }]));
let S = { kind: '', year: '', q: '' }, look = 'pictures', found = []; try { if (localStorage.look === 'list') look = 'list' } catch {}
const score = (w, T) => { let n = 0; const { t, all } = words.get(w); for (const x of T) { const p = t.startsWith(' ' + x) ? 5 : t.includes(' ' + x) ? 4 : t.includes(x) ? 3 : all.includes(' ' + x) ? 2 : x.length > 2 && all.includes(x) ? 1 : 0; if (!p) return 0; n += p } return n };
const pick = s => { const tokens = plain(s.q).split(/[\s,]+/).filter(Boolean); let L = ALL.filter(w => (!s.kind || w.kind === s.kind) && (!s.year || year(w) === s.year)); if (tokens.length) L = L.map(w => [score(w, tokens), w]).filter(r => r[0]).sort((a, b) => b[0] - a[0]).map(r => r[1]); return L };
const address = s => { const p = new URLSearchParams(); if (s.year) p.set('year', s.year); if (s.q.trim()) p.set('q', s.q.trim()); const t = p.toString(); return '#work' + (s.kind ? '/' + s.kind : '') + (t ? '?' + t : '') };
const card = w => { let c = cards.get(w); if (!c) { c = document.createElement('a'); c.className = 'card'; c.href = '#' + w.id; c.style.setProperty('--k', w.color); c.innerHTML = thumb(w) + `<span class="t"><b>${esc(w.title)}</b><span class="k">${esc(kindName.get(w.kind) || '')}</span><span class="y num">${year(w)}</span></span>`; c.work = w; cards.set(w, c) } return c };
const show = w => { if (!w || look !== 'list') return; const i = peek.firstElementChild; i.dataset.w = w.id; i.src = `works/${w.id}/thumb.webp`; peek.lastElementChild.textContent = w.line };
function render() {
  found = pick(S); const any = pick({ ...S, kind: '' }), else_ = any.length - found.length, nodes = []; let y = null; const split = !S.q && !S.year && YEARS.length > 1;
  for (const w of found) { if (split && year(w) !== y) { y = year(w); const h = document.createElement('h2'); h.innerHTML = `<span>${y || 'Undated'}</span><small class="num">${found.filter(v => year(v) === y).length}</small>`; nodes.push(h) } nodes.push(card(w)) }
  if (!found.length) { const p = document.createElement('div'); p.id = 'none'; p.innerHTML = `<p>Nothing here matches${S.q ? ` “${esc(S.q.trim())}”` : ''}${S.kind ? ` in ${esc(kindName.get(S.kind))}` : ''}${S.year ? ` from ${S.year}` : ''}.</p>${S.kind && else_ ? `<a href="${esc(address({ ...S, kind: '' }))}">Show ${else_ === 1 ? 'the one match' : `the ${else_} matches`} in other kinds</a><br>` : ''}<a href="#work">Show all ${ALL.length} works</a>`; nodes.push(p) }
  out.replaceChildren(...nodes); out.classList.toggle('few', found.length < 4); res.classList.toggle('list', look === 'list' && !!found.length); show(found[0]);
  const link = (k, n) => { const c = k ? any.filter(w => w.kind === k).length : any.length; return `<a href="${esc(address({ ...S, kind: k }))}"${k === S.kind ? ' aria-current="true"' : ''}${c ? '' : ' class="none"'}>${esc(n)}<span class="num">${c}</span></a>` };
  const row = $('#by-kind'), had = row.contains(document.activeElement); row.innerHTML = link('', 'All') + KINDS_ON.filter(([k]) => !S.q || k === S.kind || any.some(w => w.kind === k)).map(([k, n]) => link(k, n)).join(''); if (had) row.querySelector('[aria-current]')?.focus({ preventScroll: true });
  byYear.value = S.year; $('#clear').hidden = !S.q; $('#found').textContent = found.length === 1 ? '1 work' : found.length + ' works';
  for (const b of $('#as').children) b.setAttribute('aria-pressed', b.dataset.v === look);
}
byYear.hidden = YEARS.length < 2; byYear.innerHTML = '<option value="">Any year</option>' + YEARS.map(y => `<option>${y}</option>`).join('');
q.placeholder = `Search ${ALL.length} works`;
const put = (how, h) => { try { history[how + 'State'](how === 'push' ? null : history.state, '', location.href.split('#')[0] + h) } catch { if (how === 'push') location.hash = h } };
const head = () => Math.max(0, $('#find').offsetTop + $('#find').offsetHeight - top_.offsetHeight);          // where the kinds reach the menu
const narrow = d => { S = { ...S, ...d }; render(); put('replace', address(S)); if (scrollY > head()) scrollTo({ top: head(), behavior: 'instant' }) };
q.addEventListener('input', () => narrow({ q: q.value }));
q.addEventListener('keydown', e => { if (e.isComposing) return; if (e.key === 'Escape') { if (q.value) { e.preventDefault(); q.value = ''; narrow({ q: '' }) } else q.blur() } if (e.key === 'ArrowDown') { e.preventDefault(); out.querySelector('.card')?.focus() } });
$('#find').addEventListener('submit', e => { e.preventDefault(); if (S.q && found[0]) location.hash = found[0].id });
$('#clear').onclick = () => { q.value = ''; narrow({ q: '' }); q.focus() };
byYear.onchange = () => narrow({ year: byYear.value });
$('#as').onclick = e => { const v = e.target.dataset.v; if (!v) return; look = v; try { localStorage.look = v } catch {} render() };
for (const t of ['pointerover', 'focusin']) out.addEventListener(t, e => show(e.target.closest('.card')?.work));
function seek() { if (now !== index) { put('push', '#work'); open() } else scrollTo({ top: 0, behavior: 'instant' }); q.focus(); q.select() }
$('#seek').onclick = seek;
addEventListener('keydown', e => { if (document.body.classList.contains('in') || e.defaultPrevented) return; const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable; if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey || e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) { e.preventDefault(); seek() } });

/* ---------- which page is open */
self.Site = { page: (id, def) => { pages[id] = def }, held: () => held, sight };
const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.append(s) });
const where = {}; let soft = false, now = null, turn = 0, step = '', steps = 0;               // where: how far down each step of the visit was, for the way back
async function open(first, again) {
  let h = location.hash.slice(1); try { h = decodeURIComponent(h) } catch {}
  let [path, find = ''] = h.split(/\?(.*)/s); if (KINDS_ON.some(([k]) => k === path) && !byId.has(path)) { path = 'work/' + path; put('replace', '#' + path) }        // the old addresses of the kinds
  const [a, b = ''] = path.split('/'), w = byId.get(a), all = !w && a === 'work', my = ++turn, was = now; let root = all ? index : home;
  if (w) {
    root = document.getElementById('p-' + w.id);
    if (!root) {
      try { if (!pages[w.id]) await load(`works/${w.id}/page.js`) } catch (e) { console.error(e); if (my === turn) location.hash = ''; return }
      if (my !== turn) return;
      root = document.createElement('article'); root.id = 'p-' + w.id; root.hidden = true; root.innerHTML = pages[w.id].html + after(w); main.append(root)
    }
  }
  if (all) { const p = new URLSearchParams(location.hash.split('?')[1] || ''); S = { kind: KINDS_ON.some(([k]) => k === b) ? b : '', year: YEARS.includes(p.get('year')) ? p.get('year') : '', q: p.get('q') || '' }; if (q.value.trim() !== S.q) q.value = S.q; render() }
  const stay = all && now === index && soft ? Math.min(scrollY, head()) : 0;
  if (now !== root) { if (now && pages[now.id.slice(2)]) pages[now.id.slice(2)].hide?.(now); for (const v of main.children) if (v.tagName !== 'STYLE') v.hidden = v !== root; now = root }
  const crumb = $('#crumb'), on = (e, v) => v ? e.setAttribute('aria-current', v) : e.removeAttribute('aria-current');
  crumb.hidden = !w; if (w) { crumb.textContent = kindName.get(w.kind) || ''; crumb.href = '#work/' + w.kind }
  on($('#to-work'), all ? 'page' : w ? 'true' : ''); on($('#to-about'), '');
  document.title = w ? `${w.title}, Eric’s work` : all ? `${S.kind ? kindName.get(S.kind) : 'All works'}, Eric’s work` : 'Eric’s work';
  if (w && !started.has(w.id)) { started.add(w.id); watch(root); pages[w.id].start?.(root) } if (w) pages[w.id].show?.(root);
  let id = history.state?.id; const back = !again && id in where; if (!id) { id = Date.now() + '-' + ++steps; try { history.replaceState({ id }, '') } catch {} } step = id;
  scrollTo({ top: back ? where[id] : a === 'about' ? $('#about').offsetTop - top_.offsetHeight + 2 : stay, behavior: 'instant' }); soft = false;
  bar(); if (!first && was !== root) { const c = back && all && was?.id.startsWith('p-') && cards.get(byId.get(was.id.slice(2))); (c && c.isConnected ? c : main).focus({ preventScroll: true }) }
}
// the menu stays in sight: clear over the first picture, on a dark bar everywhere below it
const bar = () => { top_.classList.toggle('bar', now === index || scrollY > 40); if (now === home) { const a = $('#about'); scrollY + innerHeight * .6 > a.offsetTop ? $('#to-about').setAttribute('aria-current', 'true') : $('#to-about').removeAttribute('aria-current') } };
addEventListener('scroll', () => { if (step === history.state?.id) where[step] = scrollY; bar() }, { passive: true });
history.scrollRestoration = 'manual'; addEventListener('hashchange', () => open());
document.addEventListener('click', e => { const a = e.target.closest?.('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return; soft = !!a.closest('#by-kind'); if (a.classList.contains('me')) { e.preventDefault(); if (location.hash) location.hash = ''; else scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }) } else if (a.hash === location.hash) open(false, true) });
open(true);
}
