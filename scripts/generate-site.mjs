import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = JSON.parse(await readFile(path.join(root, 'site-config.json'), 'utf8'));
const productsContext = { window: {} };
vm.runInNewContext(await readFile(path.join(root, '_src', 'products-data.js'), 'utf8'), productsContext);
const products = productsContext.window.NORIX_PRODUCTS?.products ?? [];
const baseUrl = site.siteUrl.replace(/\/$/, '');

if (!products.length) throw new Error('No products were found in products-data.js.');
for (const product of products) {
  if (!/^[a-z0-9-]+$/.test(product.id)) throw new Error(`Unsafe product id: ${product.id}`);
}

const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);
const safeJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
const absoluteProductUrl = (product) => `${baseUrl}/products/${product.id}/`;
const shareImage = (product) => `${baseUrl}/images/norix-social-${product.id}.jpg`;

function productDescription(product) {
  const known = {
    'bnx-1101': 'NORIX BNX-1101 upper-arm digital blood pressure monitor. Explore its features, intended use, specifications, and accessories.',
    'bnx-1151': 'NORIX BNX-1151 rechargeable upper-arm digital blood pressure monitor with AFib detection. View features and specifications.',
    'pnx-1301': 'NORIX PNX-1301 fingertip pulse oximeter for SpO₂ and pulse rate. See features, accuracy, intended use, specifications, and included accessories.',
    'tnx-1201': 'NORIX TNX-1201 flexible-tip digital thermometer. Explore measurement range, use instructions, specifications, and included accessories.'
  };
  return known[product.id] ?? `NORIX ${product.model} ${product.name.toLowerCase()}. Explore verified features, intended use, specifications, and included accessories.`;
}

function organizationSchema() {
  const address = site.contact.address;
  const profileUrls = Object.values(site.socialProfiles).filter((url) => typeof url === 'string' && /^https:\/\//.test(url));
  return {
    '@type': 'Organization',
    '@id': `${baseUrl}/#organization`,
    name: site.organizationName,
    alternateName: site.brandName,
    url: `${baseUrl}/`,
    brand: { '@id': `${baseUrl}/#brand` },
    logo: { '@type': 'ImageObject', url: `${baseUrl}${site.logoPath}` },
    email: site.contact.email,
    telephone: site.contact.telephone,
    address: { '@type': 'PostalAddress', ...address },
    contactPoint: [{
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: site.contact.email,
      telephone: site.contact.telephone
    }],
    ...(profileUrls.length ? { sameAs: profileUrls } : {})
  };
}

function websiteSchema() {
  return {
    '@type': 'WebSite',
    '@id': `${baseUrl}/#website`,
    url: `${baseUrl}/`,
    name: site.brandName,
    inLanguage: 'en',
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

function productSchema(product, url) {
  return {
    '@type': 'Product',
    '@id': `${url}#product`,
    name: `${product.name} ${product.model}`,
    model: product.model,
    description: product.description,
    category: product.category,
    image: `${baseUrl}/${product.image.replace(/^\//, '')}`,
    brand: { '@type': 'Brand', name: site.brandName },
    manufacturer: { '@id': `${baseUrl}/#organization` },
    additionalProperty: (product.specifications ?? []).map(([name, value]) => ({
      '@type': 'PropertyValue', name, value
    }))
  };
}

function renderProduct(product) {
  const url = absoluteProductUrl(product);
  const productShareImage = shareImage(product);
  const title = `${product.name} ${product.model} | NORIX`;
  const description = productDescription(product);
  const productJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      organizationSchema(),
      brandSchema(),
      websiteSchema(),
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: title,
        description,
        inLanguage: 'en',
        isPartOf: { '@id': `${baseUrl}/#website` },
        breadcrumb: { '@id': `${url}#breadcrumb` },
        mainEntity: { '@id': `${url}#product` }
      },
      productSchema(product, url),
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'Products', item: `${baseUrl}/#products` },
          { '@type': 'ListItem', position: 3, name: `${product.model} ${product.name}`, item: url }
        ]
      }
    ]
  };
  const specifications = (product.specifications ?? []).map(([name, value]) => `<tr><th scope="row">${escapeHtml(name)}</th><td>${escapeHtml(value)}</td></tr>`).join('\n');
  const features = (product.features ?? []).map((item) => `<li>${escapeHtml(item)}</li>`).join('\n');
  const applications = (product.applications ?? []).map((item) => `<li>${escapeHtml(item)}</li>`).join('\n');
  const accessories = (product.accessories ?? []).map((item) => `<li>${escapeHtml(item)}</li>`).join('\n');
  const related = (product.related ?? []).map((id) => products.find((item) => item.id === id)).filter(Boolean);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#f4f1e9">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <meta name="description" content="${escapeHtml(description)}">
  <title>${escapeHtml(title)}</title>
  <link rel="canonical" href="${url}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&amp;family=Manrope:wght@400;500;600;700;800&amp;family=Playfair+Display:ital,wght@0,500;0,600;1,500;1,600&amp;display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../../style.css">
  <link rel="icon" type="image/png" href="../../images/norix-mark.png">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="en_IN">
  <meta property="og:site_name" content="NORIX">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${productShareImage}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="NORIX ${escapeHtml(product.model)} ${escapeHtml(product.name)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${productShareImage}">
  <script type="application/ld+json">${safeJson(productJsonLd)}</script>
