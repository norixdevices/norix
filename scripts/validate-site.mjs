import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const htmlFiles = [];

async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules' || entry.name === '_src') continue;
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) await walk(fullPath);
    else if (entry.name.endsWith('.html')) htmlFiles.push(fullPath);
  }
}

function assert(condition, message) {
  if (!condition) errors.push(message);
}

await walk(root);
const siteConfig = JSON.parse(await readFile(path.join(root, 'site-config.json'), 'utf8'));
const isStaging = Boolean(siteConfig.stagingMode);
const productsContext = { window: {} };
vm.runInNewContext(await readFile(path.join(root, 'products-data.js'), 'utf8'), productsContext);
const products = productsContext.window.NORIX_PRODUCTS?.products ?? [];
const categories = productsContext.window.NORIX_PRODUCTS?.categories ?? [];

const sitemap = await readFile(path.join(root, 'sitemap.xml'), 'utf8');
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

const expectedUrls = [
  'https://norix.co.in/',
  'https://norix.co.in/about/',
  'https://norix.co.in/products/',
  ...categories.map((c) => `https://norix.co.in/products/${c.slug}/`),
  ...products.map((p) => `https://norix.co.in/products/${p.id}/`),
  'https://norix.co.in/solutions/',
  'https://norix.co.in/distributors/',
  'https://norix.co.in/resources/',
  'https://norix.co.in/contact/',
  'https://norix.co.in/privacy-policy/',
  'https://norix.co.in/terms/'
];

