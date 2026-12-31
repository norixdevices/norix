import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = JSON.parse(await readFile(path.join(root, 'site-config.json'), 'utf8'));
const productsContext = { window: {} };
vm.runInNewContext(await readFile(path.join(root, '_src', 'products-data.js'), 'utf8'), productsContext);

const categories = productsContext.window.NORIX_PRODUCTS?.categories ?? [];
const products = productsContext.window.NORIX_PRODUCTS?.products ?? [];
const upcomingProducts = productsContext.window.NORIX_PRODUCTS?.upcomingProducts ?? [];
const baseUrl = site.siteUrl.replace(/\/$/, '');

if (!products.length) throw new Error('No products were found in _src/products-data.js.');
for (const product of products) {
  if (!/^[a-z0-9-]+$/.test(product.id)) throw new Error(`Unsafe product id: ${product.id}`);
}

const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (ch) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[ch]);

const safeJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
const waLink = (text) => `https://wa.me/${site.contact.whatsappNumber}?text=${encodeURIComponent(text)}`;
const telHref = `tel:${site.contact.telephone.replace(/\s+/g, '')}`;
const b2bMailto = (subject) => `mailto:${site.contact.b2bEmail}?subject=${encodeURIComponent(subject)}`;
const generalMailto = (subject) => `mailto:${site.contact.generalEmail}?subject=${encodeURIComponent(subject)}`;

const clientConfigScript = `window.NORIX_CONFIG=${safeJson({
  b2bEmail: site.contact.b2bEmail,
  generalEmail: site.contact.generalEmail,
  whatsappNumber: site.contact.whatsappNumber,
  formEndpoint: site.formEndpoint || ''
})};`;

function organizationSchema() {
  const profileUrls = Object.values(site.socialProfiles || {}).filter((u) => typeof u === 'string' && /^https:\/\//.test(u));
  return {
    '@type': 'Organization',
    '@id': `${baseUrl}/#organization`,
    name: site.organizationName,
    alternateName: site.brandName,
    foundingDate: String(site.foundedYear || 2026),
    url: `${baseUrl}/`,
    brand: { '@id': `${baseUrl}/#brand` },
    logo: { '@type': 'ImageObject', url: `${baseUrl}${site.logoPath}` },
    email: site.contact.b2bEmail,
    telephone: site.contact.telephone,
    address: { '@type': 'PostalAddress', ...site.contact.address },
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'sales',
        email: site.contact.b2bEmail,
        telephone: site.contact.telephone,
        areaServed: 'IN'
      },
      {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: site.contact.generalEmail,
        telephone: site.contact.telephone,
        areaServed: 'IN'
      }
    ],
    ...(profileUrls.length ? { sameAs: profileUrls } : {})
  };
}

function websiteSchema() {
  return {
    '@type': 'WebSite',
    '@id': `${baseUrl}/#website`,
    url: `${baseUrl}/`,
    name: site.brandName,
    inLanguage: 'en-IN',
    publisher: { '@id': `${baseUrl}/#organization` }
  };
}

function brandSchema() {
  return {
    '@type': 'Brand',
    '@id': `${baseUrl}/#brand`,
    name: site.brandName,
    url: `${baseUrl}/`
  };
}

function breadcrumbSchema(url, items) {
  return {
    '@type': 'BreadcrumbList',
    '@id': `${url}#breadcrumb`,
    itemListElement: items.map(([name, itemUrl], idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name,
      item: itemUrl
    }))
  };
}

function productSchema(product, url) {
  return {
    '@type': 'Product',
    '@id': `${url}#product`,
    name: `NORIX ${product.name} ${product.model}`,
    sku: product.model,
    mpn: product.model,
    model: product.model,
    description: product.description,
    category: product.category,
    image: `${baseUrl}/${product.image.replace(/^\//, '')}`,
    brand: { '@type': 'Brand', name: site.brandName },
    additionalProperty: (product.specifications ?? []).map(([name, value]) => ({
      '@type': 'PropertyValue',
      name,
      value
    }))
  };
}

function renderPicture(product, fetchHigh = false) {
  const fetchAttr = fetchHigh ? ' fetchpriority="high"' : ' loading="lazy"';
  if (product.imageWebp) {
    return `<picture>
      <source srcset="/${escapeHtml(product.imageWebp)}" type="image/webp">
      <img src="/${escapeHtml(product.image)}" alt="${escapeHtml(product.imageAlt)}" width="${product.imageWidth}" height="${product.imageHeight}"${fetchAttr} decoding="async">
    </picture>`;
  }
  return `<img src="/${escapeHtml(product.image)}" alt="${escapeHtml(product.imageAlt)}" width="${product.imageWidth}" height="${product.imageHeight}"${fetchAttr} decoding="async">`;
}

function renderProductCard(product) {
  const searchStr = [
    product.model,
    product.name,
    product.category,
    product.description,
    ...(product.features || [])
  ].join(' ');
  const highlights = (product.highlights || product.features.slice(0, 3))
    .map((h) => `<li>${escapeHtml(h)}</li>`)
    .join('');

  return `<article class="product-card" data-product-card data-category="${escapeHtml(product.categorySlug)}" data-search="${escapeHtml(searchStr)}" data-reveal>
    <a class="product-card-stage" href="/products/${escapeHtml(product.id)}/" aria-label="View ${escapeHtml(product.model)} ${escapeHtml(product.name)}">
      ${renderPicture(product, false)}
    </a>
    <div class="product-card-body">
      <div class="product-card-top">
        <span class="model-badge">${escapeHtml(product.model)}</span>
        <span class="warranty-pill">Warranty: ${escapeHtml(product.warranty)}</span>
      </div>
      <h3><a href="/products/${escapeHtml(product.id)}/">${escapeHtml(product.name)}</a></h3>
      <ul class="product-highlights">${highlights}</ul>
      <div class="product-card-actions">
        <a class="text-link" href="/products/${escapeHtml(product.id)}/">View Specifications →</a>
        <a class="btn btn-subtle btn-sm" href="/products/${escapeHtml(product.id)}/#enquire">Enquire</a>
      </div>
    </div>
  </article>`;
}

function renderEnquiryForm({ id, formName, defaultType, showTypeSelect = true, prefillProduct = '', submitLabel = 'Submit Enquiry', heading = '', subtext = '' }) {
  const typeControl = showTypeSelect
    ? `<div class="form-field form-field--full">
        <label for="${id}-type">Enquiry Type *</label>
        <select id="${id}-type" name="inquiryType" required>
          <option value="Distributor / Dealer Partnership"${defaultType === 'Distributor / Dealer Partnership' ? ' selected' : ''}>Distributor / Dealer Partnership</option>
          <option value="Hospital / Institutional Bulk Enquiry"${defaultType === 'Hospital / Institutional Bulk Enquiry' ? ' selected' : ''}>Hospital / Institutional Bulk Enquiry</option>
          <option value="Individual Customer / Product Enquiry"${defaultType === 'Individual Customer / Product Enquiry' ? ' selected' : ''}>Individual Customer / Product Enquiry</option>
          <option value="Upcoming Product Interest"${defaultType === 'Upcoming Product Interest' ? ' selected' : ''}>Upcoming Product Interest</option>
        </select>
        <span class="field-error" aria-live="polite"></span>
      </div>`
    : `<input type="hidden" name="inquiryType" value="${escapeHtml(defaultType)}">`;

  return `<div class="form-card">
    ${heading ? `<h3 style="margin-bottom:8px;">${escapeHtml(heading)}</h3>` : ''}
    ${subtext ? `<p style="margin-bottom:20px;font-size:14px;">${escapeHtml(subtext)}</p>` : ''}
    <form id="${id}" data-norix-form="${escapeHtml(formName)}" data-default-type="${escapeHtml(defaultType)}" novalidate>
      <input class="honeypot" type="text" name="website_url" tabindex="-1" autocomplete="off" aria-hidden="true">
      <div class="form-grid">
        ${typeControl}
        <div class="form-field">
          <label for="${id}-name">Full Name *</label>
          <input id="${id}-name" name="name" type="text" required autocomplete="name" placeholder="Your full name">
          <span class="field-error" aria-live="polite"></span>
        </div>
        <div class="form-field">
          <label for="${id}-company">Company / Hospital / Clinic</label>
          <input id="${id}-company" name="company" type="text" autocomplete="organization" placeholder="Organization name">
          <span class="field-error" aria-live="polite"></span>
        </div>
        <div class="form-field">
          <label for="${id}-email">Email Address *</label>
          <input id="${id}-email" name="email" type="email" required autocomplete="email" placeholder="you@company.com">
          <span class="field-error" aria-live="polite"></span>
        </div>
        <div class="form-field">
          <label for="${id}-phone">Phone / WhatsApp Number *</label>
          <input id="${id}-phone" name="phone" type="tel" required autocomplete="tel" placeholder="+91 98XXXXXXXX">
          <span class="field-error" aria-live="polite"></span>
        </div>
        <div class="form-field">
          <label for="${id}-city">City &amp; State *</label>
          <input id="${id}-city" name="city" type="text" required placeholder="e.g., Ahmedabad, Gujarat">
          <span class="field-error" aria-live="polite"></span>
        </div>
        <div class="form-field">
          <label for="${id}-product">Product / Model of Interest</label>
          <input id="${id}-product" name="product" type="text" value="${escapeHtml(prefillProduct)}" placeholder="e.g., BNX-1151 or Catalogue">
          <span class="field-error" aria-live="polite"></span>
        </div>
        <div class="form-field form-field--full">
          <label for="${id}-message">Enquiry Details *</label>
          <textarea id="${id}-message" name="message" rows="4" required placeholder="Share your territory, estimated requirement, or product question..."></textarea>
          <span class="field-error" aria-live="polite"></span>
        </div>
      </div>
      <div style="margin-top:20px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">
        <button type="submit" class="btn btn-primary">${escapeHtml(submitLabel)}</button>
        <p class="routing-note" data-routing-note></p>
      </div>
      <div class="form-status" role="status" aria-live="polite"></div>
    </form>
  </div>`;
}