</head>
<body class="product-detail-body">
  <a class="skip-link" href="#productDetail">Skip to product details</a>
  <header class="site-header">
    <a class="brand-logo-link" href="../../index.html#home" aria-label="NORIX home"><img class="brand-logo" src="../../images/norix-logo.png" alt="NORIX" width="879" height="202"></a>
    <p class="header-note">MEDICAL DEVICES<br><span>PRODUCT INFORMATION</span></p>
    <button class="menu-toggle" aria-expanded="false" aria-controls="primary-nav" aria-label="Open navigation"><span></span><span></span></button>
    <nav id="primary-nav" class="nav-links" aria-label="Primary navigation"><a href="../../index.html#products">Products</a><a href="../../index.html#about">Our approach</a><a href="../../index.html#contact" class="nav-contact">Get in touch <span>↗</span></a></nav>
  </header>
  <main id="productDetail" class="product-detail-main">
    <nav class="detail-breadcrumb" aria-label="Breadcrumb"><a href="../../index.html#products">← Product collection</a><span aria-hidden="true">/</span><span>${escapeHtml(product.category)}</span><span aria-hidden="true">/</span><span class="breadcrumb-model" aria-current="page">${escapeHtml(product.model)}</span></nav>
    <section class="detail-overview" aria-labelledby="product-title">
      <div class="detail-gallery"><img src="../../${escapeHtml(product.image)}" alt="${escapeHtml(product.imageAlt)}" width="${product.imageWidth}" height="${product.imageHeight}" fetchpriority="high" decoding="async"></div>
      <div class="detail-intro"><p class="eyebrow">${escapeHtml(product.category.toUpperCase())}</p><p class="detail-model">${escapeHtml(product.model)}</p><h1 id="product-title">${escapeHtml(product.name)}</h1><p class="detail-description">${escapeHtml(product.description)}</p><p class="detail-warranty"><span>Warranty</span><strong>${escapeHtml(product.warranty || 'Contact NORIX for details')}</strong></p><a class="detail-enquiry" href="../../index.html#contact">Ask about ${escapeHtml(product.model)} ↗</a></div>
    </section>
    <section class="quick-readout" aria-labelledby="at-a-glance"><p class="eyebrow">PRODUCT INFORMATION</p><h2 id="at-a-glance">At a glance</h2><p>${escapeHtml(product.description)}</p></section>
    <section class="detail-section feature-section" aria-labelledby="key-features"><p class="eyebrow">01 / KEY FEATURES</p><h2 id="key-features">Key features</h2><ul class="feature-list">${features}</ul></section>
    <section class="detail-section spec-section" aria-labelledby="specifications"><p class="eyebrow">02 / TECHNICAL SPECIFICATIONS</p><h2 id="specifications">Full specifications</h2><div class="spec-table-wrap"><table><caption class="visually-hidden">${escapeHtml(product.model)} technical specifications</caption><tbody>${specifications}</tbody></table></div></section>
    <section class="detail-section usage-section" aria-labelledby="intended-use"><p class="eyebrow">03 / APPLICATIONS</p><h2 id="intended-use">Intended use</h2><ul class="detail-list">${applications}</ul></section>
    <section class="detail-section package-section" aria-labelledby="included-accessories"><p class="eyebrow">04 / INCLUDED ACCESSORIES</p><h2 id="included-accessories">Included with the product</h2><ul class="detail-list">${accessories}</ul></section>
    ${related.length ? `<section class="detail-section related-section" aria-labelledby="related-products"><p class="eyebrow">05 / EXPLORE THE RANGE</p><h2 id="related-products">Related products</h2><div class="related-links">${related.map((item) => `<a class="related-link" href="../${item.id}/"><span class="related-model">${escapeHtml(item.model)}</span><span class="related-name">${escapeHtml(item.name)}</span><span class="related-arrow" aria-hidden="true">↗</span></a>`).join('\n')}</div></section>` : ''}
  </main>
  <footer class="site-footer"><div class="footer-top"><a class="brand-logo-link footer-brand-link" href="../../index.html#home" aria-label="NORIX home"><img class="brand-logo" src="../../images/norix-logo.png" alt="NORIX" width="879" height="202"></a><p>Medical devices.<br>Clear product information.</p><a href="#productDetail" class="back-top">BACK TO TOP <span>↑</span></a></div><div class="footer-bottom"><span>© <span id="currentYear"></span> NORIX MEDICAL DEVICES</span><span>PRODUCTS / INFORMATION</span><a href="../../index.html#contact">CONTACT ↗</a></div></footer>
  <script src="../../script.js" defer></script>
