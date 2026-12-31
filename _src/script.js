/* ==========================================================================
   NORIX — THE APERTURE Runtime Script
   Orbital Half-O Showcase · All-Product O-Ring Inspector · Live Form Routing
   ========================================================================== */
(() => {
  'use strict';

  const CONFIG = window.NORIX_CONFIG || {
    b2bEmail: 'DIRECTOR@NORIX.CO.IN',
    generalEmail: 'norixdevices@gmail.com',
    whatsappNumber: '919723449306',
    formEndpoint: ''
  };

  /* 1. Session-Aware Crimson O Aperture Intro (runs once per session on homepage) */
  const intro = document.querySelector('.aperture-intro');
  if (intro) {
    try {
      if (sessionStorage.getItem('norix_aperture_seen')) {
        intro.classList.add('is-skipped');
      } else {
        sessionStorage.setItem('norix_aperture_seen', '1');
      }
    } catch (_) {}
  }

  /* 2. Visual Product Dock & Mobile Drawer */
  const dock = document.getElementById('productDock');
  const dockTrigger = document.getElementById('dockTrigger');
  if (dock && dockTrigger) {
    dockTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = dock.classList.toggle('is-open');
      dockTrigger.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', (e) => {
      if (!dock.contains(e.target) && e.target !== dockTrigger) {
        dock.classList.remove('is-open');
        dockTrigger.setAttribute('aria-expanded', 'false');
      }
    });
  }

  const mobileToggle = document.getElementById('mobileMenuToggle');
  const mobileDrawer = document.getElementById('mobileDrawer');
  const mobileBackdrop = document.getElementById('mobileBackdrop');
  const mobileClose = document.getElementById('mobileDrawerClose');

  function closeMobile() {
    if (!mobileDrawer) return;
    mobileDrawer.classList.remove('is-open');
    if (mobileBackdrop) mobileBackdrop.classList.remove('is-open');
    if (mobileToggle) mobileToggle.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }
  if (mobileToggle && mobileDrawer) {
    mobileToggle.addEventListener('click', () => {
      mobileDrawer.classList.add('is-open');
      if (mobileBackdrop) mobileBackdrop.classList.add('is-open');
      mobileToggle.setAttribute('aria-expanded', 'true');
      document.body.style.overflow = 'hidden';
    });
    if (mobileClose) mobileClose.addEventListener('click', closeMobile);
    if (mobileBackdrop) mobileBackdrop.addEventListener('click', closeMobile);
    mobileDrawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeMobile));
  }

  /* 3. Slide-Over Drawers (Quick Quote & Full Technical Specs) */
  const drawerBackdrop = document.getElementById('drawerBackdrop');
  window.norixOpenDrawer = function (id) {
    window.norixCloseDrawers();
    const el = document.getElementById(id);
    if (el) el.classList.add('is-open');
    if (drawerBackdrop) drawerBackdrop.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  };
  window.norixCloseDrawers = function () {
    document.querySelectorAll('.drawer').forEach((d) => d.classList.remove('is-open'));
    if (drawerBackdrop) drawerBackdrop.classList.remove('is-open');
    document.body.style.overflow = '';
  };
  if (drawerBackdrop) drawerBackdrop.addEventListener('click', window.norixCloseDrawers);
  document.querySelectorAll('[data-open-drawer]').forEach((btn) => {
    btn.addEventListener('click', () => window.norixOpenDrawer(btn.getAttribute('data-open-drawer')));
  });
  document.querySelectorAll('[data-close-drawer]').forEach((btn) => {
    btn.addEventListener('click', window.norixCloseDrawers);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeMobile();
      window.norixCloseDrawers();
      if (dock) dock.classList.remove('is-open');
    }
  });

  /* 4. Scroll Progress O-Ring & Adaptive Nav Pill */
  const navPill = document.getElementById('navPill');
  const scrollFill = document.getElementById('scrollFill');
  const scrollTopBtn = document.getElementById('scrollTopBtn');
  const darkChapters = [...document.querySelectorAll('[data-dark-section="true"]')];

  function onScroll() {
    if (scrollFill) {
      const maxS = document.documentElement.scrollHeight - window.innerHeight;
      const pct = maxS > 0 ? Math.min(1, Math.max(0, window.scrollY / maxS)) : 0;
      scrollFill.style.strokeDashoffset = String(88 - 88 * pct);
    }
    if (navPill && darkChapters.length) {
      const overDark = darkChapters.some((sec) => {
        const r = sec.getBoundingClientRect();
        return r.top <= 70 && r.bottom >= 70;
      });
      navPill.classList.toggle('is-dark', overDark);
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  if (scrollTopBtn) {
    scrollTopBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  /* 5. Scroll Reveal */
  const revealNodes = document.querySelectorAll('[data-reveal]');
  if (revealNodes.length && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('motion-ready');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    revealNodes.forEach((n) => io.observe(n));
  }

  /* 6. Rotating Half-O Orbital Showcase (Homepage) */
  const orbitalRoot = document.getElementById('norixOrbital');
  const PRODUCTS = (window.NORIX_PRODUCTS && window.NORIX_PRODUCTS.products) || [];
  if (orbitalRoot && PRODUCTS.length) {
    let activeIdx = 0;
    let arcRotation = 0;
    let autoPlay = true;
    let orbitTimer = null;

    const podsWrap = document.getElementById('orbitPods');
    const halfOArc = document.getElementById('halfOArc');
    const stage = document.getElementById('inspectorStage');
    const canvas = document.getElementById('deviceCanvas');
    const activeImg = document.getElementById('activeDeviceImg');
    const pinsLayer = document.getElementById('pinsLayer');
    const tabsWrap = document.getElementById('hotspotTabs');
    const metricsWrap = document.getElementById('miniMetrics');
    const detailLink = document.getElementById('activeDetailLink');

    PRODUCTS.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.className = 'orbit-pod';
      btn.type = 'button';
      btn.innerHTML = `<img src="/${p.imageWebp}" alt="${p.model}" width="120" height="120" /><span class="pod-code">${p.model}</span><span class="pod-label">${p.shortName}</span>`;
      btn.addEventListener('click', () => {
        setAutoPlay(false);
        selectDevice(idx);
      });
      podsWrap.appendChild(btn);
    });

    function layoutOrbitPods() {
      const pods = podsWrap.querySelectorAll('.orbit-pod');
      const isMobile = window.innerWidth <= 680;
      const rx = isMobile ? Math.min(window.innerWidth * 0.4, 152) : 290;
      const ry = isMobile ? 54 : 88;
      pods.forEach((pod, idx) => {
        let rel = (idx - activeIdx + PRODUCTS.length) % PRODUCTS.length;
        if (rel === 3) rel = -1;
        const angleMap = { '-1': -44, '0': 0, '1': 44, '2': 82 };
        const rad = ((angleMap[String(rel)] || 0) * Math.PI) / 180;
        const x = Math.sin(rad) * rx;
        const y = (1 - Math.cos(rad)) * ry - (isMobile ? 16 : 26);
        const scale = rel === 0 ? 1.06 : Math.abs(rel) === 1 ? 0.88 : 0.72;
        const opacity = rel === 0 ? 1 : Math.abs(rel) === 1 ? 0.82 : 0.45;
        pod.style.transform = `translate(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${y.toFixed(1)}px)) scale(${scale})`;
        pod.style.opacity = String(opacity);
        pod.classList.toggle('is-active', rel === 0);
      });
      if (halfOArc) halfOArc.style.transform = `rotate(${arcRotation}deg)`;
    }

    function renderHotspot(p, spotIdx) {
      const s = p.hotspots[spotIdx];
      if (!s) return;
      pinsLayer.querySelectorAll('.o-pin').forEach((el, i) => el.classList.toggle('is-active', i === spotIdx));
      tabsWrap.querySelectorAll('.htab').forEach((el, i) => el.classList.toggle('is-active', i === spotIdx));
      document.getElementById('spotTitle').textContent = s.title;
      document.getElementById('spotDesc').textContent = s.desc;
    }

    function selectDevice(idx) {
      const dir = idx >= activeIdx ? 1 : -1;
      arcRotation += dir * 22;
      activeIdx = (idx + PRODUCTS.length) % PRODUCTS.length;
      const p = PRODUCTS[activeIdx];
      layoutOrbitPods();
      canvas.classList.add('is-switching');
      if (stage) {
        stage.style.background = `radial-gradient(circle at 50% 48%, ${p.aura}, rgba(18, 21, 27, 0.94) 64%), var(--nx-obsidian-card)`;
      }
      setTimeout(() => {
        activeImg.src = '/' + p.imageWebp;
        activeImg.alt = p.imageAlt;
        document.getElementById('activeModel').textContent = p.model;
        document.getElementById('activeWarranty').textContent = p.warranty;
        document.getElementById('activeName').textContent = p.name;
        document.getElementById('activeTagline').textContent = p.tagline;
        if (detailLink) detailLink.href = `/products/${p.id}/`;

        pinsLayer.innerHTML = '';
        tabsWrap.innerHTML = '';
        (p.hotspots || []).forEach((h, i) => {
          const pin = document.createElement('button');
          pin.type = 'button';
          pin.className = 'o-pin' + (i === 0 ? ' is-active' : '');
          pin.style.left = h.x + '%';
          pin.style.top = h.y + '%';
          pin.setAttribute('aria-label', h.title);
          pin.addEventListener('click', () => { setAutoPlay(false); renderHotspot(p, i); });
          pinsLayer.appendChild(pin);

          const tab = document.createElement('button');
          tab.type = 'button';
          tab.className = 'htab' + (i === 0 ? ' is-active' : '');
          tab.textContent = h.label;
          tab.addEventListener('click', () => { setAutoPlay(false); renderHotspot(p, i); });
          tabsWrap.appendChild(tab);
        });
        renderHotspot(p, 0);

        if (metricsWrap && p.heroSpecs) {
          metricsWrap.innerHTML = p.heroSpecs.map(([v, l]) =>
            `<div class="mm-card"><div class="mm-val">${v}</div><div class="mm-lbl">${l}</div></div>`
          ).join('');
        }
        canvas.classList.remove('is-switching');
      }, 200);
    }

    function setAutoPlay(state) {
      autoPlay = state;
      const btn = document.getElementById('autoBtn');
      const txt = document.getElementById('autoText');
      if (btn) btn.classList.toggle('is-playing', autoPlay);
      if (txt) txt.textContent = autoPlay ? 'Auto-Orbit ON' : 'Auto-Orbit PAUSED';
      clearInterval(orbitTimer);
      if (autoPlay && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        orbitTimer = setInterval(() => selectDevice(activeIdx + 1), 4600);
      }
    }

    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const autoBtn = document.getElementById('autoBtn');
    if (prevBtn) prevBtn.addEventListener('click', () => { setAutoPlay(false); selectDevice(activeIdx - 1); });
    if (nextBtn) nextBtn.addEventListener('click', () => { setAutoPlay(false); selectDevice(activeIdx + 1); });
    if (autoBtn) autoBtn.addEventListener('click', () => setAutoPlay(!autoPlay));
    window.addEventListener('resize', layoutOrbitPods);

    const specBtn = document.getElementById('openActiveSpecBtn');
    if (specBtn) {
      specBtn.addEventListener('click', () => {
        const p = PRODUCTS[activeIdx];
        const titleEl = document.getElementById('specDrawerTitle');
        const listEl = document.getElementById('specDrawerList');
        if (titleEl) titleEl.textContent = `${p.model} — ${p.name}`;
        if (listEl) {
          listEl.innerHTML = p.specifications.map(([k, v]) =>
            `<div class="spec-item" style="background:var(--nx-platinum);border-radius:14px;padding:12px 15px;margin-bottom:8px;"><div class="mono" style="font-size:11px;text-transform:uppercase;color:var(--nx-ink-muted);">${k}</div><div style="font-size:14px;font-weight:600;margin-top:3px;">${v}</div></div>`
          ).join('');
        }
        window.norixOpenDrawer('specDrawer');
      });
    }

    selectDevice(0);
    setAutoPlay(true);
  }

  /* 7. Single-Product O-Ring Hotspot Inspector (Product Detail Pages) */
  const singleInspector = document.querySelector('[data-product-inspector]');
  if (singleInspector) {
    const pid = singleInspector.getAttribute('data-product-inspector');
    const prod = PRODUCTS.find((p) => p.id === pid);
    if (prod && prod.hotspots && prod.hotspots.length) {
      const pins = singleInspector.querySelectorAll('.o-pin');
      const tabs = singleInspector.querySelectorAll('.htab');
      const tEl = singleInspector.querySelector('[data-spot-title]');
      const dEl = singleInspector.querySelector('[data-spot-desc]');
      function activate(i) {
        const s = prod.hotspots[i];
        if (!s) return;
        pins.forEach((el, idx) => el.classList.toggle('is-active', idx === i));
        tabs.forEach((el, idx) => el.classList.toggle('is-active', idx === i));
        if (tEl) tEl.textContent = s.title;
        if (dEl) dEl.textContent = s.desc;
      }
      pins.forEach((el, i) => el.addEventListener('click', () => activate(i)));
      tabs.forEach((el, i) => el.addEventListener('click', () => activate(i)));
    }
  }

  /* 8. BP Comparison Diff Toggle */
  const diffToggle = document.getElementById('diffToggle');
  if (diffToggle) {
    diffToggle.addEventListener('change', () => {
      document.querySelectorAll('[data-diff="1"]').forEach((row) => {
        row.classList.toggle('is-diff', diffToggle.checked);
      });
    });
  }

  /* 9. Catalogue Filter & Search (/products/) */
  const catalogueGrid = document.querySelector('[data-catalogue-grid]');
  if (catalogueGrid) {
    const cards = [...catalogueGrid.querySelectorAll('[data-product-card]')];
    const filterButtons = [...document.querySelectorAll('[data-filter-category]')];
    const searchInput = document.querySelector('[data-catalogue-search]');
    const emptyBox = document.querySelector('[data-catalogue-empty]');
    let activeCategory = 'all';

    function applyFilter() {
      const q = (searchInput ? searchInput.value : '').trim().toLowerCase();
      let shown = 0;
      cards.forEach((card) => {
        const cat = card.getAttribute('data-category') || '';
        const text = (card.getAttribute('data-search-text') || '').toLowerCase();
        const match = (activeCategory === 'all' || cat === activeCategory) && (!q || text.includes(q));
        card.hidden = !match;
        if (match) shown += 1;
      });
      if (emptyBox) emptyBox.hidden = shown > 0;
    }

    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.getAttribute('data-filter-category') || 'all';
        filterButtons.forEach((b) => b.classList.toggle('is-active', b === btn));
        applyFilter();
      });
    });
    if (searchInput) searchInput.addEventListener('input', applyFilter);
  }

  /* 10. Routed Enquiry Forms (Live Google Apps Script + Mailto / WhatsApp Fallback) */
  document.querySelectorAll('form[data-norix-form]').forEach((form) => {
    const submitBtn = form.querySelector('button[type="submit"]');
    const statusBox = form.querySelector('[data-form-status]');
    const typeSelect = form.querySelector('select[name="enquiryType"]');
    const routingNote = form.querySelector('[data-routing-note]');

    function getTargetEmail() {
      const val = typeSelect ? typeSelect.value : (form.getAttribute('data-default-route') || 'b2b');
      return /general|support|consumer|warranty/i.test(val) ? CONFIG.generalEmail : CONFIG.b2bEmail;
    }
    function updateRoutingNote() {
      if (routingNote) routingNote.textContent = `Routed directly to: ${getTargetEmail()}`;
    }
    if (typeSelect) typeSelect.addEventListener('change', updateRoutingNote);
    updateRoutingNote();

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      let valid = true;
      form.querySelectorAll('[required]').forEach((input) => {
        const field = input.closest('.form-field');
        const err = field ? field.querySelector('.field-error') : null;
        const ok = Boolean(input.value.trim()) && (input.type !== 'email' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim()));
        if (field) field.classList.toggle('has-error', !ok);
        if (err) err.textContent = ok ? '' : 'Please complete this field.';
        if (!ok) valid = false;
      });
      if (!valid) return;

      const hp = form.querySelector('input[name="website"]');
      if (hp && hp.value.trim()) return;

      const fd = new FormData(form);
      const targetEmail = getTargetEmail();
      const payload = {
        formName: form.getAttribute('data-norix-form') || 'enquiry',
        routeTo: targetEmail,
        enquiryType: String(fd.get('enquiryType') || 'B2B / Distributor'),
        name: String(fd.get('name') || ''),
        organization: String(fd.get('organization') || ''),
        email: String(fd.get('email') || ''),
        phone: String(fd.get('phone') || ''),
        city: String(fd.get('city') || ''),
        product: String(fd.get('product') || ''),
        message: String(fd.get('message') || ''),
        pageUrl: window.location.href,
        submittedAt: new Date().toISOString()
      };

      const summary = `NORIX Enquiry (${payload.enquiryType})%0AName: ${encodeURIComponent(payload.name)}%0AOrg: ${encodeURIComponent(payload.organization)}%0APhone: ${encodeURIComponent(payload.phone)}%0AEmail: ${encodeURIComponent(payload.email)}%0ACity: ${encodeURIComponent(payload.city)}%0AProduct: ${encodeURIComponent(payload.product)}%0AMessage: ${encodeURIComponent(payload.message)}`;
      const mailtoHref = `mailto:${targetEmail}?subject=${encodeURIComponent('NORIX Website Enquiry — ' + payload.enquiryType)}&body=${summary}`;
      const waHref = `https://wa.me/${CONFIG.whatsappNumber}?text=${summary}`;

      if (CONFIG.formEndpoint) {
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.dataset.originalText = submitBtn.textContent;
          submitBtn.textContent = 'Submitting...';
        }
        try {
          const response = await fetch(CONFIG.formEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload)
          });
          if (!response.ok) throw new Error('HTTP ' + response.status);
          if (statusBox) {
            statusBox.setAttribute('data-state', 'success');
            statusBox.classList.add('is-visible');
            statusBox.textContent = `Thank you, ${payload.name}. Your enquiry has been submitted and routed to ${targetEmail}. Our team will respond shortly.`;
          }
          form.reset();
        } catch (_) {
          if (statusBox) {
            statusBox.setAttribute('data-state', 'fallback');
            statusBox.classList.add('is-visible');
            statusBox.innerHTML = `We could not submit automatically right now. Send your filled enquiry directly: <a class="text-link" href="${mailtoHref}">Email ${targetEmail}</a> or <a class="text-link" href="${waHref}" target="_blank" rel="noopener noreferrer">Send via WhatsApp</a>.`;
          }
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = submitBtn.dataset.originalText || 'Submit Enquiry';
          }
        }
      }
    });
  });
})();
