// Characters: other drawings on Pip's rig. A character is one SVG that keeps Pip's
// viewBox and part class names (.hop > .float > .tilt with .eye/.pupil, .antenna, .arm-l,
// .arm-r ...), so every skit, trick and prop moves it the same way. Parts it leaves out
// (props, mouth, hats, legs...) are borrowed from Pip.
// User files are untrusted: sanitizeCharacter() keeps an allowlist of SVG drawing tags and
// attributes (no scripts, event handlers, foreignObject, external links, CSS urls) and runs
// on import AND again on every load.
import { PIP_SVG, PIP_VIEWBOX } from './body';

export type Character = { id: string; name: string; svg: string };
export type Checked = { ok: true; character: Character; borrowed: string[] } | { ok: false; error: string };

export const MAX_BYTES = 200_000;
/** Parts the animation code needs from the drawing itself (everything else can be borrowed). */
export const REQUIRED = ['hop', 'float', 'tilt', 'antenna', 'arm-l', 'arm-r'];

const SVG_NS = 'http://www.w3.org/2000/svg';
const TAGS = new Set(['svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan',
  'defs', 'lineargradient', 'radialgradient', 'stop', 'clippath', 'mask', 'title', 'desc', 'use']);
const ATTRS = new Set(['class', 'id', 'd', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'points',
  'transform', 'viewbox', 'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin',
  'stroke-dasharray', 'stroke-dashoffset', 'stroke-opacity', 'stroke-miterlimit', 'opacity', 'pathlength', 'offset', 'stop-color',
  'stop-opacity', 'gradientunits', 'gradienttransform', 'fx', 'fy', 'clip-path', 'clip-rule', 'mask', 'clippathunits', 'maskunits',
  'font-family', 'font-size', 'font-weight', 'text-anchor', 'dominant-baseline', 'letter-spacing', 'href', 'xlink:href',
  'data-cx', 'data-cy', 'data-s', 'data-tilt', 'style', 'visibility', 'display']);
