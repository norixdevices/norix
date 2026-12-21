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
const staticPages = [
  {
    path: 'products', type: 'CollectionPage', title: 'NORIX Medical Devices | Product Collection',
    description: 'Browse NORIX blood pressure monitors, pulse oximeters, and digital thermometers. Compare models and open verified product information.',
    content: () => `<p class="eyebrow">NORIX / PRODUCT COLLECTION</p><h1>Medical devices,<br><em>model by model.</em></h1><p class="page-lede">Browse the current NORIX range by measurement type. Each model page separates its listed features, specifications, intended use, and included accessories.</p><div class="catalogue-grid">${products.map((product) => `<a class="catalogue-card" href="./${product.id}/">${productPicture(product, { prefix: '../', className: 'catalogue-picture', sizes: '(max-width: 600px) 90vw, 40vw' })}<span class="eyebrow">${escapeHtml(product.category.toUpperCase())}</span><h2>${escapeHtml(product.name)}</h2><p class="catalogue-model">${escapeHtml(product.model)}</p><span class="detail-enquiry">View product information ↗</span></a>`).join('')}</div>`
  },
  {
    path: 'about', type: 'AboutPage', title: 'About NORIX | Medical Device Product Information',
    description: 'Learn about NORIX Medical Technologies Pvt. Ltd. and explore its model-specific digital medical device product information.',
    content: () => `<p class="eyebrow">ABOUT NORIX</p><h1>Clear information<br><em>for every model.</em></h1><p class="page-lede">NORIX is the medical device brand of NORIX Medical Technologies Pvt. Ltd. The current online catalogue covers upper-arm blood pressure monitors, a fingertip pulse oximeter, and a digital thermometer.</p><div class="page-copy-grid"><section><h2>Product information, organized by model</h2><p>Each product page presents the supplied model description, key features, technical specifications, intended use, and included accessories. Specifications are shown with their stated units. Where a value is not established by the documents reviewed, the page identifies that gap rather than filling it with an estimate.</p><a class="text-link" href="../products/">Explore the product collection ↗</a></section><section><h2>Ask for supporting documents</h2><p>For current regulatory, quality-system, or performance-validation documents, contact NORIX and name the product model. Product-level evidence should be reviewed for the specific model and intended use.</p><a class="text-link" href="../contact/">Contact NORIX ↗</a></section></div>`
  },
  {
    path: 'dealers', type: 'WebPage', title: 'NORIX Dealer and Distributor Enquiries',
    description: 'Contact NORIX to ask about product availability, dealer information, or distributor opportunities for digital medical devices.',
    content: () => `<p class="eyebrow">DEALER / DISTRIBUTOR ENQUIRIES</p><h1>Let’s discuss<br><em>availability.</em></h1><p class="page-lede">For product availability, dealer details, or a distribution enquiry, send NORIX your organization, operating region, and the models you are interested in. Availability and dealer information are confirmed directly by NORIX.</p><div class="page-action-panel"><p>Share the models and region relevant to your enquiry.</p><a class="detail-enquiry" href="../index.html?type=dealer#contact">Start a dealer enquiry ↗</a></div>`
  },
  {
    path: 'contact', type: 'ContactPage', title: 'Contact NORIX | Product and Dealer Enquiries',
    description: 'Contact NORIX Medical Technologies for product support, dealer information, and distributor enquiries about its digital medical devices.',
    content: () => `<p class="eyebrow">CONTACT NORIX</p><h1>Start a<br><em>conversation.</em></h1><p class="page-lede">Use the enquiry form on the homepage for product questions, dealer information, or distributor enquiries. Include a model number where relevant so the team can route your question.</p><div class="page-copy-grid"><section><h2>Contact details</h2><p><a href="tel:+919723449306">+91 97234 49306</a><br><a href="mailto:DIRECTOR@NORIX.CO.IN">DIRECTOR@NORIX.CO.IN</a></p><p>NORIX Medical Technologies Pvt. Ltd.<br>Gala Hub Anux, Gala Gymkhana Road<br>South Bopal, Ahmedabad 380058, India</p></section><section><h2>Send an enquiry</h2><p>Submit a product or business question in the website form. If the form reports an error, contact NORIX directly by email or phone.</p><a class="detail-enquiry" href="../index.html#contact">Open the enquiry form ↗</a></section></div>`
  },
  {
    path: 'privacy', type: 'WebPage', title: 'NORIX Website Privacy Information',
    description: 'Read how NORIX handles contact details and website enquiries for product questions, dealer information, and distribution opportunities.',
    content: () => `<p class="eyebrow">PRIVACY INFORMATION</p><h1>Your enquiry,<br><em>handled clearly.</em></h1><div class="page-copy"><h2>Information used to respond</h2><p>When you contact NORIX, provide only the details needed to answer your question. Contact details and enquiry content are used to review and respond to the request and to route it to the appropriate NORIX contact.</p><h2>Use and disclosure</h2><p>NORIX does not ask for medical records or sensitive health information through this website. Do not include patient information. Contact information may be processed by the email and website service providers used to receive and deliver enquiries.</p><h2>Retention and questions</h2><p>Enquiry information is retained as needed to respond and meet applicable business or legal requirements. For a question about information you have submitted, contact <a href="mailto:DIRECTOR@NORIX.CO.IN">DIRECTOR@NORIX.CO.IN</a>.</p><p class="privacy-status">If the enquiry form reports a delivery error, contact NORIX directly at the listed email address or phone number.</p></div>`
  }
];

