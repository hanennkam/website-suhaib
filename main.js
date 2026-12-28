import { track, calm, clamp01, span } from './motion.js';
const $ = (q, c = document) => c.querySelector(q), $$ = (q, c = document) => [...c.querySelectorAll(q)];
const root = document.documentElement, fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
const bar = $('#bar'), menu = $('.bar-menu');

/* scrolling */
let lenis = null;
if (!calm) import('lenis').then(({ default: Lenis }) => { lenis = new Lenis({ lerp: 0.095, autoRaf: true }); }).catch(() => {});
const jump = (to) => (lenis ? lenis.scrollTo(to, { duration: 1.6 }) : scrollTo({ top: typeof to === 'number' ? to : to.getBoundingClientRect().top + scrollY, behavior: 'instant' }));
$$('a[href^="#"]:not(.skip)').forEach((a) => a.addEventListener('click', (e) => {
  e.preventDefault(); setMenu(false);
  const to = $(a.getAttribute('href'));
  jump(to.id === 'top' ? 0 : to);
  try { history.replaceState(null, '', a.getAttribute('href')); } catch { /* sandboxed */ }
}));

/* header: hides going down, returns going up, wears the colour of the section under it */
let lastY = scrollY;
const tones = $$('[data-tone]'), hero = $('.hero');
function setMenu(open) {
  bar.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.textContent = open ? 'Close' : 'Menu';
  document.body.style.overflow = open ? 'hidden' : '';
  open ? lenis?.stop() : lenis?.start();
}
menu.addEventListener('click', () => setMenu(!bar.classList.contains('open')));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && bar.classList.contains('open')) { setMenu(false); menu.focus(); } });
matchMedia('(min-width:861px)').addEventListener('change', () => setMenu(false));
bar.addEventListener('focusin', () => bar.classList.remove('away'));

/* text prepared for motion; the readable text stays intact for screen readers */
const lead = $('.story-lead'), odo = $('#odo'), endT = $('#endT');
let words = [], glyphs = [];
const hush = (el, html) => { const t = el.textContent; el.innerHTML = `<span class="sr">${t}</span><span aria-hidden="true">${html}</span>`; return el.lastChild; };
if (!calm) {
  words = $$('.w', hush(lead, lead.textContent.split(' ').map((w) => `<span class="w">${w}</span>`).join(' ')));
  const reel = [...Array(20)].map((_, i) => `<i>${i % 10}</i>`).join('');
  hush(odo, [...odo.textContent].map((c) => (/\d/.test(c) ? `<b class="roll" data-d="${c}">${reel}</b>` : `<b>${c}</b>`)).join('')).className = 'odo';
  glyphs = $$('span', hush(endT, [...endT.textContent].map((c) => `<span>${c}</span>`).join(''))).map((el) => ({ el, v: 0 }));
  $$('.big,.proj h3,.sej-wall h3').forEach((h) => { h.innerHTML = `<span class="rise"><span>${h.innerHTML}</span></span>`; });
  $$('.bvr-field figure,.p-shot,.rec figure').forEach((f) => f.classList.add('show'));
  $$('.sej-wall>img,.dx-work li>img').forEach((im) => { const d = document.createElement('div'); d.className = 'show'; im.replaceWith(d); d.append(im); });
  $$('.rec tr').forEach((tr, i) => tr.style.setProperty('--i', i));
  $$('.bvr-field figure').forEach((f, i) => { f.dataset.par = [0.02, 0.12, 0.1, 0.03][i]; });
  const arrive = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in'); arrive.unobserve(e.target);
    if (e.target === odo) $$('.roll', odo).forEach((b, i) => { b.style.transitionDelay = `${i * 90}ms`; b.style.transform = `translateY(-${10 + +b.dataset.d}em)`; });
  }), { threshold: 0.2 });
  [odo, ...$$('.show,.big,.proj h3,.sej-wall h3,.rec table')].forEach((el) => arrive.observe(el));
}
root.classList.add('ready');

/* Dev X Media film */
const dxTrack = $('.dx-track'), pin = $('.dx-pin'), film = $('#film'), toggle = $('#filmToggle');
let wantsFilm = !calm;
const label = () => { toggle.textContent = film.paused ? 'Play film' : 'Pause film'; };
film.addEventListener('play', label); film.addEventListener('pause', label);
toggle.addEventListener('click', () => { wantsFilm = film.paused; film.paused ? film.play().catch(label) : film.pause(); label(); });
new IntersectionObserver(([e]) => { e.isIntersecting && wantsFilm ? film.play().catch(label) : film.pause(); }, { threshold: 0.2 }).observe(pin);
label();

