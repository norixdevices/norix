# Cloudflare actions requiring dashboard access

No DNS record has been changed by this project.

## Canonical host redirect

The live checks on 30 October 2026 returned `200` for `http://norix.co.in/` without a redirect and `522` for both `https://www.norix.co.in/` and `http://www.norix.co.in/`. Configure an edge redirect before the existing site Worker reaches the origin:

- In Cloudflare, open **Rules → Redirect Rules** and create a single dynamic redirect rule.
- Match: `(http.host eq "www.norix.co.in") or (http.request.scheme eq "http")`.
- Target expression: `concat("https://norix.co.in", http.request.uri.path, if(http.request.uri.query ne "", concat("?", http.request.uri.query), ""))`.
- Status: **301**; preserve the path and query string.
- Confirm the rule runs before the `norix` Worker. If the Worker receives the request first, add the same host/scheme check at the start of that Worker instead.
- Verify all three non-canonical variants with `curl.exe -I -L` and confirm each ends at `https://norix.co.in/` in one redirect.

This avoids changing DNS and handles HTTP and `www` in one hop. The repository does not include the deployed Worker source or Cloudflare credentials, so this dashboard action remains pending.

## robots.txt serving

The live `https://norix.co.in/robots.txt` currently returns Cloudflare content-signal comments rather than the repository's crawl policy, and it contains no `Sitemap:` directive. After deploying the repo file, verify Cloudflare no longer shadows it; if Cloudflare's managed robots response remains active, add the allow and sitemap directives in that configuration or disable the managed response.

## DMARC and sender authentication

The supplied DNS screenshot shows two TXT records at `_dmarc.norix.co.in`, one with `p=reject` and another with `p=quarantine`. DMARC should have one policy record at that name. Review the complete record values and current mail senders, then consolidate the intended tags into one record; do not choose a policy or discard reporting/alignment tags based on the truncated screenshot alone.

Keep the existing SPF record `v=spf1 include:secureserver.net -all` while GoDaddy is the only authorized sender. If the contact Worker sends through another provider, authorize it only after confirming that provider and its exact SPF/DKIM records. Check the GoDaddy mailbox DKIM configuration before removing or replacing any mail DNS records.

## Analytics

No Cloudflare Web Analytics snippet is present in the checked-in HTML. Verify whether the existing Worker injects Cloudflare analytics before adding any tracking code; do not add a duplicate integration.
