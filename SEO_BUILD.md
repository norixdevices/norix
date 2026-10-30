# SEO asset generation

NORIX is a static site served from the repository root. Readable CSS and JavaScript source files live in `_src/`. The build writes minified production files to the public root URLs referenced by the HTML.

After adding, removing, or changing a public product, run:

```powershell
npm run build
```

The build reads `_src/products-data.js` and regenerates the crawlable product pages under `products/`, `sitemap.xml`, and `llms.txt`, then minifies the CSS and JavaScript with esbuild. Commit those generated files together with their source changes; GitHub Pages serves the checked-in output and does not run a build step itself.

When product imagery changes, regenerate the homepage and product social cards with `powershell -ExecutionPolicy Bypass -File scripts/create-social-cards.ps1`.

The canonical host is `https://norix.co.in/`. Redirecting HTTP and `www` requests requires a Cloudflare redirect rule or an update to the existing Worker. The repo does not contain that Worker source, so no live redirect configuration is changed here.

Official social profile URLs can be added in `site-config.json` when verified. Empty entries are intentionally omitted from structured data.