/* everything that follows the scroll position */
const years = $('.years'), marks = $$('.years li'), pars = $$('[data-par]'), phones = $$('.phones img'), inv = $('.p-inv .p-shot');
const heroPin = $('.hero-pin'), veil = $('.hero-veil'), heroText = $$('.hero-intro,.hero-foot');
const set = (el, k, v) => el.style.setProperty(k, v);
const seen = (el) => { const r = el.getBoundingClientRect(); return { r, k: clamp01((innerHeight - r.top) / (innerHeight + r.height)) }; };
function follow() {
  const y = scrollY, vh = innerHeight;
  if (Math.abs(y - lastY) > 6) { bar.classList.toggle('away', y > lastY && y > 120); lastY = y; }
  bar.classList.toggle('solid', y > hero.offsetHeight - 80);
  const under = tones.find((t) => { const r = t.getBoundingClientRect(); return r.top <= 30 && r.bottom > 30; });
  if (under) bar.dataset.tone = under.dataset.tone;
  if (calm) return;
  if (y < hero.offsetHeight) {
    const p = hero.offsetHeight > vh * 1.2 ? track(hero) : 0;
    veil.style.opacity = span(p, 0.58, 0.8);
    heroText.forEach((t) => { t.style.opacity = 1 - span(p, 0.02, 0.18); t.style.visibility = p > 0.2 ? 'hidden' : ''; });
  }
  const lr = lead.getBoundingClientRect(), lit = ((vh * 0.88 - lr.top) / (lr.height + vh * 0.35)) * words.length;
  words.forEach((w, i) => w.classList.toggle('on', i < lit));
  const yr = years.getBoundingClientRect(), tall = innerWidth <= 860;
  const yp = clamp01((vh * 0.82 - yr.top) / (tall ? yr.height : vh * 0.45));
  set(years, '--p', yp); marks.forEach((m) => m.classList.toggle('on', tall ? yp * yr.height > m.offsetTop + 8 : yp * yr.width > m.offsetLeft + 2));
  pars.forEach((el) => { const { k } = seen(el.parentElement); set(el, '--y', `${((0.5 - k) * el.dataset.par * 2 * vh).toFixed(1)}px`); });
  phones.forEach((im, i) => { const { k } = seen(im.parentElement); set(im, '--y', `${((0.55 - k) * (i ? 300 : 120)).toFixed(1)}px`); });
  set(inv, '--p', clamp01((vh - seen(inv.parentElement).r.top) / (vh * 0.75)));
  const dq = (vh - dxTrack.getBoundingClientRect().top) / vh, open = 1 - span(dq, 0.3, 1.4);
  set(pin, '--cx', `${open * open * 33}%`); set(pin, '--cy', `${open * open * 24}%`); set(pin, '--cs', 1 + open * 0.25); set(pin, '--ct', span(dq, 1.25, 1.55));
}
let queued = false;
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; follow(); }); } };
addEventListener('scroll', queue, { passive: true }); addEventListener('resize', queue);
follow();

/* tissue comparison: shows itself once, then it is yours */
const slide = $('#slide'), range = $('input', slide);
const wipe = (v) => { range.value = v; set(slide, '--x', `${v}%`); };
let mine = false;
range.addEventListener('input', () => { mine = true; wipe(range.value); });
range.addEventListener('pointerdown', () => { mine = true; });
if (!calm) new IntersectionObserver(([e], io) => {
  if (!e.isIntersecting) return;
  io.disconnect(); const t0 = performance.now();
  const run = (t) => { const k = Math.min(1, (t - t0) / 2600); if (mine) return; wipe(50 + Math.sin(k * Math.PI * 2) * 34 * (1 - k * 0.4)); if (k < 1) requestAnimationFrame(run); };
  requestAnimationFrame(run);
}, { threshold: 0.6 }).observe(slide);

