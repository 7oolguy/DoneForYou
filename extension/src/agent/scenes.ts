// Pip acts out every agent command, with a few variants each (never the same twice in a row):
//   find      found: detective (police cap + flashlight beam + spotlight) or magnifier;
//             off screen: flies out that way, comes back with a remote, aims it at the
//             scrollbar, the page scrolls to it; not found: flashlight sweep that flickers
//             out, rummaging his pockets, or a magnifier hunt that comes up empty
//   read      glasses + book, or a flashlight scan down the page
//   click     poke, stomp on it, or a wrench tap (a ripple where it clicks)
//   type      letters fly from his pen into the field, or he dictates and they drop in
//   scroll    remote aimed at the scrollbar, lifting the page, or an elevator ride
//   go        waves goodbye, or packs a box and flies off
// Scenes are skits (they wait their turn, cancel cleanly); the real action runs at the
// right beat (doIt) and always runs exactly once, scene or not.
import { skits, forcePlay, skitState, abortSkit, armTo, step, setMood, fromBack, toBack, overlay, sparks, dust, lookAt, MOODS, onCleanup } from '@dfy/pip-core/skits';
import { pilot, flyTo, toOffset, origin, setPose, haltFlight } from '@dfy/pip-core/pilot';
import { MAX_PUPIL, type Bot } from '@dfy/pip-core/mascot';
import { say } from '@dfy/pip-core/fx';
import type { Action, ActionResult } from './protocol';

MOODS.push('hold-driver', 'screwing', 'hold-thumb', 'front', 'hold-flashlight', 'hold-remote', 'hold-magnifier', 'hold-pen', 'hold-book', 'hold-box', 'reading', 'point-r', 'point-l',
  'carry', 'present', 'waving', 'grunt', 'interested', 'boost', 'fixing');

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const vw = () => document.documentElement.clientWidth;
const vh = () => document.documentElement.clientHeight;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const last = new Map<string, string>();
/** A variant for this scene, not the one used last time. */
function variant<T extends string>(scene: string, options: T[]): T {
  const pool = options.length > 1 ? options.filter((o) => o !== last.get(scene)) : options;
  const v = pickOne(pool);
  last.set(scene, v);
  return v;
}

// ---- What the running scene is about ----------------------------------------------------------
type Target = { rect: () => DOMRect; rects: () => DOMRect[] };
type Ctx = { action: Action; el: Element | null; target: Target | null; others: Target[]; count: number; doIt: () => Promise<ActionResult> };
const targetOf = (x: Element | Range): Target => ({ rect: () => x.getBoundingClientRect(), rects: () => [...x.getClientRects()].filter((r) => r.width > 0) });
let ctx: Ctx | null = null;

/** Accessory on for this scene only (taken off when it ends or is cancelled). */
function wear(bot: Bot, acc: string) {
  if (bot.svg.classList.contains(acc)) return;
  bot.svg.classList.add(acc);
  onCleanup(() => bot.svg.classList.remove(acc));
}
/** Center of a prop's tip (.it-xxx .tip) on screen. */
function tip(bot: Bot, prop: string) {
  const r = bot.svg.querySelector(`.arm-r .it-${prop} .tip`)?.getBoundingClientRect();
  if (r && r.width + r.height > 0) return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  const b = bot.svg.getBoundingClientRect();
  return { x: b.right, y: b.top + b.height * 0.55 };
}
/** Stand left of something (right hand toward it), or above it when there's no room. */
function beside(el: Element | Target, gap = 24) {
  const r = el instanceof Element ? el.getBoundingClientRect() : el.rect(), { width: w, height: h } = origin();
  const left = r.left - w - gap >= 0 ? r.left - w - gap : clamp(r.left, 0, vw() - w);
  const top = r.left - w - gap >= 0 ? clamp(r.top + r.height / 2 - h * 0.6, 0, vh() - h) : clamp(r.top - h - 10, 0, vh() - h);
  return toOffset(left, top);
}
const onScreen = (t: Target) => { const r = t.rect(); return r.bottom > 40 && r.top < vh() - 40; };

