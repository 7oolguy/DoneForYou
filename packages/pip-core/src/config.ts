// What Pip needs to know about the page he lives on. The DoneForYou site passes its own
// selectors; the browser extension will pass generic ones for arbitrary pages.
// Read lazily (at decision time), so configure() only has to run before he starts roaming.
// Kept free of imports: every core module may read it.
export type PipConfig = {
  /** Bordered boxes: an edge you can see is an edge he can stand on, ride or hang from. */
  cards: string;
  /** Extra edges he may sit on (headings), on top of the cards. */
  perches: string;
  /** Main reading column: he hovers in the empty margins beside it. */
  content: string;
  /** Section headings: he waves at them as they scroll past. */
  headings: string;
  /** Landing spots he races to when the page scrolls fast (headings, footer). */
  landmarks: string;
  /** Page footer: at the bottom of the page he stands on it and points back up. */
  footer: string;
  /** Buttons that make him perk up when you hover them. */
  buttons: string;
  /** Elements his "is this spot clear?" probe ignores (himself, host UI over the page). */
  ignore: string;
  /** Where fx (exhaust puffs, sparkles) go. The extension keeps them inside its shadow root. */
  fxLayer: () => ParentNode;
  /**
   * Where page-anchored things go (a hammock under a card, marks on your selection, coins):
   * children are position:absolute in page coordinates, so they scroll with the content.
   * `z` = stacking level against Pip (z-index 50). The site: the page body. The extension:
   * layers in its shadow root that follow the scroll.
   */
  pageLayer: (z: number) => ParentNode;
  /** True while the robot is switched off (site footer toggle, extension pause). */
  off: () => boolean;
  /**
   * His lines in another language, keyed by the English text ({name}-style placeholders
   * included). Empty = English. The site fills it on /pt-br/; the extension leaves it.
   */
  phrases: Record<string, string>;
};

export const config: PipConfig = {
  cards: 'article, aside, [class*="card"]',
  perches: 'h1, h2',
  content: 'main',
  headings: 'h2',
  landmarks: 'h2, footer',
  footer: 'footer',
  buttons: 'button, [role="button"]',
  ignore: 'svg.mascot',
  fxLayer: () => document.body,
  pageLayer: () => document.body,
  off: () => document.documentElement.classList.contains('no-robot'),
  phrases: {},
};

export function configure(c: Partial<PipConfig>) { Object.assign(config, c); }

/**
 * One of his lines in the page's language: looks up the English text, then fills {vars}.
 * Unknown text passes through, so an already-translated string is safe to pass again.
 */
export function t(text: string, vars: Record<string, string | number> = {}) {
  return (config.phrases[text] ?? text).replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
