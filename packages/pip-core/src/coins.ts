// Token coins (shared: site + extension). Now and then a shiny coin lands on a card's top
// edge; Pip notices, flies over and drops it into his piggy bank (+1 in the wallet). Click
// it first and it hops to him anyway. The coin lives in config.pageLayer (scrolls with the
// page; in the extension that's his shadow root, so the page is never touched).
import { reduced, MAX_PUPIL, type Bot } from './mascot';
import { pilot, flyTo, toOffset, goToSpot, origin } from './pilot';
import { brainBusy } from './brain';
import { config, t as tr } from './config';
import { say } from './fx';
import { add } from './wallet';
import { skits, run, step, Aborted, currentToken, overlay, sparks, lookAt, setMood, fromBack, toBack, armTo, forcePlay, MOODS } from './skits';

MOODS.push('hold-pig');

const vh = () => document.documentElement.clientHeight;
const live = (t: number) => { if (t !== currentToken()) throw new Aborted(); };
const size = () => { const o = origin(); return { w: o.width, h: o.height }; };
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const onView = (el: Element, pad = 60) => { const r = el.getBoundingClientRect(); return r.top > pad && r.bottom < vh() - pad && r.width > 0; };

export const COIN_SVG = `<svg viewBox="0 0 40 40" width="100%" height="100%"><circle cx="20" cy="20" r="17" fill="#ffcf5c" stroke="#c98a12" stroke-width="3"/>
  <circle cx="20" cy="20" r="11" fill="none" stroke="#c98a12" stroke-width="2" stroke-dasharray="3 3"/>
  <text x="20" y="26" text-anchor="middle" font-family="ui-monospace, Menlo, monospace" font-weight="800" font-size="16" fill="#c98a12">T</text>
  <path d="M10 13 Q14 8 19 8" stroke="#fffaf2" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`;

let coin: HTMLElement | null = null;
let coinPos = { x: 0, y: 0 }; // page coordinates of the coin centre

/** Drop a shiny coin on a clear spot of the page (sitting on a card's top edge). */
export function spawnCoin(): boolean {
  if (coin) return true;
  const cards = [...document.querySelectorAll<HTMLElement>(config.cards)].filter((c) => onView(c, 120));
  if (!cards.length) return false;
  const c = pickOne(cards).getBoundingClientRect();
  const x = c.left + c.width * (0.2 + Math.random() * 0.6), y = c.top - 16;
  coinPos = { x: x + scrollX, y: y + scrollY };
  const el = document.createElement('div');
  Object.assign(el.style, { position: 'absolute', left: `${coinPos.x - 14}px`, top: `${coinPos.y - 14}px`, width: '28px', height: '28px', zIndex: '3', cursor: 'pointer', pointerEvents: 'auto' });
  el.innerHTML = COIN_SVG;
  el.setAttribute('aria-label', tr('A spare token'));
  el.setAttribute('role', 'button');
  config.pageLayer(3).appendChild(el);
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
  return true;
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
  const n = add(1);
  sparks(slot.x, slot.y, -Math.PI / 2);           // clink
  for (const a of [30, 46, 32, 40]) await armTo(bot, t, a, 70, 0); // jiggle the pig
  setMood(bot, 'front', 'hold-pig', 'happy');
  say(bot.svg, tr(n === 1 ? '+1 · {n} token saved' : '+1 · {n} tokens saved', { n }), 1600);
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

Object.assign(skits, {
  collect: { fn: collect, dock: true, big: false, auto: false, anyPose: true },
  stash: { fn: stash, dock: false, big: false, auto: false, anyPose: true },
});

/** A coin is waiting on the page. */
export const hasCoin = () => !!coin;

let started = false;
/** Coins turn up now and then while he's roaming (a 1-in-4 chance every 20 s). */
export function startCoins() {
  if (started || reduced) return;
  started = true;
  setInterval(() => {
    if (pilot.bot && !pilot.busy && !brainBusy() && !coin && document.visibilityState === 'visible' && Math.random() < 0.25) spawnCoin();
  }, 20_000);
}
