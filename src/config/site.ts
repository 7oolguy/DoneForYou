/**
 * Site-wide settings. Every external link lives here so pages never hardcode URLs.
 * TODO: replace the placeholder URLs once the GitHub user, donation platform and
 * request channel are decided. Empty strings hide the matching buttons.
 */
export const site = {
  name: 'DoneForYou',
  tagline: 'Spare your tokens.',
  description:
    'Small, free tools that each do one job well. Already built, so you don’t have to prompt your AI for them.',
  links: {
    github: '', // e.g. https://github.com/<user>
    donate: '', // e.g. GitHub Sponsors / Ko-fi / Buy Me a Coffee
    request: '', // e.g. https://github.com/<user>/<repo>/issues/new?template=tool-request.yml
    priority: '', // paid priority request: Polar.sh / Ko-fi Commissions / Stripe Payment Link
  },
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
