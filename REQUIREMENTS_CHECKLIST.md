# NORIX website key changes checklist

This checklist tracks the 16 requests in the supplied `Key Changes` worksheet. “Local complete” describes source changes in this checkout; it does not mean the production site or Cloudflare Worker has been updated.

## Priority 1 — Product correctness and trust

- [x] **1. BNX-1101 display size:** withheld as pending confirmation. The supplied manual says “8 in (approx.)”, which conflicts with the apparent device dimensions and is not corroborated by the package. The product page exposes the discrepancy instead of presenting the value as confirmed.
- [x] **2. PNX-1301 SpO₂ resolution:** retains “±1%” because both supplied product documents state that. The worksheet proposes “1%”; this discrepancy needs written manufacturer confirmation before changing the public value.
- [x] **3. Pulse oximeter disclaimer:** added that the device is not a substitute for professional medical diagnosis or advice. Existing non-continuous-monitoring and MRI/CT precautions remain.
- [ ] **4. CDSCO / ISO 13485 / BP validation claims:** no certification, approval, or validation claims added without product-specific evidence. Obtain current manufacturer ISO 13485 certificate, applicable CDSCO licence/registration records, and the exact-model BP validation report before publication.
- [x] **5. BNX-1151 AFib and battery claims:** AFib detection and rechargeable supply are listed as documented; accuracy/clinical validation and runtime are explicitly identified as unavailable in the supplied documents.
- [x] **6. TNX-1201 cleaning and age guidance:** product instructions now state damp-cloth cleaning, no immersion, and adult supervision for children. No unsupported age threshold is invented.

## Priority 2 — Enquiries and shopping support

- [x] **7. Dealer enquiries:** added a dealer/distributor information page, calls to action, and enquiry type.
- [ ] **8. Working enquiry form / WhatsApp:** the frontend submits to `/api/contact`; a server-side Worker handler now validates requests, sends to the fixed director address, sets visitor Reply-To, handles idempotency, and has basic per-IP rate limiting. Deployment and runtime SMTP secret configuration are still pending. WhatsApp is hidden until NORIX supplies its business number.
- [x] **9. Ask about this model:** each product page links to the homepage form with the model and enquiry type prefilled.
- [x] **10. BP comparison:** added a responsive comparison of BNX-1101 and BNX-1151 using supplied specifications; the unconfirmed BNX-1101 display size is called out.

## Priority 3 — Search and sharing

- [x] **11. Static product pages:** four generated, pre-rendered model routes with per-page titles, descriptions, canonicals, and social metadata.
- [x] **12. Open Graph and Product schema:** product pages have Open Graph/Twitter metadata and Product JSON-LD; organization, brand, website, and breadcrumb data are included.

## Priority 4 — Usability and performance

- [x] **13. Small-text contrast:** redesigned the palette and raised supporting text sizes and contrast. Responsive checks cover 320–1440 px.
- [x] **14. Image optimization / responsive sizes:** generated 8 WebP variants across four product images, added responsive `srcset` picture sources with original PNG fallbacks, and build-time optimization. The native-size WebP outputs total about 64 KB versus about 679 KB for the four original PNGs (about 91% smaller).
- [x] **15. CSS, fonts, headings, links:** introduced a single Manrope font request on generated pages, consolidated visual overrides, preserved one H1 per page, and added clean page routes. Existing source assets are still minified during build.
- [x] **16. Privacy note and policy:** added a privacy page and contact-form note asking visitors not to submit patient or sensitive health data. The page accurately says the endpoint is pending deployment.

## Deployment and evidence blockers

- Production deployment is not performed from this local source checkout.
- Cloudflare’s latest build log shows `npx wrangler deploy`, a repository root output directory, and a static-assets Worker. `wrangler.jsonc` now preserves that root asset directory and runs Worker code first only for `/api/*`.
- Before deployment, configure Worker **Secrets** named `SMTP_USERNAME` and `SMTP_PASSWORD` in Cloudflare Worker settings. `SMTP_USERNAME` must be the GoDaddy-authenticated mailbox allowed to send; `SMTP_PASSWORD` is its password. Set them as Worker runtime secrets, not build variables, and never paste or commit their values.
- The recipient is fixed in server code to `DIRECTOR@NORIX.CO.IN`; visitor email is validated and used only as Reply-To. GoDaddy’s documented SMTP host and SSL port are `smtpout.secureserver.net:465`.
- Actual delivery to the live mailbox remains unverified until those secrets exist and a deployed request succeeds. The in-memory rate and idempotency maps are best-effort per Worker isolate; a durable shared limiter would need a configured Cloudflare storage/rate-limit binding.
- Existing provider identified by NORIX: GoDaddy SMTP. Official GoDaddy settings list `smtpout.secureserver.net` and SSL port `465`; the Worker integration must be checked against the actual mailbox/account and its credential format.
- No DNS/email DNS changes are part of these local source edits.
