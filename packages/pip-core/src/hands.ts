// Pip's hands: the only way he touches a page that isn't his.
// Every touch is a Web Animation on the element (or an overlay in his own fx layer):
// nothing in the page's DOM, attributes or inline styles changes, and cancelling the
// animations puts everything back exactly as it was. Guards decide what he may touch.
import { config } from './config';

const live = new Set<Animation>();

/** Animate a page element, temporarily. Transforms/filters stack on top of the page's own. */
export function touch(el: Element, frames: Keyframe[], opts: KeyframeAnimationOptions): Animation {
  const a = el.animate(frames, { fill: 'none', ...opts });
  live.add(a);
  // A finished animation with fill 'forwards' still holds its pose: it stays tracked until
  // revertAll() cancels it. fill 'none' is over once it finishes.
  a.addEventListener('finish', () => { if (opts.fill !== 'forwards' && opts.fill !== 'both') live.delete(a); });
  a.addEventListener('cancel', () => live.delete(a));
  return a;
}

/** Put the page back: cancel every touch still running or holding a pose. */
export function revertAll() { for (const a of [...live]) a.cancel(); }

/** An overlay in Pip's fx layer (never in the page), positioned in viewport px. */
export function overlay(left: number, top: number, w: number, h: number, css: Partial<CSSStyleDeclaration> = {}) {
  const e = document.createElement('div');
  Object.assign(e.style, { position: 'fixed', left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px`, pointerEvents: 'none', zIndex: '49' }, css);
  config.fxLayer().appendChild(e);
  return e;
}

/**
 * The box a transform will actually move: CSS transforms don't apply to plain inline
 * boxes (e.g. Wikipedia's inline <h3> inside a wrapper div), so walk up to a block one.
 */
export function blockOf(el: Element): Element | null {
  for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) {
    const d = getComputedStyle(e).display;
    if (d !== 'inline' && d !== 'contents') return e;
  }
  return null;
}
export const isBlock = (el: Element) => blockOf(el) === el;

// ---- Guards -------------------------------------------------------------------------
// Things that are yours to work with: never touched, nor anything around them.
const OFF_LIMITS = 'input, textarea, select, button, [contenteditable=""], [contenteditable="true"], [role="textbox"], [role="dialog"], form, iframe, video, audio, canvas, dialog';
const SENSITIVE_PATH = /(check-?out|payment|billing|pay\b|login|log-in|sign-?in|sign-?up|auth|bank|wallet|password|account\/security)/i;

/** Last time you typed, clicked or scrolled (he doesn't play while you're busy). */
export const lastInput = { t: -Infinity };
for (const type of ['keydown', 'pointerdown', 'wheel', 'input']) {
  addEventListener(type, () => { lastInput.t = performance.now(); }, { capture: true, passive: true });
}

/** Pages where he keeps his hands to himself entirely: logins, payments, checkouts. */
export function pageIsSensitive() {
  return SENSITIVE_PATH.test(location.pathname + location.search)
    || !!document.querySelector('input[type="password"], input[autocomplete^="cc-"], input[autocomplete="one-time-code"]');
}

/** Is this element fair game for a harmless, temporary trick? */
export function canTouch(el: Element, min = { w: 80, h: 60 }, max = { w: 1000, h: 800 }) {
  if (!el.isConnected || el.closest(OFF_LIMITS) || el.querySelector(OFF_LIMITS)) return false;
  if (el.closest(config.ignore)) return false;                         // himself / host UI
  const active = document.activeElement;
  if (active && active !== document.body && (el.contains(active) || active.contains(el))) return false;
  const sel = getSelection();
  if (sel && !sel.isCollapsed && sel.rangeCount && sel.getRangeAt(0).intersectsNode(el)) return false;
  const r = el.getBoundingClientRect();
  const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
  if (r.width < min.w || r.height < min.h || r.width > max.w || r.height > max.h) return false;
  return r.left >= 8 && r.top >= 40 && r.right <= vw - 8 && r.bottom <= vh - 8; // fully in view
}
