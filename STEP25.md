# Step 25 verification

The source branch is `step25-optimization`, based on `main` at `f678281`. The production site and publishing settings were left in place.

## Build and publishing

Run `node scripts/build-site.mjs` with Node 24. The build writes the public artifact to `dist`. To use a separate source fixture and fresh output folder, run `node scripts/build-site.mjs <source> <output>`.

The build reads the same JSON files Pages CMS edits. It generates English HTML that crawlers can read without JavaScript, including about, expertise, education, skills, experience, projects, and certifications. Title, description, canonical URL, social metadata and ProfilePage and Person JSON-LD are derived from the same public profile. The visitor's French preference is supplied by the existing bilingual runtime. There is one canonical URL and no separate French URL to advertise.

After deployment approval, configure GitHub Pages to use **GitHub Actions** as its publishing source. The new workflow builds on pushes to `main`, including Pages CMS commits, and only its deployment job can publish a Pages artifact. Branch publishing would continue to serve the source template and would skip the static SEO build. The local sync service can continue serving the branch files directly because browser hydration still reads the CMS JSON at its existing paths.

The sitemap lists the public homepage. The admin page is excluded from the sitemap and returns `noindex, nofollow`; robots.txt allows crawlers to see that directive. In Google Search Console, verify the HTTPS URL-prefix property and submit `sitemap.xml` after the new build is published. No verification tag or account access is required to build the site.

## Lighthouse 13.7.0

Single navigation runs on the same local Windows machine, Headless Chrome 158, pre-change export and optimized artifact on loopback. Mobile used the default mobile preset and desktop used the desktop preset. Scores and timings are lab measurements and can vary.

| Metric | Mobile before | Mobile after | Desktop before | Desktop after |
| --- | ---: | ---: | ---: | ---: |
| Performance | 53 | 97 | 90 | 100 |
| Accessibility | 100 | 100 | 100 | 100 |
| Best Practices | 96 | 100 | 96 | 100 |
| SEO | 82 | 100 | 82 | 100 |
| Largest Contentful Paint | 8.22 s | 1.48 s | 1.56 s | 0.41 s |
| Cumulative Layout Shift | 0.475 | 0.000 | 0.125 | 0.002 |
| Total Blocking Time | 153 ms | 188 ms | 0 ms | 0 ms |
| Network transfer | 2,687 kB | 144 kB | 2,687 kB | 897 kB |

The large project screenshot was converted from 1,162,434 bytes to 690,882 bytes with a decoded pixel-for-pixel match. Gallery images load lazily and the portrait can render from the initial HTML. Field Core Web Vitals, including INP, were unavailable for the unpublished revision. The mobile lab run also recorded higher first contentful paint and total blocking time despite the lower largest contentful paint and layout shift.

## Security and accessibility

- The tracked filenames and history patches of the fetched public branches were checked for private backups and recognizable credential, token and private-key patterns. No matches were found. The public CV, portrait and contact details remain intentionally public. Pattern matching cannot establish the absence of every possible secret.
- The public application has no repository write client. Administration links externally to Pages CMS on `main` and hands off to GitHub authentication. A signed-out browser can reach the sign-in flow but has no editing controls. CMS permissions and installations were left unchanged. No authenticated edit was run.
- CMS values become text nodes or escaped markup. HTTPS links reject embedded credentials and malformed URLs. Local media paths are restricted to public assets and supported extensions. The release build verifies media signatures and size limits, skips private-looking paths and copies an explicit set of public files. Browser image loading uses the native decoder.
- The public pages use a Content Security Policy meta tag. It restricts scripts, styles and images to same-origin and limits form submission and connections to what the site needs. The public GitHub Pages response already uses HTTPS and HSTS. Header-only directives such as `frame-ancestors` and CSP reporting require a hosting layer that can set response headers.
- Formspree retains its honeypot, field bounds and validation. No real message was submitted. The Formspree dashboard, server-side filtering settings and delivery were outside the available verification.
- Axe reported zero WCAG A/AA violations in the eight desktop/mobile, English/French and light/dark combinations tested. Keyboard skip navigation, visible focus, modal focus restoration, reduced motion, translated content, fullscreen galleries, the PDF and form validation were exercised in Chrome. A physical phone and a dedicated screen reader were unavailable.
- A simulated future CMS update refreshed the static title, metadata, visible sections, bilingual JSON and a newly added image. Escaping and private-asset exclusion were tested in a separate fixture.
