// Jobs the mascot does on the page, and his reactions to the visitor.
// Page jobs (picked at random while roaming): read along, polish a card, tighten its
// bolts, push a slipped card back, paint an underline, water the empty state.
// Triggered: point at a button as it scrolls in, deliver a tool card, build a section.
// Visitor: chase the cursor, react to hovers, highlight selected text, nap when you're
// idle, thumbs-up when you copy, welcome back when you return to the tab.
// Every prop comes from behind his back (fromBack) and goes back there (toBack).
import { bots, reduced, pointer, MAX_PUPIL, type Bot } from './mascot';
import { pilot, flyTo, toOffset, setPose, goToSpot, origin } from './mascot-pilot';
import { isClear, twinkle, remember, CARDS, brainBusy } from './mascot-brain';
import {
  skits, run, step, Aborted, currentToken, onCleanup, overlay, sparks, dust, lookAt,
  setMood, fromBack, toBack, armTo, MOODS,
} from './mascot-skits';

MOODS.push('costume-on', 'dancing', 'waving', 'reading', 'point-r', 'point-l', 'screwing', 'painting', 'pushing', 'pushing-r', 'grunt', 'thumbs', 'nap', 'interested',
  'hold-book', 'hold-cloth', 'hold-can', 'hold-pen', 'hold-box', 'hold-driver', 'hold-brush', 'hold-thumb');

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const vw = () => document.documentElement.clientWidth;
const vh = () => document.documentElement.clientHeight;
const live = (t: number) => { if (t !== currentToken()) throw new Aborted(); };
const size = () => { const o = origin(); return { w: o.width, h: o.height }; };
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const SEAT = 0.86;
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
  const heads = [...document.querySelectorAll<HTMLElement>('.section-head h2')].filter((h) => onView(h, 120));
  const head = heads.find((h) => { const r = h.getBoundingClientRect(); const { w, h: hh } = size(); return isClear(r.left + r.width + 8, r.top - hh * SEAT); });
  if (!head) return;
  await flyNear(t, head, (r) => ({ left: r.right + 8, top: r.top + r.height - size().h * SEAT }));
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
  const el = pickOne([...document.querySelectorAll<HTMLElement>(CARDS)].filter((c) => onView(c, 100) && workSpot(c)));
  if (!el) return;
  const ws = workSpot(el)!;
  await flyNear(t, el, ws.place);
  if (ws.side === 'top') setPose('perch');
  await fromBack(bot, t, 'hold-cloth');
  setMood(bot, 'front', 'hold-cloth');
  await armTo(bot, t, 40, 400, 1);
  bot.flightLook = { x: MAX_PUPIL * 0.6, y: MAX_PUPIL };
  // Shine sweep across the card while he rubs.
  const r = el.getBoundingClientRect();
  const clip = overlay(r.left, r.top, r.width, r.height);
  Object.assign(clip.style, { overflow: 'hidden', borderRadius: getComputedStyle(el).borderRadius });
  const band = document.createElement('div');
  Object.assign(band.style, { position: 'absolute', top: '-20%', left: '0', width: '45%', height: '140%',
    background: 'linear-gradient(100deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.22) 45%, rgba(255,255,255,0.4) 50%, rgba(255,255,255,0.22) 55%, rgba(255,255,255,0) 100%)' });
  clip.append(band);
  band.animate([{ transform: 'translateX(-120%) skewX(-12deg)' }, { transform: 'translateX(260%) skewX(-12deg)' }], { duration: 1500, easing: 'cubic-bezier(0.5, 0, 0.3, 1)' });
  for (let i = 0; i < 6; i++) { await armTo(bot, t, i % 2 ? 40 : 62, 130, 0); }
  twinkle(el);
  remember(el);
  await armTo(bot, t, 0, 400, 0.8);
  setMood(bot, 'hold-cloth');
  await toBack(bot, t, 'hold-cloth');
  setMood(bot, 'happy'); await step(t, 600); setMood(bot);
  await goToSpot(); live(t);
}

