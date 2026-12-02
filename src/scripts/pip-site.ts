// The DoneForYou site's page map for Pip's brain (see @dfy/pip-core/config).
// Imported first by Mascot.astro, so it's set before he starts roaming.
import { configure } from '@dfy/pip-core/config';

/** Bordered boxes: an edge you can see is an edge he can stand on / hang from. */
export const CARDS = '.scope-col, .panel, .tier, .principle, .card, .empty, .why';

configure({
  cards: CARDS,
  perches: '.section-head h2, .hero h1',
  content: 'main .container',
  headings: '.section-head h2',
  landmarks: '.section-head h2, .site-footer',
  footer: '.site-footer',
  ignore: 'svg.mascot, [data-dev-panel]',
});
