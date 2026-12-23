/* SS Landscaping: shared behaviour for all three site versions.
 * English text lives in the HTML. Spanish comes from window.SS_I18N_COMMON
 * merged with the version's window.SS_I18N. Elements opt in with:
 *   data-i18n="key"                      → swaps innerHTML
 *   data-i18n-attr="placeholder:key;aria-label:key2"
 */
(function () {
  'use strict';

  const root = document.documentElement;
  const STORAGE_KEY = 'ss-lang';
  const ES = Object.assign({}, window.SS_I18N_COMMON || {}, window.SS_I18N || {});
  const originalHTML = new WeakMap();
  const originalAttr = new WeakMap();
  const originalAlt = new WeakMap();
  const originalTitle = document.title;
  const metaDesc = document.querySelector('meta[name="description"]');
  const originalDesc = metaDesc ? metaDesc.content : '';
  let lang = 'en';

  /* ---------- Language ---------- */
  function msg(key, fallback) {
    return lang === 'es' && ES[key] ? ES[key] : fallback;
  }

  function applyLanguage(next) {
    lang = next === 'es' ? 'es' : 'en';
    root.lang = lang;

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      if (!originalHTML.has(el)) originalHTML.set(el, el.innerHTML);
      const key = el.getAttribute('data-i18n');
      el.innerHTML = lang === 'es' && ES[key] ? ES[key] : originalHTML.get(el);
    });

    document.querySelectorAll('[data-i18n-attr]').forEach((el) => {
      if (!originalAttr.has(el)) originalAttr.set(el, {});
      const store = originalAttr.get(el);
      el.getAttribute('data-i18n-attr').split(';').forEach((pair) => {
        const [attr, key] = pair.split(':').map((s) => s.trim());
        if (!attr || !key) return;
        if (!(attr in store)) store[attr] = el.getAttribute(attr) || '';
        el.setAttribute(attr, lang === 'es' && ES[key] ? ES[key] : store[attr]);
      });
    });

    const ALT_ES = window.SS_ALT_ES || {};
    document.querySelectorAll('img[alt]:not([data-i18n-attr])').forEach((img) => {
      if (!originalAlt.has(img)) originalAlt.set(img, img.alt);
      const en = originalAlt.get(img);
      img.alt = lang === 'es' && ALT_ES[en] ? ALT_ES[en] : en;
    });

    document.title = msg('meta.title', originalTitle);
    if (metaDesc) metaDesc.content = msg('meta.description', originalDesc);

    document.querySelectorAll('[data-set-lang]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-set-lang') === lang));
    });

    try { localStorage.setItem(STORAGE_KEY, lang); } catch (e) { /* private mode */ }
    document.dispatchEvent(new CustomEvent('ss:lang', { detail: { lang } }));
  }

  function initLanguage() {
    // Pre-rendered Spanish page (built by tools/build-spanish.js): the markup is already Spanish,
    // so the toggle links back to the English page instead of swapping text in place.
    const staticLang = root.getAttribute('data-static-lang');
    if (staticLang) {
      lang = staticLang;
      try { localStorage.setItem(STORAGE_KEY, lang); } catch (e) { /* ignore */ }
      const alt = root.getAttribute('data-alt-href');
      document.querySelectorAll('[data-set-lang]').forEach((btn) => {
        const target = btn.getAttribute('data-set-lang');
        btn.setAttribute('aria-pressed', String(target === lang));
        if (target !== lang && alt) btn.addEventListener('click', () => {
          try { localStorage.setItem(STORAGE_KEY, target); } catch (e) { /* ignore */ }
          location.href = `${alt}?lang=${target}${location.hash}`;
        });
      });
      return;
    }
    let saved = null;
    try { saved = localStorage.getItem(STORAGE_KEY); } catch (e) { /* ignore */ }
    const params = new URLSearchParams(location.search);
    const start = params.get('lang') || saved || 'en';
    document.querySelectorAll('[data-set-lang]').forEach((btn) => {
      btn.addEventListener('click', () => applyLanguage(btn.getAttribute('data-set-lang')));
    });
    if (start === 'es') applyLanguage('es');
    else document.querySelectorAll('[data-set-lang]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-set-lang') === 'en'));
    });
  }

  /* ---------- Header + mobile nav ---------- */
  function initNav() {
    const header = document.querySelector('[data-header]');
    const toggle = document.querySelector('[data-nav-toggle]');
    const nav = toggle && document.getElementById(toggle.getAttribute('aria-controls'));

    if (header) {
      const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
    }
    if (!toggle || !nav) return;

    const setOpen = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('is-open', open);
      document.body.classList.toggle('nav-open', open);
    };
    toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
    nav.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });
    window.matchMedia('(min-width: 960px)').addEventListener('change', (mq) => { if (mq.matches) setOpen(false); });
  }

  /* ---------- Reveal on scroll ---------- */
  function initReveal() {
    const items = document.querySelectorAll('.reveal');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach((el) => io.observe(el));
  }

  /* ---------- Quote form ---------- */
  const ERR = {
    required: ['form.err.required', 'Please fill in this field.'],
    email: ['form.err.email', 'Please enter a valid email address.'],
    phone: ['form.err.phone', 'Please enter a 10-digit phone number.'],
  };
  // Say what is missing and why, instead of the same message under every field.
  const REQUIRED = {
    name: ['form.err.req.name', 'Please enter your name.'],
    phone: ['form.err.req.phone', 'Please enter a phone number so we can call you back.'],
    city: ['form.err.req.city', 'Please enter your city or ZIP code.'],
    service: ['form.err.req.service', 'Please choose the service you need.'],
  };

  function validateField(field) {
    const v = field.value.trim();
    let error = null;
    if (field.required && !v) error = REQUIRED[field.name] || ERR.required;
    else if (v && field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) error = ERR.email;
    else if (v && field.type === 'tel') {
      const digits = v.replace(/\D/g, '');
      if (!(digits.length === 10 || (digits.length === 11 && digits[0] === '1'))) error = ERR.phone;
    }
    const out = field.form.querySelector(`[data-error-for="${field.name}"]`);
    field.setAttribute('aria-invalid', String(Boolean(error)));
    if (out) {
      out.textContent = error ? msg(error[0], error[1]) : '';
      out.hidden = !error;
    }
    return !error;
  }

  function initForms() {
    document.querySelectorAll('form[data-quote-form]').forEach((form) => {
      form.noValidate = true;
      const fields = [...form.querySelectorAll('input, select, textarea')].filter((f) => f.name && f.type !== 'radio');

      fields.forEach((f) => {
        f.addEventListener('blur', () => { if (f.getAttribute('aria-invalid') !== null || f.value) validateField(f); });
        f.addEventListener('input', () => { if (f.getAttribute('aria-invalid') === 'true') validateField(f); });
      });

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const invalid = fields.filter((f) => !validateField(f));
        if (invalid.length) { invalid[0].focus(); return; }

        const endpoint = form.getAttribute('data-endpoint');
        const button = form.querySelector('[type="submit"]');
        if (button) button.disabled = true;
        try {
          if (endpoint) {
            const res = await fetch(endpoint, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
            if (!res.ok) throw new Error('Request failed');
          }
          const success = form.parentElement.querySelector('[data-form-success]');
          form.hidden = true;
          track('form');
          if (success) {
            successState = { form, success };
            renderSuccess();
            success.hidden = false;
            success.focus();
          }
        } catch (err) {
          const fail = form.querySelector('[data-form-fail]');
          if (fail) fail.hidden = false;
        } finally {
          if (button) button.disabled = false;
        }
      });
    });

    // Re-translate visible errors and the success message when the language changes,
    // and keep the "preferred language" default in step with the page language.
    document.addEventListener('ss:lang', () => {
      document.querySelectorAll('form[data-quote-form] [aria-invalid="true"]').forEach(validateField);
      syncLanguageRadios();
      renderSuccess();
    });
    document.querySelectorAll('form[data-quote-form] input[name="language"]').forEach((r) => {
      r.addEventListener('change', () => { r.form.dataset.langTouched = '1'; });
    });
    syncLanguageRadios();
  }

  function syncLanguageRadios() {
    document.querySelectorAll('form[data-quote-form]').forEach((form) => {
      if (form.dataset.langTouched) return;
      const want = lang === 'es' ? 'Español' : 'English';
      const radio = form.querySelector(`input[name="language"][value="${want}"]`);
      if (radio) radio.checked = true;
    });
  }

  /* Personal, specific end to the main task (peak-end rule). */
  let successState = null;
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function renderSuccess() {
    if (!successState) return;
    const { form, success } = successState;
    const first = esc((form.elements.name.value.trim().split(/\s+/)[0] || ''));
    const select = form.elements.service;
    const service = select && select.selectedIndex > 0 ? esc(select.options[select.selectedIndex].text) : '';
    const title = success.querySelector('[data-success-title]');
    const body = success.querySelector('[data-success-body]');
    if (title) title.textContent = (lang === 'es' ? `¡Gracias, ${first}!` : `Thanks, ${first}!`).replace(', !', '!');
    if (body) {
      body.innerHTML = lang === 'es'
        ? `Recibimos tu solicitud${service ? ` de <strong>${service}</strong>` : ''}. Te llamaremos o te enviaremos un mensaje pronto para coordinar una visita gratis.`
        : `We got your request${service ? ` for <strong>${service}</strong>` : ''}. We'll call or text you soon to set up a free visit.`;
    }
  }

  /* Mobile call bar: hidden while the hero's own buttons are on screen. */
  function initCallbar() {
    const bar = document.querySelector('.callbar');
    const heroActions = document.querySelector('.hero__actions');
    if (!bar) return;
    if (!heroActions || !('IntersectionObserver' in window)) { bar.classList.add('is-visible'); return; }
    new IntersectionObserver(([entry]) => {
      bar.classList.toggle('is-visible', !entry.isIntersecting && entry.boundingClientRect.top < 0);
    }).observe(heroActions);
  }

  /* ---------- Lightbox for project photos ---------- */
  function initLightbox() {
    const links = document.querySelectorAll('a[data-lightbox]');
    if (!links.length || typeof HTMLDialogElement === 'undefined') return;
    const dialog = document.createElement('dialog');
    dialog.className = 'lightbox';
    dialog.innerHTML = '<button class="lightbox__close" type="button" data-i18n-attr="aria-label:ui.close" aria-label="Close">&times;</button><img alt=""><p class="lightbox__caption"></p>';
    document.body.appendChild(dialog);
    const img = dialog.querySelector('img');
    const cap = dialog.querySelector('.lightbox__caption');
    dialog.querySelector('button').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
    links.forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      const thumb = a.querySelector('img');
      img.src = a.href;
      img.alt = thumb ? thumb.alt : '';
      cap.textContent = a.getAttribute('data-caption') || (thumb ? thumb.alt : '');
      dialog.showModal();
    }));
  }

  /* ---------- Links that pre-select a service in the quote form ---------- */
  function initPrefill() {
    document.querySelectorAll('[data-prefill-service]').forEach((link) => {
      link.addEventListener('click', () => {
        const select = document.querySelector('form[data-quote-form] select[name="service"]');
        if (!select) return;
        select.value = link.getAttribute('data-prefill-service');
        if (select.getAttribute('aria-invalid') === 'true') validateField(select);
      });
    });
  }

  /* ---------- Scroll-snap carousel buttons ---------- */
  function initCarousels() {
    document.querySelectorAll('[data-carousel]').forEach((wrap) => {
      const track = wrap.querySelector('[data-carousel-track]');
      const prev = wrap.querySelector('[data-carousel-prev]');
      const next = wrap.querySelector('[data-carousel-next]');
      if (!track) return;
      const step = () => {
        const item = track.firstElementChild;
        const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
        return item ? item.getBoundingClientRect().width + gap : track.clientWidth;
      };
      const update = () => {
        if (prev) prev.disabled = track.scrollLeft <= 2;
        if (next) next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
      };
      if (prev) prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
      if (next) next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
      track.addEventListener('scroll', update, { passive: true });
      window.addEventListener('resize', update);
      update();
    });
  }

  /* ---------- Contact tracking (GA4 / Tag Manager ready; inert until a tag reads dataLayer) ---------- */
  const VERSION = (location.pathname.match(/\/(v\d[^/]*)\//) || [])[1] || 'site';
  function track(method) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: 'ss_contact', method, lang, version: VERSION });
  }
  function initTracking() {
    const methods = [['a[href^="tel:"]', 'call'], ['a[href^="sms:"]', 'sms'], ['a[href*="wa.me/"]', 'whatsapp'], ['a[href^="mailto:"]', 'email']];
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a');
      if (!a) return;
      const hit = methods.find(([sel]) => a.matches(sel));
      if (hit) track(hit[1]);
    });
  }

  function initYear() {
    document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
  }

  function init() {
    initYear();
    initLightbox();
    initLanguage();
    initNav();
    initReveal();
    initForms();
    initPrefill();
    initCarousels();
    initCallbar();
    initTracking();
    root.classList.add('is-ready');
  }

  window.SS = { applyLanguage, get lang() { return lang; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