// ---- 9. Tightens the bolts on a card's corners ---------------------------------------------
async function bolts(bot: Bot, t: number) {
  const el = pickOne([...document.querySelectorAll<HTMLElement>(CARDS)].filter((c) => onView(c, 110)));
  if (!el) return;
  await fromBack(bot, t, 'hold-driver');
  const { w, h } = size();
  // His screwdriver tip in the "screwing" pose is about here, relative to his box.
  const TIP = { x: 0.97, y: 0.6 };
  const corners: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (const [cx, cy] of corners) {
    await flyNear(t, el, (r) => {
      const x = r.left + r.width * cx + (cx ? -10 : 10), y = r.top + r.height * cy + (cy ? -10 : 10);
      return { left: Math.min(vw() - w, Math.max(0, x - w * TIP.x)), top: Math.min(vh() - h, Math.max(0, y - h * TIP.y)) };
    }, 650);
    setMood(bot, 'hold-driver', 'screwing');
    bot.flightLook = { x: MAX_PUPIL, y: MAX_PUPIL * 0.4 };
    const r = el.getBoundingClientRect();
    const x = r.left + r.width * cx + (cx ? -10 : 10), y = r.top + r.height * cy + (cy ? -10 : 10);
    // A screw head appears and turns tight.
    const head = overlay(x - 5, y - 5, 10, 10, '<svg viewBox="0 0 20 20" width="100%" height="100%"><circle cx="10" cy="10" r="8" fill="#c9c4ba" stroke="#6b6860" stroke-width="2"/><path d="M5 10 H15" stroke="#6b6860" stroke-width="2.4" stroke-linecap="round"/></svg>');
    head.animate([{ transform: 'scale(0.4) rotate(0)', opacity: 0 }, { transform: 'scale(1) rotate(200deg)', opacity: 1, offset: 0.6 }, { transform: 'scale(1) rotate(270deg)', opacity: 1 }], { duration: 700, fill: 'forwards' });
    await step(t, 700);
    sparks(x, y, -Math.PI / 2);
    bot.ant.v += 2;
    head.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1200, delay: 600, fill: 'forwards' });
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
  const head = [...document.querySelectorAll<HTMLElement>('.section-head h2')].find((hd) => onView(hd, 120) && !painted.has(hd));
  if (!head) return;
  // Brush tip in the "painting" pose, relative to his box.
  const TIP = { x: 0.98, y: 0.78 };
  const span = () => { const r = head.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(head); const tr = range.getBoundingClientRect(); return { x0: tr.left, x1: tr.right, y: r.bottom + 5 }; };
  const at = (p: number) => { const s = span(); return { left: s.x0 + (s.x1 - s.x0) * p - w * TIP.x, top: s.y - h * TIP.y }; };
  await fromBack(bot, t, 'hold-brush');
  await flyTo(() => { const a = at(0); return toOffset(a.left, a.top); }); live(t);
  setMood(bot, 'hold-brush', 'painting');
  bot.flightLook = { x: MAX_PUPIL, y: MAX_PUPIL * 0.6 };
  await step(t, 250);
  // The stroke lives in page coordinates, so it stays under the heading afterwards.
  const s0 = span();
  const line = decorate(new DOMRect(s0.x0, s0.y - 2, s0.x1 - s0.x0, 4));
  Object.assign(line.style, { background: 'var(--accent)', borderRadius: '2px', transformOrigin: 'left center', transform: 'scaleX(0)' });
  painted.add(head);
  const t0 = performance.now(), DUR = 1500;
  pilot.target = () => { const p = Math.min(1, (performance.now() - t0) / DUR); const a = at(p); return toOffset(a.left, a.top); };
  while (performance.now() - t0 < DUR) {
    const p = Math.min(1, (performance.now() - t0) / DUR);
    line.style.transform = `scaleX(${p})`;
    await step(t, 16);
  }
  line.style.transform = 'scaleX(1)';
  remember(head);
  setMood(bot, 'hold-brush');
  lookAt(bot, s0.x0 + (s0.x1 - s0.x0) / 2, s0.y);                    // admires it
  await step(t, 800);
  await toBack(bot, t, 'hold-brush');
  await goToSpot(); live(t);
}