/* pointer: labels, tilting cards, screenshots, the closing line */
if (fine) {
  const tip = $('#tip'), used = new Set();
  $$('[data-tip]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const own = e.target.tagName === 'CANVAS' && !used.has(el);
      tip.classList.toggle('on', own); if (own) tip.textContent = el.dataset.tip;
      tip.style.transform = `translate(${e.clientX + 18}px,${e.clientY + 18}px)`;
    });
    el.addEventListener('pointerleave', () => tip.classList.remove('on'));
    el.addEventListener('pointerup', (e) => { if (e.target.tagName === 'CANVAS') { used.add(el); tip.classList.remove('on'); } });
  });
  if (!calm) $$('.dx-work li,.phones').forEach((el) => {
    el.dataset.tilt = '';
    el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); set(el, '--ry', `${((e.clientX - r.left) / r.width - 0.5) * 9}deg`); set(el, '--rx', `${(0.5 - (e.clientY - r.top) / r.height) * 7}deg`); });
    el.addEventListener('pointerleave', () => { set(el, '--rx', '0deg'); set(el, '--ry', '0deg'); });
  });
  const peek = $('#peek');
  $$('#more a[data-img]').forEach((a) => {
    a.addEventListener('pointerenter', () => { peek.src = a.dataset.img; peek.classList.add('on'); });
    a.addEventListener('pointerleave', () => peek.classList.remove('on'));
    a.addEventListener('pointermove', (e) => {
      const x = innerWidth * 0.956 - peek.offsetWidth, y = Math.max(12, Math.min(innerHeight - peek.offsetHeight - 12, e.clientY - peek.offsetHeight / 2));
      peek.style.transform = `translate(${x}px,${y}px)`;
    });
  });
}
if (glyphs.length) {
  const end = $('.end'); let px = null, on = false;
  end.addEventListener('pointermove', (e) => { px = e.pointerType === 'mouse' ? e.clientX : null; });
  end.addEventListener('pointerleave', () => { px = null; });
  const wave = (t) => {
    if (!on) return;
    const at = glyphs.map((g) => { const r = g.el.getBoundingClientRect(); return r.left + r.width / 2; }), reach = innerWidth * 0.13;
    glyphs.forEach((g, i) => {
      const to = px === null ? 0.5 + 0.5 * Math.sin(t / 700 - i * 0.7) : Math.exp(-(((px - at[i]) / reach) ** 2));
      g.v += (to - g.v) * 0.1;
      g.el.style.fontVariationSettings = `"wdth" ${(96 + g.v * 29).toFixed(1)},"wght" ${(480 + g.v * 340).toFixed(0)}`;
    });
    requestAnimationFrame(wave);
  };
  new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on && !was) requestAnimationFrame(wave); }).observe(end);
}
const copy = $('#copy');
copy.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText('ahmadsuu04@gmail.com'); copy.textContent = 'Copied'; } catch { copy.textContent = 'Select it instead'; }
  setTimeout(() => { copy.textContent = 'Copy'; }, 2000);
});

/* 3D: hero first, the others shortly before they are needed */
const hasGL = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
const fail = (e) => { console.warn('3D unavailable, showing photos instead.', e); root.classList.add('nogl'); };
if (!hasGL) fail('no WebGL2');
else {
  import('./scene-hero.js').then((m) => m.hero($('#heroGl'), hero)).then(queue).catch((e) => { root.classList.add('hero-still-only'); console.warn('Hero uses the still photo.', e); });
  const soon = (canvas, run) => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); run().catch(fail); } }, { rootMargin: '120% 0px' });
    io.observe(canvas);
  };

  soon($('#jerseyGl'), async () => {
    const m = await import('./scene-jersey.js'), sec = $('.bvr-track'), buttons = $$('[data-jersey]'), form = $('#kit');
    const onPick = (i) => { buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j))); form.hidden = i !== 2; $('#bvrAbout').hidden = i === 2; };
    form.addEventListener('submit', (e) => e.preventDefault());
    $('#kitNumber').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, ''); });
    const scene = await m.jerseys($('#jerseyGl'), sec, { form, name: $('#kitName'), number: $('#kitNumber'), colour: () => form.elements.kitColour.value, onPick });
    buttons.forEach((b, i) => b.addEventListener('click', () => (calm ? scene.show(i) : jump(sec.getBoundingClientRect().top + scrollY + (sec.offsetHeight - innerHeight) * ((i + 0.5) / 3)))));
  });

  soon($('#endGl'), async () => { await (await import('./scene-end.js')).ridges($('#endGl')); });

  soon($('#boothGl'), async () => {
    const m = await import('./scene-booth.js'), snap = $('#snap'), save = $('#snapSave'), msg = $('#snapMsg'), white = $('#flash'), note = msg.textContent;
    const ready = (text) => { snap.disabled = false; snap.textContent = text; };
    const start = () => { if (snap.disabled) return; snap.disabled = true; save.hidden = true; scene.shoot(); };
    const scene = await m.booth($('#boothGl'), $('.sej-track'), {
      start, status: (t) => { msg.textContent = t || note; },
      flash: () => white.animate([{ opacity: 0.8 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' }),
      reset: () => ready('Take your own strip'),
      done: (blob) => {
        ready('Take another');
        if (blob) { URL.revokeObjectURL(save.href); save.href = URL.createObjectURL(blob); save.hidden = false; }
        msg.textContent = blob ? 'There you go. Only you have this copy.' : 'With a camera, that would be you.';
      },
    });
    snap.addEventListener('click', start);
  });
}
