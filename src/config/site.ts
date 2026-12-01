/**
 * Site-wide settings. Every external link lives here so pages never hardcode URLs.
 * TODO: fill the donation link and swap the request demo for a real channel once decided. Empty strings hide the matching buttons.
 */
/**
 * Internal link with the deploy base path prepended. On GitHub Pages the site lives under
 * /DoneForYou/, so a bare "/about" would 404; every internal href goes through this.
 */
const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export const href = (path: string) => base + path;

export const site = {
  name: 'DoneForYou',
  tagline: 'Spare your tokens.',
  description:
    'Small, free tools that each do one job well. Already built, so you don’t have to prompt your AI for them.',
  links: {
    github: 'https://github.com/7oolguy/DoneForYou',
    donate: '', // e.g. GitHub Sponsors / Ko-fi / Buy Me a Coffee
    request: href('/request'), // demo form; later e.g. a GitHub issue template
    priority: href('/request?tier=priority'), // demo form; later Polar.sh / Ko-fi / Stripe
  },
  /** The robot mascot. */
  mascot: { name: 'Pip' },
  /** Demo mode: downloads and requests are mocked (nothing is sent or downloaded). */
  demo: true,
  /** The person behind the site, shown on /about. TODO: full name, photo, links. */
  author: {
    name: 'Yan',
    role: 'Systems Programmer',
    photo: '', // e.g. /me.jpg in public/; empty shows a monogram
    location: '',
    linkedin: '',
    email: '',
  },
} as const;
