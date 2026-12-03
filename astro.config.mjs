// @ts-check
import { defineConfig } from 'astro/config';

import sitemap from '@astrojs/sitemap';

// Hosted on GitHub Pages as a project site: https://7oolguy.github.io/DoneForYou/
// `base` must match the repo name; internal links use href() from src/config/site.ts.
export default defineConfig({
  site: 'https://7oolguy.github.io',
  base: '/DoneForYou',
  // English at the root, Portuguese under /pt-br/ (copy per view; helpers in src/i18n).
  i18n: { locales: ['en', 'pt-br'], defaultLocale: 'en', routing: { prefixDefaultLocale: false } },
  // hreflang alternates between the two versions of each page.
  integrations: [sitemap({ i18n: { defaultLocale: 'en', locales: { en: 'en', 'pt-br': 'pt-BR' } } })],
  // Fetch internal pages on hover/focus so the click lands on a warm cache (pages are tiny).
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  // Design explorations: zero-specificity scoping so the direction sheets (src/styles/directions)
  // can override component styles without specificity hacks.
  scopedStyleStrategy: 'where',
});