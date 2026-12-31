import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const siteConfig = JSON.parse(await readFile(path.join(root, 'site-config.json'), 'utf8'));

const ctx = { window: {} };
vm.runInNewContext(await readFile(path.join(root, '_src', 'products-data.js'), 'utf8'), ctx);
const { categories, products, upcomingProducts } = ctx.window.NORIX_PRODUCTS;

const BASE = siteConfig.siteUrl.replace(/\/$/, '');
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const orgJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: siteConfig.organizationName,
  alternateName: siteConfig.brandName,
  url: siteConfig.siteUrl,
  logo: `${BASE}${siteConfig.logoPath}`,
  telephone: siteConfig.contact.telephone,
  email: siteConfig.contact.email,
  address: {
    '@type': 'PostalAddress',
    streetAddress: siteConfig.contact.address.streetAddress,
    addressLocality: siteConfig.contact.address.addressLocality,
    addressRegion: siteConfig.contact.address.addressRegion,
    postalCode: siteConfig.contact.address.postalCode,
    addressCountry: siteConfig.contact.address.addressCountry
  }
};

function renderHeader(activeNav) {
  return `
  <header class="nav-shell">
    <nav class="nav-pill" id="navPill" aria-label="Primary navigation">
      <a href="/" class="nav-brand" aria-label="NORIX Home">
        <img src="/images/norix-logo.png" alt="NORIX" class="logo-dark" width="879" height="202" />
        <img src="/images/norix-logo-light.png" alt="NORIX" class="logo-light" width="880" height="192" />
      </a>
      <div class="nav-links">
        <button class="nav-link" id="dockTrigger" type="button" aria-expanded="false" aria-controls="productDock"${activeNav === 'products' ? ' aria-current="page"' : ''}>Products ▾</button>
        <a href="/solutions/" class="nav-link"${activeNav === 'solutions' ? ' aria-current="page"' : ''}>Solutions</a>
        <a href="/distributors/" class="nav-link"${activeNav === 'distributors' ? ' aria-current="page"' : ''}>Distributors</a>
        <a href="/resources/" class="nav-link"${activeNav === 'resources' ? ' aria-current="page"' : ''}>Resources</a>
        <a href="/about/" class="nav-link"${activeNav === 'about' ? ' aria-current="page"' : ''}>About</a>
      </div>
      <div class="nav-actions">
        <button class="btn-enquire" type="button" data-open-drawer="quoteDrawer">
          <span class="o-dot" aria-hidden="true"></span> Enquire
        </button>
        <button class="menu-toggle" id="mobileMenuToggle" type="button" aria-expanded="false" aria-controls="mobileDrawer">Menu</button>
      </div>
    </nav>
  </header>

  <div class="product-dock" id="productDock" aria-label="Product quick navigation">
    <div class="dock-grid">
      ${products
        .map(
          (p) => `
      <a href="/products/${p.id}/" class="dock-item">
        <img src="/${p.imageWebp}" alt="${esc(p.imageAlt)}" width="120" height="120" loading="lazy" />
        <span class="dock-model">${esc(p.model)}</span>
        <span class="dock-name">${esc(p.shortName)}</span>
      </a>`
        )
        .join('')}
    </div>
    <div class="dock-foot">
      <div class="dock-foot-links">
        <a href="/products/">All Products</a>
        ${categories.map((c) => `<a href="/products/${c.slug}/">${esc(c.shortName)}</a>`).join('')}
      </div>
      <a href="${siteConfig.cataloguePdfPath}" class="text-link" download>Download Catalogue PDF →</a>
    </div>
  </div>

  <div class="mobile-backdrop" id="mobileBackdrop"></div>
  <aside class="mobile-drawer" id="mobileDrawer" aria-label="Mobile navigation">
    <div>
      <div class="drawer-head">
        <img src="/images/norix-logo.png" alt="NORIX" style="height:22px;width:auto;" width="879" height="202" />
        <button class="close-btn" id="mobileDrawerClose" type="button" aria-label="Close menu">×</button>
      </div>
      <nav class="mobile-nav-list">
        <a href="/">Home</a>
        <a href="/products/">All Products</a>
        ${products.map((p) => `<a href="/products/${p.id}/" class="sub">${esc(p.model)} — ${esc(p.shortName)}</a>`).join('')}
        <a href="/solutions/">Home &amp; Clinical Solutions</a>
        <a href="/distributors/">Distributors &amp; B2B</a>
        <a href="/resources/">Resources &amp; Catalogue</a>
        <a href="/about/">About NORIX</a>
        <a href="/contact/">Contact Us</a>
      </nav>
    </div>
    <div style="padding-top:18px;display:flex;flex-direction:column;gap:10px;">
      <button type="button" class="btn-primary" data-open-drawer="quoteDrawer">Request Quote / Partnership</button>
      <a href="${siteConfig.cataloguePdfPath}" class="btn-ghost" download>Download Catalogue PDF</a>
    </div>
  </aside>`;
}

