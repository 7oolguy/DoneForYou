// The DoneForYou site's page map for Pip's brain (see @dfy/pip-core/config).
// Imported first by Mascot.astro, so it's set before he starts roaming.
import { configure } from '@dfy/pip-core/config';
import { addBot } from '@dfy/pip-core/mascot';
import { pipPtBR } from '../i18n/pip';

/** Bordered boxes: an edge you can see is an edge he can stand on / hang from. */
export const CARDS = '.scope-col, .panel, .tier, .principle, .card, .empty, .why';

configure({
  cards: CARDS,
  perches: '.section-head h2, .hero h1',
  content: 'main .container',
  headings: '.section-head h2',
  landmarks: '.section-head h2, .site-footer',
  footer: '.site-footer',
  buttons: '.btn',
  ignore: 'svg.mascot, [data-dev-panel]',
  // Base.astro sets <html lang>; English needs no phrasebook.
  phrases: document.documentElement.lang === 'pt-BR' ? pipPtBR : {},
});

// Mascots rendered by Mascot.astro come alive now: before the dock and skits load, which
// expect them in `bots`. (Not automatic in the core: the extension must not adopt some
// random page's svg.mascot.)
document.querySelectorAll<SVGSVGElement>('svg.mascot').forEach(addBot);