// ---- Effects (all in his own layer, cleaned up with the scene) -----------------------------------
function beam(from: { x: number; y: number }, r: DOMRect, color = 'rgba(255, 226, 122, 0.42)') {
  const el = overlay(0, 0, vw(), vh());
  Object.assign(el.style, { background: `linear-gradient(90deg, ${color}, rgba(255,226,122,0.12))`, zIndex: '46' });
  const aim = (to: DOMRect) => { el.style.clipPath = `polygon(${from.x}px ${from.y - 3}px, ${to.left}px ${to.top - 6}px, ${to.right + 6}px ${to.top - 6}px, ${to.right + 6}px ${to.bottom + 6}px, ${to.left}px ${to.bottom + 6}px, ${from.x}px ${from.y + 3}px)`; };
  aim(r);
  return { el, aim };
}
function spotlight(target: Target, others: Target[] = []) {
  const pad = 5, rects = target.rects().length ? target.rects() : [target.rect()];
  const holes = rects.map((r) => `M${r.left - pad} ${r.top - pad} h${r.width + pad * 2} v${r.height + pad * 2} h-${r.width + pad * 2} Z`).join(' ');
  const dim = overlay(0, 0, vw(), vh());
  Object.assign(dim.style, { background: 'rgba(20, 18, 15, 0.36)', zIndex: '45', clipPath: `path(evenodd, 'M0 0 H${vw()} V${vh()} H0 Z ${holes}')` });
  dim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, fill: 'forwards' });
  for (const r of rects) {
    const ring = overlay(r.left - pad, r.top - pad, r.width + pad * 2, r.height + pad * 2);
    Object.assign(ring.style, { borderRadius: '4px', background: 'rgba(255, 214, 0, 0.35)', boxShadow: '0 0 0 2px #ffcf5c, 0 0 14px 4px rgba(255,207,92,0.55)', zIndex: '47' });
    ring.animate([{ transform: 'scale(1.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 350, easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)', fill: 'forwards' });
  }
  for (const o of others.slice(0, 30)) for (const q of o.rects()) {   // the other matches on screen: marker strokes
    if (q.bottom < 0 || q.top > vh()) continue;
    const m = overlay(q.left - 2, q.top + q.height * 0.1, q.width + 4, q.height * 0.85);
    Object.assign(m.style, { background: 'rgba(255, 214, 0, 0.3)', borderRadius: '3px', zIndex: '47' });
  }
  return () => { dim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }); };
}
function ripple(el: Element) {
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  for (let i = 0; i < 2; i++) {
    const c = overlay(x - 20, y - 20, 40, 40);
    Object.assign(c.style, { border: '3px solid #e2572b', borderRadius: '50%', zIndex: '47' });
    c.animate([{ transform: 'scale(0.3)', opacity: 1 }, { transform: 'scale(1.8)', opacity: 0 }], { duration: 500, delay: i * 120, easing: 'ease-out', fill: 'forwards' });
  }
}
/** IR waves from the remote toward a point (the scrollbar). */
function signal(from: { x: number; y: number }, to: { x: number; y: number }) {
  for (let i = 0; i < 3; i++) {
    const s = overlay(from.x - 10, from.y - 10, 20, 20);
    Object.assign(s.style, { border: '3px solid #7fe3ff', borderRadius: '50%', borderLeftColor: 'transparent', borderBottomColor: 'transparent', transform: 'rotate(45deg)', zIndex: '52' });
    s.animate([{ transform: 'translate(0,0) rotate(45deg) scale(0.6)', opacity: 1 }, { transform: `translate(${to.x - from.x}px, ${to.y - from.y}px) rotate(45deg) scale(1.4)`, opacity: 0 }],
      { duration: 600, delay: i * 160, easing: 'ease-out', fill: 'forwards' });
  }
}
/** Radar pings: rings out from his antenna tip, toward a point (found) or all around (searching). */
function ping(bot: Bot, to?: { x: number; y: number }) {
  const a = bot.svg.querySelector('.antenna')?.getBoundingClientRect() ?? bot.svg.getBoundingClientRect();
  const x = a.left + a.width / 2, y = a.top + 6;
  for (let i = 0; i < 3; i++) {
    const r = overlay(x - 14, y - 14, 28, 28);
    Object.assign(r.style, { border: '2px solid rgba(127, 227, 255, 0.9)', borderRadius: '50%', zIndex: '52' });
    const end = to ? `translate(${to.x - x}px, ${to.y - y}px) scale(1.6)` : 'scale(9)';
    r.animate([{ transform: 'scale(0.4)', opacity: 1 }, { transform: end, opacity: 0 }], { duration: to ? 700 : 1100, delay: i * 220, easing: 'ease-out', fill: 'forwards' });
  }
}

