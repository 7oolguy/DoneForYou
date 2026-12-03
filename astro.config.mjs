// @ts-check
import { defineConfig } from 'astro/config';

import sitemap from '@astrojs/sitemap';

// Hosted on GitHub Pages as a project site: https://7oolguy.github.io/DoneForYou/
// `base` must match the repo name; internal links use href() from src/config/site.ts.
export default defineConfig({
  site: 'https://7oolguy.github.io',
  base: '/DoneForYou',
  integrations: [sitemap()],
  // Fetch internal pages on hover/focus so the click lands on a warm cache (pages are tiny).
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  // Design explorations: zero-specificity scoping so the direction sheets (src/styles/directions)
  // can override component styles without specificity hacks.
  scopedStyleStrategy: 'where',
});