function renderLayout({
  title,
  description,
  canonicalPath,
  activeNav = '',
  ogImage = `${baseUrl}/images/norix-social-card.jpg`,
  ogImageAlt = 'NORIX Medical Technologies — Precision You Can Trust',
  jsonLdGraph = [],
  bodyContent,
  mobileStickyBar = ''
}) {
  const canonicalUrl = canonicalPath === '/' ? `${baseUrl}/` : `${baseUrl}${canonicalPath}`;
  const fullJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [organizationSchema(), brandSchema(), websiteSchema(), ...jsonLdGraph]
  };
  const bodyClass = mobileStickyBar ? ' class="has-mobile-bar"' : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#FAF8F5">
  <meta name="robots" content="${site.stagingMode ? 'noindex,nofollow' : 'index,follow,max-image-preview:large'}">
  <meta name="description" content="${escapeHtml(description)}">
  <title>${escapeHtml(title)}</title>
  <link rel="canonical" href="${canonicalUrl}">
  <link rel="preload" href="/fonts/plus-jakarta-sans-600.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/fonts/inter-400.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/style.css">
  <link rel="icon" type="image/png" href="/images/norix-mark.png">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="en_IN">
  <meta property="og:site_name" content="NORIX">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${canonicalUrl}">
  <meta property="og:image" content="${ogImage}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${escapeHtml(ogImageAlt)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${ogImage}">
  <script type="application/ld+json">${safeJson(fullJsonLd)}</script>
</head>
<body${bodyClass}>
  <a class="skip-link" href="#main-content">Skip to main content</a>

  <header class="site-header">
    <div class="container header-inner">
      <a class="brand-logo-link" href="/" aria-label="NORIX Medical Technologies home">
        <img class="brand-logo" src="/images/norix-logo.png" alt="NORIX Medical Technologies" width="879" height="202">
      </a>

      <nav class="nav-desktop" aria-label="Primary navigation">
        <div class="nav-dropdown">
          <button type="button" class="nav-dropdown-trigger" aria-expanded="false" aria-haspopup="true">
            Products <span aria-hidden="true">▾</span>
          </button>
          <div class="nav-dropdown-menu" role="menu">
            <a href="/products/" role="menuitem">All Products (Catalogue)</a>
            <div class="nav-dropdown-divider"></div>
            ${categories.map((c) => `<a href="/products/${escapeHtml(c.slug)}/" role="menuitem">${escapeHtml(c.name)}</a>`).join('')}
            <div class="nav-dropdown-divider"></div>
            <a href="/products/#upcoming" role="menuitem">Upcoming Pipeline</a>
          </div>
        </div>
        <a class="nav-link" href="/solutions/"${activeNav === 'solutions' ? ' aria-current="page"' : ''}>Solutions</a>
        <a class="nav-link" href="/distributors/"${activeNav === 'distributors' ? ' aria-current="page"' : ''}>Distributors</a>
        <a class="nav-link" href="/resources/"${activeNav === 'resources' ? ' aria-current="page"' : ''}>Resources</a>
        <a class="nav-link" href="/about/"${activeNav === 'about' ? ' aria-current="page"' : ''}>About</a>
      </nav>

      <div class="header-actions">
        <a class="nav-link" href="/contact/"${activeNav === 'contact' ? ' aria-current="page"' : ''}>Contact</a>
        <a class="btn btn-primary btn-sm" href="/distributors/">Partner With Us</a>
      </div>

      <button type="button" class="menu-toggle" aria-expanded="false" aria-controls="mobile-drawer" aria-label="Open navigation menu">
        Menu
      </button>
    </div>
  </header>

  <div id="mobile-backdrop" class="mobile-drawer-backdrop"></div>
  <aside id="mobile-drawer" class="mobile-drawer" aria-hidden="true" aria-label="Mobile navigation">
    <div>
      <div class="mobile-drawer-head">
        <img class="brand-logo" src="/images/norix-logo.png" alt="NORIX" width="879" height="202" style="height:24px;">
        <button type="button" class="mobile-close" aria-label="Close navigation menu">Close</button>
      </div>
      <nav class="mobile-nav-list" aria-label="Mobile links">
        <a href="/">Home</a>
        <a href="/products/">Product Catalogue</a>
        ${categories.map((c) => `<a class="mobile-sublink" href="/products/${escapeHtml(c.slug)}/">${escapeHtml(c.shortName)}</a>`).join('')}
        <a href="/solutions/">Healthcare Solutions</a>
        <a href="/distributors/">Distributor Partnerships</a>
        <a href="/resources/">Resources &amp; Downloads</a>
        <a href="/about/">About NORIX</a>
        <a href="/contact/">Contact Us</a>
      </nav>
    </div>
    <div class="mobile-drawer-foot">
      <a class="btn btn-primary" href="/distributors/">Become a Distributor</a>
      <a class="btn btn-secondary" href="${waLink('Hello NORIX Team, I would like to enquire about your medical devices.')}" target="_blank" rel="noopener noreferrer">WhatsApp ${escapeHtml(site.contact.telephone)}</a>
      <a class="btn btn-subtle" href="${telHref}">Call ${escapeHtml(site.contact.telephone)}</a>
    </div>
  </aside>

  <main id="main-content">
    ${bodyContent}
  </main>

  ${mobileStickyBar}

  <footer class="site-footer">
    <div class="container">
      <div class="footer-grid">
        <div class="footer-col">
          <a href="/" aria-label="NORIX home">
            <img class="footer-logo" src="/images/norix-logo-light.png" alt="NORIX Medical Technologies" width="880" height="192" loading="lazy">
          </a>
          <p style="font-size:14px;color:rgba(255,255,255,0.72);max-width:30ch;margin-bottom:12px;">
            ${escapeHtml(site.organizationName)}<br>
            ${escapeHtml(site.tagline)}
          </p>
          <p style="font-size:13px;color:rgba(255,255,255,0.56);">${escapeHtml(site.contact.locationDisplay)}</p>
        </div>

        <div class="footer-col">
          <h3>Company</h3>
          <ul class="footer-links">
            <li><a href="/about/">About NORIX</a></li>
            <li><a href="/solutions/">Healthcare Solutions</a></li>
            <li><a href="/distributors/">Distributor Partnerships</a></li>
            <li><a href="/resources/">Resources &amp; Downloads</a></li>
            <li><a href="/contact/">Contact Us</a></li>
          </ul>
        </div>

        <div class="footer-col">
          <h3>Products</h3>
          <ul class="footer-links">
            <li><a href="/products/">Full Product Catalogue</a></li>
            ${categories.map((c) => `<li><a href="/products/${escapeHtml(c.slug)}/">${escapeHtml(c.shortName)}</a></li>`).join('')}
            <li><a href="/products/#upcoming">Upcoming Pipeline</a></li>
          </ul>
        </div>

        <div class="footer-col">
          <h3>Enquiries</h3>
          <ul class="footer-links">
            <li><span style="color:rgba(255,255,255,0.5);font-size:12px;display:block;">Distributor &amp; Institutional:</span><a href="${b2bMailto('NORIX Distributor / Institutional Enquiry')}">${escapeHtml(site.contact.b2bEmail)}</a></li>
            <li><span style="color:rgba(255,255,255,0.5);font-size:12px;display:block;">General &amp; Product Support:</span><a href="${generalMailto('NORIX Product Enquiry')}">${escapeHtml(site.contact.generalEmail)}</a></li>
            <li><a href="${telHref}">Phone: ${escapeHtml(site.contact.telephone)}</a></li>
            <li><a href="${waLink('Hello NORIX Team, I have an enquiry.')}" target="_blank" rel="noopener noreferrer">WhatsApp Business ↗</a></li>
          </ul>
        </div>
      </div>

      <div class="footer-bottom">
        <span>© <span id="currentYear">${site.foundedYear}</span> ${escapeHtml(site.organizationName)}. All rights reserved.</span>
        <div class="footer-legal-links">
          <a href="/privacy-policy/">Privacy Policy</a>
          <a href="/terms/">Terms &amp; Conditions</a>
        </div>
      </div>
    </div>
  </footer>

  <script>${clientConfigScript}</script>
  <script src="/script.js" defer></script>
