import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const htmlFiles = [];

async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue;
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) await walk(fullPath);
    else if (entry.name.endsWith('.html')) htmlFiles.push(fullPath);
  }
}

function assert(condition, message) {
  if (!condition) errors.push(message);
}

await walk(root);
const productsContext = { window: {} };
vm.runInNewContext(await readFile(path.join(root, 'products-data.js'), 'utf8'), productsContext);
const products = productsContext.window.NORIX_PRODUCTS?.products ?? [];
const sitemap = await readFile(path.join(root, 'sitemap.xml'), 'utf8');
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
const expectedUrls = [
  'https://norix.co.in/',
  ...['products', 'about', 'dealers', 'contact', 'privacy'].map((page) => `https://norix.co.in/${page}/`),
  ...products.map((product) => `https://norix.co.in/products/${product.id}/`)
];
const indexedTitles = [];
const indexedDescriptions = [];

assert(sitemap.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'), 'sitemap.xml has no valid urlset root');
assert(JSON.stringify(sitemapUrls) === JSON.stringify(expectedUrls), 'sitemap.xml URLs do not match the homepage and current product catalogue');
assert((await readFile(path.join(root, 'robots.txt'), 'utf8')).includes('Sitemap: https://norix.co.in/sitemap.xml'), 'robots.txt does not reference sitemap.xml');
const llms = await readFile(path.join(root, 'llms.txt'), 'utf8');

for (const url of expectedUrls) assert(llms.includes(url), `llms.txt is missing ${url}`);

const indexedCanonicals = [];
for (const file of htmlFiles) {
  const source = await readFile(file, 'utf8');
  const relativeFile = path.relative(root, file).replaceAll(path.sep, '/');
  const noindex = /<meta\s+name=["']robots["']\s+content=["'][^"']*noindex/i.test(source);
  if (noindex) continue;

  const titles = [...source.matchAll(/<title>([\s\S]*?)<\/title>/gi)];
  const descriptions = [...source.matchAll(/<meta\s+name=["']description["'][^>]*>/gi)];
  const canonicals = [...source.matchAll(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["'][^>]*>/gi)];
  const headings = [...source.matchAll(/<h1\b/gi)];
  assert(titles.length === 1 && titles[0][1].trim().length > 0, `${relativeFile} must have one non-empty title`);
  assert(descriptions.length === 1, `${relativeFile} must have one meta description`);
  assert(canonicals.length === 1, `${relativeFile} must have one canonical`);
  assert(headings.length === 1, `${relativeFile} must have exactly one H1`);
  if (titles[0]) {
    const title = titles[0][1].replace(/&amp;/g, '&').trim();
    indexedTitles.push(title);
    const minTitleLength = relativeFile === 'index.html' ? 50 : 30;
    const maxTitleLength = relativeFile === 'index.html' ? 60 : 65;
    assert(title.length >= minTitleLength && title.length <= maxTitleLength, `${relativeFile} title is ${title.length} characters; expected ${minTitleLength}–${maxTitleLength}`);
  }
  if (descriptions[0]) {
    const description = descriptions[0][0].match(/content=["']([^"']+)["']/i)?.[1]?.replace(/&amp;/g, '&') ?? '';
    indexedDescriptions.push(description);
    assert(description.length >= 120 && description.length <= 160, `${relativeFile} meta description is ${description.length} characters; expected about 120–160`);
  }
  if (canonicals[0]) {
    indexedCanonicals.push(canonicals[0][1]);
    const ogUrl = source.match(/<meta\s+property=["']og:url["']\s+content=["']([^"']+)["']/i)?.[1];
    assert(ogUrl === canonicals[0][1], `${relativeFile} Open Graph URL does not match its canonical`);
  }

  const metaKeys = [...source.matchAll(/<meta\s+(?:name|property)=["']([^"']+)["']/gi)].map((match) => match[1].toLowerCase());
  assert(new Set(metaKeys).size === metaKeys.length, `${relativeFile} contains duplicate meta name/property entries`);

  const tags = [...source.matchAll(/<(?:a|link|script|img)\b[^>]*>/gi)].map((match) => match[0]);
  for (const tag of tags) {
    if (/^<img\b/i.test(tag)) assert(/\balt=["'][^"']*["']/i.test(tag), `${relativeFile} contains an img without alt text`);
    const match = tag.match(/\b(?:href|src)=["']([^"']+)["']/i);
    if (!match) continue;
    const value = match[1];
    if (/^(?:https?:|mailto:|tel:|data:|javascript:)/i.test(value)) continue;
    const [pathname, hash] = value.split('#');
    const targetPath = pathname ? path.resolve(path.dirname(file), pathname.split('?')[0]) : file;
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
      if (!path.extname(targetPath)) {
        const indexPath = path.join(targetPath, 'index.html');
        try { targetExists = (await stat(indexPath)).isFile(); target = indexPath; }
        catch { targetExists = false; }
      }
    }
    assert(targetExists, `${relativeFile} has a broken local link or asset: ${value}`);
    if (targetExists && hash) {
      const targetContent = await readFile(target, 'utf8');
      assert(new RegExp(`\\bid=["']${hash.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&')}["']`).test(targetContent), `${relativeFile} links to missing #${hash} in ${path.relative(root, target)}`);
    }
  }

  const jsonLdBlocks = [...source.matchAll(/<script\s+type=["']application\/ld\+json["']>([\s\S]*?)<\/script>/gi)];
  for (const block of jsonLdBlocks) {
    try { JSON.parse(block[1]); }
    catch { errors.push(`${relativeFile} has invalid JSON-LD`); }
  }
}

assert(new Set(indexedCanonicals).size === indexedCanonicals.length, 'indexable pages have duplicate canonical URLs');
assert(new Set(indexedTitles).size === indexedTitles.length, 'indexable pages have duplicate title tags');
assert(new Set(indexedDescriptions).size === indexedDescriptions.length, 'indexable pages have duplicate meta descriptions');
assert(indexedCanonicals.length === expectedUrls.length, `expected ${expectedUrls.length} indexable pages, found ${indexedCanonicals.length}`);
assert((await stat(path.join(root, 'images/norix-social-card.jpg'))).isFile(), 'Open Graph social card is missing');

if (errors.length) {
  console.error(`SEO validation failed (${errors.length} issues):\n- ${errors.join('\n- ')}`);
  process.exitCode = 1;
} else {
  console.log(`SEO validation passed: ${indexedCanonicals.length} indexable pages, unique canonicals, sitemap/llms coverage, JSON-LD syntax, local links, and image alt attributes.`);
}
