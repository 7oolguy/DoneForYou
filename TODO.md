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

## Site
- [ ] Tool filtering/search by kind and tag (once there are enough tools).
- [ ] Favicon/logo (replace the Astro default in `public/`).
- [ ] SEO: Open Graph image, `site` URL in `astro.config.mjs`, sitemap (`@astrojs/sitemap`).
- [ ] Check light mode and mobile layout.
- [ ] Install `@astrojs/check` and add `astro check` to the build.

## Requests flow
- [ ] Create `.github/ISSUE_TEMPLATE/tool-request.yml` (problem, current workaround, who else needs it).
- [ ] Decide how requests are triaged and shown (e.g. a public "requested / in progress / shipped" list).

## Launch
- [ ] Deploy workflow (GitHub Actions to Pages, or Cloudflare Pages build).
- [ ] Custom domain + HTTPS.
- [ ] Optional privacy-friendly analytics (Plausible/Umami/Cloudflare Web Analytics).
- [ ] Announce (LinkedIn, GitHub profile README, …).