// ---- 12. Waters the empty state ----------------------------------------------------------
async function water(bot: Bot, t: number) {
  const el = document.querySelector<HTMLElement>('.empty');
  if (!el || !onView(el, 80) || el.dataset.sprouted) return;
  const { w, h } = size();
  const fx = 0.3;
  if (!isClear(el.getBoundingClientRect().left + (el.getBoundingClientRect().width - w) * fx, el.getBoundingClientRect().top - h - 30, [0.1, 0.4, 0.7])) return;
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
async function build(bot: Bot, t: number) {
  const section = buildTarget;
  if (!section) return;
  const cards = [...section.querySelectorAll<HTMLElement>('.blueprint')];
  onCleanup(() => cards.forEach((c) => c.classList.remove('blueprint')));  // never leave it half-built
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

// ---- 20. Cursor play: chases it for a moment --------------------------------------------
async function chase(bot: Bot, t: number) {
  const { w, h } = size();
  for (let i = 0; i < 3; i++) {
    const left = Math.min(vw() - w, Math.max(0, pointer.x - w - 30)), top = Math.min(vh() - h, Math.max(0, pointer.y - h * 0.6));
    await flyTo(toOffset(left, top), 520); live(t);
    lookAt(bot, pointer.x, pointer.y);
    setMood(bot, 'happy'); bot.ant.v += 4;
    await step(t, 350);
    setMood(bot);
  }
  await goToSpot(); live(t);
}

// ---- 22. Highlights selected text ---------------------------------------------------------
let selRects: DOMRect[] = [];
async function highlight(bot: Bot, t: number) {
  const rects = selRects.filter((r) => r.width > 2 && r.bottom > 0 && r.top < vh());
  if (!rects.length) return;
  const { w, h } = size();
  const last = rects[rects.length - 1];
  await fromBack(bot, t, 'hold-pen');
  const left = Math.min(vw() - w, last.right + 6), top = Math.max(0, Math.min(vh() - h, last.top - h * 0.55));
  await flyTo(() => toOffset(left, top - (scrollY - y0)), 800); live(t);
  setMood(bot, 'front', 'hold-pen');
  await armTo(bot, t, 50, 350, 1);
  bot.flightLook = { x: -MAX_PUPIL, y: MAX_PUPIL * 0.3 };
  // Marker strokes over each line of the selection, left to right (page coords).
  const marks = rects.map((r) => {
    const m = decorate(new DOMRect(r.left, r.top, r.width, r.height));
    Object.assign(m.style, { background: 'rgba(255, 214, 0, 0.38)', borderRadius: '3px', transformOrigin: 'left', transform: 'scaleX(0)', mixBlendMode: 'multiply', zIndex: '1' });
    return m;
  });
  for (const m of marks) {
    await m.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 380, easing: 'ease-in-out', fill: 'forwards' }).finished;
    live(t);
  }
  marks.forEach((m) => m.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 800, delay: 3000, fill: 'forwards' }).onfinish = () => m.remove());
  await armTo(bot, t, 0, 350, 0.8);
  setMood(bot, 'hold-pen');
  await toBack(bot, t, 'hold-pen');
  await goToSpot(); live(t);
}
let y0 = 0;

// ---- 23. Naps when you're idle ------------------------------------------------------------
let lastActivity = performance.now();
async function nap(bot: Bot, t: number) {
  if (pilot.bot === bot) { await goToSpot(); live(t); }
  setMood(bot, 'nap');
  bot.flightLook = { x: 0, y: MAX_PUPIL * 0.4 };
  const started = performance.now();
  // Zzz drift up until you're back.
  while (lastActivity < started) {
    const r = bot.svg.getBoundingClientRect();
    const z = overlay(r.left + r.width * 0.75, r.top + r.height * 0.1, 14, 14);
    Object.assign(z.style, { font: '700 13px ui-monospace, Menlo, monospace', color: '#a19d94' });
    z.textContent = 'z';
    z.animate([{ transform: 'translate(0,0) scale(0.6)', opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: 'translate(14px,-34px) scale(1.2)', opacity: 0 }],
      { duration: 1800, easing: 'ease-out' }).onfinish = () => z.remove();
    await step(t, 900);
  }
  // Woken up: startle, then a big yawn.
  setMood(bot, 'startle', 'scared'); bot.ant.v += 10; bot.flightLook = null;
  await step(t, 450);
  setMood(bot, 'yawn');
  await step(t, 1100);
  setMood(bot);
}

// ---- 24. Thumbs-up when you copy something ---------------------------------------------------
async function thumbs(bot: Bot, t: number) {
  setMood(bot, 'thumbs', 'hold-thumb', 'happy');
  bot.flightLook = { x: 0, y: 0 };
  bot.ant.v += 6;
  twinkle(bot.svg);
  await step(t, 1300);
  setMood(bot);
  bot.flightLook = null;
}

// ---- 25. Welcome back ------------------------------------------------------------------
async function welcome(bot: Bot, t: number) {
  bot.flightLook = { x: 0, y: 0 };
  setMood(bot, 'happy', 'waving');
  bot.ant.v += 8;
  await step(t, 1000);
  setMood(bot);
  bot.flightLook = null;
}