function renderFooterAndDrawers() {
  return `
  <footer class="site-footer">
    <div class="wrap">
      <div class="footer-grid">
        <div class="footer-col">
          <img src="/images/norix-logo-light.png" alt="NORIX" class="footer-logo" width="880" height="192" loading="lazy" />
          <p style="font-size:13.5px;line-height:1.65;max-width:34ch;">${esc(siteConfig.organizationName)} — ${esc(siteConfig.tagline)}</p>
          <p style="font-size:12.5px;margin-top:12px;color:rgba(255,255,255,0.48);">${esc(siteConfig.contact.locationDisplay)}</p>
        </div>
        <div class="footer-col">
          <h3>Devices</h3>
          <ul class="footer-links">
            <li><a href="/products/">All Products</a></li>
            ${products.map((p) => `<li><a href="/products/${p.id}/">${esc(p.model)} ${esc(p.shortName)}</a></li>`).join('')}
          </ul>
        </div>
        <div class="footer-col">
          <h3>Company</h3>
          <ul class="footer-links">
            <li><a href="/about/">About NORIX</a></li>
            <li><a href="/solutions/">Solutions</a></li>
            <li><a href="/distributors/">Distributors &amp; B2B</a></li>
            <li><a href="/resources/">Resources &amp; Guides</a></li>
            <li><a href="/contact/">Contact</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h3>Direct Contact</h3>
          <ul class="footer-links">
            <li><a href="tel:+919723449306">${esc(siteConfig.contact.telephone)}</a></li>
            <li><a href="mailto:${esc(siteConfig.contact.b2bEmail)}">${esc(siteConfig.contact.b2bEmail)}</a></li>
            <li><a href="mailto:${esc(siteConfig.contact.generalEmail)}">${esc(siteConfig.contact.generalEmail)}</a></li>
            <li><a href="${siteConfig.cataloguePdfPath}" download>Product Catalogue (PDF)</a></li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <span>© ${siteConfig.foundedYear} ${esc(siteConfig.organizationName)}. All rights reserved.</span>
        <div class="footer-legal-links">
          <a href="/privacy-policy/">Privacy Policy</a>
          <a href="/terms/">Terms of Use</a>
        </div>
      </div>
    </div>
  </footer>

  <button class="o-scroll-indicator" id="scrollTopBtn" type="button" aria-label="Scroll progress and back to top">
    <svg viewBox="0 0 36 36" aria-hidden="true">
      <circle class="o-scroll-track" cx="18" cy="18" r="14"></circle>
      <circle class="o-scroll-fill" id="scrollFill" cx="18" cy="18" r="14"></circle>
    </svg>
  </button>

  <div class="drawer-backdrop" id="drawerBackdrop"></div>

  <aside class="drawer" id="specDrawer" aria-label="Full Technical Specifications">
    <div class="drawer-head">
      <div>
        <span class="eyebrow"><span class="o-dot" aria-hidden="true"></span> Technical Specification Sheet</span>
        <h3 class="h3" id="specDrawerTitle" style="margin-top:4px;">Specifications</h3>
      </div>
      <button class="close-btn" type="button" data-close-drawer aria-label="Close specifications">×</button>
    </div>
    <div id="specDrawerList"></div>
  </aside>

  <aside class="drawer" id="quoteDrawer" aria-label="Quick Enquiry Drawer">
    <div class="drawer-head">
      <div>
        <span class="eyebrow"><span class="o-dot" aria-hidden="true"></span> Direct Enquiry</span>
        <h3 class="h3" style="margin-top:4px;">Connect with NORIX</h3>
      </div>
      <button class="close-btn" type="button" data-close-drawer aria-label="Close enquiry drawer">×</button>
    </div>
    <form data-norix-form="quick-drawer" novalidate>
      <input type="text" name="website" class="honeypot" tabindex="-1" autocomplete="off" />
      <div class="form-field" style="margin-bottom:12px;">
        <label for="qd-type">Enquiry Type</label>
        <select id="qd-type" name="enquiryType">
          <option value="Distributor / Bulk Procurement">Distributor / Bulk Procurement (B2B)</option>
          <option value="Hospital / Clinic Supply">Hospital / Clinic Supply</option>
          <option value="General Product Support">General Product Support / Consumer Query</option>
        </select>
        <span class="routing-note" data-routing-note></span>
      </div>
      <div class="form-field" style="margin-bottom:12px;">
        <label for="qd-name">Full Name *</label>
        <input id="qd-name" name="name" type="text" required placeholder="Your full name" />
        <span class="field-error"></span>
      </div>
      <div class="form-field" style="margin-bottom:12px;">
        <label for="qd-org">Company / Hospital (optional)</label>
        <input id="qd-org" name="organization" type="text" placeholder="Organization name" />
      </div>
      <div class="form-field" style="margin-bottom:12px;">
        <label for="qd-email">Email *</label>
        <input id="qd-email" name="email" type="email" required placeholder="you@company.com" />
        <span class="field-error"></span>
      </div>
      <div class="form-field" style="margin-bottom:12px;">
        <label for="qd-phone">Phone / WhatsApp *</label>
        <input id="qd-phone" name="phone" type="tel" required placeholder="+91 9XXXXXXXXX" />
        <span class="field-error"></span>
      </div>
      <div class="form-field" style="margin-bottom:12px;">
        <label for="qd-product">Product of Interest</label>
        <select id="qd-product" name="product">
          <option value="Full NORIX Range">Full NORIX Range</option>
          ${products.map((p) => `<option value="${esc(p.model)} ${esc(p.name)}">${esc(p.model)} — ${esc(p.name)}</option>`).join('')}
        </select>
      </div>
      <div class="form-field" style="margin-bottom:14px;">
        <label for="qd-msg">Message *</label>
        <textarea id="qd-msg" name="message" rows="3" required placeholder="Tell us your city, models, or estimated volume"></textarea>
        <span class="field-error"></span>
      </div>
      <button type="submit" class="btn-primary" style="width:100%;">Submit Enquiry</button>
      <div class="form-status" data-form-status role="status" aria-live="polite"></div>
    </form>
  </aside>`;
}