</body>
</html>
`;
}

for (const product of products) {
  const outputDirectory = path.join(root, 'products', product.id);
  await mkdir(outputDirectory, { recursive: true });
  await writeFile(path.join(outputDirectory, 'index.html'), renderProduct(product), 'utf8');
}

const homepagePath = path.join(root, 'index.html');
const homepage = await readFile(homepagePath, 'utf8');
const jsonLdPattern = /<script\s+type=["']application\/ld\+json["']>[\s\S]*?<\/script>/i;
if (!jsonLdPattern.test(homepage)) throw new Error('Homepage JSON-LD block was not found.');
const homepageJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [organizationSchema(), brandSchema(), websiteSchema()]
};
const homepageWithSchema = homepage.replace(jsonLdPattern, `<script type="application/ld+json">${safeJson(homepageJsonLd)}</script>`);
await writeFile(homepagePath, homepageWithSchema, 'utf8');

const sitemapUrls = [`${baseUrl}/`, ...products.map(absoluteProductUrl)];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls.map((url) => `  <url><loc>${escapeHtml(url)}</loc></url>`).join('\n')}\n</urlset>\n`;
await writeFile(path.join(root, 'sitemap.xml'), sitemap, 'utf8');

const productLines = products.map((product) => `- [${product.name} ${product.model}](${absoluteProductUrl(product)}): ${product.description}`);
const llms = `# NORIX\n\n> Official NORIX website with product information for digital medical monitoring devices.\n\nNORIX is the brand of ${site.organizationName.replace(/\.$/, '')}. This site publishes model-specific product features, intended use, specifications, and included accessories.\n\n## Official website\n\n- [NORIX home](${baseUrl}/)\n- [Product collection](${baseUrl}/#products)\n- [Contact NORIX](${baseUrl}/#contact)\n\n## Product categories\n\nThe current catalogue includes digital upper-arm blood pressure monitors, a fingertip pulse oximeter, and a digital thermometer. Product information is published on the individual model pages below.\n\n${productLines.join('\n')}\n\n## Company contact\n\n- Organization: ${site.organizationName}\n- Email: ${site.contact.email}\n- Phone: ${site.contact.telephone}\n- Address: ${site.contact.address.streetAddress}, ${site.contact.address.addressLocality} ${site.contact.address.postalCode}, India\n\nProduct information is provided for reference. Monitoring devices do not replace professional diagnosis or treatment.\n`;
await writeFile(path.join(root, 'llms.txt'), llms, 'utf8');

console.log(`Generated ${products.length} static product pages, sitemap.xml, and llms.txt.`);
