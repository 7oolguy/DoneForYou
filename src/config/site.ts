/**
 * Site-wide settings. Every external link lives here so pages never hardcode URLs.
 * TODO: fill the donation link once decided. Empty strings hide the matching buttons.
 * Paid priority requests were removed until there is a payment flow (see TODO.md).
 */
/**
 * Internal link with the deploy base path prepended. On GitHub Pages the site lives under
 * /DoneForYou/, so a bare "/about" would 404; every internal href goes through this.
 */
const base = import.meta.env.BASE_URL.replace(/\/$/, '');
// Pages build to <page>/index.html, and GitHub Pages answers "/about" with a 301 to "/about/".
// Page paths (last segment has no file extension) get the slash here, so links and their
// hover prefetch hit the final URL directly. Assets ("/og.png") and "/", "/#tools" are left as is.
export const href = (path: string) =>
  base + path.replace(/^([^?#]*[^/?#])(?=[?#]|$)/, (p) => (/\.[a-z0-9]+$/i.test(p) ? p : p + '/'));

/** Seasonal themes available under src/seasons/ (registered in components/Season.astro). */
export type Season = { name: 'christmas'; from: string; until: string };

export const site = {
  name: 'DoneForYou',
  tagline: 'Spare your tokens.',
  description:
    'Small, free tools that each do one job well. I already built them, so you don’t spend your time, money or tokens on them.',
  links: {
    github: 'https://github.com/7oolguy/DoneForYou',
    donate: '', // e.g. GitHub Sponsors / Ko-fi / Buy Me a Coffee
    // The site's own form (/request): no GitHub account needed; ?tool=<name> pre-fills "related".
    request: href('/request'),
    // GitHub issue form (.github/ISSUE_TEMPLATE/tool-request.yml), for people who have an account.
    // Fields can be pre-filled by id, e.g. &related=WallUp.
    requestGithub: 'https://github.com/7oolguy/DoneForYou/issues/new?template=tool-request.yml',
  },
  /**
   * Request relay (worker/): turns the /request form into a GitHub issue. Dev uses the local
   * `wrangler dev` and Cloudflare's always-pass Turnstile test key. Empty in production until the
   * Worker is deployed: the form then sends people to requestGithub instead.
   */
  requests: {
    api: import.meta.env.DEV ? 'http://localhost:8787/request' : '',
    turnstileSiteKey: import.meta.env.DEV ? '1x00000000000000000000AA' : '',
  },
  /** The robot mascot. */
  mascot: { name: 'Pip' },
  /**
   * Seasonal theme: a removable layer on top of the board style (src/seasons/<name>/).
   * Active only between `from` and `until` (MM-DD, may wrap the new year), checked in the
   * visitor's browser, so it switches on and off without a rebuild. `null` turns it off.
   * Preview any time with ?season=christmas, or ?season=off to hide it (kept for the tab session).
   */
  season: { name: 'christmas', from: '12-01', until: '01-06' } as Season | null,
  /** The person behind the site, shown on /about. TODO: full name, photo, links. */
  author: {
    name: 'Yan',
    role: 'Systems Programmer',
    photo: '/avatar.jpg', // path under public/ (without the base); empty shows a monogram. Copy of the GitHub avatar.
    github: 'https://github.com/7oolguy',
    location: '',
    linkedin: '',
    email: '',
  },
} as const;