// ---- Costume change + dance -----------------------------------------------------------
// Off he goes (right edge) -> clothes fly out from off-screen while he changes -> dances
// across the screen right to left in a top hat, bow tie and tutu -> off the left edge ->
// comes back in normal clothes, blushing, with a shy little wave.
const JUNK: [string, number][] = [
  ['<svg viewBox="0 0 30 30"><path d="M9 3 h10 v13 q0 8 -8 8 h-5 q-4 0 -4 -4 q0 -4 4 -4 h3 z" fill="#ffffff" stroke="#e2572b" stroke-width="2.5" stroke-linejoin="round"/><path d="M9 7 h10" stroke="#e2572b" stroke-width="2"/></svg>', 26], // sock
  ['<svg viewBox="0 0 34 22"><path d="M3 16 q0 -10 10 -11 l6 5 q9 0 12 6 v3 h-28 z" fill="#3a3835" stroke="#1c1b19" stroke-width="2" stroke-linejoin="round"/></svg>', 30], // shoe
  ['<svg viewBox="0 0 34 30"><path d="M10 2 l-8 6 l4 6 l3 -2 v16 h16 v-16 l3 2 l4 -6 l-8 -6 q-7 5 -14 0 z" fill="#8fd0f5" stroke="#3a8fc7" stroke-width="2" stroke-linejoin="round"/></svg>', 34], // shirt
  ['<svg viewBox="0 0 40 40"><g transform="rotate(-35 20 20)"><rect x="16.5" y="15" width="7" height="24" rx="3.5" fill="#c9c4ba" stroke="#6b6860" stroke-width="2.5"/><path d="M11 9 A9 9 0 0 0 29 9 L29 2 L24 2 L24 8 L16 8 L16 2 L11 2 Z" fill="#c9c4ba" stroke="#6b6860" stroke-width="2.5"/></g></svg>', 24], // wrench
  ['<svg viewBox="0 0 36 20"><ellipse cx="18" cy="15" rx="16" ry="4" fill="#e2572b"/><path d="M8 15 q0 -12 10 -12 q10 0 10 12 z" fill="#f39b8a" stroke="#e2572b" stroke-width="2"/></svg>', 32], // wrong hat
  ['<svg viewBox="0 0 30 30"><path d="M9 3 h10 v13 q0 8 -8 8 h-5 q-4 0 -4 -4 q0 -4 4 -4 h3 z" fill="#ffcf5c" stroke="#c98a12" stroke-width="2.5" stroke-linejoin="round"/></svg>', 24], // other sock
];

