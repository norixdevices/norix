/* ==========================================================================
   NORIX Medical Technologies — Core Site Interactivity
   Mobile drawer, dropdowns, product search/filter, routed enquiry forms.
   ========================================================================== */

(function () {
  'use strict';

  const CONFIG = window.NORIX_CONFIG || {
    b2bEmail: 'DIRECTOR@NORIX.CO.IN',
    generalEmail: 'norixdevices@gmail.com',
    whatsappNumber: '919723449306',
    formEndpoint: ''
  };

  /* 1. Dynamic Year */
  const yearEl = document.getElementById('currentYear');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* 2. Mobile Navigation Drawer */
  const menuBtn = document.querySelector('.menu-toggle');
  const drawer = document.getElementById('mobile-drawer');
  const backdrop = document.getElementById('mobile-backdrop');
  const closeBtn = document.querySelector('.mobile-close');

  function setDrawerOpen(open) {
    if (!drawer || !backdrop || !menuBtn) return;
    drawer.classList.toggle('is-open', open);
    backdrop.classList.toggle('is-open', open);
    drawer.setAttribute('aria-hidden', String(!open));
    menuBtn.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
    if (open && closeBtn) closeBtn.focus();
    if (!open) menuBtn.focus();
  }

  if (menuBtn && drawer && backdrop) {
    menuBtn.addEventListener('click', () => setDrawerOpen(true));
    if (closeBtn) closeBtn.addEventListener('click', () => setDrawerOpen(false));
    backdrop.addEventListener('click', () => setDrawerOpen(false));
    drawer.addEventListener('click', (e) => {
      if (e.target instanceof HTMLAnchorElement) setDrawerOpen(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) {
        setDrawerOpen(false);
      }
    });
  }

  /* 3. Desktop Dropdown Toggle */
  document.querySelectorAll('.nav-dropdown-trigger').forEach((trigger) => {
    const parent = trigger.closest('.nav-dropdown');
    if (!parent) return;
    trigger.addEventListener('click', () => {
      const open = parent.classList.toggle('is-open');
      trigger.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', (e) => {
      if (!parent.contains(e.target)) {
        parent.classList.remove('is-open');
        trigger.setAttribute('aria-expanded', 'false');
      }
    });
  });

  /* 4. Product Catalogue Search & Category Filter */
  const searchInput = document.getElementById('catalogueSearch');
  const filterTabs = [...document.querySelectorAll('[data-filter-category]')];
  const productCards = [...document.querySelectorAll('[data-product-card]')];
  const emptyState = document.getElementById('catalogueEmpty');
  const resultCount = document.getElementById('catalogueCount');
  const resetFilterBtn = document.getElementById('resetCatalogueFilter');

  if (productCards.length && (searchInput || filterTabs.length)) {
    let activeCategory = 'all';

    function applyFilter() {
      const query = (searchInput ? searchInput.value : '').trim().toLowerCase();
      let visible = 0;

      productCards.forEach((card) => {
        const cat = card.getAttribute('data-category') || '';
        const haystack = (card.getAttribute('data-search') || '').toLowerCase();
        const catMatch = activeCategory === 'all' || cat === activeCategory;
        const queryMatch = !query || haystack.includes(query);
        const show = catMatch && queryMatch;
        card.hidden = !show;
        if (show) visible += 1;
      });

      if (resultCount) {
        resultCount.textContent = `Showing ${visible} of ${productCards.length} available models`;
      }
      if (emptyState) {
        emptyState.hidden = visible > 0;
      }
    }

    filterTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        activeCategory = tab.getAttribute('data-filter-category') || 'all';
        filterTabs.forEach((t) => {
          const isActive = t === tab;
          t.classList.toggle('is-active', isActive);
          t.setAttribute('aria-pressed', String(isActive));
        });
        applyFilter();
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', applyFilter);
    }
    if (resetFilterBtn) {
      resetFilterBtn.addEventListener('click', () => {
        activeCategory = 'all';
        if (searchInput) searchInput.value = '';
        filterTabs.forEach((t) => {
          const isAll = t.getAttribute('data-filter-category') === 'all';
          t.classList.toggle('is-active', isAll);
          t.setAttribute('aria-pressed', String(isAll));
        });
        applyFilter();
      });
    }
  }

  /* 5. Routed Enquiry Forms (B2B -> DIRECTOR@NORIX.CO.IN | General -> norixdevices@gmail.com) */
  function resolveRecipient(inquiryType) {
    const b2bTypes = ['distributor', 'dealer', 'hospital', 'institutional', 'bulk'];
    const normalized = String(inquiryType || '').toLowerCase();
    return b2bTypes.some((k) => normalized.includes(k)) ? CONFIG.b2bEmail : CONFIG.generalEmail;
  }

  function validateField(input) {
    const wrapper = input.closest('.form-field');
    const errorEl = wrapper ? wrapper.querySelector('.field-error') : null;
    const val = input.value.trim();
    let msg = '';

    if (input.required && !val) {
      msg = 'This field is required.';
    } else if (input.type === 'email' && val && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
      msg = 'Please enter a valid email address.';
    } else if (input.type === 'tel' && val && val.replace(/\D/g, '').length < 10) {
      msg = 'Please enter a valid phone number (at least 10 digits).';
    }

    if (wrapper) wrapper.classList.toggle('has-error', Boolean(msg));
    if (errorEl) errorEl.textContent = msg;
    return !msg;
  }

  document.querySelectorAll('form[data-norix-form]').forEach((form) => {
    const statusBox = form.querySelector('.form-status');
    const typeSelect = form.querySelector('[name="inquiryType"]');
    const routingNote = form.querySelector('[data-routing-note]');
    const submitBtn = form.querySelector('button[type="submit"]');

    function updateRoutingNote() {
      const typeVal = typeSelect ? typeSelect.value : form.getAttribute('data-default-type') || 'general';
      const targetEmail = resolveRecipient(typeVal);
      if (routingNote) {
        routingNote.textContent = `Enquiry routing: ${targetEmail}`;
      }
      return { typeVal, targetEmail };
    }

    updateRoutingNote();
    if (typeSelect) typeSelect.addEventListener('change', updateRoutingNote);

    form.querySelectorAll('input, select, textarea').forEach((field) => {
      field.addEventListener('blur', () => validateField(field));
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();

      // Honeypot spam check
      const honeypot = form.querySelector('[name="website_url"]');
      if (honeypot && honeypot.value.trim() !== '') return;

      const fields = [...form.querySelectorAll('input:not([type="hidden"]):not(.honeypot), select, textarea')];
      let valid = true;
      fields.forEach((f) => {
        if (!validateField(f)) valid = false;
      });
      if (!valid) {
        const firstInvalid = form.querySelector('.has-error input, .has-error select, .has-error textarea');
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      const { typeVal, targetEmail } = updateRoutingNote();
      const fd = new FormData(form);
      const payload = {
        formName: form.getAttribute('data-norix-form') || 'enquiry',
        inquiryType: typeVal,
        routedTo: targetEmail,
        name: String(fd.get('name') || '').trim(),
        company: String(fd.get('company') || '').trim(),
        city: String(fd.get('city') || '').trim(),
        email: String(fd.get('email') || '').trim(),
        phone: String(fd.get('phone') || '').trim(),
        product: String(fd.get('product') || '').trim(),
        message: String(fd.get('message') || '').trim(),
        pageUrl: window.location.href,
        submittedAt: new Date().toISOString()
      };

      const summaryText = [
        `Enquiry Type: ${payload.inquiryType}`,
        `Name: ${payload.name}`,
        payload.company ? `Organization: ${payload.company}` : '',
        payload.city ? `City / State: ${payload.city}` : '',
        `Email: ${payload.email}`,
        `Phone: ${payload.phone}`,
        payload.product ? `Product / Interest: ${payload.product}` : '',
        '',
        'Details:',
        payload.message
      ].filter(Boolean).join('\n');

      const mailtoHref = `mailto:${encodeURIComponent(targetEmail)}?subject=${encodeURIComponent(`NORIX ${payload.inquiryType} Enquiry — ${payload.name}`)}&body=${encodeURIComponent(summaryText)}`;
      const waHref = `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(`Hello NORIX Team,\n\n${summaryText}`)}`;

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
          const result = await response.json().catch(() => ({ ok: response.ok }));
          if (!response.ok || result.ok === false) throw new Error('Submission failed');

          if (statusBox) {
            statusBox.dataset.state = 'success';
            statusBox.className = 'form-status is-visible';
            statusBox.textContent = `Thank you, ${payload.name}. Your enquiry has been submitted and routed to ${targetEmail}. Our team will respond shortly.`;
          }
          form.reset();
          updateRoutingNote();
        } catch {
          if (statusBox) {
            statusBox.dataset.state = 'error';
            statusBox.className = 'form-status is-visible';
            statusBox.innerHTML = `We could not submit automatically right now. You can send your filled enquiry directly: <a class="text-link" href="${mailtoHref}">Email ${targetEmail}</a> or <a class="text-link" href="${waHref}" target="_blank" rel="noopener noreferrer">Send via WhatsApp</a>.`;
          }
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = submitBtn.dataset.originalText || 'Submit Enquiry';
          }
        }
      } else {
        if (statusBox) {
          statusBox.dataset.state = 'fallback';
          statusBox.className = 'form-status is-visible';
          statusBox.innerHTML = `Your details are validated and ready to send to <strong>${targetEmail}</strong>. Choose your preferred channel to complete submission immediately:<div class="btn-group" style="margin-top:12px;"><a class="btn btn-primary btn-sm" href="${mailtoHref}">Open Pre-Filled Email</a><a class="btn btn-secondary btn-sm" href="${waHref}" target="_blank" rel="noopener noreferrer">Send via WhatsApp</a></div>`;
        }
      }
    });
  });

  /* 6. Subtle Scroll Reveals */
  const revealItems = [...document.querySelectorAll('[data-reveal]')];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion || !('IntersectionObserver' in window)) {
    revealItems.forEach((el) => el.classList.add('is-visible'));
  } else if (revealItems.length) {
    document.documentElement.classList.add('motion-ready');
    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -4% 0px' });
    revealItems.forEach((el) => io.observe(el));
  }
})();