/** Text that flies from a point into a field, one letter after another. */
async function letters(t: number, text: string, from: { x: number; y: number }, field: Element, gap = 55) {
  const r = field.getBoundingClientRect();
  const shown = text.length > 24 ? `${text.slice(0, 22)}…` : text;
  for (let i = 0; i < shown.length; i++) {
    const ch = overlay(from.x, from.y, 12, 18);
    Object.assign(ch.style, { font: '700 15px/18px system-ui, sans-serif', color: '#e2572b', width: 'auto', zIndex: '52', textShadow: '0 1px 0 #fff' });
    ch.textContent = shown[i];
    const tx = Math.min(r.left + 8 + i * 9, r.right - 12) - from.x, ty = r.top + r.height / 2 - 9 - from.y;
    ch.animate([{ transform: 'translate(0,0) scale(0.6)' }, { transform: `translate(${tx * 0.5}px, ${ty - 40}px) scale(1.2)`, offset: 0.5 }, { transform: `translate(${tx}px, ${ty}px)`, opacity: 0.2 }],
      { duration: 520, easing: 'ease-in-out', fill: 'forwards' });
    await step(t, gap);
  }
  await step(t, 450);
}

// ---- Scenes --------------------------------------------------------------------------------------
/** Off screen: out that way, back with the remote, aim at the scrollbar, the page scrolls to it. */
async function fetchIntoView(bot: Bot, t: number, el: Target) {
  const { width: w, height: h } = origin();
  const down = el.rect().top > vh() / 2;
  setMood(bot, 'interested');
  say(bot.svg, pickOne([down ? 'Further down…' : 'Further up…', 'Not on screen. Hang on.', 'Out of sight. Be right back!']), 1100);
  await step(t, 450);
  const me = bot.svg.getBoundingClientRect();
  await flyTo(toOffset(me.left, down ? vh() + 60 : -h - 60), 550);
  await step(t, 300);
  setMood(bot, 'hold-remote');
  await flyTo(toOffset(vw() - w - 36, vh() / 2 - h / 2), 550);
  setMood(bot, 'hold-remote', 'point-r');
  await step(t, 350);
  signal(tip(bot, 'remote'), { x: vw() - 6, y: down ? vh() * 0.7 : vh() * 0.3 });
  scrollBy({ top: el.rect().top + el.rect().height / 2 - vh() / 2, behavior: 'smooth' });
  for (let i = 0; i < 25 && !onScreen(el); i++) await step(t, 100);
  await step(t, 250);
  setMood(bot);
}

async function findFound(bot: Bot, t: number) {
  const { target: el, others, count } = ctx!;
  if (!el) return;
  if (!onScreen(el)) await fetchIntoView(bot, t, el);
  const how = variant('find', ['detective', 'magnifier', 'radar']);
  if (how === 'detective') {
    wear(bot, 'acc-police');
    await fromBack(bot, t, 'hold-flashlight');
    await flyTo(() => beside(el), 600);
    setMood(bot, 'hold-flashlight', 'point-r');
    await step(t, 350);
    const b = beam(tip(bot, 'flashlight'), el.rect());
    const off = spotlight(el, others);
    lookAt(bot, el.rect().left, el.rect().top);
    say(bot.svg, count > 1 ? `Found ${count}! This one first.` : pickOne(['Found it!', 'There you are.', 'Got it!']), 1700);
    await step(t, 2300);
    off(); b.el.remove();
    setMood(bot, 'hold-flashlight');
    await toBack(bot, t, 'hold-flashlight');
  } else if (how === 'radar') {
    setMood(bot, 'interested');
    for (let i = 0; i < 3; i++) { bot.ant.v += 9; ping(bot); await step(t, 380); }
    const c = el.rect();
    ping(bot, { x: c.left + c.width / 2, y: c.top + c.height / 2 });
    bot.flightLook = { x: Math.sign(c.left - bot.svg.getBoundingClientRect().left) * MAX_PUPIL, y: 0 };
    await step(t, 600);
    await flyTo(() => beside(el), 600);
    setMood(bot, 'point-r', 'happy');
    const off = spotlight(el, others);
    say(bot.svg, count > 1 ? `Blip! ${count} on the radar.` : pickOne(['Blip! Got a signal.', 'Radar says: here!', 'Ping! Found it.']), 1700);
    await step(t, 2300);
    off();
    bot.flightLook = null;
  } else {
    await fromBack(bot, t, 'hold-magnifier');
    await flyTo(() => beside(el, 4), 600);
    setMood(bot, 'hold-magnifier', 'point-r', 'interested');
    await step(t, 400);
    const off = spotlight(el, others);
    setMood(bot, 'hold-magnifier', 'point-r', 'happy');
    bot.ant.v += 6;
    say(bot.svg, count > 1 ? `Aha! ${count} of them.` : pickOne(['Aha!', 'Elementary.', 'Right here!']), 1700);
    await step(t, 1900);
    off();
    setMood(bot, 'hold-magnifier');
    await toBack(bot, t, 'hold-magnifier');
  }
}

