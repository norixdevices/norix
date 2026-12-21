const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#primary-nav');

if (menuButton && navigation) {
  menuButton.addEventListener('click', () => {
    const expanded = menuButton.getAttribute('aria-expanded') === 'true';
    menuButton.setAttribute('aria-expanded', String(!expanded));
    menuButton.setAttribute('aria-label', expanded ? 'Open navigation' : 'Close navigation');
    navigation.classList.toggle('is-open', !expanded);
  });

  navigation.addEventListener('click', (event) => {
    if (event.target instanceof HTMLAnchorElement && window.matchMedia('(max-width: 600px)').matches) {
      menuButton.setAttribute('aria-expanded', 'false');
      menuButton.setAttribute('aria-label', 'Open navigation');
      navigation.classList.remove('is-open');
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
      menuButton.setAttribute('aria-expanded', 'false');
      menuButton.setAttribute('aria-label', 'Open navigation');
      navigation.classList.remove('is-open');
      menuButton.focus();
    }
  });
}

const sectionLinks = [...document.querySelectorAll('#primary-nav a[href^="#"]')];
const linkedSections = sectionLinks
  .map((link) => document.querySelector(link.getAttribute('href')))
  .filter(Boolean);

if (linkedSections.length && 'IntersectionObserver' in window) {
  const sectionLinkObserver = new IntersectionObserver((entries) => {
    const current = entries
      .filter((entry) => entry.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (!current) return;

    sectionLinks.forEach((link) => {
      if (link.hash === `#${current.target.id}`) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }, { rootMargin: '-30% 0px -55% 0px', threshold: [0, 0.1, 0.4, 0.75] });

  linkedSections.forEach((section) => sectionLinkObserver.observe(section));
}

const year = document.querySelector('#currentYear');
if (year) year.textContent = String(new Date().getFullYear());

const contactForm = document.querySelector('#contactForm');
const formStatus = document.querySelector('#formStatus');
if (contactForm && formStatus) {
  const query = new URLSearchParams(window.location.search);
  const modelSelect = contactForm.elements.namedItem('productModel');
  const typeSelect = contactForm.elements.namedItem('enquiryType');
  const requestedProduct = query.get('product');
  const requestedType = query.get('type');
  const productsById = { 'bnx-1101': 'BNX-1101', 'bnx-1151': 'BNX-1151', 'pnx-1301': 'PNX-1301', 'tnx-1201': 'TNX-1201' };
  let submissionFingerprint = '';
  let submissionKey = '';
  if (modelSelect instanceof HTMLSelectElement && productsById[requestedProduct]) modelSelect.value = productsById[requestedProduct];
  if (typeSelect instanceof HTMLSelectElement && ['dealer', 'documentation', 'other', 'product'].includes(requestedType)) typeSelect.value = requestedType;

  const submitButton = contactForm.querySelector('button[type="submit"]');
  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!contactForm.reportValidity()) return;
    const formData = new FormData(contactForm);
    if (String(formData.get('website') || '').trim()) {
      formStatus.dataset.state = 'error';
      formStatus.textContent = 'We could not submit this enquiry. Please try again or contact NORIX directly.';
      return;
    }
    const submission = Object.fromEntries(formData.entries());
    const nextFingerprint = JSON.stringify(submission);
    if (nextFingerprint !== submissionFingerprint) {
      submissionFingerprint = nextFingerprint;
      submissionKey = crypto.randomUUID();
    }

    const previousButtonText = submitButton?.innerHTML;
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.setAttribute('aria-busy', 'true');
      submitButton.textContent = 'Sending enquiry…';
    }
    formStatus.dataset.state = 'loading';
    formStatus.textContent = 'Sending your enquiry securely…';

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': submissionKey },
        body: nextFingerprint
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.ok !== true) throw new Error(result.message || 'The enquiry service did not accept the submission.');
      formStatus.dataset.state = 'success';
      formStatus.textContent = 'Thank you for contacting NORIX. Your enquiry has been submitted successfully.';
      contactForm.reset();
      submissionFingerprint = '';
      submissionKey = '';
    } catch {
      formStatus.dataset.state = 'error';
      formStatus.textContent = 'We could not deliver your enquiry online. Please email DIRECTOR@NORIX.CO.IN or call +91 97234 49306, then try again later.';
    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.removeAttribute('aria-busy');
        submitButton.innerHTML = previousButtonText || 'Send enquiry';
      }
    }
  });
}

const whatsappLink = document.querySelector('[data-whatsapp-link]');
if (whatsappLink) {
  fetch(new URL('site-config.json', document.baseURI))
    .then((response) => response.ok ? response.json() : null)
    .then((config) => {
      const number = String(config?.whatsappBusinessNumber || '').replace(/\D/g, '');
      if (!number) return;
      whatsappLink.href = `https://wa.me/${number}`;
      whatsappLink.hidden = false;
      whatsappLink.target = '_blank';
      whatsappLink.rel = 'noopener noreferrer';
    })
    .catch(() => {});
}

const revealItems = [...document.querySelectorAll('[data-reveal]')];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reducedMotion || !('IntersectionObserver' in window)) {
  revealItems.forEach((item) => item.classList.add('is-visible'));
} else if (revealItems.length) {
  try {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

    document.documentElement.classList.add('motion-ready');
    revealItems.forEach((item) => revealObserver.observe(item));
  } catch {
    document.documentElement.classList.remove('motion-ready');
    revealItems.forEach((item) => item.classList.add('is-visible'));
  }
}