/** Toss something out from (x, y): arcs up and away, spinning, then falls off the bottom. */
function fling(html: string, size: number, x: number, y: number, dx: number, peak: number, spin: number, ms: number) {
  const el = overlay(x - size / 2, y - size / 2, size, size, html.replace('<svg ', '<svg width="100%" height="100%" '));
  const fall = vh() - y + size + 40;
  el.animate([
    { transform: 'translate(0,0) rotate(0)', easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)' },
    { transform: `translate(${dx * 0.4}px, ${-peak}px) rotate(${spin * 0.35}deg)`, offset: 0.32, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' },
    { transform: `translate(${dx}px, ${fall}px) rotate(${spin}deg)` },
  ], { duration: ms, fill: 'forwards' }).onfinish = () => el.remove();
}

/** Floating music notes while he dances. */
function note(bot: Bot) {
  const r = bot.svg.getBoundingClientRect();
  const n = overlay(r.left + r.width * (0.2 + Math.random() * 0.6), r.top + r.height * 0.1, 16, 18);
  Object.assign(n.style, { font: '700 16px/1 ui-serif, Georgia, serif', color: Math.random() < 0.5 ? '#e2572b' : '#ffcf5c', textAlign: 'center' });
  n.textContent = Math.random() < 0.5 ? '\u266A' : '\u266B';
  const drift = (Math.random() - 0.5) * 40;
  n.animate([
    { transform: 'translate(0, 0) scale(0.6) rotate(-10deg)', opacity: 0 },
    { opacity: 1, offset: 0.2 },
    { transform: `translate(${drift}px, -60px) scale(1.1) rotate(12deg)`, opacity: 0 },
  ], { duration: 1500, easing: 'ease-out' }).onfinish = () => n.remove();
}

async function dance(bot: Bot, t: number) {
  const { w, h } = size();
  const floor = Math.min(vh() - h - 20, Math.max(90, vh() * 0.62 - h / 2)); // his dance line
  // 1) "Be right back": looks right, flies off the right edge.
  setMood(bot);
  bot.flightLook = { x: MAX_PUPIL, y: 0 };
  await step(t, 400);
  await flyTo(toOffset(vw() + 30, floor), 900); live(t);

  // 2) Off-screen ruckus: clothes come flying out of the right edge while he changes.
  const edgeX = vw() - 4;
  const junk = [...JUNK].sort(() => Math.random() - 0.5);
  for (let i = 0; i < junk.length; i++) {
    const [html, sz] = junk[i];
    const y = floor + h * (0.15 + Math.random() * 0.6);
    fling(html, sz, edgeX, y, -(140 + Math.random() * 260), 60 + Math.random() * 110, -(360 + Math.random() * 540), 1300 + Math.random() * 500);
    if (i % 2 === 0) dust(edgeX - 6, y);
    await step(t, 240 + Math.random() * 200);
  }
  await step(t, 700);

  // 3) Ta-da: enters from the right in costume and dances across to the left.
  setMood(bot, 'costume-on', 'dancing');
  const startX = vw() + 20, endX = -w - 30;
  const DUR = Math.max(5500, vw() * 6.5);   // about the same pace on any screen width
  const BEAT = 500;                          // ms: bounce per beat, arms/legs match in CSS
  const t0 = performance.now();
  const twirls = [0.33, 0.68];               // where he spins (fraction of the way across)
  pilot.target = () => {
    const p = Math.min(1, (performance.now() - t0) / DUR);
    return toOffset(startX + (endX - startX) * p, floor);
  };
  setPose('', (now) => {
    const p = (now - t0) / DUR;
    const beat = (now - t0) / BEAT;
    let rot = Math.sin(beat * Math.PI) * 9;  // sway on the beat
    for (const tw of twirls) {               // a full twirl over ~6% of the trip
      const k = (p - tw) / 0.06;
      if (k > 0 && k < 1) rot += 360 * (1 - Math.cos(k * Math.PI)) / 2;
    }
    return { dy: -Math.abs(Math.sin(beat * Math.PI)) * 16, rot, pivotY: 0.75 };
  });
  bot.flightLook = { x: -MAX_PUPIL * 0.4, y: -MAX_PUPIL * 0.2 };
  while (performance.now() - t0 < DUR + 300) {
    note(bot);
    if (Math.random() < 0.3) bot.ant.v += 3;
    await step(t, 380);
  }

  // 4) Off the left edge: changes back (quietly this time)...
  setMood(bot);
  setPose('');
  await step(t, 900);

  // 5) ...and peeks back in, blushing: shy glance away, tiny wave.
  setMood(bot, 'embarrassed');
  await flyTo(toOffset(24, floor), 1000); live(t);
  bot.flightLook = { x: MAX_PUPIL * 0.7, y: MAX_PUPIL * 0.5 };   // can't look at you
  await step(t, 900);
  bot.flightLook = { x: 0, y: 0 };                               // ...okay, a quick look
  setMood(bot, 'embarrassed', 'waving');
  await step(t, 900);
  setMood(bot, 'embarrassed');
  bot.flightLook = { x: -MAX_PUPIL * 0.6, y: MAX_PUPIL * 0.4 };
  await step(t, 700);
  setMood(bot);
  lookAt(bot, null);
  await goToSpot(); live(t);
}

Object.assign(skits, {
  dance: { fn: dance, dock: true, big: true },
  read: { fn: read, dock: true, big: true },
  polish: { fn: polish, dock: true, big: true },
  bolts: { fn: bolts, dock: true, big: true },
  push: { fn: push, dock: true, big: true },
  paint: { fn: paint, dock: true, big: true },
  water: { fn: water, dock: true, big: true },
  point: { fn: point, dock: true, big: false, auto: false },
  deliver: { fn: deliver, dock: true, big: false, auto: false },
  build: { fn: build, dock: true, big: false, auto: false },
  chase: { fn: chase, dock: true, big: false, auto: false },
  highlight: { fn: highlight, dock: true, big: false, auto: false },
  nap: { fn: nap, dock: false, big: false, auto: false },
  thumbs: { fn: thumbs, dock: false, big: false, auto: false },
  welcome: { fn: welcome, dock: false, big: false, auto: false },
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
        setTimeout(() => { if (!pilot.busy) kids.forEach((k) => k.classList.remove('blueprint')); }, 2500); // fallback
      }, { threshold: 0.5 });
      go.observe(sec);
    }), { rootMargin: '0px 0px 30% 0px' });
    document.querySelectorAll('.scope-grid, .split').forEach((s) => pre.observe(s));
  }

  // 20. Cursor play: a big quick swoosh near him sometimes makes him chase it.
  let lastChase = 0, trail: { x: number; y: number; t: number }[] = [];
  addEventListener('pointermove', (e) => {
    const now = performance.now();
    trail.push({ x: e.clientX, y: e.clientY, t: now });
    trail = trail.filter((p) => now - p.t < 400);
    const dist = trail.reduce((s, p, i) => (i ? s + Math.hypot(p.x - trail[i - 1].x, p.y - trail[i - 1].y) : 0), 0);
    if (dist > 700 && now - lastChase > 45_000 && roaming() && Math.random() < 0.5) { lastChase = now; run('chase'); }
  }, { passive: true });

  // 21. Hover reactions: perks up at hovered buttons, waves when you hover him.
  let lastHoverWave = 0;
  document.addEventListener('pointerover', (e) => {
    const bot = mascot();
    if (!bot || pilot.busy) return;
    const target = e.target as Element;
    if (target.closest?.('svg.mascot') && performance.now() - lastHoverWave > 3000) {
      lastHoverWave = performance.now();
      bot.svg.classList.add('waving');
      setTimeout(() => bot.svg.classList.remove('waving'), 900);
    } else if (target.closest?.('.btn')) {
      bot.svg.classList.add('interested');
      target.addEventListener('pointerout', () => bot.svg.classList.remove('interested'), { once: true });
    }
  });

  // 22. Highlight selected text (after the selection settles).
  let selTimer = 0;
  document.addEventListener('selectionchange', () => {
    clearTimeout(selTimer);
    selTimer = window.setTimeout(() => {
      const sel = getSelection();
      if (!sel || sel.isCollapsed || sel.toString().trim().length < 4 || !roaming()) return;
      if (sel.anchorNode?.parentElement?.closest('svg.mascot, [data-dev-panel]')) return;
      selRects = [...sel.getRangeAt(0).getClientRects()];
      y0 = scrollY;
      run('highlight');
    }, 700);
  });

  // 23. Idle: no input for 30s -> nap. Any input wakes him.
  for (const ev of ['pointermove', 'pointerdown', 'keydown', 'scroll', 'wheel', 'touchstart']) {
    addEventListener(ev, () => { lastActivity = performance.now(); }, { passive: true });
  }
  setInterval(() => {
    if (performance.now() - lastActivity > 30_000 && !pilot.busy && document.visibilityState === 'visible') run('nap');
  }, 2000);

  // 24. Copy -> thumbs-up.
  document.addEventListener('copy', () => run('thumbs'));

  // 25. Welcome back after being away a while.
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = performance.now(); return; }
    if (hiddenAt && performance.now() - hiddenAt > 8000) setTimeout(() => run('welcome'), 600);
  });
}