async function findNone(bot: Bot, t: number) {
  const how = variant('find-none', ['flicker', 'pockets', 'hunt', 'radar']);
  if (how === 'flicker') {
    wear(bot, 'acc-police');
    await fromBack(bot, t, 'hold-flashlight');
    setMood(bot, 'hold-flashlight', 'point-r');
    await step(t, 420);
    const from = tip(bot, 'flashlight');
    const b = beam(from, new DOMRect(vw() * 0.1, vh() * 0.2, 80, 80));
    const t0 = performance.now();
    while (performance.now() - t0 < 1800) {          // sweep across the page
      const k = (performance.now() - t0) / 1800, x = vw() * (0.1 + 0.8 * k), y = vh() * (0.25 + 0.4 * Math.sin(k * Math.PI));
      b.aim(new DOMRect(x, y, 80, 80));
      bot.flightLook = { x: (k * 2 - 1) * MAX_PUPIL, y: 0 };
      await step(t, 40);
    }
    for (const o of [0, 1, 0, 1, 0]) { b.el.style.opacity = String(o); await step(t, 110); } // flickers out
    b.el.remove();
    setMood(bot, 'present', 'embarrassed');
    say(bot.svg, pickOne(['Nothing here…', 'Not on this page.', 'Nope. Nowhere.']), 1800);
    await step(t, 1600);
    setMood(bot, 'hold-flashlight');
    await toBack(bot, t, 'hold-flashlight');
  } else if (how === 'radar') {
    setMood(bot, 'interested');
    for (let i = 0; i < 4; i++) { bot.ant.v += 9; ping(bot); await step(t, 450); }
    setMood(bot, 'present', 'embarrassed');
    say(bot.svg, pickOne(['No blips. It’s not here.', 'Radar’s quiet. Nothing.', 'Zero signal on this page.']), 1800);
    await step(t, 1600);
  } else if (how === 'pockets') {
    setMood(bot, 'reach-back');
    bot.flightLook = { x: MAX_PUPIL * 0.9, y: MAX_PUPIL * 0.2 };
    await step(t, 1200);
    setMood(bot, 'present', 'scared');
    bot.flightLook = { x: 0, y: 0 };
    say(bot.svg, pickOne(["Not in my pockets either.", "Can't find it, sorry.", 'Is it on another page?']), 1900);
    await step(t, 1800);
  } else {
    await fromBack(bot, t, 'hold-magnifier');
    const { width: w, height: h } = origin();
    for (const [fx, fy] of [[0.2, 0.3], [0.7, 0.5], [0.35, 0.7]]) {
      await flyTo(toOffset(vw() * fx - w / 2, vh() * fy - h / 2), 600);
      setMood(bot, 'hold-magnifier', 'point-r', 'interested');
      await step(t, 500);
      setMood(bot, 'hold-magnifier');
    }
    setMood(bot, 'hold-magnifier', 'embarrassed');
    say(bot.svg, pickOne(['Hmm. No sign of it.', "It isn't here.", 'Case closed: not found.']), 1800);
    await step(t, 1600);
    await toBack(bot, t, 'hold-magnifier');
  }
}

