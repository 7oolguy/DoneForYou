// Extras that make him feel alive:
//  1. Token coins: he finds shiny tokens on the page and pockets them (belly counter).
//  5. Beating the AI: a little AI bot is still "Generating..." when he shows up with the tool.
//  2. Building a tool live: assembles parts on a card, first test fails, second works.
// 15. Throwing him: grab, drag (he dangles and swings), let go: physics, bounces, dizzy, laughs.
// 21. Hide and seek: hides behind a card with his antenna poking out; find him.
import { bots, reduced, MAX_PUPIL, comeHome, robotOff, type Bot } from '@dfy/pip-core/mascot';
import { pilot, flyTo, haltFlight, toOffset, setPose, goToSpot, origin } from '@dfy/pip-core/pilot';
import { isClear, twinkle, remember, brainBusy } from '@dfy/pip-core/brain';
import { CARDS } from './pip-site';
import { add as addTokens, reset as resetTokens, type TokenEvent } from './tokens';
import {
  skits, run, step, Aborted, currentToken, onCleanup, overlay, sparks, dust, lookAt,
  setMood, fromBack, toBack, armTo, MOODS, pt, isRunning, forcePlay, devButton, onCard,
} from './mascot-skits';

MOODS.push('dragging', 'hold-pig');

const vw = () => document.documentElement.clientWidth;
const vh = () => document.documentElement.clientHeight;
const live = (t: number) => { if (t !== currentToken()) throw new Aborted(); };
const size = () => { const o = origin(); return { w: o.width, h: o.height }; };
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const mascot = () => bots.find((b) => b.svg.hasAttribute('data-dock'));
const onView = (el: Element, pad = 60) => { const r = el.getBoundingClientRect(); return r.top > pad && r.bottom < vh() - pad && r.width > 0; };