</body>
</html>
`;
}

const generatedUrls = [];

async function writePage(relPath, canonicalPath, html) {
  const fullPath = path.join(root, relPath);
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, html, 'utf8');
  generatedUrls.push(canonicalPath === '/' ? `${baseUrl}/` : `${baseUrl}${canonicalPath}`);
}

/* ==========================================================================
   1. HOMEPAGE (/)
   ========================================================================== */
const heroProduct = products.find((p) => p.id === 'bnx-1151') || products[0];
const homeBody = `
  <section class="hero">
    <div class="container hero-grid">
      <div class="hero-copy">
        <p class="eyebrow">NORIX MEDICAL TECHNOLOGIES · INDIA</p>
        <h1>Precision You Can Trust in Everyday Healthcare.</h1>
        <p class="lead">Dependable digital blood pressure monitors, flexible-tip thermometers, and pulse oximeters built for Indian homes, clinics, and hospitals.</p>
        <div class="btn-group">
          <a class="btn btn-primary" href="/distributors/">Become a Distributor</a>
          <a class="btn btn-secondary" href="/products/">Explore Products</a>
        </div>
        <div class="hero-meta">
          <div class="hero-meta-item">
            <span>Current Lineup</span>
            <strong>4 Verified Models</strong>
          </div>
          <div class="hero-meta-item">
            <span>Focus</span>
            <strong>Home &amp; Hospital Monitoring</strong>
          </div>
          <div class="hero-meta-item">
            <span>Headquarters</span>
            <strong>Ahmedabad, Gujarat</strong>
          </div>
        </div>
      </div>
      <div class="hero-stage">
        ${renderPicture(heroProduct, true)}
        <div class="hero-stage-caption">
          <span class="mono" style="color:var(--crimson);font-weight:500;">${escapeHtml(heroProduct.model)}</span>
          <a class="text-link" href="/products/${escapeHtml(heroProduct.id)}/">View ${escapeHtml(heroProduct.model)} →</a>
        </div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="container">
      <div class="section-head">
        <div class="section-head-copy">
          <p class="eyebrow">01 / PRODUCT CATEGORIES</p>
          <h2>Focused Diagnostic Categories</h2>
          <p>Explore our currently available digital monitoring devices designed for clarity, comfort, and reliable everyday readings.</p>
        </div>
        <a class="text-link" href="/products/">Full Product Catalogue →</a>
      </div>
      <div class="grid-3">
        ${categories.map((cat) => {
          const count = products.filter((p) => p.categorySlug === cat.slug).length;
          return `<a class="category-card" href="/products/${escapeHtml(cat.slug)}/" data-reveal>
            <div>
              <span class="category-count">${count} ${count === 1 ? 'Model' : 'Models'} Available</span>
              <h3 style="margin-top:10px;margin-bottom:10px;">${escapeHtml(cat.name)}</h3>
              <p style="font-size:14px;">${escapeHtml(cat.summary)}</p>
            </div>
            <span class="text-link">Explore Category →</span>
          </a>`;
        }).join('')}
      </div>
    </div>
  </section>

  <section class="section section-surface">
    <div class="container">
      <div class="section-head">
        <div class="section-head-copy">
          <p class="eyebrow">02 / CURRENT LINEUP</p>
          <h2>Available NORIX Medical Devices</h2>
          <p>Every model page lists verified specifications, intended use, and included accessories—with direct enquiry and WhatsApp support.</p>
        </div>
        <a class="btn btn-subtle btn-sm" href="${escapeHtml(site.cataloguePdfPath)}" download>Download Catalogue PDF</a>
      </div>
      <div class="grid-2">
        ${products.map(renderProductCard).join('')}
      </div>
    </div>
  </section>

  <section class="section">
    <div class="container grid-2" style="align-items:start;">
      <div>
        <p class="eyebrow">03 / ABOUT NORIX</p>
        <h2 style="margin-bottom:16px;">Making Everyday Healthcare Simpler, Smarter, and More Accessible.</h2>
        <p class="lead" style="margin-bottom:16px;">Established in 2026 in Ahmedabad, Gujarat, NORIX Medical Technologies Private Limited sources medical devices from established, licensed manufacturers and brings them to India under the NORIX brand.</p>
        <p style="margin-bottom:24px;">We focus on product quality, transparent specifications, and long-term trust with distributors, healthcare institutions, and families.</p>
        <a class="text-link" href="/about/">Read Our Story &amp; Vision →</a>
      </div>
      <div class="pillar-list">
        <div class="pillar-item" data-reveal>
          <h3>Licensed OEM / ODM Sourcing</h3>
          <p style="font-size:14px;">Partnering with established, licensed medical device manufacturers to deliver dependable monitoring equipment under strict quality expectations.</p>
        </div>
        <div class="pillar-item" data-reveal>
          <h3>Honest, Clear Specifications</h3>
          <p style="font-size:14px;">Every product page publishes verified technical parameters, intended applications, and box contents—without inflated claims.</p>
        </div>
        <div class="pillar-item" data-reveal>
          <h3>Dedicated Pan-India Partner Support</h3>
          <p style="font-size:14px;">Direct communication channels for regional medical distributors, dealers, hospitals, and institutional procurement teams.</p>
        </div>
      </div>
    </div>
  </section>

  <section class="section section-surface">
    <div class="container">
      <div class="section-head">
        <div class="section-head-copy">
          <p class="eyebrow">04 / HEALTHCARE SOLUTIONS</p>
          <h2>Built for Homes and Clinical Environments</h2>
        </div>
      </div>
      <div class="grid-2">
        <div class="solution-panel solution-panel--home" data-reveal>
          <div>
            <p class="eyebrow">HOME HEALTHCARE</p>
            <h3 style="margin-bottom:12px;">Reliable Monitoring for Everyday Family Care</h3>
            <p style="font-size:15px;">Intuitive one-touch blood pressure monitors, flexible-tip thermometers, and compact pulse oximeters designed so any family member can take clear readings with confidence.</p>
          </div>
          <a class="text-link" href="/solutions/#home-healthcare">Explore Home Healthcare →</a>
        </div>
        <div class="solution-panel solution-panel--hospital" data-reveal>
          <div>
            <p class="eyebrow">HOSPITALS &amp; INSTITUTIONS</p>
            <h3 style="margin-bottom:12px;">Bulk Supply for Clinics, Hospitals &amp; Procurement</h3>
            <p style="font-size:15px;">Consistent product documentation, direct institutional quotations, and dependable monitoring devices suited for OPD desks, wards, clinics, and diagnostic centres.</p>
          </div>
          <a class="btn btn-primary btn-sm" href="/solutions/#institutional-enquiry" style="align-self:flex-start;">Request Institutional Quote</a>
        </div>
      </div>
    </div>
  </section>

  <section class="section section-dark">
    <div class="container b2b-band-inner">
      <div>
        <p class="eyebrow">05 / DISTRIBUTOR &amp; DEALER PARTNERSHIPS</p>
        <h2 style="margin-bottom:16px;">Partner With NORIX Across India</h2>
        <p class="lead" style="margin-bottom:28px;">We are expanding our network of medical device distributors, surgical dealers, and healthcare retailers across India. Connect directly with our leadership team to discuss territory opportunities.</p>
        <div class="btn-group">
          <a class="btn btn-primary" href="/distributors/">Apply for Distributorship</a>
          <a class="btn btn-outline-light" href="${waLink('Hello NORIX Team, I am interested in a Distributor / Dealer Partnership.')}" target="_blank" rel="noopener noreferrer">WhatsApp Business Team</a>
        </div>
      </div>
      <ul class="b2b-list">
        <li>Direct B2B desk: <strong style="color:#FFFFFF;">${escapeHtml(site.contact.b2bEmail)}</strong></li>
        <li>Focused high-demand home &amp; clinical monitoring lineup</li>
        <li>Clear product catalogue &amp; verified technical documentation</li>
        <li>Expanding pipeline: glucometers, fetal Dopplers, oxygen concentrators &amp; suction apparatus</li>
      </ul>
    </div>
  </section>

  <section class="section section-tight">
    <div class="container">
      <div class="catalogue-strip">
        <div>
          <p class="eyebrow" style="margin-bottom:6px;">PRODUCT DOCUMENTATION</p>
          <h3 style="margin-bottom:6px;">NORIX Official Product Catalogue (PDF)</h3>
          <p style="font-size:14px;">Includes BNX-1151, BNX-1101, TNX-1201, and PNX-1301 — ready to share with hospitals and dealers.</p>
        </div>
        <div class="btn-group">
          <a class="btn btn-primary" href="${escapeHtml(site.cataloguePdfPath)}" download>Download Catalogue PDF</a>
          <a class="btn btn-subtle" href="/resources/">All Resources</a>
        </div>
      </div>
    </div>
  </section>