async function readScene(bot: Bot, t: number) {
  const n = ctx!.count;
  const how = variant('read', ['book', 'scan', 'speed']);
  if (how === 'speed') {
    await fromBack(bot, t, 'hold-book');
    for (let i = 0; i < 6; i++) { setMood(bot, 'hold-book', 'reading', i % 2 ? 'grunt' : 'interested'); bot.flightLook = { x: (i % 2 ? 1 : -1) * MAX_PUPIL, y: MAX_PUPIL * 0.5 }; await step(t, 160); }
    bot.flightLook = null;
    setMood(bot, 'hold-book', 'happy');
    say(bot.svg, `Speed-read! ${n} things to click or fill.`, 1800);
    await step(t, 1000);
    await toBack(bot, t, 'hold-book');
    return;
  }
  if (how === 'book') {
    wear(bot, 'acc-glasses');
    await fromBack(bot, t, 'hold-book');
    setMood(bot, 'hold-book', 'reading');
    bot.flightLook = { x: 0, y: MAX_PUPIL * 0.6 };
    await step(t, 1400);
    say(bot.svg, `Read it. ${n} things to click or fill.`, 1800);
    await step(t, 900);
    bot.flightLook = null;
    setMood(bot, 'hold-book');
    await toBack(bot, t, 'hold-book');
  } else {
    await fromBack(bot, t, 'hold-flashlight');
    setMood(bot, 'hold-flashlight', 'point-r');
    await step(t, 420);
    const b = beam(tip(bot, 'flashlight'), new DOMRect(vw() * 0.2, 40, vw() * 0.6, 30));
    for (let k = 0; k <= 1; k += 0.05) { b.aim(new DOMRect(vw() * 0.2, 40 + (vh() - 120) * k, vw() * 0.6, 30)); await step(t, 50); }
    b.el.remove();
    say(bot.svg, `Scanned. ${n} things to click or fill.`, 1800);
    setMood(bot, 'hold-flashlight');
    await toBack(bot, t, 'hold-flashlight');
  }
}

async function clickScene(bot: Bot, t: number) {
  const el = ctx!.el!;
  const how = variant('click', ['poke', 'stomp', 'wrench', 'thumb']);
  if (how === 'thumb') {
    await flyTo(() => beside(el, 2), 650);
    setMood(bot, 'front', 'hold-thumb');
    await armTo(bot, t, -40, 300, 1.2);              // thumb up, then press
    await armTo(bot, t, 20, 140, 0);
    ripple(el);
    await ctx!.doIt();
    await armTo(bot, t, 0, 300, 0.8);
    setMood(bot, 'happy');
    await step(t, 500);
    return;
  }
  if (how === 'stomp') {
    const r = el.getBoundingClientRect(), { width: w, height: h } = origin();
    await flyTo(toOffset(clamp(r.left + r.width / 2 - w / 2, 0, vw() - w), clamp(r.top - h * 0.9, 0, vh() - h)), 700);
    setMood(bot, 'happy');                           // hop: lands on it
    await step(t, 380);
    ripple(el); dust(r.left + r.width / 2, r.top);
    await ctx!.doIt();
    await step(t, 500);
  } else {
    if (how === 'wrench') await fromBack(bot, t, 'holding');
    await flyTo(() => beside(el, 2), 700);
    if (how === 'wrench') setMood(bot, 'holding', 'fixing'); else setMood(bot, 'point-r');
    await step(t, how === 'wrench' ? 245 : 380);
    const r = el.getBoundingClientRect();
    if (how === 'wrench') sparks(r.left + 4, r.top + r.height / 2, Math.PI); else setMood(bot, 'point-r', 'grunt');
    ripple(el);
    await ctx!.doIt();
    await step(t, 450);
    if (how === 'wrench') { setMood(bot, 'holding'); await toBack(bot, t, 'holding'); }
  }
  setMood(bot, 'happy');
  await step(t, 500);
}

