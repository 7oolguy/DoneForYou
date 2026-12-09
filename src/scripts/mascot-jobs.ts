// Jobs the mascot does on the page, and his reactions to the visitor.
// Page jobs (picked at random while roaming): read along, polish a card, tighten its
// bolts, push a slipped card back, paint an underline, water the empty state.
// Triggered: point at a button as it scrolls in, deliver a tool card, build a section.
// Visitor: chase the cursor, react to hovers, highlight selected text, nap when you're
// idle, thumbs-up when you copy, welcome back when you return to the tab.
// Every prop comes from behind his back (fromBack) and goes back there (toBack).
import { t as tr } from '@dfy/pip-core/config';
import { bots, reduced, pointer, MAX_PUPIL, type Bot } from '@dfy/pip-core/mascot';
import { pilot, flyTo, toOffset, setPose, goToSpot, origin } from '@dfy/pip-core/pilot';
import { isClear, twinkle, remember, brainBusy } from '@dfy/pip-core/brain';
import { CARDS } from './pip-site';
import {
  skits, run, step, Aborted, currentToken, onCleanup, overlay, sparks, dust, lookAt,
  setMood, fromBack, toBack, armTo, setArm, onCard, aimTip, MOODS, forcePlay, devButton, pt,
} from './mascot-skits';
import { wearing as worn } from './tokens';
import { setWornCheck, startFunTriggers, resetWear, forceNap } from '@dfy/pip-core/skits-fun';

setWornCheck(worn); // wardrobe items the visitor bought stay on (pocket)

MOODS.push('hold-longbrush', 'doze', 'costume-on', 'dancing', 'waving', 'reading', 'point-r', 'point-l', 'screwing', 'painting', 'pushing', 'pushing-r', 'grunt', 'thumbs', 'nap', 'interested',
  'hold-book', 'hold-cloth', 'hold-can', 'hold-pen', 'hold-box', 'hold-driver', 'hold-brush', 'hold-thumb');

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const vw = () => document.documentElement.clientWidth;
const vh = () => document.documentElement.clientHeight;
const live = (t: number) => { if (t !== currentToken()) throw new Aborted(); };
const size = () => { const o = origin(); return { w: o.width, h: o.height }; };
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const SEAT = 0.86;