assert(sitemap.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'), 'sitemap.xml missing urlset root');
assert(JSON.stringify(sitemapUrls) === JSON.stringify(expectedUrls), `sitemap.xml URLs mismatch.\nExpected: ${expectedUrls.length}\nFound: ${sitemapUrls.length}`);
const robotsTxt = await readFile(path.join(root, 'robots.txt'), 'utf8');
if (isStaging) {
  assert(robotsTxt.includes('Disallow: /'), 'staging robots.txt must Disallow: /');
  assert((await readFile(path.join(root, '_headers'), 'utf8')).includes('X-Robots-Tag: noindex, nofollow'), 'staging _headers must set X-Robots-Tag: noindex, nofollow');
} else {
  assert(robotsTxt.includes('Sitemap: https://norix.co.in/sitemap.xml'), 'robots.txt missing Sitemap directive');
}

const llms = await readFile(path.join(root, 'llms.txt'), 'utf8');
for (const url of expectedUrls) assert(llms.includes(url), `llms.txt missing ${url}`);

const indexedTitles = [];
const indexedDescriptions = [];
const indexedCanonicals = [];

for (const file of htmlFiles) {
  const source = await readFile(file, 'utf8');
  const relativeFile = path.relative(root, file).replaceAll(path.sep, '/');
  if (relativeFile === 'product.html') continue; // Legacy client-side fallback preserved untouched
  if (isStaging) {
    assert(/<meta\s+name=["']robots["']\s+content=["']noindex,nofollow["']/i.test(source), `${relativeFile} must set noindex,nofollow in stagingMode`);
  } else if (/<meta\s+name=["']robots["']\s+content=["'][^"']*noindex/i.test(source)) {
    continue;
  }

  const titles = [...source.matchAll(/<title>([\s\S]*?)<\/title>/gi)];
  const descriptions = [...source.matchAll(/<meta\s+name=["']description["'][^>]*>/gi)];
  const canonicals = [...source.matchAll(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["'][^>]*>/gi)];
  const headings = [...source.matchAll(/<h1\b/gi)];

  assert(titles.length === 1 && titles[0][1].trim().length > 0, `${relativeFile} must have one non-empty <title>`);
  assert(descriptions.length === 1, `${relativeFile} must have one meta description`);
  assert(canonicals.length === 1, `${relativeFile} must have one canonical`);
  assert(headings.length === 1, `${relativeFile} must have exactly one <h1>`);
  assert(!/fonts\.googleapis\.com/i.test(source), `${relativeFile} still references external Google Fonts`);
  assert(!/Gala Hub Anux/i.test(source), `${relativeFile} leaks unconfirmed street address before user confirmation`);
  if (relativeFile === 'products/bnx-1101/index.html') {
    assert(!/\b8\s*(?:cm|in|inch)/i.test(source), 'products/bnx-1101/index.html still contains unresolved 8 cm / 8 in screen size');
  }

  if (titles[0]) {
    const title = titles[0][1].replace(/&amp;/g, '&').trim();
    indexedTitles.push(title);
    const minLen = relativeFile === 'index.html' ? 45 : 28;
    assert(title.length >= minLen && title.length <= 65, `${relativeFile} title length ${title.length} outside ${minLen}–65: "${title}"`);
  }
  if (descriptions[0]) {
    const desc = descriptions[0][0].match(/content=["']([^"']+)["']/i)?.[1]?.replace(/&amp;/g, '&') ?? '';
    indexedDescriptions.push(desc);
    assert(desc.length >= 110 && desc.length <= 165, `${relativeFile} meta description length ${desc.length} outside 110–165`);
  }
  if (canonicals[0]) {
    indexedCanonicals.push(canonicals[0][1]);
    const ogUrl = source.match(/<meta\s+property=["']og:url["']\s+content=["']([^"']+)["']/i)?.[1];
    assert(ogUrl === canonicals[0][1], `${relativeFile} og:url does not match canonical`);
  }

  const metaKeys = [...source.matchAll(/<meta\s+(?:name|property)=["']([^"']+)["']/gi)].map((m) => m[1].toLowerCase());
  assert(new Set(metaKeys).size === metaKeys.length, `${relativeFile} has duplicate meta tags`);

  const tags = [...source.matchAll(/<(?:a|link|script|img|source)\b[^>]*>/gi)].map((m) => m[0]);
  for (const tag of tags) {
    if (/^<img\b/i.test(tag)) assert(/\balt=["'][^"']*["']/i.test(tag), `${relativeFile} has <img> without alt`);
    const match = tag.match(/\b(?:href|src|srcset)=["']([^"']+)["']/i);
    if (!match) continue;
    const value = match[1];
    if (/^(?:https?:|mailto:|tel:|data:|javascript:)/i.test(value)) continue;
    const [rawPath, hash] = value.split('#');
    const cleanPath = rawPath.split('?')[0];
    let targetPath;
    if (!cleanPath) targetPath = file;
    else if (cleanPath.startsWith('/')) targetPath = path.join(root, cleanPath.slice(1));
    else targetPath = path.resolve(path.dirname(file), cleanPath);

    let target = targetPath;
    let targetExists = false;
    try {
      const info = await stat(target);
      if (info.isFile()) targetExists = true;
      else if (info.isDirectory()) {
        target = path.join(target, 'index.html');
        targetExists = (await stat(target)).isFile();
      }
    } catch {
      targetExists = false;
    }
    assert(targetExists, `${relativeFile} has broken local link/asset: ${value}`);
    if (targetExists && hash) {
      const targetContent = await readFile(target, 'utf8');
      assert(new RegExp(`\\bid=["']${hash.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`).test(targetContent), `${relativeFile} links to missing #${hash} in ${path.relative(root, target)}`);
    }
  }

  for (const block of source.matchAll(/<script\s+type=["']application\/ld\+json["']>([\s\S]*?)<\/script>/gi)) {
    try { JSON.parse(block[1]); }
    catch { errors.push(`${relativeFile} has invalid JSON-LD`); }
  }
}

assert(new Set(indexedCanonicals).size === indexedCanonicals.length, 'Duplicate canonical URLs found');
assert(new Set(indexedTitles).size === indexedTitles.length, 'Duplicate page titles found');
assert(new Set(indexedDescriptions).size === indexedDescriptions.length, 'Duplicate meta descriptions found');
assert(indexedCanonicals.length === expectedUrls.length, `Expected ${expectedUrls.length} indexable pages, found ${indexedCanonicals.length}`);
assert((await stat(path.join(root, 'downloads/NORIX-Product-Catalogue.pdf'))).isFile(), 'Downloadable PDF catalogue is missing');

if (errors.length) {
  console.error('VALIDATION FAILED:\n' + errors.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}
console.log(`PASSED: ${indexedCanonicals.length} indexable pages, 0 broken links/assets, valid JSON-LD, self-hosted fonts, clean SEO.`);