function productDescription(product) {
  const known = {
    'bnx-1101': 'NORIX BNX-1101 upper-arm digital blood pressure monitor. Explore its features, intended use, specifications, and accessories.',
    'bnx-1151': 'NORIX BNX-1151 rechargeable upper-arm digital blood pressure monitor with AFib detection. View features and specifications.',
    'pnx-1301': 'NORIX PNX-1301 fingertip pulse oximeter for SpO₂ and pulse rate. See features, accuracy, intended use, specifications, and included accessories.',
    'tnx-1201': 'NORIX TNX-1201 flexible-tip digital thermometer. Explore measurement range, use instructions, specifications, and included accessories.'
  };
  return known[product.id] ?? `NORIX ${product.model} ${product.name.toLowerCase()}. Explore verified features, intended use, specifications, and included accessories.`;
}

function productPicture(product, { prefix = '', className = '', sizes = '100vw', loading = 'lazy', priority = false } = {}) {
  const basePath = product.image.replace(/\.png$/i, '');
  const srcset = product.responsiveImages.map((width) => `${prefix}${basePath}-${width}.webp ${width}w`).join(', ');
  const priorityAttribute = priority ? ' fetchpriority="high"' : '';
  return `<picture${className ? ` class="${className}"` : ''}><source type="image/webp" srcset="${srcset}" sizes="${sizes}"><img src="${prefix}${escapeHtml(product.image)}" alt="${escapeHtml(product.imageAlt)}" width="${product.imageWidth}" height="${product.imageHeight}" loading="${loading}" decoding="async"${priorityAttribute}></picture>`;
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
  const evidenceNote = product.evidenceNote || 'Ask NORIX for current product-specific regulatory, quality, and performance-validation documentation.';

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
    <nav id="primary-nav" class="nav-links" aria-label="Primary navigation"><a href="../../products/">Products</a><a href="../../about/">About</a><a href="../../dealers/">Dealers</a><a href="../../contact/" class="nav-contact">Contact <span>↗</span></a></nav>
  </header>
  <main id="productDetail" class="product-detail-main">
    <nav class="detail-breadcrumb" aria-label="Breadcrumb"><a href="../../products/">← Product collection</a><span aria-hidden="true">/</span><span>${escapeHtml(product.category)}</span><span aria-hidden="true">/</span><span class="breadcrumb-model" aria-current="page">${escapeHtml(product.model)}</span></nav>
    <section class="detail-overview" aria-labelledby="product-title">
      <div class="detail-gallery">${productPicture(product, { prefix: '../../', sizes: '(max-width: 800px) 100vw, 48vw', loading: 'eager', priority: true })}</div>
      <div class="detail-intro"><p class="eyebrow">${escapeHtml(product.category.toUpperCase())}</p><p class="detail-model">${escapeHtml(product.model)}</p><h1 id="product-title">${escapeHtml(product.name)}</h1><p class="detail-description">${escapeHtml(product.description)}</p><p class="detail-warranty"><span>Warranty</span><strong>${escapeHtml(product.warranty || 'Contact NORIX for details')}</strong></p><a class="detail-enquiry" href="../../index.html?product=${encodeURIComponent(product.id)}&amp;type=product#contact">Ask about ${escapeHtml(product.model)} ↗</a><a class="detail-secondary-link" href="../../dealers/">Dealer / distributor enquiries ↗</a></div>
    </section>
    <section class="quick-readout" aria-labelledby="at-a-glance"><p class="eyebrow">PRODUCT INFORMATION</p><h2 id="at-a-glance">At a glance</h2><p>${escapeHtml(product.description)}</p></section>
    <section class="detail-section feature-section" aria-labelledby="key-features"><p class="eyebrow">01 / KEY FEATURES</p><h2 id="key-features">Key features</h2><ul class="feature-list">${features}</ul></section>
    <section class="detail-section spec-section" aria-labelledby="specifications"><p class="eyebrow">02 / TECHNICAL SPECIFICATIONS</p><h2 id="specifications">Full specifications</h2><div class="spec-table-wrap"><table><caption class="visually-hidden">${escapeHtml(product.model)} technical specifications</caption><tbody>${specifications}</tbody></table></div></section>
    <section class="detail-section usage-section" aria-labelledby="intended-use"><p class="eyebrow">03 / APPLICATIONS</p><h2 id="intended-use">Intended use</h2><ul class="detail-list">${applications}</ul></section>
    <section class="detail-section package-section" aria-labelledby="included-accessories"><p class="eyebrow">04 / INCLUDED ACCESSORIES</p><h2 id="included-accessories">Included with the product</h2><ul class="detail-list">${accessories}</ul></section>
    <section class="detail-section evidence-section" aria-labelledby="product-documents"><p class="eyebrow">05 / DOCUMENTATION</p><h2 id="product-documents">Product documents and validation</h2><p class="evidence-note">${escapeHtml(evidenceNote)}</p><p class="evidence-note">No certification, clinical-performance percentage, or regulatory approval is claimed here without a verified document for this product.</p><a class="text-link" href="../../index.html?product=${encodeURIComponent(product.id)}&amp;type=documentation#contact">Request documentation for ${escapeHtml(product.model)} ↗</a></section>
    ${related.length ? `<section class="detail-section related-section" aria-labelledby="related-products"><p class="eyebrow">06 / EXPLORE THE RANGE</p><h2 id="related-products">Related products</h2><div class="related-links">${related.map((item) => `<a class="related-link" href="../${item.id}/"><span class="related-model">${escapeHtml(item.model)}</span><span class="related-name">${escapeHtml(item.name)}</span><span class="related-arrow" aria-hidden="true">↗</span></a>`).join('\n')}</div></section>` : ''}
  </main>
  <footer class="site-footer"><div class="footer-top"><a class="brand-logo-link footer-brand-link" href="../../index.html#home" aria-label="NORIX home"><img class="brand-logo" src="../../images/norix-logo.png" alt="NORIX" width="879" height="202"></a><p>Medical devices.<br>Clear product information.</p><a href="#productDetail" class="back-top">BACK TO TOP <span>↑</span></a></div><div class="footer-bottom"><span>© <span id="currentYear"></span> NORIX MEDICAL DEVICES</span><span>PRODUCTS / INFORMATION</span><a href="../../index.html#contact">CONTACT ↗</a></div></footer>
  <script src="../../script.js" defer></script>
</body>
</html>
`;
}

function renderStaticPage(page) {
  const url = `${baseUrl}/${page.path}/`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [organizationSchema(), brandSchema(), websiteSchema(), {
      '@type': page.type,
      '@id': `${url}#page`,
      url,
      name: page.title,
      description: page.description,
      inLanguage: 'en',
      isPartOf: { '@id': `${baseUrl}/#website` },
      breadcrumb: { '@id': `${url}#breadcrumb` }
    }, {
      '@type': 'BreadcrumbList',
      '@id': `${url}#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}/` },
        { '@type': 'ListItem', position: 2, name: page.title, item: url }
      ]
    }]
  };
  return `<!doctype html>
<html lang="en"><head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#eef4f7">
  <meta name="robots" content="index,follow,max-image-preview:large"><meta name="description" content="${escapeHtml(page.description)}"><title>${escapeHtml(page.title)}</title><link rel="canonical" href="${url}">
  <link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&amp;display=swap" rel="stylesheet"><link rel="stylesheet" href="../style.css"><link rel="icon" type="image/png" href="../images/norix-mark.png">
  <meta property="og:type" content="website"><meta property="og:locale" content="en_IN"><meta property="og:site_name" content="NORIX"><meta property="og:title" content="${escapeHtml(page.title)}"><meta property="og:description" content="${escapeHtml(page.description)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${baseUrl}/images/norix-social-card.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="NORIX digital medical devices and product information"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${escapeHtml(page.title)}"><meta name="twitter:description" content="${escapeHtml(page.description)}"><meta name="twitter:image" content="${baseUrl}/images/norix-social-card.jpg">
  <script type="application/ld+json">${safeJson(jsonLd)}</script>
</head><body class="editorial-page"><a class="skip-link" href="#pageMain">Skip to main content</a><header class="site-header"><a class="brand-logo-link" href="../index.html#home" aria-label="NORIX home"><img class="brand-logo" src="../images/norix-logo.png" alt="NORIX" width="879" height="202"></a><p class="header-note">MEDICAL DEVICES<br><span>PRODUCT INFORMATION</span></p><button class="menu-toggle" aria-expanded="false" aria-controls="primary-nav" aria-label="Open navigation"><span></span><span></span></button><nav id="primary-nav" class="nav-links" aria-label="Primary navigation"><a href="../products/">Products</a><a href="../about/">About</a><a href="../dealers/">Dealers</a><a href="../contact/" class="nav-contact">Contact <span>↗</span></a></nav></header><main id="pageMain" class="editorial-main"><nav class="detail-breadcrumb" aria-label="Breadcrumb"><a href="../index.html">NORIX home</a><span aria-hidden="true">/</span><span aria-current="page">${escapeHtml(page.title)}</span></nav>${page.content()}</main><footer class="site-footer"><div class="footer-top"><a class="brand-logo-link footer-brand-link" href="../index.html#home" aria-label="NORIX home"><img class="brand-logo" src="../images/norix-logo.png" alt="NORIX" width="879" height="202"></a><p>Medical devices.<br>Clear product information.</p><a href="#pageMain" class="back-top">BACK TO TOP <span>↑</span></a></div><div class="footer-bottom"><span>© <span id="currentYear"></span> NORIX MEDICAL DEVICES</span><a href="../privacy/">PRIVACY</a><a href="../contact/">CONTACT ↗</a></div></footer><script src="../script.js" defer></script></body></html>`;
}

