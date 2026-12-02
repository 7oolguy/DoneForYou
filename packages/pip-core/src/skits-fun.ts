// Visitor skits (shared: site + extension): chase the cursor, thumbs-up when you copy,
// welcome back to the tab, costume change + dance, and putting on a hat or glasses.
// Registered on import; startFunTriggers() wires their page triggers.
import { bots, reduced, pointer, MAX_PUPIL, type Bot } from './mascot';
import { pilot, flyTo, toOffset, setPose, goToSpot, origin } from './pilot';
import { brainBusy, twinkle } from './brain';
import { say } from './fx';
import { config } from './config';
import { skits, run, step, Aborted, currentToken, overlay, dust, lookAt, setMood, armTo, MOODS } from './skits';

MOODS.push('costume-on', 'dancing', 'waving', 'interested', 'hold-thumb');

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

Object.assign(skits, {
  dressUp: { fn: dressUp, dock: false, big: false },
  dance: { fn: dance, dock: true, big: true },
  chase: { fn: chase, dock: true, big: false, auto: false },
  thumbs: { fn: thumbs, dock: false, big: false, auto: false },
  welcome: { fn: welcome, dock: false, big: false, auto: false },
});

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
}
