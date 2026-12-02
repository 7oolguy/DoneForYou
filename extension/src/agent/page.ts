// Agent mode, the page side (runs in the content script). Reads the page, numbers its
// interactive elements (in memory: nothing is written into the page), and performs the
// actions the panel sends. The confirm step lives in the panel; this side also refuses
// on its own what must never happen (typing into password / card / one-time-code fields).
import { config } from '@dfy/pip-core/config';
import { pilot, flyTo, toOffset, origin, goToSpot } from '@dfy/pip-core/pilot';
import { overlay } from '@dfy/pip-core/hands';
import type { Bot } from '@dfy/pip-core/mascot';
import type { Action, ActionResult, ElementRef, PageSnapshot } from './protocol';

const INTERACTIVE = 'a[href], button, input:not([type="hidden"]), textarea, select, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="checkbox"], [role="switch"], [contenteditable=""], [contenteditable="true"]';
const SECRET = 'input[type="password"], input[autocomplete^="cc-"], input[autocomplete="one-time-code"], input[name*="card" i][inputmode="numeric"], input[autocomplete="current-password"], input[autocomplete="new-password"]';
const MAX_ELEMENTS = 150, MAX_TEXT = 6000;

/** Numbers handed out by the last read/find. WeakRefs: a removed element just stops resolving. */
let refs = new Map<number, WeakRef<Element>>();
let next = 1;

const clean = (s: string | null | undefined, n = 80) => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const visible = (el: Element) => {
  if (el.closest(config.ignore)) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  const cs = getComputedStyle(el);
  return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05;
};

/** How an element reads to a person: its accessible-ish name. */
function label(el: Element) {
  const h = el as HTMLElement & { placeholder?: string; value?: string; alt?: string };
  const byId = el.getAttribute('aria-labelledby')?.split(/\s+/).map((id) => document.getElementById(id)?.textContent).join(' ');
  const forLabel = el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent : null;
  return clean(el.getAttribute('aria-label') || byId || forLabel || (el.closest('label')?.textContent) || h.innerText || h.placeholder
    || (el.tagName === 'INPUT' && ['submit', 'button'].includes((el as HTMLInputElement).type) ? h.value : '') || el.getAttribute('title')
    || el.querySelector('img[alt]')?.getAttribute('alt') || '');
}
function kind(el: Element) {
  const role = el.getAttribute('role');
  if (role) return role;
  if (el instanceof HTMLInputElement) return `${el.type || 'text'} field`;
  if (el instanceof HTMLTextAreaElement) return 'text area';
  if (el instanceof HTMLSelectElement) return 'dropdown';
  if ((el as HTMLElement).isContentEditable) return 'editable text';
  return ({ A: 'link', BUTTON: 'button', SUMMARY: 'toggle' } as Record<string, string>)[el.tagName] ?? el.tagName.toLowerCase();
}
function ref(el: Element): ElementRef {
  const id = next++;
  refs.set(id, new WeakRef(el));
  const href = el instanceof HTMLAnchorElement ? el.href : '';
  const detail = href ? (new URL(href).host === location.host ? new URL(href).pathname : href).slice(0, 80)
    : el.matches(SECRET) ? 'private field: Pip won’t type here' : undefined;
  return { id, kind: kind(el), label: label(el) || '(no label)', detail };
}
const resolve = (id: number) => refs.get(id)?.deref() ?? null;
/** The element behind a number from the last read/find (scenes need the real thing). */
export const element = resolve;
/** Named-target lookup for the panel (same matching as find, no scene). */
export const lookup = (query: string) => find(query);

export function snapshot(): PageSnapshot {
  refs = new Map(); next = 1;
  const elements = [...document.querySelectorAll(INTERACTIVE)].filter(visible).slice(0, MAX_ELEMENTS).map(ref);
  const main = document.querySelector('main, [role="main"], article') ?? document.body;
  return {
    url: location.href,
    title: document.title,
    headings: [...document.querySelectorAll('h1, h2, h3')].filter(visible).map((h) => clean(h.textContent, 100)).filter(Boolean).slice(0, 30),
    text: clean((main as HTMLElement).innerText, MAX_TEXT),
    elements,
  };
}

/** The page's main content (matches there come before menus, sidebars and footers). */
const mainArea = () => document.querySelector('main, [role="main"], article, #content, #main') ?? document.body;
const CHROME = 'nav, header, footer, aside, [role="navigation"], [role="banner"], [role="contentinfo"], [role="complementary"]';

/**
 * Rank matches the way a person scans: in the main content before navigation, exact name
 * before partial, visible text before hidden labels (aria-label only), then page order.
 */
function score(el: Element, q: string) {
  const name = label(el).toLowerCase(), text = clean((el as HTMLElement).innerText, 200).toLowerCase();
  return (mainArea().contains(el) && !el.closest(CHROME) ? 0 : 4) + (name === q || text === q ? 0 : 2) + (text.includes(q) ? 0 : 1);
}

function find(query: string): ElementRef[] {
  refs = new Map(); next = 1;
  const q = query.toLowerCase().trim();
  const hits = [...document.querySelectorAll(`${INTERACTIVE}, h1, h2, h3`)].filter(visible)
    .filter((el) => label(el).toLowerCase().includes(q) || (el.textContent ?? '').toLowerCase().includes(q));
  return hits.map((el, i) => ({ el, i, s: score(el, q) })).sort((a, b) => a.s - b.s || a.i - b.i).slice(0, 20).map((h) => ref(h.el));
}

/**
 * The words themselves (like Ctrl+F): ranges over visible text matching the query, main
 * content first, then page order. Used to light up the match, not the whole element.
 */