// DEV ONLY: buttons for the jobs, appended to the dev panel from mascot-skits.ts.
if (import.meta.env.DEV && !reduced) {
  setTimeout(() => {
    const panel = document.querySelector('[data-dev-panel]');
    if (!panel) return;
    const svg = mascot()!.svg;
    const ensureDocked = async () => {
      if (pilot.bot) return;
      scrollTo({ top: svg.parentElement!.getBoundingClientRect().bottom + scrollY + 40, behavior: 'instant' });
      await sleep(1700);
    };
    const jobs: [string, () => void | Promise<void>][] = [
      ...['dance', 'read', 'polish', 'bolts', 'push', 'paint', 'water', 'chase', 'nap', 'thumbs', 'welcome'].map((n): [string, () => Promise<void>] =>
        [n, async () => { if (skits[n].dock) await ensureDocked(); if (n === 'nap') lastActivity = 0; run(n); }]),
      ['point', async () => { await ensureDocked(); pointTarget = [...document.querySelectorAll<HTMLElement>('main .btn')].find((b) => onView(b, 40) && !b.closest('.hero')) ?? null; run('point'); }],
      ['deliver', async () => { await ensureDocked(); deliverTarget = [...document.querySelectorAll<HTMLElement>('.empty, ' + CARDS)].find((c) => onView(c, 60)) ?? null; run('deliver'); }],
    ];
    for (const [name, fn] of jobs) {
      const b = document.createElement('button');
      b.textContent = name;
      Object.assign(b.style, { padding: '7px 10px', borderRadius: '8px', border: '1px solid #4a3a30', background: '#2a1f1a', color: '#ffd9c7', cursor: 'pointer' });
      b.addEventListener('click', () => void fn());
      panel.append(b);
    }
  }, 0);
}