/** Speech bubble above him (or above any element) for a moment. */
function say(anchor: Element, text: string, ms = 1600) {
  const r = anchor.getBoundingClientRect();
  const b = overlay(0, 0, 10, 10);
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

// =====================================================================================
// 1. Token coins
// =====================================================================================
// The count itself lives in tokens.ts (shared with the pocket UI and downloads).
const addToken = () => addTokens(1);

const COIN_SVG = `<svg viewBox="0 0 40 40" width="100%" height="100%"><circle cx="20" cy="20" r="17" fill="#ffcf5c" stroke="#c98a12" stroke-width="3"/>
  <circle cx="20" cy="20" r="11" fill="none" stroke="#c98a12" stroke-width="2" stroke-dasharray="3 3"/>
  <text x="20" y="26" text-anchor="middle" font-family="ui-monospace, Menlo, monospace" font-weight="800" font-size="16" fill="#c98a12">T</text>
  <path d="M10 13 Q14 8 19 8" stroke="#fffaf2" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`;

let coin: HTMLElement | null = null;
let coinPos = { x: 0, y: 0 }; // page coordinates of the coin centre

/** Drop a shiny coin on a clear spot of the page (sitting on a card's top edge). */
function spawnCoin() {
  if (coin) return;
  const cards = [...document.querySelectorAll<HTMLElement>(CARDS)].filter((c) => onView(c, 120));
  if (!cards.length) return;
  const c = pickOne(cards).getBoundingClientRect();
  const x = c.left + c.width * (0.2 + Math.random() * 0.6), y = c.top - 16;
  coinPos = { x: x + scrollX, y: y + scrollY };
  const el = document.createElement('div');
  Object.assign(el.style, { position: 'absolute', left: `${coinPos.x - 14}px`, top: `${coinPos.y - 14}px`, width: '28px', height: '28px', zIndex: '3', cursor: 'pointer' });
  el.innerHTML = COIN_SVG;
  el.setAttribute('aria-label', 'A spare token');
  el.setAttribute('role', 'button');
  document.body.appendChild(el);
  // Drops in with a bounce, then idles: slow spin (scaleX) + bob.
  el.animate([{ transform: 'translateY(-40px) scale(0.4)', opacity: 0 }, { transform: 'translateY(4px) scale(1.1)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 500, easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)' });
  const svg = el.firstElementChild as SVGSVGElement;
  svg.animate([{ transform: 'scaleX(1) translateY(0)' }, { transform: 'scaleX(0.15) translateY(-3px)' }, { transform: 'scaleX(1) translateY(0)' }], { duration: 1600, iterations: Infinity, easing: 'ease-in-out' });
  coin = el;
  // You can grab it first: it still goes to him, and he's delighted.
  el.addEventListener('click', () => { void collectCoin(true); }, { once: true });
  // He notices it after a moment, and keeps trying until he's free to go get it.
  const tryCollect = () => {
    if (coin !== el) return;
    void run('collect');
    setTimeout(tryCollect, 1500);
  };
  setTimeout(tryCollect, 1800 + Math.random() * 1500);
}

/**
 * Pockets the coin into his piggy bank: pulls the pig from behind his back, holds it out,
 * the coin arcs from where it was into the slot (clink!), the pig jiggles, "+1 · N saved",
 * pig goes back behind his back. `from` = where the coin is now (screen rect).
 */
async function stashCoin(bot: Bot, t: number, from: DOMRect) {
  await fromBack(bot, t, 'hold-pig');
  setMood(bot, 'front', 'hold-pig');
  await armTo(bot, t, 38, 420, 1.1);
  const pig = bot.svg.querySelector('.front-arm .it-pig')!.getBoundingClientRect();
  bot.flightLook = { x: MAX_PUPIL * 0.5, y: MAX_PUPIL * 0.8 };
  const slot = { x: pig.left + pig.width * 0.45, y: pig.top + pig.height * 0.12 };
  const fly = overlay(from.left, from.top, from.width, from.height, COIN_SVG);
  await fly.animate([
    { transform: 'translate(0,0) scale(1)', easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)' },
    { transform: `translate(${(slot.x - from.left - from.width / 2) * 0.5}px, ${Math.min(slot.y, from.top) - from.top - 70}px) scale(0.9) rotate(180deg)`, offset: 0.5, easing: 'cubic-bezier(0.5, 0, 1, 0.6)' },
    { transform: `translate(${slot.x - from.left - from.width / 2}px, ${slot.y - from.top - from.height / 2}px) scale(0.35, 0.12) rotate(360deg)` },
  ], { duration: 700, fill: 'forwards' }).finished.catch(() => {});
  fly.remove();
  live(t);
  const n = addToken();
  sparks(slot.x, slot.y, -Math.PI / 2);           // clink
  for (const a of [30, 46, 32, 40]) await armTo(bot, t, a, 70, 0); // jiggle the pig
  setMood(bot, 'front', 'hold-pig', 'happy');
  say(bot.svg, `+1 \u00b7 ${n} token${n === 1 ? '' : 's'} saved`, 1600);
  await step(t, 1100);
  await armTo(bot, t, 0, 380, 0.8);
  setMood(bot, 'hold-pig');
  await toBack(bot, t, 'hold-pig');
}

/** You clicked the coin before he got there: it hops to him and he stashes it. */
let clickedCoin: DOMRect | null = null;
async function collectCoin(byYou = false) {
  const el = coin;
  if (!el) return;
  coin = null;
  const r = el.getBoundingClientRect();
  el.remove();
  if (byYou) { clickedCoin = r; void forcePlay('stash'); }
}

async function stash(bot: Bot, t: number) {
  const r = clickedCoin;
  clickedCoin = null;
  if (!r) return;
  setMood(bot, 'startle', 'happy');
  say(bot.svg, 'Ooh, thanks!', 1100);
  await step(t, 700);
  setMood(bot);
  await stashCoin(bot, t, r);
  await goToSpot(); live(t);
}

async function collect(bot: Bot, t: number) {
  if (!coin) return;
  const { w, h } = size();
  setMood(bot, 'alert'); bot.ant.v += 8;
  const target = () => ({ x: coinPos.x - scrollX, y: coinPos.y - scrollY });
  const c0 = target();
  lookAt(bot, c0.x, c0.y);
  await step(t, 800);
  setMood(bot);
  // Lands next to the coin, looking at it.
  await flyTo(() => { const c = target(); return toOffset(c.x - w * 1.05, c.y - h * 0.75); }, 900); live(t);
  if (!coin) { setMood(bot); await goToSpot(); live(t); return; }
  const el = coin;
  coin = null;
  const r = el.getBoundingClientRect();
  el.remove();
  await stashCoin(bot, t, r);
  await goToSpot(); live(t);
}

// =====================================================================================
// 5. Beating the AI
// =====================================================================================
const AI_SVG = `<svg viewBox="0 0 90 80" width="100%" height="100%">
  <line x1="45" y1="14" x2="45" y2="5" stroke="#8a96a3" stroke-width="3" stroke-linecap="round"/>
  <circle class="ai-led" cx="45" cy="5" r="3.6" fill="#7fe3ff"/>
  <rect x="20" y="14" width="50" height="38" rx="14" fill="#c3cbd4" stroke="#8a96a3" stroke-width="3"/>
  <rect x="27" y="22" width="36" height="20" rx="8" fill="#26303b"/>
  <g class="ai-eyes" fill="#7fe3ff"><rect x="34" y="28" width="6" height="8" rx="3"/><rect x="50" y="28" width="6" height="8" rx="3"/></g>
  <rect x="26" y="52" width="38" height="12" rx="5" fill="#c3cbd4" stroke="#8a96a3" stroke-width="3"/>
  <path d="M10 78 L18 62 H72 L80 78 Z" fill="#e7eaee" stroke="#8a96a3" stroke-width="2.5" stroke-linejoin="round"/>
  <rect x="30" y="66" width="30" height="3" rx="1.5" fill="#7fe3ff" opacity="0.7"/></svg>`;

/** Chat-style bubble with a tail and three bouncing dots ("typing"). */
function typingBubble(x: number, y: number, label: string) {
  const b = overlay(x, y, 10, 10);
  Object.assign(b.style, {
    width: 'auto', height: 'auto', display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px', borderRadius: '14px 14px 14px 4px',
    background: '#26303b', color: '#cfeffd', font: '600 12px/1 ui-monospace, Menlo, monospace', whiteSpace: 'nowrap', boxShadow: '0 6px 18px rgba(0,0,0,0.25)',
  });
  const dots = document.createElement('span');
  Object.assign(dots.style, { display: 'inline-flex', gap: '3px' });
  for (let i = 0; i < 3; i++) {
    const d = document.createElement('i');
    Object.assign(d.style, { width: '5px', height: '5px', borderRadius: '50%', background: '#7fe3ff', display: 'block' });
    d.animate([{ transform: 'translateY(0)', opacity: 0.4 }, { transform: 'translateY(-4px)', opacity: 1 }, { transform: 'translateY(0)', opacity: 0.4 }],
      { duration: 900, delay: i * 150, iterations: Infinity });
    dots.append(d);
  }
  const text = document.createElement('span');
  text.textContent = label;
  b.append(dots, text);
  b.animate([{ transform: 'translateY(6px) scale(0.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 250, easing: 'ease-out' });
  return { el: b, set: (t: string, showDots = true) => { text.textContent = t; dots.style.display = showDots ? 'inline-flex' : 'none'; } };
}

async function beatAI(bot: Bot, t: number) {
  const { w, h } = size();
  const AW = Math.round(w * 0.95), AH = Math.round(AW * 80 / 90);
  // A clear patch for the AI bot, with room for Pip on its right.
  let spot: { x: number; y: number } | null = null;
  for (let i = 0; i < 14 && !spot; i++) {
    const x = 16 + Math.random() * Math.max(10, vw() - AW - w - 60), y = vh() * (0.32 + Math.random() * 0.36);
    if (isClear(x - (w - AW) / 2, y - (h - AH), [0.4, 0.65, 0.9]) && isClear(x + AW + 12, y + AH - h, [0.2, 0.5, 0.8])) spot = { x, y };
  }
  if (!spot) return;
  const { x: sx, y: sy } = spot;

  // The AI bot slides in from the left and starts "generating" (eyes flicker, LED blinks,
  // progress crawls to 99% and sticks there).
  const ai = overlay(sx, sy, AW, AH, AI_SVG);
  await ai.animate([{ transform: `translateX(${-sx - AW - 20}px)` }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' }).finished.catch(() => {});
  live(t);
  const bob = ai.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-1.5px)' }], { duration: 160, iterations: Infinity, direction: 'alternate' });
  ai.querySelector('.ai-led')?.animate([{ opacity: 1 }, { opacity: 0.2 }], { duration: 400, iterations: Infinity, direction: 'alternate' });
  ai.querySelector('.ai-eyes')?.animate([{ transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }], { duration: 700, iterations: Infinity, direction: 'alternate' });
  const bubble = typingBubble(sx + AW * 0.15, sy - 36, 'Generating');
  let pct = 0;
  const progress = setInterval(() => { pct = Math.min(99, pct + Math.random() * 9); bubble.set(`Generating ${Math.floor(pct)}%`); }, 220);
  onCleanup(() => { clearInterval(progress); bob.cancel(); });
  await step(t, 1800);

  // Pip arrives with the finished tool, gift-wrapped, and holds it up.
  lookAt(bot, sx + AW / 2, sy + AH / 2);
  await fromBack(bot, t, 'hold-box');
  await flyTo(toOffset(sx + AW + 12, sy + AH - h), 1000); live(t);
  setMood(bot, 'front', 'hold-box');
  await armTo(bot, t, 70, 450, 1.3);
  lookAt(bot, sx + AW / 2, sy + AH / 3);
  say(bot.svg, 'Already built!', 1700);
  await step(t, 1400);

  // The AI stops dead... "...oh." Then slumps and shuffles off: ONE exit, then removed.
  clearInterval(progress);
  bob.cancel();
  bubble.set('...oh.', false);
  await step(t, 1000);
  bubble.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
  const drop = overlay(sx + AW * 0.74, sy + AH * 0.16, 8, 11);
  Object.assign(drop.style, { borderRadius: '50% 50% 50% 50% / 60% 60% 40% 40%', background: '#8fd0f5' });
  drop.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(16px)', opacity: 0 }], { duration: 900, fill: 'forwards' });
  const exit = ai.animate([
    { transform: 'none' },
    { transform: 'translateY(6px) rotate(-6deg) scale(1, 0.93)', offset: 0.35 },
    { transform: 'translateY(6px) rotate(-6deg) scale(1, 0.93)', offset: 0.55 },
    { transform: `translate(${-sx - AW - 30}px, 6px) rotate(-6deg) scale(1, 0.93)` },
  ], { duration: 2000, easing: 'ease-in-out', fill: 'forwards' });
  exit.onfinish = () => ai.remove();

  // Proud hop, tool goes back behind his back.
  await step(t, 700);
  await armTo(bot, t, 0, 400, 0.8);
  setMood(bot, 'hold-box', 'happy');
  bot.ant.v += 6;
  lookAt(bot, null);
  await step(t, 800);
  await toBack(bot, t, 'hold-box');
  await goToSpot(); live(t);
}

// =====================================================================================
// 2. Building a tool live (inside a tool card's icon slot)
// =====================================================================================
const PART = {
  plate: '<svg viewBox="0 0 48 48" width="100%" height="100%"><rect x="6" y="6" width="36" height="36" rx="9" fill="none" stroke="#e2572b" stroke-width="3" stroke-dasharray="5 4"/></svg>',
  gear: '<svg viewBox="0 0 30 30" width="100%" height="100%"><path d="M15 2 l3 4 5 -1 1 5 4 3 -3 4 1 5 -5 1 -2 4 -4 -2 -4 2 -2 -4 -5 -1 1 -5 -3 -4 4 -3 1 -5 5 1 z" fill="#ffcf5c" stroke="#c98a12" stroke-width="2"/><circle cx="15" cy="15" r="4" fill="#fffaf2" stroke="#c98a12" stroke-width="2"/></svg>',
  bolt: '<svg viewBox="0 0 20 20" width="100%" height="100%"><circle cx="10" cy="10" r="7" fill="#c9c4ba" stroke="#6b6860" stroke-width="2"/><path d="M6 10 H14 M10 6 V14" stroke="#6b6860" stroke-width="2" stroke-linecap="round"/></svg>',
};

async function buildTool(bot: Bot, t: number) {
  const { w, h } = size();
  const cards = [...document.querySelectorAll<HTMLElement>('.grid .card')].filter((c) => onView(c, 90));
  if (!cards.length) return;
  const card = pickOne(cards);
  const slot = card.querySelector<HTMLElement>('.tool-icon');
  if (!slot) return;
  const icon = slot.firstElementChild as HTMLElement | null;

  // The card turns into a blueprint; its icon slot empties.
  card.classList.add('blueprint');
  if (icon) icon.style.opacity = '0';
  onCleanup(() => { card.classList.remove('blueprint'); if (icon) icon.style.opacity = ''; });

  // Pip works from the card's left side (or sits on its top-left edge if there's no room).
  const sr0 = slot.getBoundingClientRect();
  const besideLeft = isClear(card.getBoundingClientRect().left - w * 0.95, sr0.top + sr0.height / 2 - h * 0.6, [0.15, 0.4, 0.65, 0.88]);
  const workAt = () => {
    const r = card.getBoundingClientRect(), sr = slot.getBoundingClientRect();
    return besideLeft ? toOffset(r.left - w * 0.95, sr.top + sr.height / 2 - h * 0.6) : toOffset(sr.left - w * 0.35, r.top - h * 0.86);
  };
  setMood(bot, 'alert'); bot.ant.v += 6;
  lookAt(bot, sr0.left + sr0.width / 2, sr0.top + sr0.height / 2);
  say(bot.svg, 'New tool coming up!', 1500);
  await step(t, 900);
  await fromBack(bot, t, 'holding');
  await flyTo(workAt, 900); live(t);

  // Parts live INSIDE the icon slot (page coords, so they move with the card).
  const parts: HTMLElement[] = [];
  const put = (html: string, fx: number, fy: number, fs: number) => {
    const sr = slot.getBoundingClientRect();
    const sz = sr.width * fs;
    const el = document.createElement('div');
    Object.assign(el.style, { position: 'absolute', left: `${sr.left + sr.width * fx - sz / 2 + scrollX}px`, top: `${sr.top + sr.height * fy - sz / 2 + scrollY}px`, width: `${sz}px`, height: `${sz}px`, zIndex: '3', pointerEvents: 'none' });
    el.innerHTML = html;
    document.body.appendChild(el);
    parts.push(el);
    onCleanup(() => el.remove());
    el.animate([{ transform: 'translateY(-24px) scale(0.4) rotate(-40deg)', opacity: 0 }, { transform: 'translateY(2px) scale(1.08)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)' });
    return el;
  };
  const hammer = async (el: HTMLElement, hits = 2) => {
    setMood(bot, 'holding', 'fixing');
    const r = slot.getBoundingClientRect();
    lookAt(bot, r.left + r.width / 2, r.top + r.height / 2);
    for (let i = 0; i < hits; i++) {
      await step(t, 245);
      const pr = el.getBoundingClientRect();
      sparks(pr.left + pr.width / 2, pr.top + pr.height / 2, besideLeft ? Math.PI : -Math.PI / 2);
      el.animate([{ transform: 'none' }, { transform: 'scale(1.1, 0.9)' }, { transform: 'none' }], { duration: 160 });
      bot.ant.v += 2;
      await step(t, 95);
    }
    setMood(bot, 'holding');
  };
  const plate = put(PART.plate, 0.5, 0.5, 1); await hammer(plate);
  const gear = put(PART.gear, 0.42, 0.45, 0.55); await hammer(gear, 1);
  const bolt = put(PART.bolt, 0.72, 0.7, 0.32); await hammer(bolt, 1);

  // Test #1: it rattles, smoke puffs and the gear pops out.
  await step(t, 350);
  slot.animate([{ transform: 'translateX(-2px)' }, { transform: 'translateX(2px)' }], { duration: 60, iterations: 8, direction: 'alternate' });
  await step(t, 450);
  const sr = slot.getBoundingClientRect();
  dust(sr.left + sr.width / 2, sr.top);
  const pop = gear.animate([{ transform: 'none' }, { transform: 'translate(10px, -46px) rotate(220deg)', offset: 0.45, easing: 'cubic-bezier(0.5, 0, 1, 0.6)' }, { transform: 'translate(26px, 4px) rotate(400deg)' }], { duration: 700, fill: 'forwards' });
  setMood(bot, 'holding', 'startle', 'scared'); bot.ant.v += 10;
  lookAt(bot, sr.left + sr.width, sr.top - 40);
  await pop.finished.catch(() => {}); live(t);
  setMood(bot, 'holding', 'embarrassed');
  bot.flightLook = { x: -MAX_PUPIL * 0.7, y: MAX_PUPIL * 0.4 };
  await step(t, 900);

  // Back in, extra whacks.
  setMood(bot, 'holding');
  gear.animate([{ transform: 'translate(26px, 4px) rotate(400deg)' }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(0.3, 1.3, 0.5, 1)', fill: 'forwards' });
  await step(t, 450);
  await hammer(gear, 3);

  // Test #2: gear spins up... and the parts become the real icon; the card comes alive.
  gear.firstElementChild!.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 700, iterations: 3 });
  await step(t, 1200);
  parts.forEach((p) => p.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.6)' }], { duration: 250, fill: 'forwards' }));
  if (icon) {
    icon.style.opacity = '';
    icon.animate([{ transform: 'scale(0.3) rotate(-30deg)', opacity: 0 }, { transform: 'scale(1.25)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 500, easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)' });
  }
  card.classList.remove('blueprint');
  card.animate([{ transform: 'scale(0.98)' }, { transform: 'scale(1.02)', offset: 0.5 }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)' });
  twinkle(card);
  remember(card);
  setMood(bot, 'holding', 'happy'); bot.ant.v += 8;
  lookAt(bot, null);
  say(bot.svg, 'New tool!', 1400);
  await step(t, 1100);
  await toBack(bot, t, 'holding');
  await goToSpot(); live(t);
}

// =====================================================================================
// 21. Hide and seek
// =====================================================================================
let hiding: { found: () => void; giveUp: () => void } | null = null;
const NAME = 'Pip';

/** Confetti burst from a point: little paper bits with gravity and spin. */
function confetti(x: number, y: number, n = 28) {
  const colors = ['#e2572b', '#ffcf5c', '#8fd0f5', '#6cc070', '#f39b8a', '#fffaf2'];
  for (let i = 0; i < n; i++) {
    const p = overlay(x - 4, y - 3, 8, 5);
    Object.assign(p.style, { background: colors[i % colors.length], borderRadius: '1px', zIndex: '53' });
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.2;
    const v = 120 + Math.random() * 160;
    const dx = Math.cos(a) * v, dy = Math.sin(a) * v;
    const spin = (Math.random() - 0.5) * 1080;
    p.animate([
      { transform: 'translate(0,0) rotate(0)', opacity: 1, easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)' },
      { transform: `translate(${dx * 0.8}px, ${dy * 0.8}px) rotate(${spin * 0.4}deg)`, offset: 0.35, easing: 'cubic-bezier(0.5, 0, 1, 0.6)' },
      { transform: `translate(${dx * 1.3}px, ${dy * 0.2 + 260}px) rotate(${spin}deg)`, opacity: 0 },
    ], { duration: 1500 + Math.random() * 600, fill: 'forwards' }).onfinish = () => p.remove();
  }
}

/** Big centred countdown digit ("3", "2", "1", "Ready or not!"). */
function bigText(text: string, ms = 750) {
  const el = overlay(0, 0, 10, 10);
  el.textContent = text;
  Object.assign(el.style, {
    left: '50%', top: '42%', width: 'auto', height: 'auto', translate: '-50% -50%', zIndex: '60',
    font: '900 clamp(48px, 12vw, 120px)/1 system-ui, sans-serif', color: '#e2572b', whiteSpace: 'nowrap',
    textShadow: '0 4px 0 #b8472a, 0 10px 30px rgba(0,0,0,0.35)',
  });
  el.animate([{ transform: 'scale(0.4)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1, offset: 0.25 }, { transform: 'scale(1)', opacity: 1, offset: 0.7 }, { transform: 'scale(1.3)', opacity: 0 }],
    { duration: ms, easing: 'ease-out', fill: 'forwards' }).onfinish = () => el.remove();
}

/** Bottom banner while the game runs: "Find Pip!", time bar, give-up button. */
function seekBanner(total: number) {
  const el = document.createElement('div');
  Object.assign(el.style, {
    position: 'fixed', left: '50%', bottom: '18px', translate: '-50% 0', zIndex: '60', display: 'flex', alignItems: 'center', gap: '12px',
    padding: '10px 14px', borderRadius: '999px', background: '#1c1b19', color: '#efede8', border: '2px solid #e2572b',
    font: '700 14px/1 system-ui, sans-serif', boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
  });
  el.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#ffcf5c" stroke-width="2.4" stroke-linecap="round"><circle cx="10" cy="10" r="6"/><path d="M15 15 l5 5"/></svg>
    <span data-text>Find ${NAME}! He's hiding behind something…</span>
    <span style="width:80px;height:6px;border-radius:3px;background:#3a3835;overflow:hidden;display:block"><i data-bar style="display:block;height:100%;width:100%;background:#e2572b"></i></span>
    <button data-giveup style="font:600 12px/1 ui-monospace,Menlo,monospace;padding:6px 9px;border-radius:999px;border:1px solid #4a4743;background:transparent;color:#a19d94;cursor:pointer">I give up</button>`;
  document.body.appendChild(el);
  el.animate([{ transform: 'translateY(30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' });
  (el.querySelector('[data-bar]') as HTMLElement).animate([{ width: '100%' }, { width: '0%' }], { duration: total, fill: 'forwards' });
  return {
    el,
    say: (t: string) => { (el.querySelector('[data-text]') as HTMLElement).textContent = t; el.querySelector('[data-giveup]')?.remove(); el.querySelector('[data-bar]')?.parentElement?.remove(); },
    close: (delay = 0) => setTimeout(() => el.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(20px)' }], { duration: 300, fill: 'forwards' }).onfinish = () => el.remove(), delay),
  };
}

async function hide(bot: Bot, t: number) {
  const { w, h } = size();
  const GAME_MS = 30_000;

  // 1) He announces it, loud and clear.
  setMood(bot, 'happy');
  bot.flightLook = { x: 0, y: 0 };
  bot.ant.v += 8;
  say(bot.svg, `Let's play hide and seek!`, 2200);
  await step(t, 1600);
  say(bot.svg, 'Count to 3!', 1300);
  await step(t, 700);
  setMood(bot);

  // 2) Countdown while he zips off the top of the screen.
  bigText('3');
  await flyTo(toOffset(vw() * Math.random(), -h - 40), 700); live(t);
  await step(t, 100);
  bigText('2'); await step(t, 800);
  bigText('1'); await step(t, 800);
  bigText('Ready or not!', 1000);

  // 3) Hides behind a card (picked now, wherever you are on the page): only the antenna
  //    shows over the edge. clip-path on his own box, so it follows him if you scroll.
  const cards = [...document.querySelectorAll<HTMLElement>(CARDS)].filter((c) => {
    const r = c.getBoundingClientRect();
    return r.top > 120 && r.top < vh() - 140 && r.width > w * 1.6;
  });
  const card = cards.length ? pickOne(cards) : null;
  if (!card) { setMood(bot, 'embarrassed'); say(bot.svg, 'No good spots here...', 1500); await step(t, 1500); setMood(bot); await goToSpot(); live(t); return; }
  const fx = 0.15 + Math.random() * 0.7;
  const PEEK = 0.17;
  const place = () => { const r = card.getBoundingClientRect(); return toOffset(r.left + (r.width - w) * fx, r.top - h * PEEK); };
  pilot.target = place;
  pilot.pos = { ...place() };
  bot.svg.style.clipPath = `inset(0 0 ${h * (1 - PEEK)}px 0)`;
  onCleanup(() => { bot.svg.style.clipPath = ''; });
  setPose('', () => ({}));
  const banner = seekBanner(GAME_MS);
  onCleanup(() => banner.close());

  // 4) Waits. Antenna twitches and a little "hehe" now and then.
  let result: 'found' | 'giveup' | 'timeout' = 'timeout';
  let resolve: () => void = () => {};
  const over = new Promise<void>((r) => { resolve = r; });
  hiding = { found: () => { result = 'found'; resolve(); }, giveUp: () => { result = 'giveup'; resolve(); } };
  banner.el.querySelector('[data-giveup]')?.addEventListener('click', () => hiding?.giveUp());
  onCleanup(() => { hiding = null; });
  const t0 = performance.now();
  const hints = setInterval(() => {
    bot.ant.v += 7;
    if (Math.random() < 0.5) {
      const r = bot.svg.getBoundingClientRect();
      const g = overlay(r.left + r.width * 0.6, r.top - 4, 10, 10);
      g.textContent = 'hehe';
      Object.assign(g.style, { width: 'auto', height: 'auto', font: '700 11px/1 ui-monospace, Menlo, monospace', color: '#a19d94' });
      g.animate([{ transform: 'translateY(0)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'translateY(-18px)', opacity: 0 }], { duration: 1200 }).onfinish = () => g.remove();
    }
  }, 3500);
  onCleanup(() => clearInterval(hints));
  await Promise.race([over, step(t, GAME_MS)]);
  live(t);
  clearInterval(hints);
  hiding = null;
  const secs = ((performance.now() - t0) / 1000).toFixed(1);

  // 5) Out he comes.
  bot.svg.style.clipPath = '';
  pilot.target = () => { const r = card.getBoundingClientRect(); return toOffset(r.left + (r.width - w) * fx, r.top - h * 0.95); };
  bot.flightLook = { x: 0, y: 0 };
  bot.ant.v += 10;
  if (result === 'found') {
    // Big reward: jumps out, confetti, a token, your time.
    setMood(bot, 'startle', 'happy');
    const r = bot.svg.getBoundingClientRect();
    confetti(r.left + r.width / 2, r.top + r.height * 0.3);
    twinkle(card);
    say(bot.svg, 'You found me!', 1800);
    banner.say(`Found ${NAME} in ${secs}s! +1 token`);
    await step(t, 600);
    addToken();
    await step(t, 900);
    setMood(bot, 'dancing');               // a little victory jig
    await step(t, 1200);
  } else {
    setMood(bot, 'happy');
    say(bot.svg, result === 'giveup' ? 'Here I am! Hehe.' : 'Boo! Time’s up!', 1600);
    banner.say(result === 'giveup' ? `${NAME} was behind that card!` : `Time's up! ${NAME} wins this round.`);
    await step(t, 1600);
  }
  banner.close(1200);
  setMood(bot);
  await goToSpot(); live(t);
}

// ---- Calling him from the hero ("Out on a job" sign) ----------------------------------
function setupPhone() {
  const btn = document.querySelector<HTMLButtonElement>('[data-call]');
  const status = document.querySelector<HTMLElement>('[data-call-status]');
  if (!btn || !status) return;
  let calling = false;
  btn.addEventListener('click', () => {
    if (calling) return;
    calling = true;
    btn.classList.add('ringing');
    status.textContent = `Calling ${NAME}…`;
    setTimeout(() => {
      btn.classList.remove('ringing');
      calling = false;
      const r = Math.random();
      if (hiding) {
        status.textContent = r < 0.4
          ? `${NAME}, whispering: "shh! I'm hiding! You'll never find me down there…"`
          : 'No answer… he must be hiding. Scroll down and find him!';
        return;
      }
      if (r < 0.5) {
        status.textContent = `${NAME}: "On my way!"`;
        setTimeout(() => { pilot.interrupt?.(); }, 600);   // drops what he's doing; comeHome follows
      } else if (r < 0.8) {
        status.textContent = 'Beep… beep… line busy. He’s in the middle of something.';
      } else {
        status.textContent = `"Hi, it's ${NAME}! I'm out fixing things. Leave a message after the… BEEP!"`;
      }
    }, 2400);
  });
}

// =====================================================================================
// 15. Grab and throw him
// =====================================================================================
let justDragged = false;

function enableThrowing(bot: Bot) {
  const svg = bot.svg;
  const GRAVITY = 2400;

  svg.addEventListener('pointerdown', (down) => {
    if (!pilot.bot || hiding || down.button !== 0) return;
    down.preventDefault(); // no focus ring, no text selection starting under the pointer
    const start = { x: down.clientX, y: down.clientY };
    let dragging = false;
    let grab = { x: 0, y: 0 };
    const samples: { x: number; y: number; t: number }[] = [];
    let swing = 0, swingV = 0, lastX = start.x;

    const move = (e: PointerEvent) => {
      if (!dragging) {
        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) return; // still a click
        dragging = true;
        pilot.interrupt?.();               // drop whatever he was doing
        haltFlight();
        pilot.busy = true;
        try { svg.setPointerCapture(down.pointerId); } catch { /* pointer already gone */ }
        const r = svg.getBoundingClientRect();
        grab = { x: start.x - r.left, y: start.y - r.top };
        svg.classList.add('dragging', 'scared');
        document.documentElement.classList.add('no-select');
        setPose('');
        bot.ant.v += 8;
        // Dangles from where you grabbed him; swings with your hand movement.
        pilot.modifier = () => ({ rot: swing, pivotY: Math.min(0.9, Math.max(0.05, grab.y / r.height)) });
      }
      const now = performance.now();
      samples.push({ x: e.clientX, y: e.clientY, t: now });
      while (samples.length > 1 && now - samples[0].t > 120) samples.shift();
      swingV += -(e.clientX - lastX) * 0.6;
      lastX = e.clientX;
      pilot.target = () => toOffset(e.clientX - grab.x, e.clientY - grab.y);
      bot.flightLook = { x: 0, y: MAX_PUPIL };
    };

    // Pendulum for the dangle while dragging.
    let raf = 0;
    const swingLoop = () => {
      swingV += -swing * 0.12; swingV *= 0.86; swing += swingV;
      swing = Math.max(-50, Math.min(50, swing));
      raf = requestAnimationFrame(swingLoop);
    };
    raf = requestAnimationFrame(swingLoop);

    const up = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      cancelAnimationFrame(raf);
      document.documentElement.classList.remove('no-select');
      if (!dragging) return;              // plain click: let the normal click handler run
      justDragged = true;
      setTimeout(() => { justDragged = false; }, 0);
      svg.classList.remove('dragging');
      svg.classList.add('flail');
      const a = samples[0], b = samples[samples.length - 1];
      const dt = Math.max(16, (b?.t ?? 0) - (a?.t ?? 0)) / 1000;
      throwHim(bot, b ? (b.x - a.x) / dt : 0, b ? (b.y - a.y) / dt : 0, GRAVITY);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  });

  // A drag must not count as a click ("back to top"). Capture runs before other listeners.
  svg.addEventListener('click', (e) => { if (justDragged) { e.stopImmediatePropagation(); e.preventDefault(); } }, { capture: true });
}

/** Free flight after a throw: gravity, bounces off the screen edges, spin, then dizzy + laugh. */
function throwHim(bot: Bot, vx0: number, vy0: number, g: number) {
  const { w, h } = size();
  const r = bot.svg.getBoundingClientRect();
  let x = r.left, y = r.top, vx = Math.max(-2600, Math.min(2600, vx0)), vy = Math.max(-2600, Math.min(2600, vy0));
  let spin = 0, last = performance.now(), restT = 0;
  pilot.modifier = () => ({ rot: spin, pivotY: 0.55 });
  pilot.target = () => toOffset(x, y);
  pilot.pos = toOffset(x, y);              // no easing lag: physics owns the position

  const bounce = (px: number, py: number) => { dust(px, py); bot.ant.v += 6; };
  const tick = (now: number) => {
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    vy += g * dt;
    x += vx * dt; y += vy * dt;
    spin += vx * dt * 0.35;
    if (x < 0) { x = 0; vx = -vx * 0.6; bounce(x, y + h / 2); }
    if (x > vw() - w) { x = vw() - w; vx = -vx * 0.6; bounce(x + w, y + h / 2); }
    if (y < 0) { y = 0; vy = -vy * 0.5; bounce(x + w / 2, y); }
    if (y > vh() - h) {
      y = vh() - h;
      if (Math.abs(vy) > 160) bounce(x + w / 2, y + h);
      vy = -vy * 0.5; vx *= 0.82;
    }
    pilot.pos = toOffset(x, y);
    const resting = y >= vh() - h - 1 && Math.abs(vy) < 160 && Math.abs(vx) < 60;
    restT = resting ? restT + dt : 0;
    if (restT > 0.15) { void recover(bot, spin); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

async function recover(bot: Bot, spin: number) {
  // Settles upright...
  const t0 = performance.now(), from = spin % 360, to = Math.abs(from) > 180 ? Math.sign(from) * 360 : 0;
  pilot.modifier = (now) => {
    const k = Math.min(1, (now - t0) / 400);
    return { rot: from + (to - from) * (1 - Math.pow(1 - k, 3)) + Math.sin((now - t0) / 90) * 6 * Math.max(0, 1 - (now - t0) / 1500), pivotY: 0.9 };
  };
  bot.svg.classList.remove('flail', 'scared');
  // ...dizzy, eyes rolling...
  const eyes = setInterval(() => { const a = (performance.now() - t0) / 110; bot.flightLook = { x: Math.cos(a) * MAX_PUPIL, y: Math.sin(a) * MAX_PUPIL }; }, 30);
  await sleep(1400);
  clearInterval(eyes);
  // ...then laughs it off.
  bot.flightLook = { x: 0, y: 0 };
  bot.svg.classList.add('happy');
  say(bot.svg, 'Again!', 1100);
  bot.ant.v += 8;
  await sleep(900);
  bot.svg.classList.remove('happy');
  bot.flightLook = null;
  pilot.modifier = null;
  pilot.busy = false;
  await goToSpot();
  comeHome(); // if you went to the top while he was flying around
}

// =====================================================================================
// wiring
// =====================================================================================
Object.assign(skits, {
  collect: { fn: collect, dock: true, big: false, auto: false, anyPose: true },
  stash: { fn: stash, dock: false, big: false, auto: false, anyPose: true },
  beatAI: { fn: beatAI, dock: true, big: true },
  buildTool: { fn: buildTool, dock: true, big: true },
  hide: { fn: hide, dock: true, big: true },
});

const bot0 = mascot();
if (!reduced && bot0) {
  enableThrowing(bot0);
  // Coins turn up now and then while he's roaming.
  setInterval(() => {
    if (pilot.bot && !pilot.busy && !brainBusy() && !coin && document.visibilityState === 'visible' && Math.random() < 0.25) spawnCoin();
  }, 20_000);
  // Found him: a click on him while he's hiding.
  bot0.svg.addEventListener('click', (e) => {
    if (!hiding) return;
    e.stopImmediatePropagation();
    hiding.found();
  }, { capture: true });
  setupPhone();

  // Pocket (Pocket.astro): a paid trick plays right away; a milestone gets a little party.
  document.addEventListener('dfy:trick', (e) => { void forcePlay((e as CustomEvent<{ skit: string }>).detail.skit); });
  document.addEventListener('dfy:tokens', (e) => {
    if (!(e as CustomEvent<TokenEvent>).detail.unlocked.length || robotOff()) return;
    const r = bot0.svg.getBoundingClientRect();
    confetti(r.left + r.width / 2, r.top + r.height * 0.3);
    say(bot0.svg, pickOne(['Milestone!', 'New unlock!', 'Look what we saved!']), 1800);
  });

  if (import.meta.env.DEV) {
    setTimeout(() => {
      devButton('coin', async () => {
        if (coin) return true;
        if (!pilot.bot) {                     // coins only appear while he's roaming
          scrollTo({ top: bot0.svg.parentElement!.getBoundingClientRect().bottom + scrollY + 40, behavior: 'instant' });
          for (let i = 0; i < 30 && !pilot.bot; i++) await sleep(100);
        }
        spawnCoin();
        return !!coin;                        // false = no card on screen to put it on
      }, 'extra');
      devButton('beat AI', () => forcePlay('beatAI'), 'extra');
      devButton('build tool', () => forcePlay('buildTool'), 'extra');
      devButton('hide', () => forcePlay('hide'), 'extra');
      devButton('tokens=0', () => { resetTokens(); return true; }, 'extra');
      devButton('tokens+10', () => { addTokens(10); return true; }, 'extra');
    }, 0);
  }
}

// =====================================================================================
// Breakable cards: press and HOLD a card to grab it (a quick drag still selects text),
// pull hard and a corner tears loose: screws pop out and it swings down, hanging from
// the other corner. Pip pushes it back up, screws it in, tapes it, then scolds you.
// =====================================================================================
MOODS.push('angry', 'fist', 'carry');

type Broken = {
  card: HTMLElement; side: 1 | -1;           // side: 1 = hinged at top-left, swings down on the right
  angle: number; vel: number; target: number; // swing (degrees), driven by a spring
  held: boolean; times: number; raf: number;
};
let broken: Broken | null = null;
const breakCount = new WeakMap<HTMLElement, number>();
const BREAKABLE = '.card, .scope-col, .panel, .tier, .principle, .empty, .why';
const HOLD_MS = 280;

/** A clean strip of tape over a card's top corner: matte, see-through, torn ends. */
function tape(card: HTMLElement, side: 1 | -1, angle: number, len = 74, offset = 0) {
  // Centred on the corner itself, so it wraps over the edge like real tape.
  const el = onCard(card, {
    // Centre ~8px in from the corner tip: it folds over the corner, mostly on the card.
    width: `${len}px`, height: '18px', top: `${-1 + offset}px`,
    [side > 0 ? 'right' : 'left']: `${-len / 2 + 8 + Math.abs(offset)}px`,
    background: 'repeating-linear-gradient(90deg, rgba(250,244,226,0.9) 0 6px, rgba(242,234,210,0.9) 6px 12px)',
    clipPath: 'polygon(0 12%, 3% 0, 6% 10%, 9% 0, 91% 0, 94% 10%, 97% 0, 100% 12%, 100% 88%, 97% 100%, 94% 90%, 91% 100%, 9% 100%, 6% 90%, 3% 100%, 0 88%)',
    transform: `rotate(${angle}deg)`, filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.25))',
  } as Partial<CSSStyleDeclaration>);
  el.animate([{ opacity: 0, transform: `rotate(${angle}deg) scaleX(0.2)` }, { opacity: 1, transform: `rotate(${angle}deg)` }], { duration: 260, easing: 'ease-out' });
  return el;
}

/** Screw head in a card's top corner (10px in from both edges). */
function screwOnCard(card: HTMLElement, side: 1 | -1) {
  // Just inside the tape's inner edge, so both stay visible.
  return onCard(card, { width: '12px', height: '12px', top: '22px', [side > 0 ? 'right' : 'left']: '22px', zIndex: '2' } as Partial<CSSStyleDeclaration>, SCREW_SVG);
}

const SCREW_SVG = '<svg viewBox="0 0 20 20" width="100%" height="100%"><circle cx="10" cy="10" r="8" fill="#c9c4ba" stroke="#6b6860" stroke-width="2"/><path d="M5.5 10 H14.5 M10 5.5 V14.5" stroke="#6b6860" stroke-width="2" stroke-linecap="round"/></svg>';

/** The card's corner positions (viewport) for the current swing angle. */
function corners(b: Broken) {
  const W = b.card.offsetWidth, H = b.card.offsetHeight;
  // Hinge = the card's top corner on the hinge side (page coords saved at tear time).
  const hx = Number(b.card.dataset.hx) - scrollX, hy = Number(b.card.dataset.hy) - scrollY;
  // The free top corner rotates around the hinge.
  const a = (b.angle * Math.PI) / 180;
  return { hinge: { x: hx, y: hy }, free: { x: hx + b.side * W * Math.cos(a), y: hy + W * Math.sin(a) }, W, H };
}

function render(b: Broken) {
  b.card.style.transform = `rotate(${b.side * b.angle}deg)`;
}

/** Spring the swing angle toward its target (dangling = ~70deg, fixed = 0). */
function swing(b: Broken) {
  let last = performance.now();
  const tick = (now: number) => {
    if (broken !== b) return;
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    if (!b.held) {
      b.vel += ((b.target - b.angle) * 60 - b.vel * 5) * dt;
      b.angle += b.vel * dt;
      render(b);
    }
    b.raf = requestAnimationFrame(tick);
  };
  b.raf = requestAnimationFrame(tick);
}

function setupBreaking() {
  let suppressClick = false;
  document.addEventListener('click', (e) => { if (suppressClick) { e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true });

  document.addEventListener('pointerdown', (down) => {
    const card = (down.target as Element).closest?.<HTMLElement>(BREAKABLE);
    if (!card || down.button !== 0 || broken || down.pointerType === 'touch' || (down.target as Element).closest('input, textarea, select, button, .btn, [data-dev-panel], svg.mascot')) return;
    const start = { x: down.clientX, y: down.clientY };
    let grabbed = false, snapped = false;
    let lastDx = 0;

    // Press and hold (without moving) to grab; moving first = a normal drag/selection.
    const holdTimer = setTimeout(() => {
      grabbed = true;
      getSelection()?.removeAllRanges();
      document.documentElement.classList.add('no-select');
      if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
      card.style.zIndex = '40';
      card.style.cursor = 'grabbing';
      card.animate([{ transform: 'none' }, { transform: 'scale(1.015)' }], { duration: 120, fill: 'forwards' });
      const bot = mascot();
      if (bot) { const r = card.getBoundingClientRect(); lookAt(bot, r.left + r.width / 2, r.top + r.height / 2); bot.svg.classList.add('scared'); setTimeout(() => bot.svg.classList.remove('scared'), 700); }
    }, HOLD_MS);

    const blockDrag = (e: Event) => { if (grabbed) e.preventDefault(); };
    const move = (e: PointerEvent) => {
      const dx = e.clientX - start.x, dy = e.clientY - start.y, d = Math.hypot(dx, dy);
      if (!grabbed) { if (d > 6) cleanup(); return; } // moved before the hold: not a grab
      e.preventDefault();
      lastDx = dx;
      // Rubber band: resists more the further you pull; creaks near the limit.
      const k = 0.3 / (1 + d / 300);
      const shake = d > 90 ? (Math.random() - 0.5) * 3 : 0;
      card.getAnimations().forEach((a) => a.cancel());
      card.style.transform = `translate(${dx * k + shake}px, ${dy * k}px) rotate(${dx * 0.012}deg)`;
      if (d > 150) { snapped = true; cleanup(); }
    };
    const cleanup = () => {
      clearTimeout(holdTimer);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', cleanup);
      removeEventListener('pointercancel', cleanup);
      document.removeEventListener('dragstart', blockDrag, true);
      document.removeEventListener('selectstart', blockDrag, true);
      document.documentElement.classList.remove('no-select');
      card.style.cursor = '';
      if (!grabbed) return;
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 60);
      card.getAnimations().forEach((a) => a.cancel());
      if (!snapped) {
        card.animate([{ transform: card.style.transform || 'none' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.3, 1.6, 0.5, 1)' });
        card.style.transform = ''; card.style.zIndex = '';
        return;
      }
      tearCorner(card, lastDx >= 0 ? 1 : -1);
    };
    addEventListener('pointermove', move, { passive: false });
    addEventListener('pointerup', cleanup);
    addEventListener('pointercancel', cleanup);
    document.addEventListener('dragstart', blockDrag, true);
    document.addEventListener('selectstart', blockDrag, true);
  });
}

/** SNAP: the corner on the pulled side tears loose; screws pop; it swings down from the other one. */
function tearCorner(card: HTMLElement, pullSide: 1 | -1) {
  card.style.transform = '';
  const r = card.getBoundingClientRect();
  const side: 1 | -1 = pullSide; // pulled right -> hinge stays top-left, right side drops
  const hinge = { x: side > 0 ? r.left : r.right, y: r.top };
  card.dataset.hx = String(hinge.x + scrollX);
  card.dataset.hy = String(hinge.y + scrollY);
  card.style.transformOrigin = side > 0 ? 'top left' : 'top right';
  card.style.zIndex = '40';
  const free = { x: side > 0 ? r.right : r.left, y: r.top };

  // Screws pop out of the torn corner and fall off the bottom of the screen.
  for (let i = 0; i < 2; i++) {
    const sc = overlay(free.x - side * (10 + i * 14) - 6, free.y + 8 + i * 6, 12, 12, SCREW_SVG);
    const fall = vh() - free.y + 40;
    sc.animate([
      { transform: 'translate(0,0) rotate(0)', easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)' },
      { transform: `translate(${side * (30 + i * 20)}px, -40px) rotate(${side * 200}deg)`, offset: 0.3, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' },
      { transform: `translate(${side * (60 + i * 30)}px, ${fall}px) rotate(${side * 720}deg)` },
    ], { duration: 1100 + i * 150, fill: 'forwards' }).onfinish = () => sc.remove();
  }
  dust(free.x - side * 10, free.y + 10);

  const b: Broken = { card, side, angle: 0, vel: 260, target: 62 + Math.random() * 10, held: false, times: (breakCount.get(card) ?? 0) + 1, raf: 0 };
  breakCount.set(card, b.times);
  broken = b;
  swing(b);

  // Pip comes to fix it (interrupting whatever he's doing, even a nap). In the hero he
  // just protests and it pops back on its own.
  const bot = mascot();
  if (pilot.bot && bot) {
    const tryRun = () => {
      if (broken !== b || isRunning('repairCard')) return;
      if (pilot.busy) pilot.interrupt?.();
      void run('repairCard');
      setTimeout(tryRun, 600);
    };
    setTimeout(tryRun, 450);
  } else if (bot) {
    bot.svg.classList.add('angry', 'startle');
    say(bot.svg, 'Hey!', 1200);
    setTimeout(() => { bot.svg.classList.remove('angry', 'startle'); b.target = 0; setTimeout(() => finishRepair(b), 900); }, 1800);
  }
}

/** Back in place: stop the swing, reset styles, add tape (more each time it breaks). */
function finishRepair(b: Broken) {
  cancelAnimationFrame(b.raf);
  const { card, side } = b;
  card.style.transform = ''; card.style.transformOrigin = ''; card.style.zIndex = '';
  if (!card.querySelector('[data-screw]')) screwOnCard(card, side).dataset.screw = '';
  // Tape diagonally over the corner that tore; an X on the second time; a strip along
  // the top edge after that.
  tape(card, side, side * 45);
  if (b.times > 1) setTimeout(() => tape(card, side, -side * 45, 64), 200);
  if (b.times > 2) setTimeout(() => tape(card, side, 0, 110, 4), 400);
  broken = null;
}

const MAD = ['Hey! I just fixed that!', 'Do you know how long that took?!', 'Hands off my cards!', 'That’s not a toy!'];

async function repairCard(bot: Bot, t: number) {
  const b = broken;
  if (!b) return;
  const { w, h } = size();
  setMood(bot, 'alert', 'scared');
  bot.ant.v += 10;
  const c0 = corners(b);
  lookAt(bot, c0.free.x, c0.free.y);
  say(bot.svg, b.times > 1 ? 'AGAIN?!' : 'Oh no!', 1100);
  await step(t, 1000);
  setMood(bot);

  // Flies under the dangling corner...
  await flyTo(() => { const c = corners(b); return toOffset(c.free.x - w / 2, c.free.y - h * 0.12); }, 900); live(t);
  // ...and pushes it back up: the card's angle follows his height as he rises.
  setMood(bot, 'carry');
  b.held = true;
  const startA = b.angle;
  const t0 = performance.now(), DUR = 900;
  while (performance.now() - t0 < DUR) {
    const k = Math.min(1, (performance.now() - t0) / DUR);
    const e = 1 - Math.pow(1 - k, 3);
    b.angle = startA * (1 - e);
    render(b);
    const c = corners(b);
    pilot.target = () => toOffset(c.free.x - w / 2, c.free.y - h * 0.12);
    await step(t, 16);
  }
  b.angle = 0; render(b);

  // Screws the corner back in.
  await fromBack(bot, t, 'hold-driver');
  const TIP = { x: 0.97, y: 0.6 };
  await flyTo(() => { const cc = corners(b); return toOffset(cc.free.x - b.side * 28 - w * TIP.x, cc.free.y + 28 - h * TIP.y); }, 500); live(t);
  setMood(bot, 'hold-driver', 'screwing');
  bot.flightLook = { x: MAX_PUPIL, y: MAX_PUPIL * 0.4 };
  const head = screwOnCard(b.card, b.side);
  head.dataset.screw = '';
  head.animate([{ transform: 'scale(0.4) rotate(0)', opacity: 0 }, { transform: 'scale(1) rotate(270deg)', opacity: 1 }], { duration: 700, fill: 'forwards' });
  await step(t, 700);
  const hr = head.getBoundingClientRect();
  sparks(hr.left + 6, hr.top + 6, -Math.PI / 2);
  bot.ant.v += 3;
  setMood(bot, 'hold-driver');
  await toBack(bot, t, 'hold-driver');

  // Tape for good measure.
  finishRepair(b);
  remember(b.card);
  await step(t, 450);

  // ...then turns on you.
  setMood(bot, 'angry', 'fist');
  bot.flightLook = { x: 0, y: 0 };
  bot.ant.v += 12;
  say(bot.svg, b.times > 1 ? 'Again?! Really?!' : pickOne(MAD), 2000);
  const steam = setInterval(() => {
    const p = pt(bot, 230, 100);
    for (const s2 of [-1, 1]) {
      const s = overlay(p.x + s2 * 18 - 6, p.y - 6, 12, 12);
      Object.assign(s.style, { borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,255,255,0.9), rgba(255,255,255,0) 70%)', filter: 'blur(1px)' });
      s.animate([{ transform: 'scale(0.5)', opacity: 1 }, { transform: `translate(${s2 * 14}px, -26px) scale(1.8)`, opacity: 0 }], { duration: 700, easing: 'ease-out' }).onfinish = () => s.remove();
    }
  }, 260);
  onCleanup(() => clearInterval(steam));
  await step(t, 2000);
  clearInterval(steam);
  setMood(bot, 'angry');
  await step(t, 500);
  setMood(bot, 'sniff');                     // humph.
  bot.flightLook = { x: MAX_PUPIL * 0.8, y: -MAX_PUPIL * 0.3 };
  await step(t, 700);
  setMood(bot);
  lookAt(bot, null);
  await goToSpot(); live(t);
}

Object.assign(skits, { repairCard: { fn: repairCard, dock: true, big: false, auto: false, anyPose: true } });
if (!reduced && mascot()) setupBreaking();
