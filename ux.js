/* ux.js — navbar active-section tracking + first-visit welcome modal.
   Self-contained, no dependencies. Relies only on existing markup:
   nav, .links a[href^="#"], #lang, .band[id], and html[lang] (set by the
   main inline script). Bilingual text uses the site's existing
   <span lang="en|ar"> pattern, so a language switch re-translates via CSS. */
(() => {
  'use strict';
  const root = document.documentElement;
  const nav = document.querySelector('nav');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- 1. Sticky-header height -> --nav-h (used by scroll-margin-top) ---------- */
  const syncNavHeight = () => {
    if (nav) root.style.setProperty('--nav-h', nav.offsetHeight + 'px');
  };
  syncNavHeight();
  if (nav && 'ResizeObserver' in window) new ResizeObserver(syncNavHeight).observe(nav);

  /* ---------- 2. Active nav link for the section in view ---------- */
  const links = [...document.querySelectorAll('nav .links a[href^="#"]')];
  const linkFor = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
  const sections = [...document.querySelectorAll('.band[id]')]; // includes #top so the hero clears the highlight

  const setActive = id => {
    links.forEach(a => {
      const on = a === linkFor.get(id);
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  };

  if ('IntersectionObserver' in window && sections.length) {
    const visible = new Set();
    let current = null;
    const atBottom = () =>
      window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    const update = () => {
      // Last section (document order) crossing the 20%–40% viewport band wins;
      // at the very bottom force the last section (short Contact may never reach the band).
      let id = null;
      if (atBottom()) id = sections[sections.length - 1].id;
      else for (const s of sections) if (visible.has(s.id)) id = s.id;
      if (id && id !== current) { current = id; setActive(id); }
    };
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => (e.isIntersecting ? visible.add(e.target.id) : visible.delete(e.target.id)));
      update();
    }, { rootMargin: '-20% 0px -60% 0px', threshold: 0 });
    sections.forEach(s => io.observe(s));

    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { ticking = false; update(); });
    }, { passive: true });
  }

  /* ---------- 3. Welcome modal (once per browser session) ---------- */
  const KEY = 'welcomeShown';
  const CV_URL = 'Ali-Alhejji-CV.pdf'; // same file as the hero "Download CV" button
  const store = {
    get() { try { return sessionStorage.getItem(KEY); } catch (e) { return null; } },
    set() { try { sessionStorage.setItem(KEY, '1'); } catch (e) { /* storage blocked: show once per load */ } }
  };
  if (store.get()) return;

  const t = (en, ar) => `<span lang="en">${en}</span><span lang="ar">${ar}</span>`;
  const wrap = document.createElement('div');
  wrap.className = 'wm';
  wrap.hidden = true;
  wrap.innerHTML = `
    <div class="wm-backdrop" data-wm-close></div>
    <div class="wm-card" role="dialog" aria-modal="true" aria-labelledby="wm-title" aria-describedby="wm-body" tabindex="-1">
      <button type="button" class="wm-x" data-wm-close>
        <span class="sr-only">${t('Close', 'إغلاق')}</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
      <h2 id="wm-title">${t('Welcome to my personal website 👋', 'أهلاً بك في موقعي الشخصي 👋')}</h2>
      <p id="wm-body">${t(
        "I'm Ali, a Risk Management and Business Continuity student at Imam Abdulrahman Bin Faisal University. Feel free to explore my work and CV.",
        'أنا علي، طالب إدارة مخاطر واستمرارية أعمال في جامعة الإمام عبدالرحمن بن فيصل. تفضّل بالاطلاع على أعمالي وسيرتي الذاتية.'
      )}</p>
      <div class="btns">
        <a class="btn main" href="#projects" data-wm-projects>${t('View my projects', 'استعرض أعمالي')}</a>
        <a class="btn ghost" href="${CV_URL}" target="_blank" rel="noopener" data-wm-cv>${t('My CV', 'السيرة الذاتية')}</a>
      </div>
      <button type="button" class="wm-lang" data-wm-lang>${t('العربية', 'English')}</button>
    </div>`;
  document.body.appendChild(wrap);

  const card = wrap.querySelector('.wm-card');
  const FOCUSABLE = 'a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])';
  const DURATION = 300; // matches the longest CSS transition
  let lastFocus = null;
  let inerted = [];

  const focusables = () => [...card.querySelectorAll(FOCUSABLE)].filter(el => el.offsetParent !== null);

  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    const f = focusables();
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === card)) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  };

  function open() {
    store.set();
    lastFocus = document.activeElement;
    // Make the page behind non-interactive for mouse, keyboard and screen readers.
    inerted = [...document.body.children].filter(el => el !== wrap && el.tagName !== 'SCRIPT' && !el.inert);
    inerted.forEach(el => { el.inert = true; });
    const sbw = window.innerWidth - root.clientWidth; // avoid layout shift when hiding the scrollbar
    if (sbw > 0) document.body.style.paddingInlineEnd = sbw + 'px';
    root.classList.add('wm-lock');
    wrap.hidden = false;
    void wrap.offsetWidth; // commit the hidden->shown change so the transition runs
    wrap.classList.add('is-open');
    card.focus({ preventScroll: true });
    document.addEventListener('keydown', onKey);
  }

  function close(after) {
    if (wrap.hidden || !wrap.classList.contains('is-open')) return;
    document.removeEventListener('keydown', onKey);
    wrap.classList.remove('is-open');
    inerted.forEach(el => { el.inert = false; });
    inerted = [];
    root.classList.remove('wm-lock');
    document.body.style.paddingInlineEnd = '';
    if (lastFocus && lastFocus !== document.body && typeof lastFocus.focus === 'function') {
      lastFocus.focus({ preventScroll: true });
    }
    const finish = () => { wrap.hidden = true; };
    if (reduceMotion.matches) finish(); else setTimeout(finish, DURATION);
    if (typeof after === 'function') after();
  }

  wrap.addEventListener('click', e => {
    if (e.target.closest('[data-wm-close]')) { close(); return; }
    if (e.target.closest('[data-wm-projects]')) {
      e.preventDefault();
      close(() => {
        const target = document.getElementById('projects');
        if (!target) return;
        // Wait a frame so the scroll lock is released before scrolling.
        requestAnimationFrame(() => target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' }));
        if (history.replaceState) history.replaceState(null, '', '#projects');
      });
      return;
    }
    if (e.target.closest('[data-wm-cv]')) { close(); return; } // let the link open the CV in a new tab
    if (e.target.closest('[data-wm-lang]')) {
      // Reuse the site's own toggle so localStorage + dir stay in one place.
      const btn = document.getElementById('lang');
      if (btn) btn.click();
    }
  });

  const show = () => setTimeout(open, 600);
  if (document.readyState === 'complete') show();
  else window.addEventListener('load', show, { once: true });
})();
