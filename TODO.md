# DoneForYou: TODO

## Decisions
- [ ] Final name/domain: keep DoneForYou? Check domain availability (doneforyou.dev / .tools / …).
- [ ] Hosting: GitHub Pages vs Cloudflare Pages (both free).
- [ ] Git remote: GitHub account/repo for the site. **Not Azure DevOps.**
- [ ] Donation platform: GitHub Sponsors vs Ko-fi vs Buy Me a Coffee.
- [ ] Request channel: GitHub Issues with a form template vs an external form.

## Content
- [ ] List the tools/projects to publish first (AutoExt, DupDetect, …?) and add them to `src/data/tools.ts`.
- [ ] Fill `src/config/site.ts` links: `github`, `donate`, `request`.
- [ ] Write a short "About" (who builds this, why it's free).
- [ ] Tool detail page per entry (`/tools/[slug]`): what it does, install/use, screenshots, source link.

## Trust
- [ ] About page: real name, photo, role, stack, GitHub/LinkedIn, why it's free. (Started: fill bio, photo, links.)
- [ ] "How it works" page: open source, no accounts/ads/tracking, downloads only from GitHub Releases or official stores, how tools are built (AI-assisted, human-reviewed and tested).
- [ ] Privacy page: what the site and each tool collect (ideally nothing).
- [ ] `SECURITY.md` + contact for reporting vulnerabilities.
- [ ] Per tool: source link beside download, license, version, last updated, changelog.
- [ ] Per tool: "What it touches": extension manifest permissions with reasons; files/APIs scripts read or write.
- [ ] Per tool: data collected statement.
- [ ] Downloads only via GitHub Releases / Chrome Web Store / PyPI / npm; SHA-256 checksums for binaries.
- [ ] Per tool: build-from-source instructions.
- [ ] Later: GitHub stars / download counts as social proof.

## Site
- [ ] Tool filtering/search by kind and tag (once there are enough tools).
- [ ] Favicon/logo (replace the Astro default in `public/`).
- [ ] SEO: Open Graph image, `site` URL in `astro.config.mjs`, sitemap (`@astrojs/sitemap`).
- [ ] Check light mode and mobile layout.
- [ ] Install `@astrojs/check` and add `astro check` to the build.

## Requests flow
- [ ] Create `.github/ISSUE_TEMPLATE/tool-request.yml` (problem, current workaround, who else needs it).
- [ ] Decide how requests are triaged and shown (e.g. a public "requested / in progress / shipped" list).

## Paid priority requests
- [ ] Model: free requests (voted, built when there's time) + paid priority (quoted per request, built next). Result always public and free; optional "sponsored by" credit.
- [ ] Rules page: tool goes public under an open license; must be generic (no private data/internal systems); tool-sized only (not full software); refund if not delivered.
- [ ] Flow: request, quote, accept, then payment. Never charge before accepting.
- [ ] Payment platform: Polar.sh vs Ko-fi Commissions vs GitHub Sponsors one-time vs Stripe Payment Links. Fill `links.priority` in `src/config/site.ts`.
- [ ] Check taxes (declare income / MEI) with an accountant.
- [ ] Check employment contract for moonlighting/exclusivity clauses.

## Launch
- [ ] Deploy workflow (GitHub Actions to Pages, or Cloudflare Pages build).
- [ ] Custom domain + HTTPS.
- [ ] Optional privacy-friendly analytics (Plausible/Umami/Cloudflare Web Analytics).
- [ ] Announce (LinkedIn, GitHub profile README, …).

## Mascot
- [ ] Phase 5 rules: move out of the cursor's way; mobile (fewer actions, stay out of the thumb zone, smaller set of spots); "hide robot" switch in the footer (remembered per visitor).
- [ ] Untested triggers: point at buttons, deliver tool card, build section, highlight selection, nap, scroll-back present.
- [ ] Remove the DEV test panel (`devPanel()` in `mascot-skits.ts` + job buttons in `mascot-jobs.ts`) once animations are signed off.
- [ ] Performance pass: pause loops when the tab is hidden; check CPU on low-end phones.

- [ ] Pip on every page, each page with its own unique interaction (e.g. /about: writing his diary; /request: reading the form over your shoulder and stamping it; /tools/*: demoing that tool).

### Ideas backlog
- [ ] Request inbox: grabs the envelope on a submitted request, reads it, files it in a drawer from behind his back.
- [ ] Donation thank-you: happy jig + draws a heart in the air with smoke when the support button is clicked.
- [ ] Fixes himself: a bolt falls off him, arm droops, he screws it back.
- [ ] Battery low: after a long session he dims and slows, plugs into a card to charge, perks up.
- [ ] Pet spark: a little floating spark follows him; they play fetch.
- [ ] Diary: on /about he writes in a logbook and closes it shyly when noticed.
- [ ] Time of day: coffee in the morning, night-cap and goodnight wave late at night.
- [ ] Seasonal outfits: Santa hat (Dec), pumpkin (Halloween), confetti (New Year), party hat (site anniversary).
- [ ] Weather umbrella (optional; needs a weather lookup, privacy-sensitive).
- [ ] Theme switch reaction: squints at the light / sunglasses.
- [ ] Cursor tag: hold the cursor still near him and he tries to tag it.
- [ ] Tickle: rapid clicks make him giggle; too many and he gets grumpy and flies off.
- [ ] Secret trick: Konami code / typing "hi" -> backflip with fireworks.
- [ ] Remembers the visitor's name (opt-in only).
- [ ] Rocket ride across the top, smoke trail spelling "Free tools" (rare).
- [ ] Construction day: cones + tape on a section, he works in a hard hat until it's clean.
- [ ] Overscroll bumper at the top/bottom of the page.
- [ ] Link preview sign for external links ("GitHub ↗").
- [ ] Copy button helper on code blocks + thumbs-up.
- [ ] Loading buddy: juggles while something loads.

