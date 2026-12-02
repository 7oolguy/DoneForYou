// Visitor skits (shared: site + extension): chase the cursor, thumbs-up when you copy,
// welcome back to the tab, costume change + dance, putting on a hat or glasses, marking
// your text selection, and napping in a hammock when you're idle.
// Registered on import; startFunTriggers() wires their page triggers.
import { bots, reduced, pointer, MAX_PUPIL, type Bot } from './mascot';
import { pilot, flyTo, toOffset, setPose, goToSpot, origin } from './pilot';
import { brainBusy, twinkle, isClear } from './brain';
import { say } from './fx';
import { config } from './config';
import { skits, run, step, Aborted, currentToken, onCleanup, overlay, sparks, dust, lookAt, setMood, armTo, fromBack, toBack, pt, MOODS } from './skits';

MOODS.push('costume-on', 'dancing', 'waving', 'interested', 'hold-thumb', 'hold-pen', 'nap', 'doze');

const vw = () => document.documentElement.clientWidth;
const vh = () => document.documentElement.clientHeight;
const live = (t: number) => { if (t !== currentToken()) throw new Aborted(); };
const size = () => { const o = origin(); return { w: o.width, h: o.height }; };
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/** What the visitor dressed him in (site pocket / extension wardrobe): dressUp leaves it alone. */
let worn: () => { head?: string; face?: string } = () => ({});
export function setWornCheck(fn: typeof worn) { worn = fn; }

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