`;

await writePage('index.html', '/', renderLayout({
  title: 'NORIX Medical Technologies | Digital Healthcare Devices',
  description: 'NORIX Medical Technologies Private Limited supplies digital blood pressure monitors, flexible-tip thermometers, and pulse oximeters across India.',
  canonicalPath: '/',
  activeNav: 'home',
  bodyContent: homeBody
}));

/* ==========================================================================
   2. ABOUT US (/about/)
   ========================================================================== */
const aboutBody = `
  <section class="page-hero">
    <div class="container">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">About Us</span></nav>
      <p class="eyebrow">ABOUT NORIX</p>
      <h1>Precision You Can Trust.</h1>
      <p class="lead">NORIX Medical Technologies Private Limited is an Ahmedabad-based medical technology company established in 2026, dedicated to making everyday healthcare simpler, smarter, and more accessible.</p>
    </div>
  </section>

  <section class="section">
    <div class="container grid-2" style="align-items:start;">
      <div>
        <p class="eyebrow">WHO WE ARE</p>
        <h2 style="margin-bottom:16px;">A Brand-Led Medical Technology Company Built on Trust</h2>
        <p style="margin-bottom:16px;">We specialize in digital blood pressure monitors, digital thermometers, and fingertip pulse oximeters for home healthcare and hospital environments across India, with plans to expand into international markets as we grow.</p>
        <p style="margin-bottom:16px;">Our business model focuses on sourcing medical devices from established, licensed manufacturers under an OEM/ODM and third-party manufacturing approach, marketing them under the NORIX brand with strong emphasis on product quality, regulatory responsibility, and customer confidence.</p>
        <p>At NORIX, we believe better healthcare begins with better choices.</p>
      </div>
      <div class="pillar-list">
        <div class="pillar-item">
          <p class="eyebrow" style="margin-bottom:6px;">OUR MISSION</p>
          <p style="font-size:16px;color:var(--ink-primary);">To make reliable and accessible healthcare technology available to every home.</p>
        </div>
        <div class="pillar-item">
          <p class="eyebrow" style="margin-bottom:6px;">OUR VISION</p>
          <p style="font-size:16px;color:var(--ink-primary);">To become a trusted name in home healthcare through innovation, quality, and customer satisfaction.</p>
        </div>
        <div class="pillar-item">
          <p class="eyebrow" style="margin-bottom:6px;">COMPANY DETAILS</p>
          <p style="font-size:14px;"><strong>Legal Entity:</strong> ${escapeHtml(site.organizationName)}<br><strong>Established:</strong> ${site.foundedYear}<br><strong>Location:</strong> ${escapeHtml(site.contact.locationDisplay)}</p>
        </div>
      </div>
    </div>
  </section>

  <section class="section section-dark">
    <div class="container" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:24px;">
      <div style="max-width:600px;">
        <p class="eyebrow">PARTNERSHIPS</p>
        <h2 style="margin-bottom:10px;">Looking to Distribute NORIX Devices?</h2>
        <p>We welcome distributor, dealer, and institutional enquiries from across India.</p>
      </div>
      <div class="btn-group">
        <a class="btn btn-primary" href="/distributors/">Become a Distributor</a>
        <a class="btn btn-outline-light" href="/products/">Explore Products</a>
      </div>
    </div>
  </section>
`;

await writePage('about/index.html', '/about/', renderLayout({
  title: 'About NORIX Medical Technologies Private Limited',
  description: 'Learn about NORIX Medical Technologies Private Limited, established in 2026 in Ahmedabad, our OEM/ODM quality-led sourcing model, mission, and vision.',
  canonicalPath: '/about/',
  activeNav: 'about',
  jsonLdGraph: [breadcrumbSchema(`${baseUrl}/about/`, [['Home', `${baseUrl}/`], ['About Us', `${baseUrl}/about/`]])],
  bodyContent: aboutBody
}));

/* ==========================================================================
   3. PRODUCT CATALOGUE (/products/)
   ========================================================================== */
const catalogueBody = `
  <section class="page-hero">
    <div class="container">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Products</span></nav>
      <p class="eyebrow">PRODUCT CATALOGUE</p>
      <h1>Current NORIX Medical Devices</h1>
      <p class="lead">Browse our currently available digital monitoring lineup. Filter by category, search by model number, or download our official PDF catalogue.</p>
      <div class="btn-group" style="margin-top:24px;">
        <a class="btn btn-primary" href="/distributors/">Distributor &amp; Bulk Enquiries</a>
        <a class="btn btn-subtle" href="${escapeHtml(site.cataloguePdfPath)}" download>Download Catalogue PDF</a>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="container">
      <div class="catalogue-controls">
        <div class="filter-tabs" role="group" aria-label="Filter by product category">
          <button type="button" class="filter-tab is-active" data-filter-category="all" aria-pressed="true">All (${products.length})</button>
          ${categories.map((c) => {
            const cnt = products.filter((p) => p.categorySlug === c.slug).length;
            return `<button type="button" class="filter-tab" data-filter-category="${escapeHtml(c.slug)}" aria-pressed="false">${escapeHtml(c.shortName)} (${cnt})</button>`;
          }).join('')}
        </div>
        <div class="search-wrap">
          <label class="visually-hidden" for="catalogueSearch">Search products by name, model, or feature</label>
          <input id="catalogueSearch" class="search-input" type="search" placeholder="Search model or feature (e.g., BNX-1151)">
        </div>
      </div>

      <p id="catalogueCount" class="mono" style="font-size:12px;color:var(--ink-muted);margin-bottom:20px;">Showing ${products.length} of ${products.length} available models</p>

      <div class="grid-2">
        ${products.map(renderProductCard).join('')}
      </div>

      <div id="catalogueEmpty" class="catalogue-empty" hidden>
        <h3 style="margin-bottom:8px;">No matching models found</h3>
        <p style="margin-bottom:16px;">Try searching for BNX-1151, BNX-1101, TNX-1201, or PNX-1301, or reset your filter.</p>
        <button type="button" id="resetCatalogueFilter" class="btn btn-secondary btn-sm">Reset Filters</button>
      </div>
    </div>
  </section>

  <section id="upcoming" class="section section-stage">
    <div class="container">
      <div class="section-head">
        <div class="section-head-copy">
          <p class="eyebrow">FUTURE EXPANSION PIPELINE</p>
          <h2>Upcoming Products (Not Yet Available)</h2>
          <p>The devices below are currently under evaluation for future expansion. They are not yet available for sale or ordering, and specifications will be published only upon official launch.</p>
        </div>
        <a class="btn btn-secondary btn-sm" href="/contact/?interest=Upcoming+Products">Register Interest</a>
      </div>
      <div class="grid-4">
        ${upcomingProducts.map((u) => `<article class="upcoming-card">
          <span class="upcoming-badge">Upcoming — Not Yet Available</span>
          <h3 style="margin-top:4px;">${escapeHtml(u.name)}</h3>
          <p class="mono" style="font-size:11px;color:var(--ink-muted);">${escapeHtml(u.category)}</p>
          <p style="font-size:14px;">${escapeHtml(u.summary)}</p>
        </article>`).join('')}
      </div>
    </div>
  </section>
