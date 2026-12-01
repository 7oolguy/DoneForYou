/**
 * Site-wide settings. Every external link lives here so pages never hardcode URLs.
 * TODO: replace the placeholder URLs once the GitHub user, donation platform and
 * request channel are decided. Empty strings hide the matching buttons.
 */
export const site = {
  name: 'DoneForYou',
  tagline: 'Spare your tokens.',
  description:
    'Free, ready-to-use tools and open-source projects. Already built, so you don’t have to prompt your AI for them.',
  links: {
    github: '', // e.g. https://github.com/<user>
    donate: '', // e.g. GitHub Sponsors / Ko-fi / Buy Me a Coffee
    request: '', // e.g. https://github.com/<user>/<repo>/issues/new?template=tool-request.yml
  },
} as const;
