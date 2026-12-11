/* Genius.Space — новорічний лендинг: масштаб 1:1, плавний скрол, анімації, сніг */
(() => {
  const root = document.documentElement;
  root.classList.add('js');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- 1. Scale: the page is laid out in Figma px and zoomed to the viewport ---------- */
  const pageD = $('.page--d'), pageM = $('.page--m');
  const hasMobile = pageM && pageM.children.length > 0;
  let S = 1;
  const isMobile = () => hasMobile && innerWidth < 768;
  function scale() {
    const w = root.clientWidth;
    S = isMobile() ? w / 375 : w / 1440;
    root.style.setProperty('--s', S);
    if (!hasMobile && pageM) pageM.remove();
  }
  scale();
  addEventListener('resize', scale);
  const activePage = () => (isMobile() ? pageM : pageD) || document.body;

  /* ---------- 2. Smooth scroll (Lenis) ---------- */
  let lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new Lenis({ duration: 1.25, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true, wheelMultiplier: 0.95, touchMultiplier: 1.4 });
    const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (id.length < 2) { e.preventDefault(); return; }
    const t = $(id, activePage()) || $(id + "-m", activePage()) || $(id);
    if (!t) return;
    e.preventDefault();
    lenis ? lenis.scrollTo(t, { offset: 0, duration: 1.6 }) : t.scrollIntoView({ behavior: 'smooth' });
  });

  /* ---------- 3. Split headings into words for a line-by-line reveal ---------- */
  function splitWords(el) {
    let i = 0;
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const parts = n.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          parts.forEach(p => {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span'); w.className = 'w';
            const wi = document.createElement('span'); wi.className = 'wi';
            wi.style.setProperty('--i', i++); wi.textContent = p;
            w.appendChild(wi); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    };
    walk(el);
  }
  $$('[data-reveal="lines"]').forEach(splitWords);

  /* ---------- 4. Reveal on scroll ---------- */
  $$('[data-reveal]').forEach(el => {
    if (el.dataset.delay) { el.style.setProperty('--d', el.dataset.delay); return; }
    const sibs = [...el.parentElement.children].filter(c => c.hasAttribute('data-reveal'));
    if (sibs.length > 1) el.style.setProperty('--d', sibs.indexOf(el));
  });
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-in');
    io.unobserve(e.target);
    if (e.target.classList.contains('count')) countUp(e.target);
  }), { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
  $$('[data-reveal], [data-verify], .count, .strike-anim').forEach(el => io.observe(el));

  // sections in view run their ambient loops (flakes, marquee, sessions); off-screen ones pause
  const ioSec = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('in-view', e.isIntersecting)), { rootMargin: '100px' });
  $$('.sec').forEach(s => ioSec.observe(s));

  /* ---------- 5. Hero intro ---------- */
  $$('[data-hero]').forEach(el => { el.style.transitionDelay = (0.15 + +el.dataset.hero * 0.11) + 's'; });
  $$('[data-hero-stack] > *').forEach((el, i) => { el.style.transitionDelay = (0.5 + i * 0.14) + 's'; });
  const start = () => root.classList.add('loaded');
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(start);
  setTimeout(start, 1500);

  /* ---------- 6. Counters ---------- */
  function countUp(el) {
    const to = +el.dataset.to, pre = el.dataset.prefix || '', dur = 1600, t0 = performance.now();
    const step = t => {
      const p = clamp((t - t0) / dur, 0, 1), e = 1 - Math.pow(1 - p, 4);
      el.textContent = pre + Math.round(to * e);
      if (p < 1) requestAnimationFrame(step);
    };
    if (reduce) el.textContent = pre + to; else requestAnimationFrame(step);
  }

  /* ---------- 7. Countdown (both timers share one deadline) ---------- */
  const KEY = 'gs-ny-deadline';
  let deadline = +localStorage.getItem(KEY);
  if (!deadline || deadline < Date.now()) {
    deadline = Date.now() + ((6 * 24 + 22) * 60 + 44) * 60000 + 6000;
    localStorage.setItem(KEY, deadline);
  }
  const timers = $$('[data-timer]');
  function tickTimers() {
    let r = Math.max(0, Math.floor((deadline - Date.now()) / 1000));
    const v = { d: Math.floor(r / 86400), h: Math.floor(r / 3600) % 24, m: Math.floor(r / 60) % 60, s: r % 60 };
    timers.forEach(t => {
      const pad = !t.hasAttribute('data-nopad');
      $$('[data-t]', t).forEach(b => {
        const txt = pad ? String(v[b.dataset.t]).padStart(2, '0') : String(v[b.dataset.t]);
        if (b.textContent !== txt) {
          b.textContent = txt;
          b.classList.remove('tick'); void b.offsetWidth; b.classList.add('tick');
        }
      });
    });
  }
  if (timers.length) { tickTimers(); setInterval(tickTimers, 1000); }

  /* ---------- 8. Draggable sliders with arrows + dots ---------- */
  $$('[data-slider]').forEach(slider => {
    const sec = slider.closest('section') || slider.parentElement;
    const track = $('.slider__track', slider);
    const items = [...track.children];
    const dots = $('[data-dots]', sec);
    const prev = $('[data-prev]', sec), next = $('[data-next]', sec);
    let x = 0, idx = 0;
    const max = () => Math.max(0, track.scrollWidth - slider.clientWidth);
    const gap = () => parseFloat(getComputedStyle(track).columnGap) || 24;
    const stepW = () => (items[0] ? items[0].offsetWidth : 300) + gap();
    const pages = () => dots ? dots.children.length : Math.ceil(max() / stepW()) + 1;
    function set(nx, anim = true) {
      x = clamp(nx, 0, max());
      track.style.transition = anim ? 'transform 1s cubic-bezier(.22,1,.36,1)' : 'none';
      track.style.transform = `translate3d(${-x}px,0,0)`;
      const m = max(), n = pages();
      idx = m ? Math.round((x / m) * (n - 1)) : 0;
      if (dots) [...dots.children].forEach((d, i) => d.classList.toggle('on', i === idx));
      if (prev) prev.style.opacity = x <= 1 ? .45 : 1;
      if (next) next.style.opacity = x >= m - 1 ? .45 : 1;
    }
    prev && prev.addEventListener('click', () => set(x - stepW()));
    next && next.addEventListener('click', () => set(x + stepW()));
    if (dots) [...dots.children].forEach((d, i) => { d.style.cursor = 'pointer'; d.addEventListener('click', () => set(max() * i / (pages() - 1))); });
    // drag (pointer deltas are in screen px, the track is in zoomed px)
    let down = false, sx = 0, sxPos = 0, moved = 0, lastX = 0, vel = 0, lastT = 0;
    slider.addEventListener('pointerdown', e => {
      if (e.button) return;
      down = true; moved = 0; sx = e.clientX; sxPos = x; lastX = e.clientX; lastT = performance.now(); vel = 0;
      slider.classList.add('drag');
    });
    addEventListener('pointermove', e => {
      if (!down) return;
      const dx = (e.clientX - sx) / S; moved = Math.max(moved, Math.abs(dx));
      const now = performance.now(); vel = (e.clientX - lastX) / S / Math.max(1, now - lastT); lastX = e.clientX; lastT = now;
      let nx = sxPos - dx; const m = max();
      if (nx < 0) nx = nx / 3; else if (nx > m) nx = m + (nx - m) / 3; // rubber band
      track.style.transition = 'none'; track.style.transform = `translate3d(${-nx}px,0,0)`; x = nx;
    });
    addEventListener('pointerup', () => {
      if (!down) return; down = false; slider.classList.remove('drag');
      const target = x - vel * 320; const s = stepW();
      set(Math.round(target / s) * s);
    });
    slider.addEventListener('click', e => { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } }, true);
    slider.addEventListener('dragstart', e => e.preventDefault());
    set((+slider.dataset.start || 0) * stepW(), false);
    addEventListener('resize', () => set(x, false));
  });

  /* ---------- 9. "Регулярні апдейти" screenshot carousel ---------- */
  $$('[data-tg]').forEach(stage => {
    const card = stage.parentElement;
    const shots = $$('.tg__shot img', stage); // [right-side, left-side, main]
    const dots = $$('.tg__dots i', card);
    const srcs = shots.map(i => ({ src: i.getAttribute('src'), top: i.style.top, left: i.style.left }));
    // order on screen: left side, main, right side
    let order = [1, 2, 0], k = 0;
    const apply = () => {
      const seq = [order[0], order[1], order[2]];
      [1, 2, 0].forEach((slot, j) => {
        const s = srcs[seq[j]], img = shots[slot];
        img.src = s.src; img.style.top = s.top; img.style.left = s.left || '0';
        img.parentElement.classList.remove('swap'); void img.offsetWidth; img.parentElement.classList.add('swap');
      });
      dots.forEach((d, i) => d.classList.toggle('on', i === k % dots.length));
    };
    const go = dir => { order = dir > 0 ? [order[1], order[2], order[0]] : [order[2], order[0], order[1]]; k = (k + dir + dots.length) % dots.length; apply(); };
    const p = $('[data-tg-prev]', card), n = $('[data-tg-next]', card);
    p && p.addEventListener('click', () => go(-1));
    n && n.addEventListener('click', () => go(1));
    let auto = setInterval(() => go(1), 4200);
    card.addEventListener('pointerenter', () => clearInterval(auto));
    card.addEventListener('pointerleave', () => { clearInterval(auto); auto = setInterval(() => go(1), 4200); });
  });

  /* ---------- 10. Course category chips ---------- */
  $$('[data-chips]').forEach(box => {
    const sec = box.closest('section');
    box.addEventListener('click', e => {
      const c = e.target.closest('.chip'); if (!c) return;
      $$('.chip', box).forEach(x => x.classList.toggle('on', x === c));
      const cat = c.textContent.trim();
      $$('[data-cat]', sec).forEach(card => card.classList.toggle('hide', cat !== 'Всі' && card.dataset.cat !== cat));
    });
  });

  /* ---------- 11. FAQ accordion ---------- */
  $$('[data-faq]').forEach(list => list.addEventListener('click', e => {
    const q = e.target.closest('.faq__q'); if (!q) return;
    const item = q.parentElement, open = item.classList.contains('open');
    $$('.faq__item', list).forEach(i => i.classList.remove('open'));
    if (!open) item.classList.add('open');
    q.setAttribute('aria-expanded', String(!open));
  }));

  /* ---------- 12. Magnetic buttons ---------- */
  if (matchMedia('(hover:hover)').matches && !reduce) {
    $$('.magnetic, .cta').filter(b => !b.classList.contains('cta--hero')).forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        const dx = (e.clientX - r.left - r.width / 2) / S, dy = (e.clientY - r.top - r.height / 2) / S;
        b.style.transition = 'transform .3s cubic-bezier(.22,1,.36,1), box-shadow .5s, filter .5s';
        b.style.transform = `translate(${dx * .18}px, ${dy * .3}px)`;
      });
      b.addEventListener('pointerleave', () => { b.style.transition = 'transform .9s cubic-bezier(.22,1,.36,1), box-shadow .5s, filter .5s'; b.style.transform = ''; });
    });
  }

  /* ---------- 13. Scroll-driven: parallax, steps line, progress ---------- */
  const par = $$('[data-parallax],[data-parallax-local]').map(el => ({
    el, f: parseFloat(el.dataset.parallax ?? el.dataset.parallaxLocal) || 0,
    sec: el.closest('section') || el.parentElement,
    prop: el.style.transform || el.hasAttribute('data-float') ? 'translate' : 'transform'
  }));
  const draws = $$('[data-draw]');
  const bar = document.createElement('div'); bar.className = 'progress'; document.body.appendChild(bar);
  let lastY = -1, vy = 0;
  function frame() {
    const y = scrollY;
    vy += ((y - (lastY < 0 ? y : lastY)) - vy) * 0.1; lastY = y;
    const vh = innerHeight;
    if (!reduce) par.forEach(p => {
      if (!p.el.offsetParent && p.el.tagName !== 'IMG') return;
      const r = p.sec.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      const d = ((r.top + r.height / 2) - vh / 2) / S * p.f;
      if (p.prop === 'translate') p.el.style.translate = `0 ${d.toFixed(1)}px`;
      else p.el.style.transform = `translate3d(0,${d.toFixed(1)}px,0)`;
    });
    draws.forEach(el => {
      const r = el.getBoundingClientRect();
      const p = clamp((vh * 0.85 - r.top) / (r.height * 0.9), 0, 1);
      el.style.clipPath = `inset(0 0 ${(100 - p * 100).toFixed(2)}% 0)`;
    });
    const h = document.body.scrollHeight - vh;
    bar.style.transform = `scaleX(${h > 0 ? y / h : 0})`;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* ---------- 14. Falling snow ---------- */
  const cv = document.createElement('canvas'); cv.id = 'snow'; cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  let W, H, dpr, flakes = [];
  const lightSecs = () => $$('.sec', activePage()).filter(s => {
    const c = getComputedStyle(s).backgroundColor.match(/\d+(\.\d+)?/g);
    if (!c || (c[3] !== undefined && +c[3] === 0)) return false;
    return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) > 160;
  });
  let lights = [];
  // pre-rendered six-armed crystal used for the larger flakes
  const crystal = (() => {
    const c = document.createElement('canvas'), z = 64; c.width = c.height = z;
    const g = c.getContext('2d'); g.translate(z / 2, z / 2); g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -26);
      g.moveTo(0, -14); g.lineTo(-7, -21); g.moveTo(0, -14); g.lineTo(7, -21); g.stroke();
    }
    return c;
  })();
  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(clamp(W * H / 11000, 40, 150));
    while (flakes.length < n) flakes.push(mk(true));
    flakes.length = n;
    lights = lightSecs();
  }
  function mk(init) {
    const big = Math.random() < 0.09, z = Math.random();
    return {
      x: Math.random() * W, y: init ? Math.random() * H : -20,
      r: big ? 5 + Math.random() * 5 : 0.8 + z * 2.4,
      vy: 0.35 + z * 0.9 + (big ? 0.25 : 0), sway: Math.random() * Math.PI * 2, sw: 0.006 + Math.random() * 0.014,
      amp: 0.3 + Math.random() * 0.9, a: 0.35 + z * 0.55, big, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.02
    };
  }
  resize(); addEventListener('resize', resize);
  let mx = 0, wind = 0;
  addEventListener('pointermove', e => { mx = (e.clientX / W - 0.5); }, { passive: true });
  let visible = true;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; });
  let li = 0;
  function snow() {
    requestAnimationFrame(snow);
    if (!visible) return;
    if (++li % 30 === 0) lights = lightSecs();
    const ranges = lights.map(s => s.getBoundingClientRect()).filter(r => r.bottom > 0 && r.top < H);
    ctx.clearRect(0, 0, W, H);
    wind += ((mx * 0.8) - wind) * 0.02;
    const fall = clamp(vy * 0.06, -3, 6); // snow reacts to scroll speed
    for (const f of flakes) {
      f.sway += f.sw; f.rot += f.vr;
      f.x += Math.sin(f.sway) * f.amp + wind * (f.r * 0.5);
      f.y += f.vy - fall * (0.4 + f.r * 0.08);
      if (f.y > H + 20) Object.assign(f, mk(false));
      if (f.y < -30) f.y = H + 10;
      if (f.x > W + 20) f.x = -20; else if (f.x < -20) f.x = W + 20;
      const onLight = ranges.some(r => f.y > r.top && f.y < r.bottom);
      ctx.globalAlpha = f.a * (onLight ? 0.9 : 1);
      if (f.big) {
        ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot);
        if (onLight) ctx.filter = 'brightness(0) invert(78%) sepia(14%) saturate(600%) hue-rotate(190deg)';
        ctx.drawImage(crystal, -f.r, -f.r, f.r * 2, f.r * 2);
        ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = onLight ? '#b7c3e3' : '#fff'; ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  if (!reduce) requestAnimationFrame(snow); else cv.remove();
})();