async function typeScene(bot: Bot, t: number) {
  const el = ctx!.el!, a = ctx!.action as Extract<Action, { name: 'type' }>;
  const how = variant('type', ['pen', 'dictate', 'stamp']);
  if (how === 'stamp') {
    await flyTo(() => beside(el, 8), 650);
    setMood(bot, 'grunt');
    const r = el.getBoundingClientRect(), shown = a.text.length > 24 ? `${a.text.slice(0, 22)}…` : a.text;
    for (let i = 0; i < shown.length; i++) {
      const ch = overlay(Math.min(r.left + 8 + i * 9, r.right - 12), r.top + r.height / 2 - 10, 12, 20);
      Object.assign(ch.style, { font: '700 15px/20px system-ui, sans-serif', color: '#e2572b', width: 'auto', zIndex: '52' });
      ch.textContent = shown[i];
      ch.animate([{ transform: 'scale(2.2)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.4 }, { opacity: 0 }], { duration: 700, fill: 'forwards' });
      bot.ant.v += 1.5;
      await step(t, 60);
    }
    await step(t, 350);
    await ctx!.doIt();
  } else if (how === 'pen') {
    await fromBack(bot, t, 'hold-pen');
    await flyTo(() => beside(el, 8), 700);
    setMood(bot, 'hold-pen', 'screwing');
    const p = bot.svg.querySelector('.arm-r .it-pen')?.getBoundingClientRect();
    await letters(t, a.text, p ? { x: p.left + p.width / 2, y: p.bottom } : tip(bot, 'pen'), el);
    await ctx!.doIt();
    setMood(bot, 'hold-pen');
    await toBack(bot, t, 'hold-pen');
  } else {
    await flyTo(() => beside(el, 8), 700);
    setMood(bot, 'interested');
    const bubble = say(bot.svg, a.text.length > 30 ? `${a.text.slice(0, 28)}…` : a.text, 1600);
    await step(t, 500);
    const b = bubble.getBoundingClientRect();
    await letters(t, a.text, { x: b.left + 10, y: b.bottom }, el, 40);
    await ctx!.doIt();
  }
  if (a.submit) { ripple(el); say(bot.svg, 'Enter!', 900); }
  setMood(bot, 'happy');
  await step(t, 500);
}

async function scrollScene(bot: Bot, t: number) {
  const a = ctx!.action as Extract<Action, { name: 'scroll' }>;
  const down = a.to === 'down' || a.to === 'bottom' || typeof a.to === 'number';
  const { width: w, height: h } = origin();
  const how = variant('scroll', ['remote', 'lift', 'elevator', 'crank']);
  if (how === 'remote') {
    await fromBack(bot, t, 'hold-remote');
    await flyTo(toOffset(vw() - w - 36, vh() / 2 - h / 2), 600);
    setMood(bot, 'hold-remote', 'point-r');
    await step(t, 420);
    signal(tip(bot, 'remote'), { x: vw() - 6, y: down ? vh() * 0.7 : vh() * 0.3 });
    await ctx!.doIt();
    await step(t, 900);
    setMood(bot, 'hold-remote');
    await toBack(bot, t, 'hold-remote');
  } else if (how === 'crank') {
    await fromBack(bot, t, 'hold-driver');
    await flyTo(toOffset(vw() - w - 30, down ? vh() - h - 20 : 20), 600);
    setMood(bot, 'hold-driver', 'screwing');
    const gear = overlay(vw() - 34, down ? vh() - 60 : 30, 26, 26, '<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M12 2l2 3 3-1 1 3 3 1-1 3 3 2-3 2 1 3-3 1-1 3-3-1-2 3-2-3-3 1-1-3-3-1 1-3-3-2 3-2-1-3 3-1 1-3 3 1z" fill="#c9c4ba" stroke="#6b6860" stroke-width="1.5"/><circle cx="12" cy="12" r="3.5" fill="#6b6860"/></svg>');
    gear.animate([{ transform: 'rotate(0)' }, { transform: `rotate(${down ? 360 : -360}deg)` }], { duration: 900, iterations: 2 });
    await ctx!.doIt();
    await step(t, 1300);
    setMood(bot, 'hold-driver');
    await toBack(bot, t, 'hold-driver');
  } else if (how === 'lift') {
    await flyTo(toOffset(vw() / 2 - w / 2, down ? vh() - h - 10 : 10), 600);
    setMood(bot, 'carry', 'grunt');
    bot.ant.v += 6;
    await ctx!.doIt();
    await step(t, 900);
  } else {
    setPose('hover', (now) => ({ dy: Math.sin(now / 90) * 2 }));
    setMood(bot, 'boost');
    bot.flightLook = { x: 0, y: (down ? 1 : -1) * MAX_PUPIL };
    await ctx!.doIt();
    await step(t, 1000);
    setPose('');
    bot.flightLook = null;
  }
  setMood(bot);
}

async function goScene(bot: Bot, t: number) {
  const host = (() => { try { return new URL((ctx!.action as Extract<Action, { name: 'navigate' }>).url).host.replace(/^www\./, ''); } catch { return ''; } })();
  const how = variant('go', ['wave', 'box', 'zoom']);
  if (how === 'zoom') {
    setMood(bot, 'boost', 'happy');
    say(bot.svg, host ? `To ${host}!` : 'Off we go!', 1000);
    bot.ant.v += 10;
    await step(t, 600);
    const me = bot.svg.getBoundingClientRect();
    await flyTo(toOffset(me.left, -origin().height - 80), 450);
  } else if (how === 'wave') {
    setMood(bot, 'waving', 'happy');
    say(bot.svg, host ? `Off to ${host}!` : 'See you there!', 1400);
    await step(t, 1100);
  } else {
    await fromBack(bot, t, 'hold-box');
    say(bot.svg, 'Packing up…', 1000);
    const me = bot.svg.getBoundingClientRect();
    await flyTo(toOffset(me.left, -origin().height - 60), 700);
  }
  await ctx!.doIt();
}

Object.assign(skits, Object.fromEntries(Object.entries({
  agentFind: findFound, agentFindNone: findNone, agentRead: readScene, agentClick: clickScene,
  agentType: typeScene, agentScroll: scrollScene, agentGo: goScene,
}).map(([k, fn]) => [k, { fn, dock: false, big: false, auto: false, anyPose: true }])));

// ---- Entry point --------------------------------------------------------------------------------
/**
 * Run an agent action with Pip's scene around it (when he's on this page). `resolve` turns
 * an element number into the element. The action itself runs exactly once either way.
 */
export async function perform(action: Action, run: (a: Action) => Promise<ActionResult>, resolve: (id: number) => Element | null, here: boolean, words: () => Range[] = () => []): Promise<ActionResult> {
  let result: ActionResult | null = null;
  const doIt = async () => (result ??= await run(action));
  if (!here || !pilot.bot) return doIt();

  let name: string, el: Element | null = null, target: Target | null = null, others: Target[] = [], count = 0;
  if (action.name === 'find' || action.name === 'read_page') {
    const r = await doIt();                          // instant: know what's there, then act it out
    const data = r.ok ? r.data : null;
    const ids = (action.name === 'find' ? (data as { id: number }[] | null) : (data as { elements: { id: number }[] } | null)?.elements) ?? [];
    count = ids.length;
    if (action.name === 'read_page') name = 'agentRead';
    else {
      // The words themselves first (like Ctrl+F); an element only when the match is in a
      // label (aria-label, placeholder...) rather than visible text.
      const hits: Target[] = words().map(targetOf);
      if (!hits.length) hits.push(...ids.map((x) => resolve(x.id)).filter((e): e is Element => !!e).map(targetOf));
      target = hits[0] ?? null; others = hits.slice(1);
      count = Math.max(count, hits.length);
      name = target ? 'agentFind' : 'agentFindNone';
    }
  } else if (action.name === 'click' || action.name === 'type') {
    el = resolve(action.id);
    if (!el) return doIt();                          // let the action report the error
    name = action.name === 'click' ? 'agentClick' : 'agentType';
  } else name = action.name === 'scroll' ? 'agentScroll' : 'agentGo';

  ctx = { action, el, target: target ?? (el ? targetOf(el) : null), others, count, doIt };
  pilot.steady = true;                               // he scrolls the page himself: no wind gusts
  if (skitState().running) abortSkit();              // you asked: drop what he was doing
  haltFlight();
  try { if (await forcePlay(name)) while (skitState().running) await sleep(100); }
  finally { pilot.steady = false; ctx = null; }
  return doIt();                                     // no-op if the scene already did it
}