function renderPage({
  relPath,
  title,
  description,
  activeNav,
  ogImage = '/images/norix-social-card.jpg',
  jsonLd = [orgJsonLd],
  showIntro = false,
  bodyHtml
}) {
  const canonical = relPath === 'index.html' ? `${BASE}/` : `${BASE}/${relPath.replace(/index\.html$/, '')}`;
  const configInline = JSON.stringify({
    b2bEmail: siteConfig.contact.b2bEmail,
    generalEmail: siteConfig.contact.generalEmail,
    whatsappNumber: siteConfig.contact.whatsappNumber,
    formEndpoint: siteConfig.formEndpoint
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <link rel="canonical" href="${esc(canonical)}" />
  <meta name="robots" content="${siteConfig.stagingMode ? 'noindex,nofollow' : 'index,follow'}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="${esc(siteConfig.brandName)}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(canonical)}" />
  <meta property="og:image" content="${BASE}${ogImage}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${BASE}${ogImage}" />
  <link rel="icon" type="image/png" href="/images/norix-mark.png" />
  <link rel="stylesheet" href="/style.css" />
  ${jsonLd.map((obj) => `<script type="application/ld+json">${JSON.stringify(obj)}</script>`).join('\n  ')}
</head>
<body>
  <a href="#main" class="skip-link">Skip to main content</a>
  ${showIntro ? '<div class="aperture-intro" aria-hidden="true"><div class="aperture-ring"></div></div>' : ''}
  ${renderHeader(activeNav)}
  <main id="main">
    ${bodyHtml}
  </main>
  ${renderFooterAndDrawers()}
  <script>window.NORIX_CONFIG = ${configInline};</script>
  <script src="/products-data.js" defer></script>
  <script src="/script.js" defer></script>
</body>
</html>
`;
}

function renderProductCard(p) {
  return `
  <article class="product-card" data-product-card data-category="${esc(p.categorySlug)}" data-search-text="${esc(`${p.model} ${p.name} ${p.category} ${p.description} ${p.highlights.join(' ')}`)}">
    <a href="/products/${p.id}/" class="product-card-stage">
      <picture>
        <source srcset="/${p.imageWebp}" type="image/webp" />
        <img src="/${p.image}" alt="${esc(p.imageAlt)}" width="${p.imageWidth}" height="${p.imageHeight}" loading="lazy" decoding="async" />
      </picture>
    </a>
    <div class="product-card-body">
      <div class="product-card-top">
        <span class="model-badge">${esc(p.model)}</span>
        <span class="warranty-pill">${esc(p.warranty)}</span>
      </div>
      <h3 class="h3"><a href="/products/${p.id}/">${esc(p.name)}</a></h3>
      <p style="font-size:14px;color:var(--nx-ink-muted);">${esc(p.tagline)}</p>
      <ul class="product-highlights">
        ${p.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}
      </ul>
      <div class="product-card-actions">
        <a href="/products/${p.id}/" class="text-link">Inspect Device →</a>
        <button type="button" class="btn-ghost" style="padding:8px 14px;font-size:12.5px;" data-open-drawer="quoteDrawer">Enquire</button>
      </div>
    </div>
  </article>`;
}

const pages = [];

/* 1. HOMEPAGE */
pages.push({
  relPath: 'index.html',
  title: 'NORIX Medical Technologies — Digital Diagnostic Devices India',
  description: 'NORIX Medical Technologies offers digital blood pressure monitors, flexible-tip thermometers, and OLED pulse oximeters for homes, clinics, and distributors.',
  activeNav: 'home',
  showIntro: true,
  jsonLd: [
    orgJsonLd,
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: siteConfig.organizationName,
      url: siteConfig.siteUrl
    }
  ],
  bodyHtml: `
  <section class="hero">
    <div class="wrap">
      <div class="hero-center">
        <span class="eyebrow"><span class="o-dot" aria-hidden="true"></span> ${esc(siteConfig.organizationName)}</span>
        <h1 class="h1">Precision.<br />In every pulse.</h1>
        <p class="lead">Clinical-grade diagnostic instruments engineered for quiet confidence at home, in clinics, and across hospital distribution networks.</p>
        <div class="btn-group" style="justify-content:center;margin-top:6px;">
          <a href="#norixOrbital" class="btn-primary">Explore the O-Ring Lineup ↓</a>
          <a href="/distributors/" class="btn-ghost">Distributor &amp; B2B Partnership</a>
        </div>
      </div>
    </div>
  </section>

  <section class="orbital-section" id="norixOrbital" data-dark-section="true">
    <div class="wrap">
      <div class="orbital-head">
        <div>
          <span class="eyebrow"><span class="o-dot" aria-hidden="true"></span> Interactive Orbital O-Ring Showcase</span>
          <h2 class="h2" style="margin-top:10px;color:#fff;">Select a device on the O.<br />Inspect every detail.</h2>
        </div>
        <div class="orbital-controls">
          <button class="ctrl-pill" id="prevBtn" type="button">← Prev</button>
          <button class="ctrl-pill is-playing" id="autoBtn" type="button"><span class="play-dot" aria-hidden="true"></span> <span id="autoText">Auto-Orbit ON</span></button>
          <button class="ctrl-pill" id="nextBtn" type="button">Next →</button>
        </div>
      </div>

      <div class="orbit-deck">
        <div class="arc-notch" aria-hidden="true"></div>
        <div class="half-o-arc" id="halfOArc" aria-hidden="true"></div>
        <div class="orbit-pods" id="orbitPods"></div>
      </div>

      <div class="inspector-grid">
        <div class="inspector-stage" id="inspectorStage">
          <div class="device-canvas" id="deviceCanvas">
            <img id="activeDeviceImg" src="/${products[0].imageWebp}" alt="${esc(products[0].imageAlt)}" width="1200" height="1200" fetchpriority="high" />
            <div id="pinsLayer"></div>
          </div>
          <div class="stage-hint">TAP ANY PULSING CRIMSON O-RING TO INSPECT HARDWARE</div>
        </div>

        <div class="inspector-panel">
          <div style="display:flex;flex-direction:column;gap:10px;">
            <div class="panel-badges">
              <span class="model-pill" id="activeModel">${esc(products[0].model)}</span>
              <span class="warranty-chip" id="activeWarranty">${esc(products[0].warranty)}</span>
            </div>
            <h3 class="h3" id="activeName" style="color:#fff;font-size:26px;">${esc(products[0].name)}</h3>
            <p id="activeTagline" style="font-size:14.5px;color:var(--nx-ink-inv-muted);">${esc(products[0].tagline)}</p>
          </div>
          <div class="hotspot-tabs" id="hotspotTabs"></div>
          <div class="active-spot-box">
            <div class="spot-title" id="spotTitle">${esc(products[0].hotspots[0].title)}</div>
            <p class="spot-desc" id="spotDesc">${esc(products[0].hotspots[0].desc)}</p>
          </div>
          <div class="mini-metrics" id="miniMetrics"></div>
          <div class="panel-foot">
            <a id="activeDetailLink" href="/products/${products[0].id}/" class="btn-light">Open Product Page →</a>
            <button type="button" class="btn-outline-dark" id="openActiveSpecBtn">Full Specs</button>
            <button type="button" class="btn-outline-dark" data-open-drawer="quoteDrawer">Request Quote</button>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="section-platinum" id="compare">
    <div class="wrap">
      <div class="compare-card" data-reveal>
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:16px;">
          <div>
            <span class="eyebrow"><span class="o-dot" aria-hidden="true"></span> Side-by-Side Comparison</span>
            <h2 class="h2" style="margin-top:8px;">BNX-1151 vs. BNX-1101</h2>
          </div>
          <label style="display:inline-flex;align-items:center;gap:10px;font-size:13.5px;font-weight:600;cursor:pointer;background:var(--nx-platinum);padding:10px 16px;border-radius:999px;">
            <input type="checkbox" id="diffToggle" checked style="accent-color:var(--nx-crimson);width:16px;height:16px;" />
            Highlight key differences
          </label>
        </div>
        <div class="compare-grid">
          <div class="compare-col">
            <div class="compare-col-head">
              <img src="/${products[0].imageWebp}" alt="${esc(products[0].imageAlt)}" width="120" height="120" loading="lazy" />
              <div>
                <span class="mono" style="font-size:11.5px;color:var(--nx-crimson);font-weight:600;">BNX-1151</span>
                <h3 class="h3"><a href="/products/bnx-1151/">Rechargeable Flagship</a></h3>
              </div>
            </div>
            <div class="compare-rows">
              <div class="c-row is-diff" data-diff="1"><span>Power Supply</span><span>Rechargeable 3.7 V + USB-C</span></div>
              <div class="c-row is-diff" data-diff="1"><span>Display</span><span>9.5 cm 3-Colour Backlit Acrylic</span></div>
              <div class="c-row is-diff" data-diff="1"><span>Advanced Screening</span><span>AFib + MAP + Arrhythmia</span></div>
              <div class="c-row"><span>Pressure Accuracy</span><span>±3 mmHg (±0.4 kPa)</span></div>
              <div class="c-row"><span>Memory &amp; Cuff</span><span>2 × 99 Readings · 22–36 cm</span></div>
              <div class="c-row"><span>Warranty</span><span>3 Years (T&amp;C apply)</span></div>
            </div>
          </div>
          <div class="compare-col">
            <div class="compare-col-head">
              <img src="/${products[1].imageWebp}" alt="${esc(products[1].imageAlt)}" width="120" height="120" loading="lazy" />
              <div>
                <span class="mono" style="font-size:11.5px;color:var(--nx-ink-muted);font-weight:600;">BNX-1101</span>
                <h3 class="h3"><a href="/products/bnx-1101/">Everyday Clinical</a></h3>
              </div>
            </div>
            <div class="compare-rows">
              <div class="c-row is-diff" data-diff="1"><span>Power Supply</span><span>4 × AAA Batteries + USB-C</span></div>
              <div class="c-row is-diff" data-diff="1"><span>Display</span><span>Backlit White LCD + WHO Bar</span></div>
              <div class="c-row is-diff" data-diff="1"><span>Advanced Screening</span><span>Arrhythmia Detection</span></div>
              <div class="c-row"><span>Pressure Accuracy</span><span>±3 mmHg (±0.4 kPa)</span></div>
              <div class="c-row"><span>Memory &amp; Cuff</span><span>2 × 99 Readings · 22–36 cm</span></div>
              <div class="c-row"><span>Warranty</span><span>3 Years (T&amp;C apply)</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="section-light">
    <div class="wrap">
      <div data-reveal>
        <span class="eyebrow"><span class="o-dot" aria-hidden="true"></span> Built for Home &amp; Institutional Scale</span>
        <h2 class="h2" style="margin-top:10px;">Engineered numbers.<br />Not empty claims.</h2>
      </div>
      <div class="bento-grid" data-reveal>
        <div class="bento-tile bento-tile--accent">
          <div class="bento-num">±3 <span style="font-size:0.55em;font-weight:500;">mmHg</span></div>
          <div class="bento-sub">Oscillometric pressure accuracy across BNX-1151 and BNX-1101 monitors.</div>
        </div>
        <div class="bento-tile">
          <div class="bento-num">8 <span style="font-size:0.55em;font-weight:500;">sec</span></div>
          <div class="bento-sub">Fast SpO₂ and pulse rate readout on the PNX-1301 fingertip oximeter.</div>
        </div>
        <div class="bento-tile">
          <div class="bento-num">±0.1°C</div>
          <div class="bento-sub">High-precision flexible-tip temperature sensing on TNX-1201.</div>
        </div>
        <div class="bento-tile">
          <div class="bento-num">3 <span style="font-size:0.55em;font-weight:500;">Years</span></div>
          <div class="bento-sub">Backed warranty on NORIX BP monitors (1 year on TNX-1201 &amp; PNX-1301).</div>
        </div>
      </div>

      <div class="dual-grid" data-reveal>
        <div class="dual-card dual-card--home">
          <div>
            <span class="eyebrow"><span class="o-dot" aria-hidden="true"></span> For Families &amp; Home Care</span>
            <h3 class="h3" style="margin-top:10px;font-size:26px;">Effortless clarity on day one.</h3>
            <p style="color:var(--nx-ink-muted);margin-top:10px;font-size:15px;">One-touch operation, large readable displays, protective storage cases, and clear guidance for daily home vital tracking.</p>
          </div>
          <div class="btn-group">
            <a href="/products/" class="btn-primary">Browse All Products</a>
            <a href="/solutions/" class="btn-ghost">Home Care Solutions</a>
          </div>
        </div>
        <div class="dual-card dual-card--b2b">
          <div style="position:relative;z-index:2;">
            <span class="eyebrow" style="color:#ff8b97;"><span class="o-dot" aria-hidden="true"></span> For Distributors &amp; Hospitals</span>
            <h3 class="h3" style="margin-top:10px;font-size:26px;color:#fff;">Partner with NORIX across India.</h3>
            <p style="color:var(--nx-ink-inv-muted);margin-top:10px;font-size:15px;">Direct supply from Ahmedabad, Gujarat with expanding diagnostic pipeline: Glucometers, Fetal Dopplers, Oxygen Concentrators, and Suction Apparatus.</p>
          </div>
          <div class="btn-group" style="position:relative;z-index:2;">
            <a href="/distributors/" class="btn-light">Distributor Program</a>
            <a href="${siteConfig.cataloguePdfPath}" class="btn-outline-dark" download>Catalogue PDF</a>
          </div>
        </div>
      </div>
    </div>
  </section>`
});

/* 2. PRODUCTS CATALOGUE (/products/) */
pages.push({
  relPath: 'products/index.html',
  title: 'NORIX Diagnostic Products — BP Monitors, Thermometers & Oximeters',
  description: 'Explore the complete NORIX diagnostic lineup: BNX-1151 & BNX-1101 blood pressure monitors, TNX-1201 flexible-tip thermometer, and PNX-1301 OLED pulse oximeter.',
  activeNav: 'products',
  bodyHtml: `
  <section class="page-hero">
    <div class="wrap">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a> / <span>Products</span></nav>
      <span class="eyebrow"><span class="o-dot" aria-hidden="true"></span> Diagnostic Lineup</span>
      <h1 class="h1" style="margin-top:10px;">Clinical precision.<br />Four core instruments.</h1>
      <p class="lead" style="margin-top:14px;">Filter by category or search by model code, measurement feature, or specification.</p>
    </div>
  </section>
  <section class="section-platinum">
    <div class="wrap">
      <div class="catalogue-controls">
        <div class="filter-tabs" role="tablist" aria-label="Filter products by category">
          <button type="button" class="filter-tab is-active" data-filter-category="all">All Devices (${products.length})</button>
          ${categories.map((c) => `<button type="button" class="filter-tab" data-filter-category="${esc(c.slug)}">${esc(c.shortName)}</button>`).join('')}
        </div>
        <input type="search" class="search-input" data-catalogue-search placeholder="Search model (e.g. BNX-1151, AFib, OLED)..." aria-label="Search NORIX products" />
      </div>
      <div class="grid-2" data-catalogue-grid>
        ${products.map(renderProductCard).join('')}
      </div>
      <div class="sq-card sq-card--white" data-catalogue-empty hidden style="text-align:center;margin-top:20px;">
        <h3 class="h3">No matching devices found</h3>
        <p style="color:var(--nx-ink-muted);">Try clearing your search or selecting All Devices.</p>
      </div>
    </div>
  </section>
  <section class="section-light">
    <div class="wrap">
      <span class="eyebrow"><span class="o-dot" aria-hidden="true"></span> Expanding Pipeline</span>
      <h2 class="h2" style="margin-top:10px;">Upcoming NORIX categories.</h2>
      <div class="grid-4" style="margin-top:32px;">
        ${upcomingProducts
          .map(
            (u) => `
        <article class="sq-card">
          <span class="mono" style="font-size:11px;color:var(--nx-crimson);text-transform:uppercase;">Planned Release</span>
          <h3 class="h3">${esc(u.name)}</h3>
          <p style="font-size:13.5px;color:var(--nx-ink-muted);">${esc(u.summary)}</p>
        </article>`
          )
          .join('')}
      </div>
    </div>
  </section>`
});

/* 3. CATEGORY PAGES */
for (const cat of categories) {
  const catProducts = products.filter((p) => p.categorySlug === cat.slug);
  pages.push({
    relPath: `products/${cat.slug}/index.html`,
    title: `NORIX ${cat.name} — Clinical & Home Care`,
    description: `Explore NORIX ${cat.name.toLowerCase()} engineered for clinical and home accuracy. Compare authentic models, technical specs, warranty, and B2B supply.`,
    activeNav: 'products',
    bodyHtml: `
    <section class="page-hero">
      <div class="wrap">
        <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/products/">Products</a> / <span>${esc(cat.shortName)}</span></nav>
        <span class="eyebrow"><span class="o-dot" aria-hidden="true"></span> Category</span>
        <h1 class="h1" style="margin-top:10px;">${esc(cat.name)}</h1>
        <p class="lead" style="margin-top:14px;">${esc(cat.summary)}</p>
      </div>
    </section>
    <section class="section-platinum">
      <div class="wrap">
        <div class="grid-2">${catProducts.map(renderProductCard).join('')}</div>
      </div>
    </section>`
  });
}

/* 4. INDIVIDUAL PRODUCT DETAIL PAGES (Each with its own Interactive O-Ring Inspector!) */
for (const p of products) {
  const related = products.filter((x) => p.related.includes(x.id));
  const prodLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: `NORIX ${p.model} ${p.name}`,
    sku: p.model,
    brand: { '@type': 'Brand', name: 'NORIX' },
    description: p.description,
    image: `${BASE}/${p.image}`,
    category: p.category
  };
  pages.push({
    relPath: `products/${p.id}/index.html`,
    title: `NORIX ${p.model} ${p.shortName} — Specs & Features`,
    description: `NORIX ${p.model} ${p.shortName}: explore verified technical specifications, clinical features, included accessories, ${p.warranty} warranty, and B2B options.`,
    activeNav: 'products',
    ogImage: `/images/norix-social-${p.id}.jpg`,
    jsonLd: [orgJsonLd, prodLd],
    bodyHtml: `
    <section class="orbital-section" data-dark-section="true" data-product-inspector="${esc(p.id)}" style="padding-top:116px;">
      <div class="wrap">
        <nav class="breadcrumb" aria-label="Breadcrumb" style="color:rgba(255,255,255,0.55);">
          <a href="/">Home</a> / <a href="/products/">Products</a> / <a href="/products/${esc(p.categorySlug)}/">${esc(p.category)}</a> / <span style="color:#fff;">${esc(p.model)}</span>
        </nav>

        <div class="inspector-grid" style="margin-top:20px;">
          <div class="inspector-stage" style="background:radial-gradient(circle at 50% 48%, ${p.aura}, rgba(18,21,27,0.94) 64%), var(--nx-obsidian-card);">
            <div class="device-canvas">
              <picture>
                <source srcset="/${p.imageWebp}" type="image/webp" />
                <img src="/${p.image}" alt="${esc(p.imageAlt)}" width="${p.imageWidth}" height="${p.imageHeight}" fetchpriority="high" />
              </picture>
              ${p.hotspots
                .map(
                  (h, i) =>
                    `<button type="button" class="o-pin${i === 0 ? ' is-active' : ''}" style="left:${h.x}%;top:${h.y}%;" aria-label="${esc(h.title)}"></button>`
                )
                .join('')}
            </div>
            <div class="stage-hint">TAP ANY PULSING CRIMSON O-RING TO INSPECT ${esc(p.model)}</div>
          </div>

          <div class="inspector-panel">
            <div style="display:flex;flex-direction:column;gap:10px;">
              <div class="panel-badges">
                <span class="model-pill">${esc(p.model)}</span>
                <span class="warranty-chip">Warranty: ${esc(p.warranty)}</span>
              </div>
              <h1 class="h2" style="color:#fff;font-size:clamp(1.75rem,3vw,2.5rem);">${esc(p.name)}</h1>
              <p style="font-size:15px;color:var(--nx-ink-inv-muted);">${esc(p.description)}</p>
            </div>

            <div class="hotspot-tabs">
              ${p.hotspots.map((h, i) => `<button type="button" class="htab${i === 0 ? ' is-active' : ''}">${esc(h.label)}</button>`).join('')}
            </div>

            <div class="active-spot-box">
              <div class="spot-title" data-spot-title>${esc(p.hotspots[0].title)}</div>
              <p class="spot-desc" data-spot-desc>${esc(p.hotspots[0].desc)}</p>
            </div>

            <div class="mini-metrics">
              ${p.heroSpecs.map(([v, l]) => `<div class="mm-card"><div class="mm-val">${esc(v)}</div><div class="mm-lbl">${esc(l)}</div></div>`).join('')}
            </div>

            <div class="panel-foot">
              <button type="button" class="btn-light" data-open-drawer="quoteDrawer">Enquire About ${esc(p.model)}</button>
              <a href="#specifications" class="btn-outline-dark">Full Specs ↓</a>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section-light" id="specifications">
      <div class="wrap">
        <div class="grid-2" style="align-items:start;">
          <div>
            <span class="eyebrow"><span class="o-dot" aria-hidden="true"></span> Key Features</span>
            <h2 class="h2" style="margin-top:8px;margin-bottom:20px;">Engineered for daily accuracy.</h2>
            <ul class="clean-list">${p.features.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>

            <h3 class="h3" style="margin-top:34px;margin-bottom:14px;">What's in the Box</h3>
            <ul class="clean-list">${p.accessories.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>

            <h3 class="h3" style="margin-top:34px;margin-bottom:14px;">Usage &amp; Care Notes</h3>
            <div class="notice-box">
              ${p.applications.map((a) => `<p style="margin-bottom:8px;">${esc(a)}</p>`).join('')}
            </div>
          </div>

          <div>
            <span class="eyebrow"><span class="o-dot" aria-hidden="true"></span> Technical Datasheet</span>
            <h2 class="h2" style="margin-top:8px;margin-bottom:20px;">Full Specifications</h2>
            <div class="spec-table-wrap">
              <table class="spec-table">
                <tbody>
                  ${p.specifications.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}
                  <tr><th>Warranty</th><td>${esc(p.warranty)}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section-platinum">
      <div class="wrap">
        <h2 class="h2" style="margin-bottom:28px;">Explore Other NORIX Devices</h2>
        <div class="grid-3">${related.map(renderProductCard).join('')}</div>
      </div>
    </section>`
  });
}

/* 5. ABOUT */
pages.push({
  relPath: 'about/index.html',
  title: 'About NORIX Medical Technologies Private Limited',
  description: 'Learn about NORIX Medical Technologies Private Limited in Ahmedabad, Gujarat—our focus on reliable, accessible digital medical diagnostics for India.',
  activeNav: 'about',
  bodyHtml: `
  <section class="page-hero">
    <div class="wrap">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a> / <span>About</span></nav>
      <span class="eyebrow"><span class="o-dot" aria-hidden="true"></span> About NORIX</span>
      <h1 class="h1" style="margin-top:10px;">Built for dependable<br />everyday diagnostics.</h1>
      <p class="lead" style="margin-top:14px;">${esc(siteConfig.organizationName)} develops practical, high-clarity medical monitoring devices engineered for both household wellness and professional clinical environments.</p>
    </div>
  </section>
  <section class="section-platinum">
    <div class="wrap">
      <div class="grid-3">
        <div class="sq-card sq-card--white">
          <span class="eyebrow"><span class="o-dot" aria-hidden="true"></span> 01 Clarity</span>
          <h2 class="h3">Readable by everyone</h2>
          <p style="color:var(--nx-ink-muted);font-size:14.5px;">Large backlit acrylic displays, rotating HD OLED panels, and one-touch controls remove friction for seniors, families, and busy nurses.</p>
        </div>
        <div class="sq-card sq-card--white">
          <span class="eyebrow"><span class="o-dot" aria-hidden="true"></span> 02 Accuracy</span>
          <h2 class="h3">Repeatable clinical standards</h2>
          <p style="color:var(--nx-ink-muted);font-size:14.5px;">Consistent ±3 mmHg oscillometric blood pressure tracking, ±0.1°C temperature sensing, and 8-second SpO₂ measurement backed by clear warranties.</p>
        </div>
        <div class="sq-card sq-card--dark">
          <span class="eyebrow" style="color:#ff8b97;"><span class="o-dot" aria-hidden="true"></span> 03 Headquarters</span>
          <h2 class="h3" style="color:#fff;">Ahmedabad, Gujarat</h2>
          <p style="color:var(--nx-ink-inv-muted);font-size:14.5px;">${esc(siteConfig.contact.locationDisplay)} — supporting retail pharmacy and hospital distribution partners across India.</p>
        </div>
      </div>
    </div>
  </section>`
});

/* 6. SOLUTIONS */
pages.push({
  relPath: 'solutions/index.html',
  title: 'NORIX Home Care & Clinical Diagnostic Solutions',
  description: 'Discover how NORIX blood pressure monitors, flexible-tip thermometers, and pulse oximeters serve both home health monitoring and hospital or clinic workflows.',
  activeNav: 'solutions',
  bodyHtml: `
  <section class="page-hero">
    <div class="wrap">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a> / <span>Solutions</span></nav>
      <span class="eyebrow"><span class="o-dot" aria-hidden="true"></span> Applications</span>
      <h1 class="h1" style="margin-top:10px;">Designed for home.<br />Ready for the clinic.</h1>
      <p class="lead" style="margin-top:14px;">One unified standard of measurement clarity across daily family tracking, outpatient clinics, pharmacies, and hospital wards.</p>
    </div>
  </section>
  <section class="section-platinum">
    <div class="wrap">
      <div class="dual-grid" style="margin-top:0;">
        <div class="sq-card sq-card--white">
          <span class="eyebrow"><span class="o-dot" aria-hidden="true"></span> Home Care</span>
          <h2 class="h2">Confidence for families</h2>
          <ul class="clean-list">
            <li>One-touch blood pressure monitoring with 2 × 99 dual-user memory on BNX-1151 &amp; BNX-1101</li>
            <li>USB-C rechargeable BNX-1151 eliminates frequent disposable battery replacements</li>
            <li>Gentle flexible-tip TNX-1201 thermometer with loud completion beep and °C/°F toggle</li>
            <li>Compact 31.3 g PNX-1301 pulse oximeter with automatic shutdown</li>
          </ul>
          <a href="/products/" class="btn-primary" style="align-self:flex-start;">Explore Home Devices</a>
        </div>
        <div class="sq-card sq-card--dark">
          <span class="eyebrow" style="color:#ff8b97;"><span class="o-dot" aria-hidden="true"></span> Clinical &amp; Institutional</span>
          <h2 class="h2" style="color:#fff;">Built for procurement teams</h2>
          <ul class="clean-list" style="color:var(--nx-ink-inv-muted);">
            <li style="color:var(--nx-ink-inv-muted);">AFib &amp; Mean Arterial Pressure (MAP) screening on BNX-1151</li>
            <li style="color:var(--nx-ink-inv-muted);">Clear technical datasheets and downloadable product catalogue for tenders</li>
            <li style="color:var(--nx-ink-inv-muted);">Direct manufacturer supply and warranty support from Ahmedabad</li>
            <li style="color:var(--nx-ink-inv-muted);">Expanding institutional roadmap: Glucometers, Fetal Dopplers, Oxygen Concentrators, Suction Apparatus</li>
          </ul>
          <a href="/distributors/" class="btn-light" style="align-self:flex-start;">Partner &amp; Bulk Supply</a>
        </div>
      </div>
    </div>
  </section>`
});

/* 7. DISTRIBUTORS */
pages.push({
  relPath: 'distributors/index.html',
  title: 'NORIX Distributor & B2B Medical Supply Partnership',
  description: 'Become an authorized NORIX medical device distributor or hospital procurement partner. Submit B2B bulk enquiries directly to NORIX Medical Technologies.',
  activeNav: 'distributors',
  bodyHtml: `
  <section class="page-hero">
    <div class="wrap">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a> / <span>Distributors</span></nav>
      <span class="eyebrow"><span class="o-dot" aria-hidden="true"></span> B2B &amp; Distribution</span>
      <h1 class="h1" style="margin-top:10px;">Grow with NORIX<br />in your territory.</h1>
      <p class="lead" style="margin-top:14px;">Partner directly with ${esc(siteConfig.organizationName)} for pharmacy chains, surgical stockists, regional medical distributors, and hospital procurement.</p>
    </div>
  </section>
  <section class="section-platinum">
    <div class="wrap">
      <div class="grid-2" style="align-items:start;">
        <div class="sq-card sq-card--dark">
          <span class="eyebrow" style="color:#ff8b97;"><span class="o-dot" aria-hidden="true"></span> Partner Advantages</span>
          <h2 class="h2" style="color:#fff;">Direct manufacturer support.</h2>
          <ul class="clean-list">
            <li style="color:var(--nx-ink-inv-muted);">Complete 4-SKU core diagnostic lineup ready for immediate dispatch</li>
            <li style="color:var(--nx-ink-inv-muted);">Transparent warranty backing (3 years on BP monitors, 1 year on TNX/PNX)</li>
            <li style="color:var(--nx-ink-inv-muted);">Clean studio product assets &amp; PDF catalogue for dealer sales teams</li>
            <li style="color:var(--nx-ink-inv-muted);">Dedicated director-level B2B routing via ${esc(siteConfig.contact.b2bEmail)}</li>
          </ul>
          <a href="${siteConfig.cataloguePdfPath}" class="btn-light" download style="align-self:flex-start;">Download Product Catalogue (PDF)</a>
        </div>

        <div class="form-card">
          <h2 class="h3" style="margin-bottom:6px;">Distributor &amp; Bulk Enquiry</h2>
          <p style="font-size:14px;color:var(--nx-ink-muted);margin-bottom:20px;">Submit your territory and product interest below.</p>
          <form data-norix-form="distributor" data-default-route="b2b" novalidate>
            <input type="text" name="website" class="honeypot" tabindex="-1" autocomplete="off" />
            <input type="hidden" name="enquiryType" value="Distributor / B2B Partnership" />
            <div class="form-grid">
              <div class="form-field"><label for="d-name">Full Name *</label><input id="d-name" name="name" type="text" required /><span class="field-error"></span></div>
              <div class="form-field"><label for="d-org">Company / Firm Name *</label><input id="d-org" name="organization" type="text" required /><span class="field-error"></span></div>
              <div class="form-field"><label for="d-email">Business Email *</label><input id="d-email" name="email" type="email" required /><span class="field-error"></span></div>
              <div class="form-field"><label for="d-phone">Phone / WhatsApp *</label><input id="d-phone" name="phone" type="tel" required /><span class="field-error"></span></div>
              <div class="form-field form-field--full"><label for="d-city">City &amp; State *</label><input id="d-city" name="city" type="text" required placeholder="e.g. Surat, Gujarat" /><span class="field-error"></span></div>
              <div class="form-field form-field--full"><label for="d-msg">Requirement &amp; Estimated Volume *</label><textarea id="d-msg" name="message" rows="4" required></textarea><span class="field-error"></span></div>
            </div>
            <p class="routing-note" data-routing-note></p>
            <button type="submit" class="btn-primary" style="margin-top:14px;">Submit Distributor Enquiry</button>
            <div class="form-status" data-form-status role="status" aria-live="polite"></div>
          </form>
        </div>
      </div>
    </div>
  </section>`
});

/* 8. RESOURCES */
pages.push({
  relPath: 'resources/index.html',
  title: 'NORIX Resources — Product Catalogue & Measurement Guides',
  description: 'Download the official NORIX Product Catalogue PDF and access practical measurement guidelines for blood pressure monitors, thermometers, and pulse oximeters.',
  activeNav: 'resources',
  bodyHtml: `
  <section class="page-hero">
    <div class="wrap">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a> / <span>Resources</span></nav>
      <span class="eyebrow"><span class="o-dot" aria-hidden="true"></span> Documentation &amp; Guides</span>
      <h1 class="h1" style="margin-top:10px;">Catalogues &amp;<br />measurement clarity.</h1>
      <p class="lead" style="margin-top:14px;">Download the official NORIX catalogue and review best-practice measurement steps for accurate home and clinical readings.</p>
    </div>
  </section>
  <section class="section-platinum">
    <div class="wrap">
      <div class="sq-card sq-card--dark" style="margin-bottom:28px;">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:20px;">
          <div>
            <span class="eyebrow" style="color:#ff8b97;"><span class="o-dot" aria-hidden="true"></span> Official Brochure</span>
            <h2 class="h2" style="color:#fff;margin-top:8px;">NORIX Product Catalogue (PDF)</h2>
            <p style="color:var(--nx-ink-inv-muted);margin-top:8px;max-width:56ch;">Complete specifications, features, accessories, and warranty coverage for BNX-1151, BNX-1101, TNX-1201, and PNX-1301.</p>
          </div>
          <a href="${siteConfig.cataloguePdfPath}" class="btn-light" download>Download PDF Catalogue →</a>
        </div>
      </div>
      <div class="grid-3">
        <div class="sq-card sq-card--white">
          <h3 class="h3">Blood Pressure Best Practices</h3>
          <p style="font-size:14px;color:var(--nx-ink-muted);">Rest quietly for 5 minutes. Sit with back supported, feet flat, legs uncrossed, and cuff at heart level with the air tube centered on the inner arm.</p>
          <a href="/products/bnx-1151/" class="text-link">View BNX-1151 Guide →</a>
        </div>
        <div class="sq-card sq-card--white">
          <h3 class="h3">Digital Thermometer Care</h3>
          <p style="font-size:14px;color:var(--nx-ink-muted);">Place the flexible tip gently under the tongue or arm, keep still until the audible completion beep (~20 sec), and clean with a 70% alcohol cloth.</p>
          <a href="/products/tnx-1201/" class="text-link">View TNX-1201 Guide →</a>
        </div>
        <div class="sq-card sq-card--white">
          <h3 class="h3">Pulse Oximeter Accuracy</h3>
          <p style="font-size:14px;color:var(--nx-ink-muted);">Keep the finger still inside the silicone chamber for ~8 seconds. Avoid direct bright sunlight on the sensor or dark nail polish during measurement.</p>
          <a href="/products/pnx-1301/" class="text-link">View PNX-1301 Guide →</a>
        </div>
      </div>
    </div>
  </section>`
});

/* 9. CONTACT */
pages.push({
  relPath: 'contact/index.html',
  title: 'Contact NORIX Medical Technologies — Ahmedabad, India',
  description: 'Contact NORIX Medical Technologies Private Limited in South Bopal, Ahmedabad for B2B distributor inquiries, hospital procurement, and customer product support.',
  activeNav: 'contact',
  bodyHtml: `
  <section class="page-hero">
    <div class="wrap">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a> / <span>Contact</span></nav>
      <span class="eyebrow"><span class="o-dot" aria-hidden="true"></span> Contact NORIX</span>
      <h1 class="h1" style="margin-top:10px;">Direct access.<br />Fast response.</h1>
      <p class="lead" style="margin-top:14px;">Reach our Ahmedabad headquarters directly for distributor pricing, hospital procurement, or customer support.</p>
    </div>
  </section>
  <section class="section-platinum">
    <div class="wrap">
      <div class="grid-2" style="align-items:start;">
        <div class="sq-card sq-card--white">
          <h2 class="h3">Headquarters &amp; Direct Lines</h2>
          <p style="font-size:14.5px;color:var(--nx-ink-muted);">${esc(siteConfig.organizationName)}<br />${esc(siteConfig.contact.locationDisplay)}</p>
          <ul class="clean-list">
            <li><strong>Phone / WhatsApp:</strong> <a href="tel:+919723449306" class="text-link">${esc(siteConfig.contact.telephone)}</a></li>
            <li><strong>B2B &amp; Distributors:</strong> <a href="mailto:${esc(siteConfig.contact.b2bEmail)}" class="text-link">${esc(siteConfig.contact.b2bEmail)}</a></li>
            <li><strong>General &amp; Support:</strong> <a href="mailto:${esc(siteConfig.contact.generalEmail)}" class="text-link">${esc(siteConfig.contact.generalEmail)}</a></li>
          </ul>
        </div>
        <div class="form-card">
          <h2 class="h3" style="margin-bottom:16px;">Send a Message</h2>
          <form data-norix-form="contact" novalidate>
            <input type="text" name="website" class="honeypot" tabindex="-1" autocomplete="off" />
            <div class="form-grid">
              <div class="form-field form-field--full">
                <label for="c-type">Enquiry Type</label>
                <select id="c-type" name="enquiryType">
                  <option value="Distributor / Bulk Procurement">Distributor / Bulk Procurement (B2B)</option>
                  <option value="Hospital / Clinic Supply">Hospital / Clinic Supply</option>
                  <option value="General Product Support">General Product Support / Consumer Query</option>
                </select>
                <span class="routing-note" data-routing-note></span>
              </div>
              <div class="form-field"><label for="c-name">Full Name *</label><input id="c-name" name="name" type="text" required /><span class="field-error"></span></div>
              <div class="form-field"><label for="c-phone">Phone *</label><input id="c-phone" name="phone" type="tel" required /><span class="field-error"></span></div>
              <div class="form-field form-field--full"><label for="c-email">Email *</label><input id="c-email" name="email" type="email" required /><span class="field-error"></span></div>
              <div class="form-field form-field--full"><label for="c-msg">Message *</label><textarea id="c-msg" name="message" rows="4" required></textarea><span class="field-error"></span></div>
            </div>
            <button type="submit" class="btn-primary" style="margin-top:16px;">Submit Enquiry</button>
            <div class="form-status" data-form-status role="status" aria-live="polite"></div>
          </form>
        </div>
      </div>
    </div>
  </section>`
});

/* 10. PRIVACY POLICY */
pages.push({
  relPath: 'privacy-policy/index.html',
  title: 'Privacy Policy — NORIX Medical Technologies',
  description: 'Read how NORIX Medical Technologies Private Limited handles website enquiry information, contact details, and privacy practices on norix.co.in.',
  activeNav: '',
  bodyHtml: `
  <section class="page-hero">
    <div class="wrap">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a> / <span>Privacy Policy</span></nav>
      <h1 class="h1">Privacy Policy</h1>
      <p class="lead" style="margin-top:12px;">Effective 2026 · ${esc(siteConfig.organizationName)}</p>
    </div>
  </section>
  <section class="section-light">
    <div class="wrap" style="max-width:820px;display:flex;flex-direction:column;gap:20px;">
      <p>NORIX Medical Technologies Private Limited collects only the information you voluntarily submit through our enquiry and distributor forms (such as your name, organization, phone number, email address, city, and message) solely to respond to your business or product support request.</p>
      <p>We do not sell, rent, or trade your personal contact information to third parties. Enquiries are routed directly to our official company mailboxes (${esc(siteConfig.contact.b2bEmail)} and ${esc(siteConfig.contact.generalEmail)}).</p>
      <p>For data access, correction, or deletion requests, contact us at <a href="mailto:${esc(siteConfig.contact.generalEmail)}" class="text-link">${esc(siteConfig.contact.generalEmail)}</a> or ${esc(siteConfig.contact.telephone)}.</p>
    </div>
  </section>`
});

/* 11. TERMS OF USE */
pages.push({
  relPath: 'terms/index.html',
  title: 'Terms of Use — NORIX Medical Technologies',
  description: 'Review the website terms of use, medical information disclaimer, and warranty reference notices for NORIX Medical Technologies Private Limited.',
  activeNav: '',
  bodyHtml: `
  <section class="page-hero">
    <div class="wrap">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a> / <span>Terms of Use</span></nav>
      <h1 class="h1">Terms of Use</h1>
      <p class="lead" style="margin-top:12px;">Effective 2026 · ${esc(siteConfig.organizationName)}</p>
    </div>
  </section>
  <section class="section-light">
    <div class="wrap" style="max-width:820px;display:flex;flex-direction:column;gap:20px;">
      <p>All product specifications, usage guidance, and informational materials on norix.co.in are provided for general reference and product evaluation. NORIX diagnostic devices are intended for monitoring purposes and are not a substitute for professional medical diagnosis or treatment.</p>
      <p>Product warranties apply strictly as stated on the official warranty card accompanying each device (T&amp;C apply). All NORIX trademarks, logos, and product documentation remain the property of ${esc(siteConfig.organizationName)}.</p>
      <p>Questions regarding these terms may be directed to <a href="mailto:${esc(siteConfig.contact.b2bEmail)}" class="text-link">${esc(siteConfig.contact.b2bEmail)}</a>.</p>
    </div>
  </section>`
});

/* WRITE ALL 16 PAGES */
for (const page of pages) {
  const fullPath = path.join(root, page.relPath);
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, renderPage(page), 'utf8');
}

/* SITEMAP, ROBOTS, LLMS */
const expectedUrls = [
  `${BASE}/`,
  `${BASE}/about/`,
  `${BASE}/products/`,
  ...categories.map((c) => `${BASE}/products/${c.slug}/`),
  ...products.map((p) => `${BASE}/products/${p.id}/`),
  `${BASE}/solutions/`,
  `${BASE}/distributors/`,
  `${BASE}/resources/`,
  `${BASE}/contact/`,
  `${BASE}/privacy-policy/`,
  `${BASE}/terms/`
];

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${expectedUrls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}
</urlset>
`;
await writeFile(path.join(root, 'sitemap.xml'), sitemapXml, 'utf8');

const robotsTxt = siteConfig.stagingMode
  ? 'User-agent: *\nDisallow: /\n'
  : `User-agent: *\nAllow: /\n\nSitemap: ${BASE}/sitemap.xml\n`;
await writeFile(path.join(root, 'robots.txt'), robotsTxt, 'utf8');

const llmsTxt = `# ${siteConfig.organizationName} (${siteConfig.brandName})
> ${siteConfig.tagline}

Headquarters: ${siteConfig.contact.locationDisplay}
Phone: ${siteConfig.contact.telephone}
B2B Email: ${siteConfig.contact.b2bEmail}
Support Email: ${siteConfig.contact.generalEmail}

## Pages
${expectedUrls.map((u) => `- ${u}`).join('\n')}
`;
await writeFile(path.join(root, 'llms.txt'), llmsTxt, 'utf8');

console.log(`Generated ${pages.length} THE APERTURE pages + sitemap.xml, robots.txt, llms.txt.`);