/** Paint/clip references may only point inside the drawing: url(#id). */
const LOCAL_URL = /^url\(\s*#[\w-]+\s*\)$/;
const UNSAFE_CSS = /url\s*\(|@import|expression\s*\(|javascript:|behavior\s*:/i;

/** Allowlist sanitizer. Returns the cleaned root, or null when it isn't an SVG. */
function sanitize(src: string): SVGSVGElement | null {
  const doc = new DOMParser().parseFromString(src, 'image/svg+xml');
  const root = doc.documentElement;
  if (root.namespaceURI !== SVG_NS || root.localName !== 'svg' || doc.querySelector('parsererror')) return null;
  const walk = (el: Element) => {
    for (const child of [...el.children]) {
      if (child.namespaceURI !== SVG_NS || !TAGS.has(child.localName.toLowerCase())) { child.remove(); continue; }
      walk(child);
    }
    for (const a of [...el.attributes]) {
      const name = a.name.toLowerCase(), v = a.value.trim();
      const keep = ATTRS.has(name)
        && !((name === 'href' || name === 'xlink:href') && !/^#[\w-]+$/.test(v))       // <use> only of local ids
        && !(v.toLowerCase().includes('url(') && !LOCAL_URL.test(v))                    // fill="url(#g)" only
        && !(name === 'style' && UNSAFE_CSS.test(v));
      if (!keep) el.removeAttribute(a.name);
    }
  };
  walk(root);
  // Text nodes inside <style>/<script> are gone with their elements; stray text is harmless.
  return root as unknown as SVGSVGElement;
}

const key = (el: Element) => [...el.classList].sort().join(' ');
let pipDoc: Document | null = null;
const pip = () => (pipDoc ??= new DOMParser().parseFromString(`<svg xmlns="${SVG_NS}" viewBox="${PIP_VIEWBOX}">${PIP_SVG}</svg>`, 'image/svg+xml'));

/**
 * Borrow every classed part the drawing lacks from Pip, into the same parent part (when
 * the drawing has that parent). Returns the borrowed part names.
 */
function graft(root: SVGSVGElement) {
  const names: string[] = [];
  const taken: Element[] = [];                       // Pip parts already copied (their insides came along)
  const find = (k: string) => [...root.querySelectorAll('[class]')].find((e) => key(e) === k);
  const hasEyes = !!root.querySelector('.eye .pupil');
  for (const part of pip().querySelectorAll('[class]')) {
    if (taken.some((t) => t.contains(part))) continue;
    if (find(key(part))) continue;                   // the drawing has its own
    if (hasEyes && (part.classList.contains('eye') || part.classList.contains('pupil'))) continue;
    const parentPart = part.parentElement?.closest('[class]');
    const target = parentPart ? find(key(parentPart)) : root;
    if (!target) continue;                           // nowhere to attach it
    const copy = root.ownerDocument.importNode(part, true);
    // Keep Pip's layering roughly: parts drawn first (shadow, thrusters) go behind.
    if (part.parentElement?.firstElementChild === part) target.prepend(copy); else target.append(copy);
    taken.push(part);
    names.push(part.getAttribute('class')!);
  }
  return names;
}

/** Check, clean and complete a character file. */
export function checkCharacter(src: string, name: string, id = `custom-${Date.now().toString(36)}`): Checked {
  if (src.length > MAX_BYTES) return { ok: false, error: `Too big (max ${MAX_BYTES / 1000} KB).` };
  const root = sanitize(src);
  if (!root) return { ok: false, error: "That isn't an SVG file." };
  const vb = (root.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).join(' ');
  if (vb !== PIP_VIEWBOX) return { ok: false, error: `Use the template's viewBox (${PIP_VIEWBOX}): the animations pivot on its coordinates.` };
  const missing = REQUIRED.filter((c) => !root.querySelector(`.${c}`));
  if (!root.querySelector('.eye[data-cx][data-cy] .pupil')) missing.push('eye (with data-cx, data-cy and a .pupil)');
  if (missing.length) return { ok: false, error: `Missing parts: ${missing.join(', ')}.` };
  const borrowed = graft(root);
  const svg = [...root.childNodes].map((n) => new XMLSerializer().serializeToString(n)).join('');
  return { ok: true, character: { id, name: name.slice(0, 40) || 'Custom', svg }, borrowed };
}

/** Re-clean a stored character before drawing it (storage is trusted only so far). */
export function loadCharacter(c: Character): Character | null {
  const r = checkCharacter(`<svg xmlns="${SVG_NS}" viewBox="${PIP_VIEWBOX}">${c.svg}</svg>`, c.name, c.id);
  return r.ok ? r.character : null;
}

// ---- Built-ins: Pip and two recolors that show what a character can change ---------------
const recolor = (map: Record<string, string>, extra: [string, string][] = []) => {
  let s = PIP_SVG;
  for (const [a, b] of Object.entries(map)) s = s.split(a).join(b);
  for (const [a, b] of extra) s = s.split(a).join(b);
  return s;
};
export const BUILT_IN: Character[] = [
  { id: 'pip', name: 'Pip', svg: PIP_SVG },
  {
    id: 'mint', name: 'Mint',
    svg: recolor({ '#e2572b': '#1f9e8f', '#b8472a': '#167a6e', '#f1ebe2': '#e4f4f0', '#fffaf2': '#f3fbf9' }, [
      ['<rect x="152" y="110" width="156" height="196" rx="66"', '<rect x="152" y="110" width="156" height="196" rx="30"'], // boxier body
      ['<circle cx="230" cy="72" r="13" fill="#1f9e8f" />', '<rect x="218" y="60" width="24" height="24" rx="6" fill="#1f9e8f" />'], // square antenna tip
    ]),
  },
  {
    id: 'plum', name: 'Plum',
    svg: recolor({ '#e2572b': '#7b4fd6', '#b8472a': '#5c36aa', '#f1ebe2': '#efe9fb', '#fffaf2': '#f8f5ff' }, [
      ['<rect x="152" y="110" width="156" height="196" rx="66"', '<rect x="152" y="110" width="156" height="196" rx="78"'], // rounder
    ]),
  },
];

/** The character to draw: a built-in, a stored custom one (re-cleaned), or Pip. */
export function resolveCharacter(id: string, custom: Character[]): Character {
  const b = BUILT_IN.find((c) => c.id === id);
  if (b) return b;
  const c = custom.find((x) => x.id === id);
  return (c && loadCharacter(c)) || BUILT_IN[0];
}

/** Pip's drawing as a standalone file to start a character from (rig contract in the header). */
export function templateSvg() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!--
  Pip character template. Redraw the shapes, keep the structure:
  - keep viewBox="${PIP_VIEWBOX}": animations pivot on these coordinates
    (lean 230,320 / antenna 230,112 / shoulders 157,200 and 303,200 / front arm 308,205)
  - keep the class names; required: ${REQUIRED.join(', ')}, and eyes:
    <g class="eye" data-cx=".." data-cy="..">...<g class="pupil">...</g></g>
  - parts you delete (props .it-*, hats .acc-*, mouth, legs, thrusters...) are borrowed from Pip
  - plain drawing only: no scripts, links, images, fonts or CSS url()s (they're stripped)
-->
<svg xmlns="${SVG_NS}" viewBox="${PIP_VIEWBOX}">${PIP_SVG}</svg>
`;
}