`;

await writePage('products/index.html', '/products/', renderLayout({
  title: 'Product Catalogue | NORIX Medical Technologies',
  description: 'Explore NORIX digital blood pressure monitors (BNX-1151, BNX-1101), digital thermometer (TNX-1201), pulse oximeter (PNX-1301), and upcoming pipeline.',
  canonicalPath: '/products/',
  activeNav: 'products',
  jsonLdGraph: [breadcrumbSchema(`${baseUrl}/products/`, [['Home', `${baseUrl}/`], ['Products', `${baseUrl}/products/`]])],
  bodyContent: catalogueBody
}));

/* ==========================================================================
   4. PRODUCT CATEGORY PAGES (/products/{categorySlug}/)
   ========================================================================== */
for (const cat of categories) {
  const catProducts = products.filter((p) => p.categorySlug === cat.slug);
  const catPath = `/products/${cat.slug}/`;
  const catBody = `
    <section class="page-hero">
      <div class="container">
        <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/products/">Products</a><span>/</span><span aria-current="page">${escapeHtml(cat.shortName)}</span></nav>
        <p class="eyebrow">PRODUCT CATEGORY</p>
        <h1>${escapeHtml(cat.name)}</h1>
        <p class="lead">${escapeHtml(cat.summary)}</p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="grid-2">
          ${catProducts.map(renderProductCard).join('')}
        </div>
      </div>
    </section>

    <section class="section section-surface section-tight">
      <div class="container" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:20px;">
        <div>
          <h2 style="font-size:1.5rem;margin-bottom:6px;">Need Distributor or Institutional Pricing for ${escapeHtml(cat.shortName)}?</h2>
          <p style="font-size:15px;">Reach our B2B team at ${escapeHtml(site.contact.b2bEmail)} or submit a partnership request.</p>
        </div>
        <div class="btn-group">
          <a class="btn btn-primary" href="/distributors/">Distributor Enquiry</a>
          <a class="btn btn-secondary" href="/products/">View Full Catalogue</a>
        </div>
      </div>
    </section>
  `;

  await writePage(`products/${cat.slug}/index.html`, catPath, renderLayout({
    title: `${cat.name} | NORIX Medical Technologies`,
    description: `Explore NORIX ${cat.name.toLowerCase()} for home healthcare and hospitals in India. View verified specifications, features, and distributor enquiry options.`,
    canonicalPath: catPath,
    activeNav: 'products',
    jsonLdGraph: [breadcrumbSchema(`${baseUrl}${catPath}`, [
      ['Home', `${baseUrl}/`],
      ['Products', `${baseUrl}/products/`],
      [cat.name, `${baseUrl}${catPath}`]
    ])],
    bodyContent: catBody
  }));
}

/* ==========================================================================
   5. INDIVIDUAL PRODUCT PAGES (/products/{id}/) — Preserving Existing URLs!
   ========================================================================== */
for (const product of products) {
  const prodPath = `/products/${product.id}/`;
  const prodUrl = `${baseUrl}${prodPath}`;
  const ogImg = `${baseUrl}/images/norix-social-${product.id}.jpg`;
  const related = (product.related || []).map((id) => products.find((p) => p.id === id)).filter(Boolean);
  const waMsg = `Hello NORIX Team, I would like to enquire about ${product.name} (${product.model}).`;

  const prodBody = `
    <section class="page-hero">
      <div class="container">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a href="/">Home</a><span>/</span>
          <a href="/products/">Products</a><span>/</span>
          <a href="/products/${escapeHtml(product.categorySlug)}/">${escapeHtml(product.category)}</a><span>/</span>
          <span aria-current="page">${escapeHtml(product.model)}</span>
        </nav>
        <div class="product-hero-grid" style="margin-top:20px;">
          <div class="product-detail-stage">
            ${renderPicture(product, true)}
          </div>
          <div>
            <p class="eyebrow">${escapeHtml(product.category)}</p>
            <p class="mono" style="font-size:15px;font-weight:500;color:var(--crimson);margin-bottom:8px;">MODEL ${escapeHtml(product.model)}</p>
            <h1 style="margin-bottom:16px;">${escapeHtml(product.name)}</h1>
            <p class="lead" style="margin-bottom:22px;">${escapeHtml(product.description)}</p>
            <div style="padding:14px 16px;background:var(--bg-stage);border:1px solid var(--border);border-radius:var(--radius-sm);margin-bottom:24px;display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:13px;color:var(--ink-muted);">Warranty Coverage</span>
              <strong class="mono" style="font-size:14px;">${escapeHtml(product.warranty)}</strong>
            </div>
            <div class="btn-group">
              <a class="btn btn-primary" href="#enquire">Enquire About ${escapeHtml(product.model)}</a>
              <a class="btn btn-secondary" href="${waLink(waMsg)}" target="_blank" rel="noopener noreferrer">WhatsApp Enquiry</a>
              <a class="btn btn-subtle" href="${escapeHtml(site.cataloguePdfPath)}" download>Catalogue PDF</a>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container grid-2" style="align-items:start;">
        <div>
          <p class="eyebrow">01 / KEY FEATURES</p>
          <h2 style="margin-bottom:18px;">Verified Features</h2>
          <ul class="clean-list">
            ${(product.features || []).map((f) => `<li>${escapeHtml(f)}</li>`).join('')}
          </ul>
        </div>
        <div>
          <p class="eyebrow">02 / APPLICATIONS &amp; USE</p>
          <h2 style="margin-bottom:18px;">Intended Use &amp; Guidance</h2>
          <ul class="clean-list" style="margin-bottom:28px;">
            ${(product.applications || []).map((a) => `<li>${escapeHtml(a)}</li>`).join('')}
          </ul>
          <p class="eyebrow">03 / IN THE BOX</p>
          <h3 style="margin-bottom:12px;">Included Accessories</h3>
          <ul class="clean-list">
            ${(product.accessories || []).map((acc) => `<li>${escapeHtml(acc)}</li>`).join('')}
          </ul>
        </div>
      </div>
    </section>

    <section class="section section-surface">
      <div class="container">
        <p class="eyebrow">04 / TECHNICAL SPECIFICATIONS</p>
        <h2 style="margin-bottom:24px;">${escapeHtml(product.model)} Specifications</h2>
        <div class="spec-table-wrap">
          <table class="spec-table">
            <caption class="visually-hidden">${escapeHtml(product.model)} verified technical specifications</caption>
            <tbody>
              ${(product.specifications || []).map(([k, v]) => `<tr><th scope="row">${escapeHtml(k)}</th><td>${escapeHtml(v)}</td></tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section id="enquire" class="section">
      <div class="container grid-2" style="align-items:start;">
        <div>
          <p class="eyebrow">05 / PRODUCT ENQUIRY</p>
          <h2 style="margin-bottom:14px;">Request Details or Bulk Pricing for ${escapeHtml(product.model)}</h2>
          <p style="margin-bottom:20px;">Select your enquiry type below. Distributor, dealer, and hospital enquiries are routed directly to <strong>${escapeHtml(site.contact.b2bEmail)}</strong>; individual customer enquiries are routed to <strong>${escapeHtml(site.contact.generalEmail)}</strong>.</p>
          <div class="btn-group">
            <a class="btn btn-secondary btn-sm" href="${waLink(waMsg)}" target="_blank" rel="noopener noreferrer">WhatsApp ${escapeHtml(site.contact.telephone)}</a>
            <a class="btn btn-subtle btn-sm" href="${telHref}">Call Directly</a>
          </div>
        </div>
        ${renderEnquiryForm({
          id: `form-${product.id}`,
          formName: `product-${product.id}`,
          defaultType: 'Distributor / Dealer Partnership',
          showTypeSelect: true,
          prefillProduct: `${product.model} — ${product.name}`,
          submitLabel: `Enquire About ${product.model}`
        })}
      </div>
    </section>

    <section class="section section-surface section-tight">
      <div class="container">
        <div class="section-head">
          <div class="section-head-copy">
            <p class="eyebrow">06 / EXPLORE THE RANGE</p>
            <h2>Other Available Models</h2>
          </div>
          <a class="text-link" href="/products/">View All Products →</a>
        </div>
        <div class="grid-3">
          ${related.map((item) => `<a class="category-card" href="/products/${escapeHtml(item.id)}/">
            <div>
              <span class="model-badge">${escapeHtml(item.model)}</span>
              <h3 style="margin-top:8px;margin-bottom:8px;">${escapeHtml(item.name)}</h3>
              <p style="font-size:14px;">${escapeHtml(item.description)}</p>
            </div>
            <span class="text-link">View Specifications →</span>
          </a>`).join('')}
        </div>
      </div>
    </section>
  `;

  const stickyBar = `<div class="mobile-sticky-bar" aria-label="Quick product actions">
    <a class="btn btn-primary" href="#enquire">Enquire ${escapeHtml(product.model)}</a>
    <a class="btn btn-secondary" href="${waLink(waMsg)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>
  </div>`;

  const metaDescriptions = {
    'bnx-1151': 'NORIX BNX-1151 rechargeable digital blood pressure monitor with AFib detection, MAP display, and 2x99 memory. View specifications and enquire.',
    'bnx-1101': 'NORIX BNX-1101 upper-arm digital blood pressure monitor with backlit LCD, arrhythmia detection, and 2x99 memory. View specs and enquire.',
    'tnx-1201': 'NORIX TNX-1201 flexible-tip digital thermometer with ±0.2°F accuracy, °C/°F toggle, and last-reading recall. View specifications and enquire.',
    'pnx-1301': 'NORIX PNX-1301 fingertip pulse oximeter with 8-second SpO₂ and pulse rate reading and rotating HD OLED display. View specs and enquire.'
  };

  await writePage(`products/${product.id}/index.html`, prodPath, renderLayout({
    title: `${product.name} ${product.model} | NORIX`,
    description: metaDescriptions[product.id] || `NORIX ${product.model} ${product.name.toLowerCase()}. View verified specifications, accessories, and enquiry options.`,
    canonicalPath: prodPath,
    activeNav: 'products',
    ogImage: ogImg,
    ogImageAlt: `NORIX ${product.model} ${product.name}`,
    jsonLdGraph: [
      productSchema(product, prodUrl),
      breadcrumbSchema(prodUrl, [
        ['Home', `${baseUrl}/`],
        ['Products', `${baseUrl}/products/`],
        [product.category, `${baseUrl}/products/${product.categorySlug}/`],
        [`${product.model} ${product.name}`, prodUrl]
      ])
    ],
    bodyContent: prodBody,
    mobileStickyBar: stickyBar
  }));
}

/* ==========================================================================
   6. HEALTHCARE SOLUTIONS (/solutions/)
   ========================================================================== */
const solutionsBody = `
  <section class="page-hero">
    <div class="container">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Healthcare Solutions</span></nav>
      <p class="eyebrow">HEALTHCARE SOLUTIONS</p>
      <h1>Everyday Monitoring for Homes &amp; Clinical Care</h1>
      <p class="lead">Whether equipping a family home or procuring dependable vitals-monitoring devices for clinics and hospitals, NORIX delivers clear operation and verified documentation.</p>
    </div>
  </section>

  <section id="home-healthcare" class="section">
    <div class="container grid-2" style="align-items:start;">
      <div>
        <p class="eyebrow">01 / HOME HEALTHCARE</p>
        <h2 style="margin-bottom:14px;">Simple, Clear Monitoring at Home</h2>
        <p style="margin-bottom:18px;">Routine health tracking works best when devices are straightforward to read and effortless to operate. Our home healthcare lineup prioritizes one-touch controls, backlit screens, and memory recall.</p>
        <ul class="clean-list" style="margin-bottom:24px;">
          <li>Upper-arm digital BP monitors (BNX-1151 &amp; BNX-1101) with 2 × 99 user memory</li>
          <li>Flexible-tip digital thermometer (TNX-1201) with °F / °C toggle and audible alert</li>
          <li>Compact fingertip pulse oximeter (PNX-1301) with 8-second SpO₂ readout</li>
        </ul>
        <a class="btn btn-secondary" href="/products/">Browse Home Devices</a>
      </div>
      <div class="solution-panel solution-panel--hospital">
        <div>
          <p class="eyebrow">02 / HOSPITALS &amp; INSTITUTIONS</p>
          <h2 style="font-size:1.65rem;margin-bottom:14px;">Bulk Supply for Hospitals, Clinics &amp; Nursing Homes</h2>
          <p style="margin-bottom:16px;">We work directly with hospital purchase departments, clinics, diagnostic centres, and institutional buyers across India for bulk orders of our current monitoring range.</p>
          <ul class="clean-list">
            <li>Direct institutional quotations via <strong>${escapeHtml(site.contact.b2bEmail)}</strong></li>
            <li>Transparent technical specification sheets for procurement review</li>
            <li>Dedicated WhatsApp and phone coordination from Ahmedabad</li>
          </ul>
        </div>
        <a class="btn btn-primary" href="#institutional-enquiry" style="align-self:flex-start;">Request Institutional Quote</a>
      </div>
    </div>
  </section>

  <section id="institutional-enquiry" class="section section-surface">
    <div class="container grid-2" style="align-items:start;">
      <div>
        <p class="eyebrow">INSTITUTIONAL PROCUREMENT</p>
        <h2 style="margin-bottom:14px;">Request a Hospital or Bulk Quote</h2>
        <p style="margin-bottom:20px;">Share your facility name, models of interest, and approximate quantity. Institutional enquiries are routed directly to <strong>${escapeHtml(site.contact.b2bEmail)}</strong>.</p>
        <a class="btn btn-secondary btn-sm" href="${waLink('Hello NORIX Team, we would like to request an institutional/hospital bulk quote.')}" target="_blank" rel="noopener noreferrer">WhatsApp Institutional Desk</a>
      </div>
      ${renderEnquiryForm({
        id: 'form-institutional',
        formName: 'institutional-enquiry',
        defaultType: 'Hospital / Institutional Bulk Enquiry',
        showTypeSelect: false,
        submitLabel: 'Submit Institutional Enquiry'
      })}
    </div>
  </section>
`;

await writePage('solutions/index.html', '/solutions/', renderLayout({
  title: 'Healthcare Solutions | NORIX Medical Technologies',
  description: 'Explore NORIX healthcare monitoring solutions for home healthcare families and bulk procurement for hospitals, clinics, and institutions across India.',
  canonicalPath: '/solutions/',
  activeNav: 'solutions',
  jsonLdGraph: [breadcrumbSchema(`${baseUrl}/solutions/`, [['Home', `${baseUrl}/`], ['Healthcare Solutions', `${baseUrl}/solutions/`]])],
  bodyContent: solutionsBody
}));

/* ==========================================================================
   7. DISTRIBUTOR & DEALER PARTNERSHIPS (/distributors/) — #1 Priority Page
   ========================================================================== */
const distributorsBody = `
  <section class="page-hero">
    <div class="container">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Distributor Partnerships</span></nav>
      <p class="eyebrow">BUSINESS PARTNERSHIPS · INDIA</p>
      <h1>Become an Authorized NORIX Distributor or Dealer</h1>
      <p class="lead">Partner with NORIX Medical Technologies Private Limited to bring dependable home healthcare and clinical monitoring devices to your city, district, or state.</p>
      <div class="btn-group" style="margin-top:24px;">
        <a class="btn btn-primary" href="#distributor-form">Apply for Distributorship</a>
        <a class="btn btn-secondary" href="${waLink('Hello NORIX Team, I would like to discuss Distributor / Dealer Partnership opportunities.')}" target="_blank" rel="noopener noreferrer">WhatsApp Business Team</a>
        <a class="btn btn-subtle" href="${escapeHtml(site.cataloguePdfPath)}" download>Download Catalogue PDF</a>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="container">
      <div class="section-head">
        <div class="section-head-copy">
          <p class="eyebrow">WHY PARTNER WITH NORIX</p>
          <h2>Built for Long-Term Trade Relationships</h2>
        </div>
      </div>
      <div class="grid-3">
        <div class="category-card">
          <div>
            <span class="mono" style="color:var(--crimson);font-size:12px;">01</span>
            <h3 style="margin-top:10px;margin-bottom:10px;">High-Demand Core Categories</h3>
            <p style="font-size:14px;">Start with everyday essentials—upper-arm digital BP monitors (BNX-1151, BNX-1101), flexible-tip thermometers (TNX-1201), and pulse oximeters (PNX-1301).</p>
          </div>
        </div>
        <div class="category-card">
          <div>
            <span class="mono" style="color:var(--crimson);font-size:12px;">02</span>
            <h3 style="margin-top:10px;margin-bottom:10px;">Clear Documentation &amp; Transparency</h3>
            <p style="font-size:14px;">Clean product catalogues, verified specifications, and honest communication that help your team sell confidently to pharmacies, clinics, and hospitals.</p>
          </div>
        </div>
        <div class="category-card">
          <div>
            <span class="mono" style="color:var(--crimson);font-size:12px;">03</span>
            <h3 style="margin-top:10px;margin-bottom:10px;">Expanding Product Roadmap</h3>
            <p style="font-size:14px;">Grow alongside NORIX as we evaluate future additions including glucometers, fetal Dopplers, oxygen concentrators, and suction apparatus.</p>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section id="distributor-form" class="section section-surface">
    <div class="container grid-2" style="align-items:start;">
      <div>
        <p class="eyebrow">DISTRIBUTOR APPLICATION</p>
        <h2 style="margin-bottom:14px;">Start a Partnership Conversation</h2>
        <p style="margin-bottom:20px;">Complete the enquiry form with your business details and territory. All distributor and dealer applications route directly to <strong>${escapeHtml(site.contact.b2bEmail)}</strong>.</p>
        <div class="pillar-list" style="margin-bottom:24px;">
          <div class="pillar-item">
            <h3>Direct B2B Email</h3>
            <p><a class="text-link" href="${b2bMailto('NORIX Distributor Partnership Enquiry')}">${escapeHtml(site.contact.b2bEmail)}</a></p>
          </div>
          <div class="pillar-item">
            <h3>Phone &amp; WhatsApp</h3>
            <p><a class="text-link" href="${telHref}">${escapeHtml(site.contact.telephone)}</a></p>
          </div>
        </div>
      </div>
      ${renderEnquiryForm({
        id: 'form-distributor',
        formName: 'distributor-partnership',
        defaultType: 'Distributor / Dealer Partnership',
        showTypeSelect: false,
        submitLabel: 'Submit Distributor Enquiry'
      })}
    </div>
  </section>
`;

const distributorStickyBar = `<div class="mobile-sticky-bar" aria-label="Quick distributor actions">
  <a class="btn btn-primary" href="#distributor-form">Apply Now</a>
  <a class="btn btn-secondary" href="${waLink('Hello NORIX Team, I am interested in a Distributor / Dealer Partnership.')}" target="_blank" rel="noopener noreferrer">WhatsApp</a>
</div>`;

await writePage('distributors/index.html', '/distributors/', renderLayout({
  title: 'Distributor & Dealer Partnerships | NORIX India',
  description: 'Partner with NORIX Medical Technologies Private Limited as a medical device distributor or dealer in India. Submit a B2B enquiry or download our catalogue.',
  canonicalPath: '/distributors/',
  activeNav: 'distributors',
  jsonLdGraph: [breadcrumbSchema(`${baseUrl}/distributors/`, [['Home', `${baseUrl}/`], ['Distributor Partnerships', `${baseUrl}/distributors/`]])],
  bodyContent: distributorsBody,
  mobileStickyBar: distributorStickyBar
}));

/* ==========================================================================
   8. RESOURCES & DOWNLOADS (/resources/)
   ========================================================================== */
const resourcesBody = `
  <section class="page-hero">
    <div class="container">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Resources &amp; Downloads</span></nav>
      <p class="eyebrow">RESOURCES &amp; DOCUMENTATION</p>
      <h1>Product Brochures &amp; Downloads</h1>
      <p class="lead">Access official NORIX product documentation for distributors, hospital procurement teams, and customers.</p>
    </div>
  </section>

  <section class="section">
    <div class="container">
      <div class="catalogue-strip" style="margin-bottom:24px;">
        <div>
          <span class="model-badge">PDF BROCHURE · CURRENT LINEUP</span>
          <h2 style="font-size:1.5rem;margin-top:8px;margin-bottom:8px;">NORIX Official Product Catalogue</h2>
          <p style="font-size:15px;max-width:60ch;">Complete overview of our 4 currently available devices: Digital Blood Pressure Monitors (BNX-1151, BNX-1101), Digital Thermometer Flexible Tip (TNX-1201), and Pulse Oximeter (PNX-1301).</p>
        </div>
        <div class="btn-group">
          <a class="btn btn-primary" href="${escapeHtml(site.cataloguePdfPath)}" download>Download PDF</a>
          <a class="btn btn-subtle" href="${escapeHtml(site.cataloguePdfPath)}" target="_blank" rel="noopener noreferrer">Open in Browser</a>
        </div>
      </div>

      <div class="notice-box">
        <strong>Looking for individual product manuals or institutional technical dossiers?</strong> Email <a class="text-link" href="${b2bMailto('Request for NORIX Product Documentation')}">${escapeHtml(site.contact.b2bEmail)}</a> for B2B/hospital requests or <a class="text-link" href="${generalMailto('Request for NORIX User Manual')}">${escapeHtml(site.contact.generalEmail)}</a> for customer support. Additional downloadable manuals will be published here as they are finalized.
      </div>
    </div>
  </section>
`;

await writePage('resources/index.html', '/resources/', renderLayout({
  title: 'Resources & Downloads | NORIX Medical Technologies',
  description: 'Download the official NORIX Medical Technologies product catalogue PDF covering BNX-1151, BNX-1101, TNX-1201, and PNX-1301 medical monitoring devices.',
  canonicalPath: '/resources/',
  activeNav: 'resources',
  jsonLdGraph: [breadcrumbSchema(`${baseUrl}/resources/`, [['Home', `${baseUrl}/`], ['Resources & Downloads', `${baseUrl}/resources/`]])],
  bodyContent: resourcesBody
}));

/* ==========================================================================
   9. CONTACT US (/contact/)
   ========================================================================== */
const contactBody = `
  <section class="page-hero">
    <div class="container">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Contact Us</span></nav>
      <p class="eyebrow">CONTACT NORIX</p>
      <h1>Start a Conversation</h1>
      <p class="lead">Reach the right NORIX team directly—whether you are enquiring about distributorship, hospital bulk supply, or an individual product.</p>
    </div>
  </section>

  <section class="section">
    <div class="container grid-2" style="align-items:start;">
      <div>
        <div class="pillar-list" style="margin-bottom:28px;">
          <div class="pillar-item">
            <p class="eyebrow" style="margin-bottom:6px;">DISTRIBUTOR, DEALER &amp; HOSPITAL ENQUIRIES</p>
            <p><a class="text-link" style="font-size:16px;" href="${b2bMailto('NORIX B2B / Institutional Enquiry')}">${escapeHtml(site.contact.b2bEmail)}</a></p>
          </div>
          <div class="pillar-item">
            <p class="eyebrow" style="margin-bottom:6px;">GENERAL &amp; CUSTOMER PRODUCT ENQUIRIES</p>
            <p><a class="text-link" style="font-size:16px;" href="${generalMailto('NORIX General Product Enquiry')}">${escapeHtml(site.contact.generalEmail)}</a></p>
          </div>
          <div class="pillar-item">
            <p class="eyebrow" style="margin-bottom:6px;">PHONE &amp; WHATSAPP</p>
            <p style="margin-bottom:10px;"><a class="text-link" style="font-size:16px;" href="${telHref}">${escapeHtml(site.contact.telephone)}</a></p>
            <a class="btn btn-secondary btn-sm" href="${waLink('Hello NORIX Team, I would like to get in touch.')}" target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a>
          </div>
          <div class="pillar-item">
            <p class="eyebrow" style="margin-bottom:6px;">LOCATION</p>
            <p style="font-size:15px;color:var(--ink-primary);">${escapeHtml(site.organizationName)}<br>${escapeHtml(site.contact.locationDisplay)}</p>
          </div>
        </div>
      </div>

      ${renderEnquiryForm({
        id: 'form-contact',
        formName: 'contact-enquiry',
        defaultType: 'Distributor / Dealer Partnership',
        showTypeSelect: true,
        heading: 'Send an Enquiry',
        subtext: 'Your message is automatically routed to the appropriate NORIX inbox based on your enquiry type.',
        submitLabel: 'Submit Enquiry'
      })}
    </div>
  </section>
`;

await writePage('contact/index.html', '/contact/', renderLayout({
  title: 'Contact NORIX Medical Technologies | India',
  description: 'Contact NORIX Medical Technologies Private Limited in Ahmedabad for distributor partnerships, hospital bulk quotes, and product enquiries via form or WhatsApp.',
  canonicalPath: '/contact/',
  activeNav: 'contact',
  jsonLdGraph: [breadcrumbSchema(`${baseUrl}/contact/`, [['Home', `${baseUrl}/`], ['Contact Us', `${baseUrl}/contact/`]])],
  bodyContent: contactBody
}));

/* ==========================================================================
   10. PRIVACY POLICY (/privacy-policy/)
   ========================================================================== */
const privacyBody = `
  <section class="page-hero">
    <div class="container">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Privacy Policy</span></nav>
      <p class="eyebrow">LEGAL</p>
      <h1>Privacy Policy</h1>
      <p class="lead">How ${escapeHtml(site.organizationName)} handles information submitted through norix.co.in.</p>
    </div>
  </section>

  <section class="section">
    <div class="container" style="max-width:780px;display:grid;gap:24px;">
      <div class="notice-box">
        <strong>Pre-Publication Legal Review Notice:</strong> This policy template reflects the website’s actual data handling (enquiry forms, email, and WhatsApp links with no third-party ad trackers). Please have it reviewed under applicable Indian data protection law (including the DPDP Act) before final commercial publication.
      </div>
      <div>
        <h2 style="font-size:1.35rem;margin-bottom:10px;">1. Information You Provide</h2>
        <p>When you submit an enquiry form on norix.co.in, we collect only the details you voluntarily enter—such as your name, company or hospital name, city/state, email address, phone number, and enquiry message—solely to respond to your business or product request.</p>
      </div>
      <div>
        <h2 style="font-size:1.35rem;margin-bottom:10px;">2. How Information Is Used</h2>
        <p>Distributor, dealer, hospital, and institutional enquiries are routed to ${escapeHtml(site.contact.b2bEmail)}. General customer and product enquiries are routed to ${escapeHtml(site.contact.generalEmail)}. We do not sell, rent, or trade your contact details to third parties.</p>
      </div>
      <div>
        <h2 style="font-size:1.35rem;margin-bottom:10px;">3. External Channels</h2>
        <p>If you choose to contact us via WhatsApp or your own email client, those communications are also governed by the respective service provider’s privacy terms.</p>
      </div>
      <div>
        <h2 style="font-size:1.35rem;margin-bottom:10px;">4. Contact for Privacy Requests</h2>
        <p>To request correction or deletion of enquiry records you submitted to NORIX, email <a class="text-link" href="${generalMailto('Privacy Request — norix.co.in')}">${escapeHtml(site.contact.generalEmail)}</a>.</p>
      </div>
    </div>
  </section>
`;

await writePage('privacy-policy/index.html', '/privacy-policy/', renderLayout({
  title: 'Privacy Policy | NORIX Medical Technologies',
  description: 'Read how NORIX Medical Technologies Private Limited collects, routes, and safeguards enquiry information submitted through norix.co.in.',
  canonicalPath: '/privacy-policy/',
  jsonLdGraph: [breadcrumbSchema(`${baseUrl}/privacy-policy/`, [['Home', `${baseUrl}/`], ['Privacy Policy', `${baseUrl}/privacy-policy/`]])],
  bodyContent: privacyBody
}));

/* ==========================================================================
   11. TERMS & CONDITIONS (/terms/)
   ========================================================================== */
const termsBody = `
  <section class="page-hero">
    <div class="container">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Terms &amp; Conditions</span></nav>
      <p class="eyebrow">LEGAL</p>
      <h1>Terms &amp; Conditions</h1>
      <p class="lead">Terms governing the use of norix.co.in and product information published by ${escapeHtml(site.organizationName)}.</p>
    </div>
  </section>

  <section class="section">
    <div class="container" style="max-width:780px;display:grid;gap:24px;">
      <div class="notice-box">
        <strong>Pre-Publication Legal Review Notice:</strong> Please have these standard website terms reviewed by your legal advisor before final commercial publication.
      </div>
      <div>
        <h2 style="font-size:1.35rem;margin-bottom:10px;">1. Informational Purpose &amp; Medical Notice</h2>
        <p>Content on norix.co.in is provided for corporate, product-catalogue, and business-enquiry purposes. NORIX home and clinical monitoring devices are not a substitute for professional medical diagnosis, clinical advice, or treatment.</p>
      </div>
      <div>
        <h2 style="font-size:1.35rem;margin-bottom:10px;">2. Product Availability &amp; Upcoming Pipeline</h2>
        <p>Devices listed under "Upcoming Products" are under evaluation for future expansion and are not currently offered for sale. Specifications and availability of current models are subject to official confirmation at the time of quotation or purchase.</p>
      </div>
      <div>
        <h2 style="font-size:1.35rem;margin-bottom:10px;">3. Warranty Terms</h2>
        <p>Any warranty stated for a NORIX model applies subject to the official warranty terms and conditions included in the product packaging and invoice.</p>
      </div>
      <div>
        <h2 style="font-size:1.35rem;margin-bottom:10px;">4. Intellectual Property</h2>
        <p>The NORIX name, logo, product photographs, and catalogue materials on this website belong to ${escapeHtml(site.organizationName)} and may not be altered or reproduced without written permission.</p>
      </div>
    </div>
  </section>
`;

await writePage('terms/index.html', '/terms/', renderLayout({
  title: 'Terms & Conditions | NORIX Medical Technologies',
  description: 'Review the website terms, medical information notice, product availability policy, and intellectual property terms for NORIX Medical Technologies.',
  canonicalPath: '/terms/',
  jsonLdGraph: [breadcrumbSchema(`${baseUrl}/terms/`, [['Home', `${baseUrl}/`], ['Terms & Conditions', `${baseUrl}/terms/`]])],
  bodyContent: termsBody
}));

/* ==========================================================================
   12. SITEMAP.XML, ROBOTS.TXT, LLMS.TXT
   ========================================================================== */
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${generatedUrls.map((u) => `  <url><loc>${escapeHtml(u)}</loc></url>`).join('\n')}\n</urlset>\n`;
await writeFile(path.join(root, 'sitemap.xml'), sitemap, 'utf8');

const robots = site.stagingMode
  ? `User-agent: *\nDisallow: /\n`
  : `User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`;
await writeFile(path.join(root, 'robots.txt'), robots, 'utf8');

if (site.stagingMode) {
  await writeFile(path.join(root, '_headers'), `/*\n  X-Robots-Tag: noindex, nofollow\n`, 'utf8');
}

const llms = `# NORIX Medical Technologies\n\n> Official corporate website and product catalogue for ${site.organizationName} (${site.contact.locationDisplay}).\n\n## Key Pages\n\n${generatedUrls.map((u) => `- ${u}`).join('\n')}\n\n## Current Available Products\n\n${products.map((p) => `- **${p.model} — ${p.name}** (${baseUrl}/products/${p.id}/): ${p.description}`).join('\n')}\n\n## Upcoming Pipeline (Not Yet Available)\n\n${upcomingProducts.map((u) => `- ${u.name} (${u.category})`).join('\n')}\n\n## Contact\n\n- Distributor, Dealer & Institutional Enquiries: ${site.contact.b2bEmail}\n- General & Customer Product Enquiries: ${site.contact.generalEmail}\n- Phone & WhatsApp: ${site.contact.telephone}\n- Location: ${site.contact.locationDisplay}\n`;
await writeFile(path.join(root, 'llms.txt'), llms, 'utf8');

console.log(`Generated ${generatedUrls.length} static HTML pages, sitemap.xml, robots.txt, and llms.txt.`);
