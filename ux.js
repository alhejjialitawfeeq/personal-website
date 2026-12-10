/* ux.js — progressive enhancement only. All content is static HTML; with JS off
   the page is complete. This file adds:
   1. sticky-header height -> --nav-h (scroll-margin-top)
   2. active nav link for the section in view
   3. stat counters recomputed from the rendered lists
   4. a non-blocking welcome strip (once per session)
   Bilingual text uses the site's <span lang="en|ar"> pattern, so the existing
   language toggle re-translates everything here via CSS. */
(() => {
  'use strict';
  const root = document.documentElement;
  const nav = document.querySelector('nav');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- 1. Sticky-header height ---------- */
  const syncNavHeight = () => { if (nav) root.style.setProperty('--nav-h', nav.offsetHeight + 'px'); };
  syncNavHeight();
  if (nav && 'ResizeObserver' in window) new ResizeObserver(syncNavHeight).observe(nav);

  /* ---------- 2. Active nav link ---------- */
  const links = [...document.querySelectorAll('nav .links a[href^="#"]')];
  const linkFor = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
  const sections = [...document.querySelectorAll('.band[id]')]; // includes #top so the hero clears the highlight

  const setActive = id => links.forEach(a => {
    const on = a === linkFor.get(id);
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
  });

  if ('IntersectionObserver' in window && sections.length) {
    const visible = new Set();
    let current = null;
    const shown = sections.filter(s => s.offsetParent !== null || s.id === 'top');
    const atBottom = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    const update = () => {
      // Last section (document order) crossing the 20–40% viewport band wins;
      // at the very bottom force the last section (a short Contact may never reach the band).
      let id = null;
      if (atBottom()) id = shown[shown.length - 1].id;
      else for (const s of shown) if (visible.has(s.id)) id = s.id;
      if (id && id !== current) { current = id; setActive(id); }
    };
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => (e.isIntersecting ? visible.add(e.target.id) : visible.delete(e.target.id)));
      update();
    }, { rootMargin: '-20% 0px -60% 0px', threshold: 0 });
    shown.forEach(s => io.observe(s));
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { ticking = false; update(); });
    }, { passive: true });
  }

  /* ---------- 3. Stat counters ---------- */
  document.querySelectorAll('[data-count]').forEach(dd => {
    try { dd.textContent = document.querySelectorAll(dd.dataset.count).length; } catch (e) { /* keep static value */ }
  });

  /* ---------- 4. Welcome strip ---------- */
  const KEY = 'welcomeStrip';
  const store = {
    get() { try { return sessionStorage.getItem(KEY); } catch (e) { return null; } },
    set() { try { sessionStorage.setItem(KEY, '1'); } catch (e) { /* storage blocked: shown at most once per load */ } }
  };
  // Skip: already seen this session, deep link, or narrow viewport.
  if (store.get() || location.hash || window.innerWidth < 600) return;

  const t = (en, ar) => `<span lang="en">${en}</span><span lang="ar">${ar}</span>`;
  // Live region exists empty from the start so screen readers announce the text when it is inserted.
  const strip = document.createElement('div');
  strip.className = 'ws';
  strip.setAttribute('role', 'status');
  document.body.appendChild(strip);

  let timer = null;
  const cancelIfScrolled = () => { if (window.scrollY > 100) { clearTimeout(timer); detach(); strip.remove(); } };
  const onKey = e => { if (e.key === 'Escape') close(); };
  const detach = () => {
    window.removeEventListener('scroll', cancelIfScrolled);
    document.removeEventListener('keydown', onKey);
  };

  function open() {
    if (window.scrollY > 100) { strip.remove(); return; }
    window.removeEventListener('scroll', cancelIfScrolled);
    store.set();
    strip.innerHTML = `
      <div class="ws-in">
        <p>${t(
          "Hi, I'm Ali — a Risk Management &amp; Business Continuity student at IAU, available for co-op from 17 Jan 2027.",
          'أهلاً بك، أنا علي — طالب إدارة مخاطر واستمرارية أعمال في جامعة الإمام عبدالرحمن بن فيصل، ومتاح للتدريب التعاوني من 17 يناير 2027.'
        )}</p>
        <div class="btns">
          <a class="btn main" href="#projects">${t('View projects', 'استعرض أعمالي')}</a>
          <a class="btn ghost" href="Ali-Alhejji-CV.pdf" target="_blank" rel="noopener">${t('Download CV', 'السيرة الذاتية')}</a>
        </div>
        <button type="button" class="ws-x" data-ws-close>
          <span class="sr-only">${t('Close', 'إغلاق')}</span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
      </div>`;
    void strip.offsetWidth; // commit initial state so the transition runs
    strip.classList.add('is-open');
    document.addEventListener('keydown', onKey);
  }

  function close() {
    detach();
    strip.classList.remove('is-open');
    // If focus was inside the strip, hand it back to the page instead of losing it.
    if (strip.contains(document.activeElement)) document.activeElement.blur();
    setTimeout(() => strip.remove(), reduceMotion.matches ? 0 : 300);
  }

  // Any button closes it; the links still do their normal job (anchor scroll / open CV).
  strip.addEventListener('click', e => { if (e.target.closest('a, button')) close(); });

  window.addEventListener('scroll', cancelIfScrolled, { passive: true });
  const start = () => { cancelIfScrolled(); if (strip.isConnected) timer = setTimeout(open, 1500); };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
})();