for (const product of products) {
  const outputDirectory = path.join(root, 'products', product.id);
  await mkdir(outputDirectory, { recursive: true });
  await writeFile(path.join(outputDirectory, 'index.html'), renderProduct(product), 'utf8');
}

for (const page of staticPages) {
  const outputDirectory = path.join(root, page.path);
  await mkdir(outputDirectory, { recursive: true });
  await writeFile(path.join(outputDirectory, 'index.html'), renderStaticPage(page), 'utf8');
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

const sitemapUrls = [`${baseUrl}/`, ...staticPages.map((page) => `${baseUrl}/${page.path}/`), ...products.map(absoluteProductUrl)];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls.map((url) => `  <url><loc>${escapeHtml(url)}</loc></url>`).join('\n')}\n</urlset>\n`;
await writeFile(path.join(root, 'sitemap.xml'), sitemap, 'utf8');

const productLines = products.map((product) => `- [${product.name} ${product.model}](${absoluteProductUrl(product)}): ${product.description}`);
const llms = `# NORIX\n\n> Official NORIX website with product information for digital medical monitoring devices.\n\nNORIX is the brand of ${site.organizationName.replace(/\.$/, '')}. This site publishes model-specific product features, intended use, specifications, and included accessories.\n\n## Official website\n\n- [NORIX home](${baseUrl}/)\n- [Product collection](${baseUrl}/products/)\n- [About NORIX](${baseUrl}/about/)\n- [Dealer and distributor enquiries](${baseUrl}/dealers/)\n- [Contact NORIX](${baseUrl}/contact/)\n- [Privacy information](${baseUrl}/privacy/)\n\n## Product categories\n\nThe current catalogue includes digital upper-arm blood pressure monitors, a fingertip pulse oximeter, and a digital thermometer. Product information is published on the individual model pages below.\n\n${productLines.join('\n')}\n\n## Company contact\n\n- Organization: ${site.organizationName}\n- Email: ${site.contact.email}\n- Phone: ${site.contact.telephone}\n- Address: ${site.contact.address.streetAddress}, ${site.contact.address.addressLocality} ${site.contact.address.postalCode}, India\n\nProduct information is provided for reference. Monitoring devices do not replace professional diagnosis or treatment.\n`;
await writeFile(path.join(root, 'llms.txt'), llms, 'utf8');

console.log(`Generated ${products.length} product pages, ${staticPages.length} information pages, sitemap.xml, and llms.txt.`);
