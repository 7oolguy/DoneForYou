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
export const href = (path: string) => base + path;

export const site = {
  name: 'DoneForYou',
  tagline: 'Spare your tokens.',
  description:
    'Small, free tools that each do one job well. Already built, so you don’t have to prompt your AI for them.',
  links: {
    github: 'https://github.com/7oolguy/DoneForYou',
    donate: '', // e.g. GitHub Sponsors / Ko-fi / Buy Me a Coffee
    // GitHub issue form (.github/ISSUE_TEMPLATE/tool-request.yml). Fields can be pre-filled by id, e.g. &related=WallUp.
    request: 'https://github.com/7oolguy/DoneForYou/issues/new?template=tool-request.yml',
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