/* ---------- Hero case browsers: cycle the cases shown in the stacked windows ---------- */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('[data-cases]').forEach(stack => {
    const slots = [...stack.querySelectorAll('.browser')].map(b => {
      const shot = b.querySelector('.browser__shot'), img = shot.querySelector('img'), tag = b.querySelector('.browser__tag');
      return { b, shot, img, tag, data: { src: img.getAttribute('src'), style: img.getAttribute('style') || '', tag: tag.textContent, scroll: shot.classList.contains('browser__shot--scroll') } };
    });
    let extra = []; try { extra = JSON.parse(stack.dataset.cases || '[]'); } catch (e) {}
    const cases = slots.map(s => s.data).concat(extra);
    if (cases.length < 2) return;
    cases.forEach(c => { const i = new Image(); i.src = c.src; });
    let k = 0;
    const show = (s, c) => {
      s.img.setAttribute('src', c.src); s.img.setAttribute('style', c.style);
      s.shot.classList.toggle('browser__shot--scroll', !!c.scroll);
      s.tag.textContent = c.tag;
    };
    const step = () => {
      if (document.hidden) return;
      k = (k + 1) % cases.length;
      // front window (last in DOM) changes first, the ones behind follow
      slots.slice().reverse().forEach((s, j) => {
        const c = cases[(slots.indexOf(s) + k) % cases.length];
        setTimeout(() => {
          s.b.classList.add('case-out');
          setTimeout(() => { show(s, c); s.b.classList.remove('case-out'); s.b.classList.add('case-in');
            setTimeout(() => s.b.classList.remove('case-in'), 700); }, 450);
        }, j * 140);
      });
    };
    if (!reduce) setInterval(step, 4500);
  });
})();