/** Speech bubble above him for a moment (same as the other mascot modules; dressUp used it without one). */
function say(anchor: Element, text: string, ms = 1600) {
  const r = anchor.getBoundingClientRect();
  const b = overlay(0, 0, 10, 10);
  text = tr(text);
  b.textContent = text;
  Object.assign(b.style, {
    width: 'auto', height: 'auto', whiteSpace: 'nowrap', padding: '6px 10px', borderRadius: '12px',
    background: '#fffaf2', color: '#1c1b19', border: '2px solid #e2572b', font: '700 13px/1.1 system-ui, sans-serif',
    boxShadow: '0 4px 14px rgba(0,0,0,0.18)', zIndex: '52',
  });
  const bw = b.offsetWidth || text.length * 7 + 20;
  b.style.left = `${Math.min(vw() - bw - 6, Math.max(6, r.left + r.width / 2 - bw / 2))}px`;
  b.style.top = `${Math.max(6, r.top - 36)}px`;
  b.animate([{ transform: 'translateY(6px) scale(0.7)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.12 }, { transform: 'none', opacity: 1, offset: 0.85 }, { transform: 'translateY(-4px)', opacity: 0 }],
    { duration: ms, easing: 'ease-out', fill: 'forwards' }).onfinish = () => b.remove();
  return b;
}
const onView = (el: Element, pad = 60) => { const r = el.getBoundingClientRect(); return r.top > pad && r.bottom < vh() - pad && r.width > 0; };

/** Fly to a screen position (top-left of his box) that follows an element as the page scrolls. */
async function flyNear(t: number, el: Element, place: (r: DOMRect) => { left: number; top: number }, ms?: number) {
  const target = () => { const p = place(el.getBoundingClientRect()); return toOffset(p.left, p.top); };
  await flyTo(target, ms);
  live(t);
}

/** Sit on the top edge of an element (x = fraction along it). */
const seatOn = (fx: number) => (r: DOMRect) => { const { w, h } = size(); return { left: r.left + (r.width - w) * fx, top: r.top - h * SEAT }; };

/**
 * A clear place to work on an element from: beside it (left/right, mid-height), sitting on
 * its top edge, or just under it. Returns a placement that follows the element, or null.
 */
function workSpot(el: Element): { place: (r: DOMRect) => { left: number; top: number }; side: 'left' | 'right' | 'top' | 'bottom' } | null {
  const { w, h } = size();
  const r = el.getBoundingClientRect();
  const options = [
    { side: 'left' as const, place: (q: DOMRect) => ({ left: q.left - w * 0.78, top: q.top + q.height / 2 - h * 0.55 }) },
    { side: 'right' as const, place: (q: DOMRect) => ({ left: q.right - w * 0.22, top: q.top + q.height / 2 - h * 0.55 }) },
    { side: 'top' as const, place: (q: DOMRect) => ({ left: q.left + 12, top: q.top - h * SEAT }) },
    { side: 'bottom' as const, place: (q: DOMRect) => ({ left: q.left + 12, top: q.bottom + 4 }) },
  ];
  for (const o of options) {
    const p = o.place(r);
    if (isClear(p.left, p.top, o.side === 'top' ? [0.08, 0.3, 0.55] : [0.15, 0.4, 0.65, 0.88])) return o;
  }
  return null;
}

/** Persistent decoration in page coordinates (stays with the content, survives the skit). */
function decorate(r: DOMRect, html = '') {
  const el = document.createElement('div');
  Object.assign(el.style, { position: 'absolute', left: `${r.left + scrollX}px`, top: `${r.top + scrollY}px`, width: `${r.width}px`, height: `${r.height}px`, pointerEvents: 'none', zIndex: '2' });
  el.innerHTML = html;
  document.body.appendChild(el);
  return el;
}

// ---- 6. Reads along ------------------------------------------------------------------
async function read(bot: Bot, t: number) {
  // Sits right after the heading's TEXT (headings are full-width blocks, so the element
  // box would never leave room), on the text's baseline.
  const textBox = (hd: Element) => { const rg = document.createRange(); rg.selectNodeContents(hd); return rg.getBoundingClientRect(); };
  const spot = (hd: Element) => { const tr = textBox(hd); return { left: tr.right + 10, top: tr.bottom - size().h * SEAT }; };
  const heads = [...document.querySelectorAll<HTMLElement>('.section-head h2')].filter((hd) => onView(hd, 120));
  const head = heads.find((hd) => { const p = spot(hd); return isClear(p.left, p.top, [0.08, 0.3, 0.55, 0.78]); });
  if (!head) return;
  await flyNear(t, head, () => spot(head));
  setPose('perch');
  await fromBack(bot, t, 'hold-book');
  setMood(bot, 'front', 'hold-book', 'reading');
  await armTo(bot, t, 42, 550, 1.1);
  bot.flightLook = { x: MAX_PUPIL * 0.3, y: MAX_PUPIL * 0.85 };     // reads the book
  await step(t, 1400);
  const hr = head.getBoundingClientRect();
  lookAt(bot, hr.left + hr.width * 0.4, hr.top + hr.height / 2);     // glances at the heading
  await step(t, 900);
  for (let i = 0; i < 2; i++) { setMood(bot, 'front', 'hold-book', 'reading', 'grunt'); bot.ant.v += 3; await step(t, 320); setMood(bot, 'front', 'hold-book', 'reading'); await step(t, 160); } // nods
  bot.flightLook = { x: MAX_PUPIL * 0.3, y: MAX_PUPIL * 0.85 };
  await step(t, 1000);
  await armTo(bot, t, 0, 450, 0.8);
  setMood(bot, 'hold-book');
  await toBack(bot, t, 'hold-book');
  await goToSpot(); live(t);
}

// ---- 7. Points things out ----------------------------------------------------------------
let pointTarget: HTMLElement | null = null;
async function point(bot: Bot, t: number) {
  const btn = pointTarget;
  if (!btn || !onView(btn, 40)) return;
  const { w, h } = size();
  const r = btn.getBoundingClientRect();
  // Stand on whichever side of the button is clear, pointing at it.
  const sides = [
    { left: r.right + 10, top: r.top + r.height / 2 - h * 0.5, pose: 'point-l' },
    { left: r.left - w - 10, top: r.top + r.height / 2 - h * 0.5, pose: 'point-r' },
    { left: r.left + r.width / 2 - w / 2, top: r.top - h - 6, pose: 'point-l' },
  ].filter((s) => isClear(s.left, s.top));
  if (!sides.length) return;
  const s = sides[0];
  await flyNear(t, btn, (rr) => ({ left: s.left + (rr.left - r.left), top: s.top + (rr.top - r.top) }));
  setMood(bot, s.pose);
  lookAt(bot, r.left + r.width / 2, r.top + r.height / 2);
  const glow = btn.animate([
    { boxShadow: '0 0 0 0 rgba(226,87,43,0.5)' }, { boxShadow: '0 0 0 10px rgba(226,87,43,0)' },
  ], { duration: 900, iterations: 2 });
  onCleanup(() => glow.cancel());
  bot.ant.v += 5;
  await step(t, 1300);
  lookAt(bot, null);                                                   // "...this one!" looks at you
  await step(t, 700);
  setMood(bot);
  await goToSpot(); live(t);
}

// ---- 8. Polishes a card ---------------------------------------------------------------
async function polish(bot: Bot, t: number) {
  const { w, h } = size();
  // Prefer a card he can sit on and travel along (clear space above its top edge).
  const roomOnTop = (c: HTMLElement) => {
    const r = c.getBoundingClientRect();
    return r.width > w * 2.2 && [0.08, 0.5, 0.92].every((f) => isClear(r.left + (r.width - w) * f, r.top - h * SEAT, [0.08, 0.3, 0.55]));
  };
  const cards = [...document.querySelectorAll<HTMLElement>(CARDS + ', .grid .card')].filter((c) => onView(c, 100));
  const topCard = cards.find(roomOnTop);
  const el = topCard ?? pickOne(cards.filter((c) => workSpot(c)));
  if (!el) return;
  const ws = topCard ? null : workSpot(el)!;

  // Where he works from, as a function of progress p (0..1 along the card).
  const place = (p: number) => {
    const r = el.getBoundingClientRect();
    if (!ws) return { left: r.left + 10 + (r.width - w - 20) * p, top: r.top - h * SEAT };
    return ws.place(r);
  };
  await flyTo(() => { const q = place(0); return toOffset(q.left, q.top); }, 900); live(t);
  if (!ws || ws.side === 'top') setPose('perch');
  await fromBack(bot, t, 'hold-cloth');
  setMood(bot, 'front', 'hold-cloth');
  // Arm angle that puts the cloth on the card's face from where he is.
  const A = !ws ? 22 : { left: -62, right: 95, top: 22, bottom: -150 }[ws.side];
  await armTo(bot, t, A, 400, 1);
  const cloth = bot.svg.querySelector('.front-arm .it-cloth')!;
  const center = () => { const c = cloth.getBoundingClientRect(); return { x: c.left + c.width / 2, y: c.top + c.height / 2 }; };
  // Cloth contact: just inside the card's top edge (or its side).
  const contact = (p: number) => {
    const r = el.getBoundingClientRect();
    if (!ws || ws.side === 'top') { const q = place(p); return { x: q.left + w * 0.85, y: r.top + 22 }; }
    return ws.side === 'left' ? { x: r.left + 34, y: r.top + r.height / 2 } : ws.side === 'right' ? { x: r.right - 34, y: r.top + r.height / 2 } : { x: r.left + 48, y: r.bottom - 26 };
  };
  const aim = await aimTip(t, () => { const q = place(0); return toOffset(q.left, q.top); }, center, () => contact(0));
  live(t);

  // Shine that follows the cloth, clipped to the card.
  const glow = overlay(0, 0, 10, 10);
  Object.assign(glow.style, { overflow: 'hidden', borderRadius: getComputedStyle(el).borderRadius, mixBlendMode: 'screen' });
  onCleanup(() => glow.remove());
  // Big circular strokes; he rocks with each one and works his way along the card.
  const DUR = ws ? 2600 : 3400, STROKES = 1.6; // strokes per second
  const t0 = performance.now();
  let lastSpark = 0, lastSqueak = 0;
  bot.flightLook = { x: MAX_PUPIL * 0.6, y: MAX_PUPIL };
  setPose(!ws || ws.side === 'top' ? 'perch' : '', (now) => {
    const ph = ((now - t0) / 1000) * Math.PI * 2 * STROKES;
    return { rot: Math.sin(ph) * 5, dy: Math.abs(Math.sin(ph)) * 3, pivotY: 0.9 };
  });
  while (performance.now() - t0 < DUR) {
    const k = (performance.now() - t0) / DUR;
    const ph = ((performance.now() - t0) / 1000) * Math.PI * 2 * STROKES;
    if (!ws) pilot.target = () => { const q = place(k); const o = toOffset(q.left, q.top); return { x: o.x + aim.cx, y: o.y + aim.cy }; };
    setArm(bot, A + Math.sin(ph) * 16, Math.cos(ph) * 11, Math.sin(ph) * 14); // round circles, not a wobble
    const c = center(), r = el.getBoundingClientRect();
    Object.assign(glow.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`,
      background: `radial-gradient(circle at ${c.x - r.left}px ${c.y - r.top}px, rgba(255,255,255,0.32), rgba(255,255,255,0.1) 50px, rgba(255,255,255,0) 100px)` });
    if (performance.now() - lastSpark > 110) {
      lastSpark = performance.now();
      const sp = overlay(c.x - 4 + (Math.random() - 0.5) * 30, c.y - 4 + (Math.random() - 0.5) * 20, 9, 9);
      Object.assign(sp.style, { background: '#fffaf2', clipPath: 'polygon(50% 0, 60% 40%, 100% 50%, 60% 60%, 50% 100%, 40% 60%, 0 50%, 40% 40%)' });
      sp.animate([{ transform: 'scale(0.3)', opacity: 1 }, { transform: `translate(${(Math.random() - 0.5) * 24}px, -16px) scale(1.2) rotate(90deg)`, opacity: 0 }], { duration: 600, easing: 'ease-out' }).onfinish = () => sp.remove();
    }
    if (performance.now() - lastSqueak > 900 && Math.random() < 0.05) {
      lastSqueak = performance.now();
      const q = overlay(c.x + 8, c.y - 22, 10, 10);
      q.textContent = tr('squeak');
      Object.assign(q.style, { width: 'auto', height: 'auto', font: '700 10px/1 ui-monospace, Menlo, monospace', color: '#a19d94' });
      q.animate([{ transform: 'translateY(0)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'translateY(-14px)', opacity: 0 }], { duration: 800 }).onfinish = () => q.remove();
    }
    if (Math.random() < 0.1) bot.ant.v += 1.5;
    await step(t, 16);
  }
  glow.remove();
  setPose(!ws || ws.side === 'top' ? 'perch' : '');
  // Squeaky clean: one shine sweep across the whole card + twinkle.
  const r = el.getBoundingClientRect();
  const clip = overlay(r.left, r.top, r.width, r.height);
  Object.assign(clip.style, { overflow: 'hidden', borderRadius: getComputedStyle(el).borderRadius });
  const band = document.createElement('div');
  Object.assign(band.style, { position: 'absolute', top: '-20%', left: '0', width: '40%', height: '140%',
    background: 'linear-gradient(100deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.3) 48%, rgba(255,255,255,0.45) 50%, rgba(255,255,255,0.3) 52%, rgba(255,255,255,0) 100%)' });
  clip.append(band);
  band.animate([{ transform: 'translateX(-120%) skewX(-12deg)' }, { transform: 'translateX(280%) skewX(-12deg)' }], { duration: 900, easing: 'cubic-bezier(0.5, 0, 0.3, 1)' });
  twinkle(el);
  remember(el);
  await armTo(bot, t, 0, 400, 0.8);
  setMood(bot, 'hold-cloth');
  await toBack(bot, t, 'hold-cloth');
  setMood(bot, 'happy');
  lookAt(bot, r.left + r.width / 2, r.top + r.height / 2);  // admires it
  await step(t, 800);
  setMood(bot);
  lookAt(bot, null);
  await goToSpot(); live(t);
}

// ---- 9. Tightens the bolts on a card's corners ---------------------------------------------
const SCREW = '<svg viewBox="0 0 20 20" width="100%" height="100%"><circle cx="10" cy="10" r="8" fill="#c9c4ba" stroke="#6b6860" stroke-width="2"/><path d="M5 10 H15" stroke="#6b6860" stroke-width="2.4" stroke-linecap="round"/></svg>';
async function bolts(bot: Bot, t: number) {
  const el = pickOne([...document.querySelectorAll<HTMLElement>(CARDS + ', .grid .card')].filter((c) => onView(c, 110) && !c.dataset.bolted));
  if (!el) return;
  el.dataset.bolted = '1';
  await fromBack(bot, t, 'hold-driver');
  const { w, h } = size();
  const driverTip = () => {
    const shaft = bot.svg.querySelector('.arm-r .it-driver rect:last-child')!.getBoundingClientRect();
    return { x: shaft.left + shaft.width / 2, y: shaft.bottom };
  };
  // Corners in order; screws live INSIDE the card (7px in from each edge), so they stay put.
  const corners: ['left' | 'right', 'top' | 'bottom'][] = [['left', 'top'], ['right', 'top'], ['right', 'bottom'], ['left', 'bottom']];
  for (const [hx, vy] of corners) {
    const screw = onCard(el, { width: '11px', height: '11px', [hx]: '7px', [vy]: '7px', opacity: '0' } as Partial<CSSStyleDeclaration>, SCREW);
    const spot = () => { const r = screw.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    // Stand up-left of the screw (the driver points down-right in the screwing pose)...
    await flyTo(() => { const p = spot(); return toOffset(p.x - w * 0.95, p.y - h * 0.62); }, 650); live(t);
    setMood(bot, 'hold-driver', 'screwing');
    bot.flightLook = { x: MAX_PUPIL, y: MAX_PUPIL * 0.4 };
    // ...then fine-aim so the driver tip sits exactly on the screw.
    await aimTip(t, () => { const p = spot(); return toOffset(p.x - w * 0.95, p.y - h * 0.62); }, driverTip, spot);
    screw.style.opacity = '1';
    screw.animate([{ transform: 'scale(0.5) rotate(0)' }, { transform: 'scale(1) rotate(320deg)' }], { duration: 700, easing: 'ease-out' });
    await step(t, 700);
    const p = spot();
    sparks(p.x, p.y, -Math.PI / 2);
    bot.ant.v += 2;
    setMood(bot, 'hold-driver');
    await step(t, 150);
  }
  remember(el);
  await toBack(bot, t, 'hold-driver');
  await goToSpot(); live(t);
}

// ---- 10. Pushes a slipped card back into place ------------------------------------------------
async function push(bot: Bot, t: number) {
  const { w, h } = size();
  // The card slips toward whichever side has room for him to stand and push it back.
  const options = [...document.querySelectorAll<HTMLElement>(CARDS)].filter((c) => onView(c, 100)).flatMap((c) => {
    const r = c.getBoundingClientRect();
    const midTop = r.top + r.height / 2 - h * 0.55;
    const out: { el: HTMLElement; dir: 1 | -1 }[] = [];
    if (isClear(r.right - w * 0.1, midTop, [0.1, 0.35, 0.6])) out.push({ el: c, dir: 1 });
    if (isClear(r.left - w * 0.9, midTop, [0.1, 0.35, 0.6])) out.push({ el: c, dir: -1 });
    return out;
  });
  if (!options.length) return;
  const { el, dir } = pickOne(options);
  // Clunk: it slides a few px out of line.
  const slip = el.animate([{ transform: 'none' }, { transform: `translateX(${12 * dir}px) rotate(${0.5 * dir}deg)`, offset: 0.6 }, { transform: `translateX(${10 * dir}px) rotate(${0.3 * dir}deg)` }],
    { duration: 380, easing: 'cubic-bezier(0.3, 1.4, 0.6, 1)', fill: 'forwards' });
  onCleanup(() => slip.cancel());
  await step(t, 300);
  setMood(bot, 'alert'); bot.ant.v += 8;
  const r0 = el.getBoundingClientRect();
  lookAt(bot, dir > 0 ? r0.right : r0.left, r0.top + 20);
  await step(t, 900);
  setMood(bot);
  await flyNear(t, el, (r) => ({ left: dir > 0 ? r.right - w * 0.1 : r.left - w * 0.9, top: r.top + r.height / 2 - h * 0.55 }));
  const pose = dir > 0 ? 'pushing' : 'pushing-r';
  setMood(bot, pose);
  bot.flightLook = { x: -dir * MAX_PUPIL, y: 0 };
  await step(t, 300);
  // Two shoves: grunt, squash, the card moves back a bit each time.
  let cur: Animation = slip;
  for (const [from, to] of [[10, 4], [4, 0]]) {
    setMood(bot, pose, 'grunt'); bot.ant.v += 5;
    const next = el.animate([{ transform: `translateX(${from * dir}px)` }, { transform: `translateX(${(to - 1) * dir}px)`, offset: 0.7 }, { transform: `translateX(${to * dir}px)` }],
      { duration: 320, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)', fill: 'forwards' });
    onCleanup(() => next.cancel());
    cur.cancel(); cur = next;
    const r = el.getBoundingClientRect();
    dust(dir > 0 ? r.right + 2 : r.left - 2, r.bottom - 6);
    await step(t, 340);
    setMood(bot, pose);
    await step(t, 260);
  }
  cur.cancel();
  remember(el);
  setMood(bot, 'happy'); lookAt(bot, null); await step(t, 700); setMood(bot);
  await goToSpot(); live(t);
}

// ---- 11. Paints an underline under a heading ---------------------------------------------------
const painted = new WeakSet<Element>();
async function paint(bot: Bot, t: number) {
  const { w, h } = size();
  const textBox = (hd: Element) => { const rg = document.createRange(); rg.selectNodeContents(hd); return rg.getBoundingClientRect(); };
  // Needs room on the heading's left for him to stand (he works from below-left of the
  // brush); on narrow screens headings hug the edge, so he skips it there.
  const head = [...document.querySelectorAll<HTMLElement>('.section-head h2')].find((hd) => onView(hd, 160) && !painted.has(hd) && textBox(hd).left - w * 1.15 >= 4);
  if (!head) return;
  const span = () => { const tr = textBox(head); return { x0: tr.left, x1: tr.right, y: tr.bottom + 6 }; };
  const brushTip = () => {
    const b = bot.svg.querySelector('.arm-r .it-longbrush .bristles')!.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height * 0.6 };
  };
  // He stands BELOW the line with a long brush raised up-right; its tip rides the line, so
  // his body never covers the stroke or the heading. Normal stacking: he's in front.
  const base = (p: number) => { const sp = span(); return toOffset(sp.x0 + (sp.x1 - sp.x0) * p - w * 1.15, sp.y + h * 0.05); };
  await fromBack(bot, t, 'hold-longbrush');
  await flyTo(() => base(0), 900); live(t);
  setMood(bot, 'hold-longbrush', 'painting');
  bot.flightLook = { x: MAX_PUPIL * 0.6, y: -MAX_PUPIL };
  await step(t, 350);                         // arm swings up (CSS transition)
  const aim = await aimTip(t, () => base(0), brushTip, () => ({ x: span().x0, y: span().y }));
  live(t);
  // The stroke (page coords, sits in the page like any decoration) grows to the bristles.
  const s0 = span();
  const line = document.createElement('div');
  Object.assign(line.style, { position: 'absolute', left: `${s0.x0 + scrollX}px`, top: `${s0.y - 2 + scrollY}px`, width: `${s0.x1 - s0.x0}px`, height: '4px',
    background: 'var(--accent)', borderRadius: '2px', transformOrigin: 'left center', transform: 'scaleX(0)', zIndex: '2', pointerEvents: 'none' });
  document.body.appendChild(line);
  painted.add(head);
  const t0 = performance.now(), DUR = 1900;
  pilot.target = () => { const p = Math.min(1, (performance.now() - t0) / DUR); const b = base(p); return { x: b.x + aim.cx, y: b.y + aim.cy }; };
  // A little bob per brush stroke while he walks it along.
  setPose('', (now) => ({ dy: Math.abs(Math.sin((now - t0) / 140)) * 2, rot: Math.sin((now - t0) / 280) * 2, pivotY: 0.9 }));
  while (performance.now() - t0 < DUR + 250) {
    const sp = span(), tip = brushTip();
    line.style.transform = `scaleX(${Math.max(0, Math.min(1, (tip.x - sp.x0) / (sp.x1 - sp.x0)))})`;
    if (Math.random() < 0.05) bot.ant.v += 1;
    await step(t, 16);
  }
  setPose('');
  line.style.transform = 'scaleX(1)';
  remember(head);
  setMood(bot, 'hold-longbrush');
  const sp = span();
  lookAt(bot, (sp.x0 + sp.x1) / 2, sp.y);     // admires it
  await step(t, 800);
  await toBack(bot, t, 'hold-longbrush');
  await goToSpot(); live(t);
}

// ---- 12. Waters the empty state ----------------------------------------------------------
async function water(bot: Bot, t: number) {
  const { w, h } = size();
  const fx = 0.3;
  // The empty state if it's there, otherwise any card with room above it (one sprout each).
  const roomAbove = (c: HTMLElement) => { const r = c.getBoundingClientRect(); return isClear(r.left + (r.width - w) * fx, r.top - h - 30, [0.1, 0.4, 0.7]); };
  const el = [...document.querySelectorAll<HTMLElement>('.empty, .grid .card, ' + CARDS)]
    .find((c) => onView(c, 80) && !c.dataset.sprouted && roomAbove(c));
  if (!el) return;
  await flyNear(t, el, (r) => ({ left: r.left + (r.width - w) * fx, top: r.top - h - 30 }));
  await fromBack(bot, t, 'hold-can');
  setMood(bot, 'front', 'hold-can');
  const can = bot.svg.querySelector<SVGGElement>('.front-arm .it-can')!;
  await armTo(bot, t, 30, 450, 1);
  bot.flightLook = { x: MAX_PUPIL * 0.7, y: MAX_PUPIL };
  can.dataset.tilt = '28';                                              // tip it to pour
  await armTo(bot, t, 32, 300, 0);
  // Drops fall from the spout to the card's top edge.
  const spout = can.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const hitX = spout.right - 4, hitY = r.top;
  for (let i = 0; i < 14; i++) {
    const d = overlay(hitX - 2 + (Math.random() - 0.5) * 6, spout.top + spout.height * 0.2, 4, 6);
    Object.assign(d.style, { borderRadius: '50% 50% 50% 50% / 60% 60% 40% 40%', background: '#8fd0f5' });
    d.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: `translateY(${hitY - spout.top - spout.height * 0.2}px)`, opacity: 0.9 }],
      { duration: 420, easing: 'cubic-bezier(0.5, 0, 1, 0.6)' }).onfinish = () => d.remove();
    await step(t, 90);
  }
  can.dataset.tilt = '0';
  await armTo(bot, t, 30, 250, 0);
  // A little sprout grows where the water landed (stays on the page).
  const sprout = decorate(new DOMRect(hitX - 12, hitY - 26, 24, 28),
    '<svg viewBox="0 0 24 28" width="100%" height="100%"><path d="M12 28 V12" stroke="#4caf50" stroke-width="2.5" stroke-linecap="round"/><path d="M12 15 Q4 14 3 6 Q11 7 12 15 Z" fill="#6cc070"/><path d="M12 12 Q20 10 21 3 Q13 4 12 12 Z" fill="#7fd081"/></svg>');
  Object.assign(sprout.style, { transformOrigin: '50% 100%' });
  sprout.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1.15)', offset: 0.7 }, { transform: 'scaleY(1)' }], { duration: 900, easing: 'cubic-bezier(0.3, 1.2, 0.5, 1)' });
  el.dataset.sprouted = '1';
  remember(el);
  lookAt(bot, hitX, hitY - 12);
  await step(t, 900);
  await armTo(bot, t, 0, 400, 0.8);
  setMood(bot, 'hold-can');
  await toBack(bot, t, 'hold-can');
  setMood(bot, 'happy'); await step(t, 700); setMood(bot);
  await goToSpot(); live(t);
}

// ---- 13. Delivers a tool card --------------------------------------------------------------
let deliverTarget: HTMLElement | null = null;
async function deliver(bot: Bot, t: number) {
  const el = deliverTarget;
  if (!el || !onView(el, 40)) return;
  const { w, h } = size();
  await fromBack(bot, t, 'hold-box');
  setMood(bot, 'front', 'hold-box');
  await armTo(bot, t, 38, 350, 1);
  await flyNear(t, el, (r) => ({ left: r.left + r.width / 2 - w / 2, top: r.top - h - 24 }));
  // Lets go: the box drops onto the card, bounces, pops open.
  const box = bot.svg.querySelector('.front-arm .it-box')!.getBoundingClientRect();
  setMood(bot, 'front');
  const r = el.getBoundingClientRect();
  const drop = overlay(box.left, box.top, box.width, box.height, '<svg viewBox="-13 -11 26 22" width="100%" height="100%"><rect x="-12" y="-10" width="24" height="20" rx="2" fill="#d9a066" stroke="#9c6b38" stroke-width="2"/><rect x="-3" y="-10" width="6" height="20" fill="#e2572b" opacity="0.85"/></svg>');
  const fall = r.top + 8 - box.bottom;
  await drop.animate([
    { transform: 'translateY(0)', easing: 'cubic-bezier(0.5, 0, 1, 0.6)' },
    { transform: `translateY(${fall}px) scale(1.1, 0.85)`, offset: 0.6, easing: 'cubic-bezier(0, 0.6, 0.4, 1)' },
    { transform: `translateY(${fall - 12}px)`, offset: 0.8, easing: 'cubic-bezier(0.5, 0, 1, 0.6)' },
    { transform: `translateY(${fall}px)` },
  ], { duration: 650, fill: 'forwards' }).finished;
  live(t);
  el.animate([{ transform: 'none' }, { transform: 'translateY(4px)', offset: 0.3 }, { transform: 'none' }], { duration: 300 });
  await step(t, 250);
  drop.animate([{ transform: `translateY(${fall}px) scale(1)`, opacity: 1 }, { transform: `translateY(${fall}px) scale(1.6)`, opacity: 0 }], { duration: 300, fill: 'forwards' });
  const c = drop.getBoundingClientRect();
  sparks(c.left + c.width / 2, c.top + c.height / 2, -Math.PI / 2);
  twinkle(el);
  remember(el);
  await armTo(bot, t, 0, 350, 0.8);
  setMood(bot, 'happy'); await step(t, 700); setMood(bot);
  await goToSpot(); live(t);
}

// ---- 14. Builds a section the first time you scroll to it -----------------------------------------
let buildTarget: HTMLElement | null = null;
let building: HTMLElement | null = null;  // section Pip is assembling right now (the fallback leaves it alone)
async function build(bot: Bot, t: number) {
  const section = buildTarget;
  if (!section) return;
  building = section;
  const cards = [...section.querySelectorAll<HTMLElement>('.blueprint')];
  onCleanup(() => { building = null; cards.forEach((c) => c.classList.remove('blueprint')); });  // never leave it half-built
  const { w, h } = size();
  await fromBack(bot, t, 'holding');
  for (const c of cards) {
    await flyNear(t, c, (r) => ({ left: Math.max(4, r.left - w * 0.72), top: r.top + r.height * 0.5 - h * 0.5 }), 700);
    setMood(bot, 'holding', 'fixing');
    bot.flightLook = { x: MAX_PUPIL, y: MAX_PUPIL * 0.3 };
    for (let i = 0; i < 2; i++) {
      await step(t, 245);
      const r = c.getBoundingClientRect();
      sparks(r.left + 4, r.top + r.height * 0.5, Math.PI);
      bot.ant.v += 2;
      await step(t, 95);
    }
    c.classList.remove('blueprint');
    c.animate([{ transform: 'scale(0.96)', opacity: 0.4 }, { transform: 'scale(1.02)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 450, easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)' });
    setMood(bot, 'holding');
  }
  await toBack(bot, t, 'holding');
  setMood(bot, 'happy'); await step(t, 700); setMood(bot);
  await goToSpot(); live(t);
}

Object.assign(skits, {
  read: { fn: read, dock: true, big: true },
  polish: { fn: polish, dock: true, big: true },
  bolts: { fn: bolts, dock: true, big: true },
  push: { fn: push, dock: true, big: true },
  paint: { fn: paint, dock: true, big: true },
  water: { fn: water, dock: true, big: true },
  point: { fn: point, dock: true, big: false, auto: false },
  deliver: { fn: deliver, dock: true, big: false, auto: false },
  build: { fn: build, dock: true, big: false, auto: false },
});

// ---- triggers ----------------------------------------------------------------------------
const mascot = () => bots.find((b) => b.svg.hasAttribute('data-dock'));
const roaming = () => !!pilot.bot && !pilot.busy && !brainBusy();

if (!reduced && mascot()) {
  // 7. Point at important buttons the first time they scroll into view (not the hero's:
  // those are right next to him already).
  const pointed = new WeakSet<Element>();
  const btnIO = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting || pointed.has(e.target) || !roaming()) return;
    pointed.add(e.target);
    pointTarget = e.target as HTMLElement;
    setTimeout(() => run('point'), 500);
  }), { threshold: 1 });
  document.querySelectorAll('main .btn').forEach((b) => { if (!b.closest('.hero')) btnIO.observe(b); });

  // 13. Deliver tool cards the first time they appear.
  const delivered = new WeakSet<Element>();
  const cardsIO = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting || delivered.has(e.target) || !roaming()) return;
    delivered.add(e.target);
    deliverTarget = e.target as HTMLElement;
    setTimeout(() => run('deliver'), 300);
  }), { threshold: 0.8 });
  document.querySelectorAll('.grid .card').forEach((c) => cardsIO.observe(c));

  // 14. Build multi-card sections the first time you reach them (desktop only). Cards are
  // set to "blueprint" just before they enter; if he can't come, they appear on their own.
  if (vw() >= 900) {
    const built = new WeakSet<Element>();
    const pre = new IntersectionObserver((entries) => entries.forEach((e) => {
      const sec = e.target as HTMLElement;
      if (!e.isIntersecting || built.has(sec) || !roaming() || sec.getBoundingClientRect().top < vh()) return;
      built.add(sec);
      const kids = [...sec.children].filter((c) => (c as HTMLElement).matches(CARDS)) as HTMLElement[];
      if (kids.length < 2) return;
      kids.forEach((k) => k.classList.add('blueprint'));
      buildTarget = sec;
      const go = new IntersectionObserver(([v]) => {
        if (!v.isIntersecting) return;
        go.disconnect();
        run('build');
        // Fallback: run() is a no-op when Pip is busy with another skit. Checking pilot.busy here
        // left the cards as blueprints forever in that case; only skip when the build is really on.
        setTimeout(() => { if (building !== sec) kids.forEach((k) => k.classList.remove('blueprint')); }, 2500);
      }, { threshold: 0.5 });
      go.observe(sec);
    }), { rootMargin: '0px 0px 30% 0px' });
    document.querySelectorAll('.scope-grid, .split').forEach((s) => pre.observe(s));
  }

  startFunTriggers();
}

// DEV ONLY: buttons for the jobs, appended to the dev panel from mascot-skits.ts.
if (import.meta.env.DEV && !reduced) {
  setTimeout(() => {
    devButton('dressUp', () => { resetWear(); return forcePlay('dressUp'); }, 'job'); // on/off, ignoring the wear timer
    for (const n of ['dance', 'read', 'polish', 'bolts', 'push', 'paint', 'water', 'chase', 'thumbs', 'welcome']) {
      devButton(n, () => forcePlay(n), 'job');
    }
    devButton('nap', () => { forceNap(); return forcePlay('nap'); }, 'job');
    devButton('point', () => {
      pointTarget = [...document.querySelectorAll<HTMLElement>('main .btn')].find((b) => onView(b, 40) && !b.closest('.hero')) ?? null;
      return pointTarget ? forcePlay('point') : false;
    }, 'job');
    devButton('deliver', () => {
      deliverTarget = [...document.querySelectorAll<HTMLElement>('.grid .card, ' + CARDS)].find((c) => onView(c, 60)) ?? null;
      return deliverTarget ? forcePlay('deliver') : false;
    }, 'job');
  }, 0);
}
