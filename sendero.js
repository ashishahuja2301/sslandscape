/* V4 Sendero: behaviour specific to this version. Shared behaviour (language, nav, form,
 * reveal, lightbox, carousel buttons, call bar, tracking) lives in ../shared/core.js.
 * Every function resets its own state first, because tools/build-spanish.js snapshots the
 * rendered DOM and this script then runs again on the static Spanish page. */
(function () {
  'use strict';

  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* Plan pins and #svc-* links open the matching service row. */
  function openService(id) {
    const row = id && document.getElementById(id);
    if (row && row.tagName === 'DETAILS') row.open = true;
  }
  function initServiceLinks() {
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#svc-"]');
      if (a) openService(a.getAttribute('href').slice(1));
    });
    const fromHash = () => { if (location.hash.startsWith('#svc-')) openService(location.hash.slice(1)); };
    window.addEventListener('hashchange', fromHash);
    fromHash();
  }

  /* Services: one open at a time. On desktop the open service fills the panel beside the list,
   * so clicking the open row keeps it open instead of leaving the panel empty. */
  function initServices() {
    const rows = [...document.querySelectorAll('[data-index] .svc')];
    const wide = window.matchMedia('(min-width: 60rem)');
    rows.forEach((row) => {
      row.querySelector('summary').addEventListener('click', (e) => { if (wide.matches && row.open) e.preventDefault(); });
      row.addEventListener('toggle', () => { if (row.open) rows.forEach((r) => { if (r !== row) r.open = false; }); });
    });
  }

  /* Yard calendar: mark the visitor's current season. */
  function initSeasons() {
    const month = new Date().getMonth() + 1;
    document.querySelectorAll('[data-seasons] .season').forEach((season) => {
      const now = (season.getAttribute('data-months') || '').split(',').map(Number).includes(month);
      season.classList.toggle('is-now', now);
      const badge = season.querySelector('.season__now');
      if (badge) badge.hidden = !now;
    });
  }

  /* Work reel: on desktop the horizontal track moves with vertical scroll while pinned. */
  function initReel() {
    const reel = document.querySelector('[data-reel]');
    const track = reel && reel.querySelector('[data-reel-track]');
    if (!reel || !track) return;
    const wide = window.matchMedia('(min-width: 1024px) and (min-height: 600px)');
    let distance = 0;
    let ticking = false;

    const update = () => {
      ticking = false;
      if (!distance) return;
      const p = Math.min(Math.max(-reel.getBoundingClientRect().top / distance, 0), 1);
      track.style.setProperty('--reel-x', `${(-p * distance).toFixed(1)}px`);
      reel.style.setProperty('--reel-p', p.toFixed(3));
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };

    const measure = () => {
      reel.classList.remove('is-pinned');
      reel.style.removeProperty('height');
      track.style.removeProperty('--reel-x');
      reel.style.removeProperty('--reel-p');
      distance = 0;
      if (!wide.matches || reduceMotion.matches) return;
      reel.classList.add('is-pinned');
      const last = track.lastElementChild;
      const end = last ? last.offsetLeft + last.offsetWidth : track.scrollWidth;
      const pad = parseFloat(getComputedStyle(track).paddingRight) || 0;
      distance = Math.max(0, Math.round(end + pad - document.documentElement.clientWidth));
      if (!distance) { reel.classList.remove('is-pinned'); return; }
      reel.style.height = `${distance + window.innerHeight}px`;
      update();
    };

    // Keyboard users: bring a focused photo into view by scrolling the page to its position.
    track.addEventListener('focusin', (e) => {
      if (!distance) return;
      const item = e.target.closest('.shot');
      if (!item) return;
      const target = Math.min(Math.max(item.offsetLeft - (document.documentElement.clientWidth - item.offsetWidth) / 2, 0), distance);
      window.scrollTo({ top: window.scrollY + reel.getBoundingClientRect().top + target, behavior: 'auto' });
    });

    window.addEventListener('scroll', onScroll, { passive: true });
    let resizeTimer = 0;
    window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(measure, 150); });
    wide.addEventListener('change', measure);
    reduceMotion.addEventListener('change', measure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    measure();
  }

  /* Service-area map and city list highlight each other. */
  function initMap() {
    const groups = new Map();
    document.querySelectorAll('.map__cities [data-city]').forEach((g) => groups.set(g.getAttribute('data-city'), g));
    const items = new Map();
    document.querySelectorAll('[data-cities] [data-city]').forEach((li) => items.set(li.getAttribute('data-city'), li));
    const set = (city, on) => {
      [groups.get(city), items.get(city)].forEach((el) => { if (el) el.classList.toggle('is-active', on); });
    };
    [...groups.values(), ...items.values()].forEach((el) => {
      el.classList.remove('is-active');
      const city = el.getAttribute('data-city');
      el.addEventListener('pointerenter', () => set(city, true));
      el.addEventListener('pointerleave', () => set(city, false));
    });
  }

  /* One primary button at a time: the header's estimate button stays quiet while the hero's is visible. */
  function initHeaderCta() {
    const header = document.querySelector('[data-header]');
    const actions = document.querySelector('.hero__actions');
    if (!header) return;
    header.classList.remove('hero-cta-on');
    if (!actions || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(([entry]) => header.classList.toggle('hero-cta-on', entry.isIntersecting)).observe(actions);
  }

  /* Cross-fade the page when switching language (in-page toggle only). */
  function initLangTransition() {
    if (root.hasAttribute('data-static-lang') || !document.startViewTransition) return;
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-set-lang]');
      if (!btn || reduceMotion.matches || !window.SS) return;
      const next = btn.getAttribute('data-set-lang');
      if (next === window.SS.lang) return;
      e.stopImmediatePropagation();
      document.startViewTransition(() => window.SS.applyLanguage(next));
    }, true);
  }

  function init() {
    initServiceLinks();
    initServices();
    initSeasons();
    initReel();
    initMap();
    initHeaderCta();
    initLangTransition();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
