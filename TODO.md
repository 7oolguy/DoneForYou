# DoneForYou: TODO

## Decisions
- [ ] Final name/domain: keep DoneForYou? Check domain availability (doneforyou.dev / .tools / …).
- [x] Hosting: GitHub Pages (https://7oolguy.github.io/DoneForYou/).
- [x] Git remote: GitHub `7oolguy/DoneForYou`. **Not Azure DevOps.**
- [ ] Donation platform: GitHub Sponsors vs Ko-fi vs Buy Me a Coffee.
- [x] Request channel: site form (`/request`) → Cloudflare Worker relay (`worker/`) → GitHub issue. Deploy steps in `worker/README.md`.
- [ ] Automatic "your tool is ready" email once there's a custom domain (today: `npm run notify` in `worker/`).

## Content
- [ ] List the next tools/projects to publish (AutoExt, DupDetect, …?) and add them to `src/data/tools.ts`. (WallUp and Copy Full Path are live.)
- [ ] Fill `src/config/site.ts` `donate` link (`github` and `request` done).
- [x] Write a short "About" (who builds this, why it's free).
- [x] Tool detail page per entry (`/tools/[slug]`): what it does, install/use, screenshots, source link.

## Trust
- [x] About page: GitHub avatar, role, stack, GitHub link, shipped tools, why it's free. (No LinkedIn/email on purpose.)
- [x] "How it works" (covered by the About page's Trust + Privacy sections): open source, no accounts/ads/tracking, downloads only from GitHub Releases or official stores, how tools are built (AI-assisted, human-reviewed and tested).
- [x] Privacy: About page `#privacy` (site) + each tool's "Data collected".
- [x] `SECURITY.md` + private vulnerability reporting on GitHub (About page `#security`).
- [x] Per tool: source link beside download, license, version, last updated, changelog.
- [x] Per tool: "What it touches": extension manifest permissions with reasons; files/APIs scripts read or write.
- [x] Per tool: data collected statement.
- [x] Downloads only via GitHub Releases / Chrome Web Store / PyPI / npm; SHA-256 checksums for binaries.
- [x] Per tool: build-from-source instructions.
- [ ] Later: GitHub stars / download counts as social proof.

## Site
- [ ] Tool filtering/search by kind and tag (once there are enough tools).
- [x] Favicon/logo (Pip, `public/favicon.svg`).
- [x] SEO: Open Graph image (`public/og.png`, source `scripts/og.html`), sitemap (`@astrojs/sitemap`), canonical URLs.
- [ ] Check light mode and mobile layout.
- [ ] Install `@astrojs/check` and add `astro check` to the build.

## Requests flow
- [x] Create `.github/ISSUE_TEMPLATE/tool-request.yml` (problem, current workaround, who else needs it).
- [ ] Decide how requests are triaged and shown (e.g. a public "requested / in progress / shipped" list).

## Paid priority requests
Off for now: removed from the site until there is a payment flow.
- [ ] Model: free requests (voted, built when there's time) + paid priority (quoted per request, built next). Result always public and free; optional "sponsored by" credit.
- [ ] Rules page: tool goes public under an open license; must be generic (no private data/internal systems); tool-sized only (not full software); refund if not delivered.
- [ ] Flow: request, quote, accept, then payment. Never charge before accepting.
- [ ] Payment platform: Polar.sh vs Ko-fi Commissions vs GitHub Sponsors one-time vs Stripe Payment Links. Fill `links.priority` in `src/config/site.ts`.
- [ ] Check taxes (declare income / MEI) with an accountant.
- [ ] Check employment contract for moonlighting/exclusivity clauses.

## Launch
- [x] Deploy workflow (GitHub Actions to Pages, `.github/workflows/deploy.yml`).
- [ ] Custom domain + HTTPS.
- [ ] Optional privacy-friendly analytics (Plausible/Umami/Cloudflare Web Analytics).
- [ ] Announce (LinkedIn, GitHub profile README, …).

## Mascot
- [x] Phase 5 rules: move out of the cursor's way; mobile (fewer actions, stay out of the thumb zone, smaller set of spots); "hide robot" switch in the footer (remembered per visitor).
- [ ] Untested triggers: point at buttons, deliver tool card, build section, highlight selection, scroll-back present, link sign (no external links yet).
- [ ] Tune on a real phone (mobile mode: top-right dock, calmer spots, no card breaking on touch).
- [x] DEV test panel: kept, dev-only (`devPanel()` in `mascot-skits.ts`, not in the production build).
- [ ] Performance pass: pause loops when the tab is hidden; check CPU on low-end phones.

- [x] Pip on every page, each page with its own unique interaction (e.g. /about: writing his diary; /request: reading the form over your shoulder and stamping it; /tools/*: demoing that tool).

### Ideas backlog
- [x] Request inbox: grabs the envelope on a submitted request, reads it, files it in a drawer from behind his back.
- [x] Donation thank-you: happy jig + draws a heart in the air with smoke when the support button is clicked.
- [x] Fixes himself: a bolt falls off him, arm droops, he screws it back.
- [x] Battery low: after a long session he dims and slows, plugs into a card to charge, perks up.
- [x] Pet spark: a little floating spark follows him; they play fetch.
- [x] Diary: on /about he writes in a logbook and closes it shyly when noticed.
- [x] Time of day: coffee in the morning, night-cap and goodnight wave late at night.
- [x] Seasonal outfits: Santa hat (Dec), pumpkin (Halloween), confetti (New Year), party hat (site anniversary).
- [ ] Weather umbrella (optional; needs a weather lookup, privacy-sensitive) — skipped for now.
- [x] Theme switch reaction: squints at the light / sunglasses.
- [x] Cursor tag: hold the cursor still near him and he tries to tag it.
- [x] Tickle: rapid clicks make him giggle; too many and he gets grumpy and flies off.
- [x] Secret trick: Konami code / typing "hi" -> backflip with fireworks.
- [ ] Remembers the visitor's name (opt-in only) — needs a design decision on how to ask.
- [x] Rocket ride across the top, smoke trail spelling "Free tools" (rare).
- [x] Construction day: cones + tape on a section, he works in a hard hat until it's clean.
- [x] Overscroll bumper at the top/bottom of the page.
- [x] Link preview sign for external links ("GitHub ↗").
- [x] Copy button helper on code blocks + thumbs-up.
- [x] Loading buddy: juggles while something loads.