let matches: Range[] = [];
export function textMatches(query: string, max = 40): Range[] {
  const q = query.toLowerCase().trim();
  if (!q) return (matches = []);
  const out: { r: Range; s: number; i: number }[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => {
      const p = n.parentElement;
      if (!p || p.closest(`script, style, noscript, template, ${config.ignore}`) || !n.nodeValue?.toLowerCase().includes(q)) return NodeFilter.FILTER_REJECT;
      return visible(p) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });
  const main = mainArea();
  for (let n = walker.nextNode(); n && out.length < max * 3; n = walker.nextNode()) {
    const lower = n.nodeValue!.toLowerCase();
    for (let at = lower.indexOf(q); at >= 0; at = lower.indexOf(q, at + q.length)) {
      const r = document.createRange();
      r.setStart(n, at); r.setEnd(n, at + q.length);
      const el = n.parentElement!;
      out.push({ r, i: out.length, s: main.contains(el) && !el.closest(CHROME) ? 0 : 1 });
    }
  }
  return (matches = out.sort((a, b) => a.s - b.s || a.i - b.i).slice(0, max).map((m) => m.r));
}
/** The ranges from the last find (for the scene's spotlight). */
export const lastMatches = () => matches;

/** The confirm card's wording: exactly what will happen. */
export function describe(a: Action): { text: string; el: Element | null } | { error: string } {
  if (a.name !== 'click' && a.name !== 'type') return { text: a.name, el: null };
  const el = resolve(a.id);
  if (!el || !el.isConnected) return { error: `Element ${a.id} is gone (the page changed). Read the page again.` };
  const r = ref(el); refs.delete(r.id); next--;     // just for wording, don't hand out a number
  const what = `${r.kind} “${r.label}”${r.detail ? ` (${r.detail})` : ''}`;
  if (a.name === 'click') return { text: `Click the ${what}`, el };
  if (el.matches(SECRET)) return { error: 'That’s a password, card or code field. Pip never types there: please fill it yourself.' };
  return { text: `Type “${clean(a.text, 120)}” into the ${what}${a.submit ? ', then press Enter' : ''}`, el };
}

/** Set a field's value the way frameworks notice (native setter + input/change events). */
function setValue(el: HTMLInputElement | HTMLTextAreaElement, text: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, text);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

export async function run(a: Action): Promise<ActionResult> {
  switch (a.name) {
    case 'read_page': return { ok: true, data: snapshot() };
    case 'find': {
      const found = find(a.query), words = textMatches(a.query).length;
      const note = found.length || words ? (words ? `${words} match${words === 1 ? '' : 'es'} in the text.` : undefined) : 'Nothing matches.';
      return { ok: true, data: found, note };
    }
    case 'scroll': {
      if (typeof a.to === 'number') { const el = resolve(a.to); if (!el) return { ok: false, error: `No element ${a.to}.` }; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      else if (a.to === 'top' || a.to === 'bottom') scrollTo({ top: a.to === 'top' ? 0 : document.documentElement.scrollHeight, behavior: 'smooth' });
      else scrollBy({ top: (a.to === 'down' ? 1 : -1) * innerHeight * 0.8, behavior: 'smooth' });
      return { ok: true };
    }
    case 'navigate': {
      let u: URL;
      try { u = new URL(a.url, location.href); } catch { return { ok: false, error: 'Not a URL.' }; }
      if (u.protocol !== 'https:' && u.protocol !== 'http:') return { ok: false, error: 'Only http(s) links.' };
      setTimeout(() => { location.href = u.href; }, 50);  // reply first: the page is about to unload
      return { ok: true, note: `Opening ${u.href}` };
    }
    case 'click': case 'type': {
      const d = describe(a);
      if ('error' in d) return { ok: false, error: d.error };
      const el = d.el as HTMLElement;
      el.scrollIntoView({ block: 'center' });
      if (a.name === 'click') { el.focus?.({ preventScroll: true }); el.click(); return { ok: true, note: d.text }; }
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) setValue(el, a.text);
      else if (el.isContentEditable) { el.focus(); document.execCommand('selectAll'); document.execCommand('insertText', false, a.text); }
      else return { ok: false, error: 'That isn’t a text field.' };
      if (a.submit) {
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }));
        (el as HTMLInputElement).form?.requestSubmit();
      }
      return { ok: true, note: d.text };
    }
  }
}

// ---- Pip shows you what a confirm card is about -------------------------------------------
let outline: HTMLElement | null = null;
/** Outline the target (in his own layer) and send Pip to point at it while you decide. */
export function point(bot: Bot, el: Element | null) {
  settle(bot);
  if (!el || !pilot.bot) return;
  el.scrollIntoView({ block: 'center' });
  const r = el.getBoundingClientRect();
  outline = overlay(r.left - 4, r.top - 4, r.width + 8, r.height + 8, { border: '2px dashed #e2572b', borderRadius: '8px', boxShadow: '0 0 0 4px rgba(226,87,43,0.15)', zIndex: '60' });
  pilot.busy = true;
  const { width: w, height: h } = origin();
  const right = r.right + w + 10 < document.documentElement.clientWidth;
  bot.svg.classList.add(right ? 'point-l' : 'point-r');
  void flyTo(toOffset(right ? r.right + 10 : r.left - w - 10, Math.max(0, r.top + r.height / 2 - h * 0.5)), 700);
}
export function settle(bot: Bot) {
  outline?.remove(); outline = null;
  if (!bot.svg.classList.contains('point-l') && !bot.svg.classList.contains('point-r')) return;
  bot.svg.classList.remove('point-l', 'point-r');
  pilot.busy = false;
  void goToSpot();
}