// ---- 24. Thumbs-up when you copy something ---------------------------------------------------
async function thumbs(bot: Bot, t: number) {
  // Front arm (drawn over the body), raised out to the side: never hidden behind his head.
  setMood(bot, 'front', 'hold-thumb', 'happy');
  bot.flightLook = { x: 0, y: 0 };
  await armTo(bot, t, -125, 380, 1.5);
  bot.ant.v += 6;
  twinkle(bot.svg);
  await step(t, 1100);
  await armTo(bot, t, 0, 350, 0.8);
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

// ---- Accessories: puts on a hat or glasses for a while -----------------------------------
const ACCS = ['glasses', 'shades', 'cap', 'beanie', 'party'];
let wearing: string | null = null, wearUntil = 0, lastAcc = '';
/** Seasonal pick, if any: December = Santa hat, New Year = party hat. */
function seasonal() {
  const d = new Date();
  if (d.getMonth() === 11) return 'santa';
  if (d.getMonth() === 0 && d.getDate() <= 2) return 'party';
  return null;
}
async function dressUp(bot: Bot, t: number) {
  // Wearing something the visitor bought (pocket wardrobe): he keeps it on, no random swaps.
  const w = worn();
  if (w.head || w.face) return;
  const now = performance.now();
  if (wearing && now < wearUntil) return;               // keeps it on a while
  // Hand comes up to his head (front arm, so you see it), accessory on/off, admires it.
  const takeOff = !!wearing;
  if (!takeOff) {
    bot.flightLook = { x: MAX_PUPIL * 0.9, y: MAX_PUPIL * 0.2 };
    setMood(bot, 'reach-back'); await step(t, 420); setMood(bot); await step(t, 300);
  }
  setMood(bot, 'front');
  await armTo(bot, t, -150, 420, 1.2);
  if (takeOff) {
    bot.svg.classList.remove(`acc-${wearing}`);
    wearing = null;
  } else {
    const pick = seasonal() && Math.random() < 0.6 ? seasonal()! : pickOne(ACCS.filter((a) => a !== lastAcc));
    wearing = lastAcc = pick;
    wearUntil = now + 60_000 + Math.random() * 90_000;
    bot.svg.classList.add(`acc-${pick}`);
    bot.ant.v += 4;
  }
  await step(t, 250);
  await armTo(bot, t, 0, 380, 0.8);
  setMood(bot, takeOff ? '' : 'happy');
  bot.flightLook = takeOff ? null : { x: 0, y: -MAX_PUPIL * 0.5 };   // looks up at it
  if (!takeOff && Math.random() < 0.5) say(bot.svg, pickOne(['Looking sharp.', 'How do I look?', 'New look!']), 1300);
  await step(t, 1100);
  setMood(bot);
  lookAt(bot, null);
}

/** A mark in page coordinates (scrolls with the content), in the host's page layer. */
function pageMark(r: DOMRect) {
  const el = document.createElement('div');
  Object.assign(el.style, { position: 'absolute', left: `${r.left + scrollX}px`, top: `${r.top + scrollY}px`, width: `${r.width}px`, height: `${r.height}px`, pointerEvents: 'none', zIndex: '1' });
  config.pageLayer(1).appendChild(el);
  return el;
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
    const m = pageMark(r);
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

// ---- 23. Naps when you're idle: builds a hammock under a card ----------------------------
let lastActivity = performance.now();
const isNight = () => { const hr = new Date().getHours(); return hr >= 22 || hr < 6; };

/** Zzz bubbles drifting up from him until `until()` is true. */
async function snooze(bot: Bot, t: number, until: () => boolean) {
  while (!until()) {
    const r = bot.svg.getBoundingClientRect();
    const z = overlay(r.left + r.width * 0.7, r.top + r.height * 0.15, 14, 14);
    Object.assign(z.style, { font: '700 13px ui-monospace, Menlo, monospace', color: '#a19d94', width: 'auto', height: 'auto' });
    z.textContent = 'z';
    z.animate([{ transform: 'translate(0,0) scale(0.6)', opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: 'translate(16px,-36px) scale(1.25)', opacity: 0 }],
      { duration: 1800, easing: 'ease-out' }).onfinish = () => z.remove();
    await step(t, 900);
  }
}

/** Dozing where he stands: head droops, slow breathing, a little bubble at his mouth. */
async function doze(bot: Bot, t: number, awake: () => boolean) {
  setMood(bot, 'nap', 'doze');
  bot.flightLook = { x: 0, y: MAX_PUPIL * 0.5 };
  const bubble = () => {
    const m = pt(bot, 236, 214);
    const b = overlay(m.x - 4, m.y - 4, 8, 8);
    Object.assign(b.style, { borderRadius: '50%', border: '1.5px solid rgba(143,208,245,0.9)', background: 'rgba(143,208,245,0.25)' });
    b.animate([{ transform: 'scale(0.3)' }, { transform: 'scale(1.6)', offset: 0.45 }, { transform: 'scale(0.9)', offset: 0.7 }, { transform: 'scale(2)', opacity: 1, offset: 0.95 }, { transform: 'scale(2.2)', opacity: 0 }],
      { duration: 3200, easing: 'ease-in-out' }).onfinish = () => b.remove();
  };
  let last = 0;
  const z = snooze(bot, t, awake);
  z.catch(() => {});                   // aborted mid-doze: the loop below rethrows; this one stays quiet
  while (!awake()) { if (performance.now() - last > 3400) { last = performance.now(); bubble(); } await step(t, 200); }
  await z;
  // Startled awake: shakes it off.
  setMood(bot, 'startle', 'scared'); bot.ant.v += 10; bot.flightLook = null;
  await step(t, 450);
  for (const d of [1, -1, 1, 0]) { bot.flightLook = { x: d * MAX_PUPIL, y: 0 }; await step(t, 110); }
  setMood(bot, 'yawn'); await step(t, 1100); setMood(bot);
  lookAt(bot, null);
}

async function nap(bot: Bot, t: number) {
  const started = performance.now();
  const awake = () => lastActivity > started;
  const { w, h } = size();
  // A card with clear space underneath for the hammock (only while roaming).
  const card = pilot.bot === bot ? [...document.querySelectorAll<HTMLElement>(config.cards)].find((c) => {
    const r = c.getBoundingClientRect();
    return r.width > w * 1.8 && r.bottom > 60 && r.bottom < vh() - h * 1.05 && isClear(r.left + r.width / 2 - w / 2, r.bottom + 8, [0.2, 0.5, 0.8]);
  }) : undefined;
  if (!card) { await doze(bot, t, awake); return; }

  // 1) Yawns, then builds a hammock under the card: two hooks, ropes, the sling.
  setMood(bot, 'yawn'); await step(t, 1100); setMood(bot);
  const span = Math.min(card.getBoundingClientRect().width * 0.7, w * 2.4);
  const geo = () => {
    const r = card.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    return { ax: cx - span / 2, bx: cx + span / 2, y: r.bottom, cx };
  };
  const g0 = geo();
  // Sling geometry (hammock-local px). The fabric is a lens between two curves; the BACK
  // layer sits behind him, the FRONT layer (lower lip) in front, so he lies IN it.
  const W = span + 20, ropeY = h * 0.22;
  const topMid = ropeY + h * 0.42;            // inner (back) fabric low point
  const lipMid = topMid + h * 0.26;           // front lip top, covers his lower half
  const botMid = topMid + h * 0.58;           // outside bottom of the sling
  const H = botMid + 16;
  const L = 10 + span * 0.12, R = W - 10 - span * 0.12;
  const c = (mid: number) => 2 * mid - ropeY; // quadratic control for a given low point
  const lens = (upper: number, lower: number) => `M${L} ${ropeY} Q${W / 2} ${c(upper)} ${R} ${ropeY} Q${W / 2} ${c(lower)} ${L} ${ropeY} Z`;
  const layer = (z: string, inner: string) => {
    const el = document.createElement('div');
    Object.assign(el.style, { position: 'absolute', left: `${g0.ax - 10 + scrollX}px`, top: `${g0.y - 2 + scrollY}px`, width: `${W}px`, height: `${H}px`, zIndex: z, pointerEvents: 'none' });
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="100%" fill="none" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
    config.pageLayer(Number(z)).appendChild(el);
    onCleanup(() => el.remove());
    return el;
  };
  const back = layer('45', `
    <circle class="hk1" cx="10" cy="5" r="5" fill="#9a958c" opacity="0"/><circle class="hk2" cx="${W - 10}" cy="5" r="5" fill="#9a958c" opacity="0"/>
    <path class="rope1" d="M10 5 L${L} ${ropeY}" stroke="#c9a27a" stroke-width="3" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>
    <path class="rope2" d="M${W - 10} 5 L${R} ${ropeY}" stroke="#c9a27a" stroke-width="3" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>
    <path class="sling" d="${lens(topMid, botMid)}" fill="#b8472a" opacity="0"/>`);
  const front = layer('55', `
    <defs><pattern id="hm-stripes" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(90)"><rect width="7" height="14" fill="#e2572b"/><rect x="7" width="7" height="14" fill="#ffcf5c"/></pattern></defs>
    <path class="sling" d="${lens(lipMid, botMid)}" fill="url(#hm-stripes)" stroke="#b8472a" stroke-width="3" opacity="0"/>`);
  const q = (el: HTMLElement, sel: string) => el.querySelector(sel) as SVGElement;
  await fromBack(bot, t, 'holding');
  for (const [hook, x] of [['.hk1', g0.ax], ['.hk2', g0.bx]] as const) {
    await flyTo(() => { const g = geo(); return toOffset((hook === '.hk1' ? g.ax : g.bx) - w * 0.72, g.y - h * 0.15); }, 700); live(t);
    setMood(bot, 'holding', 'fixing');
    await step(t, 245);
    sparks(x, g0.y + 5, -Math.PI / 2);
    q(back, hook).setAttribute('opacity', '1');
    await step(t, 300);
    setMood(bot, 'holding');
  }
  await toBack(bot, t, 'holding');
  for (const r of ['.rope1', '.rope2']) q(back, r).animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 350, fill: 'forwards' });
  await step(t, 360);
  for (const el of [back, front]) q(el, '.sling').animate([{ opacity: 0, transform: 'scaleY(0.2)', transformOrigin: `50% ${ropeY}px` }, { opacity: 1, transform: 'none', transformOrigin: `50% ${ropeY}px` }], { duration: 420, easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)', fill: 'forwards' });
  await step(t, 480);

  // 2) Climbs in and lies down across the sling (head left); night = nightcap.
  if (isNight()) bot.svg.classList.add('acc-nightcap');
  const lieY = (topMid + lipMid) / 2 + h * 0.04;  // his centre, nestled between the layers
  const bed = () => { const g = geo(); return toOffset(g.cx - w / 2, g.y - 2 + lieY - h * 0.62); };
  await flyTo(bed, 700); live(t);
  setMood(bot, 'nap');
  bot.flightLook = { x: 0, y: MAX_PUPIL * 0.4 };
  // Gentle swing: hammock and Pip move together (same function of time).
  const t0 = performance.now();
  const swing = (now: number) => Math.sin((now - t0) / 900) * 4;
  setPose('', (now) => ({ rot: -82, dx: swing(now), pivotY: 0.62 }));
  let swinging = true;
  const sway = () => {
    if (!swinging) return;
    const dx = swing(performance.now());
    back.style.transform = front.style.transform = `translateX(${dx}px)`;
    requestAnimationFrame(sway);
  };
  requestAnimationFrame(sway);
  onCleanup(() => { swinging = false; });
  await snooze(bot, t, awake);
  swinging = false;

  // 3a) Sometimes a rope snaps and he tumbles out.  3b) Usually he wakes, climbs out, packs up.
  if (Math.random() < 0.35) {
    for (const el of [back, front]) el.animate([{ transform: 'none' }, { transform: 'rotate(16deg)', offset: 0.3 }, { transform: 'rotate(11deg)' }], { duration: 600, easing: 'cubic-bezier(0.3, 1.3, 0.5, 1)', fill: 'forwards' });
    q(back, '.rope1').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' });
    setMood(bot, 'startle', 'scared');
    bot.ant.v += 14;
    const fall0 = performance.now();
    setPose('', (now) => { const k = Math.min(1, (now - fall0) / 450); return { rot: -82 + 140 * k, dy: 70 * k * k, pivotY: 0.62 }; });
    await step(t, 480);
    const r = bot.svg.getBoundingClientRect();
    dust(r.left + r.width / 2, r.bottom);
    setPose('');
    setMood(bot, 'embarrassed');
    bot.flightLook = { x: MAX_PUPIL * 0.7, y: MAX_PUPIL * 0.4 };
    await step(t, 1200);
  } else {
    // Wakes, sits up (turning upright as he lifts out) and hops out beside the hammock
    // BEFORE yawning/stretching, so he's never standing inside the fabric.
    setMood(bot, 'startle'); bot.ant.v += 8; bot.flightLook = null;
    await step(t, 350);
    const up0 = performance.now();
    setPose('', (now) => ({ rot: -82 * (1 - Math.min(1, (now - up0) / 450)), dy: -h * 0.25 * Math.min(1, (now - up0) / 450), pivotY: 0.62 }));
    await step(t, 460);
    await flyTo(() => { const g = geo(); return toOffset(g.ax - w * 1.05, g.y + 6); }, 650); live(t);
    setMood(bot, 'yawn'); await step(t, 1000);
    setMood(bot, 'stretch'); await step(t, 900);
    setMood(bot);
  }
  // Packs it all up.
  bot.svg.classList.remove('acc-nightcap');
  await flyTo(() => { const g = geo(); return toOffset(g.cx - w / 2, g.y + 4); }, 600); live(t);
  for (const el of [back, front]) el.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(0.2)' }], { duration: 450, fill: 'forwards' });
  await fromBack(bot, t, 'holding');
  await step(t, 200);
  await toBack(bot, t, 'holding');
  back.remove(); front.remove();
  await goToSpot(); live(t);
}

Object.assign(skits, {
  dressUp: { fn: dressUp, dock: false, big: false },
  dance: { fn: dance, dock: true, big: true },
  chase: { fn: chase, dock: true, big: false, auto: false },
  thumbs: { fn: thumbs, dock: false, big: false, auto: false },
  welcome: { fn: welcome, dock: false, big: false, auto: false },
  highlight: { fn: highlight, dock: true, big: false, auto: false },
  nap: { fn: nap, dock: false, big: false, auto: false, anyPose: true },
});

/** Dev: pretend you've been idle a long time (nap plays now). */
export function forceNap() { lastActivity = 0; }

/** Dev: let dressUp swap now, ignoring the "keeps it on a while" timer. */
export function resetWear() { wearUntil = 0; }

let triggersOn = false;
/** Page triggers: a fast cursor swoosh (chase), hovering him (wave), copy (thumbs), coming back to the tab (welcome). */
export function startFunTriggers() {
  const mascot = () => bots.find((b) => b.svg.hasAttribute('data-dock'));
  if (triggersOn || reduced || !mascot()) return;
  triggersOn = true;
  const roaming = () => !!pilot.bot && !pilot.busy && !brainBusy();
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
    // Retargeted out of a shadow root, his own svg shows up as its host: compare by containment.
    if ((target === bot.svg || bot.svg.contains(target) || target.contains(bot.svg)) && performance.now() - lastHoverWave > 3000) {
      lastHoverWave = performance.now();
      bot.svg.classList.add('waving');
      setTimeout(() => bot.svg.classList.remove('waving'), 900);
    } else if (target.closest?.(config.buttons)) {
      bot.svg.classList.add('interested');
      target.addEventListener('pointerout', () => bot.svg.classList.remove('interested'), { once: true });
    }
  });

  // 24. Copy -> thumbs-up.
  document.addEventListener('copy', () => run('thumbs'));

  // 25. Welcome back after being away a while.
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = performance.now(); return; }
    if (hiddenAt && performance.now() - hiddenAt > 8000) setTimeout(() => run('welcome'), 600);
  });
  // 22. Highlight selected text (after the selection settles).
  let selTimer = 0;
  document.addEventListener('selectionchange', () => {
    clearTimeout(selTimer);
    selTimer = window.setTimeout(() => {
      const sel = getSelection();
      if (!sel || sel.isCollapsed || sel.toString().trim().length < 4 || !roaming()) return;
      if (sel.anchorNode?.parentElement?.closest(config.ignore)) return;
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
}
