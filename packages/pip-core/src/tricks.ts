// Playful page tricks: small, harmless, always undone. Pip nudges a card (it springs back),
// polishes an image, or takes a bite out of one (it grows back). Everything goes through
// ./hands (Web Animations + overlays in his fx layer), so the page itself never changes.
// Any scroll, click or key press cancels the trick and reverts the page at once.
import { config } from './config';
import { reduced, type Bot } from './mascot';
import { pilot, flyTo, setPose, toOffset, origin, goToSpot } from './pilot';
import { brainBusy, twinkle } from './brain';
import { touch, revertAll, overlay, canTouch, pageIsSensitive, lastInput } from './hands';
import { dust, say } from './fx';

class Abort extends Error {}
type Reason = 'user' | 'handover' | 'leave';

let token = 0;
let running = false;
const classes = new Set<string>();
const fxEls = new Set<HTMLElement>();

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const vw = () => document.documentElement.clientWidth;
const vh = () => document.documentElement.clientHeight;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Wait, then bail out if the trick was cancelled meanwhile. */
async function step(t: number, ms: number) { await sleep(ms); if (t !== token) throw new Abort(); }
function cls(bot: Bot, ...c: string[]) { c.forEach((x) => { classes.add(x); bot.svg.classList.add(x); }); }
function uncls(bot: Bot, ...c: string[]) { c.forEach((x) => { classes.delete(x); bot.svg.classList.remove(x); }); }
function fxBox(...a: Parameters<typeof overlay>) { const e = overlay(...a); fxEls.add(e); return e; }

/** Fly so that point (fx, fy) of his box (fractions) lands on screen point (x, y), kept on screen. */
function flyPoint(x: number, y: number, fx: number, fy: number, ms = 900) {
  const { width: w, height: h } = origin();
  const left = clamp(x - w * fx, 0, vw() - w), top = clamp(y - h * fy, 0, vh() - h);
  return flyTo(() => toOffset(left, top), ms);
}

const visible = (sel: string) => [...document.querySelectorAll(sel)];
/** Closest candidates to where he is first, so he doesn't cross the whole screen. */
function nearest(els: Element[]) {
  const me = pilot.bot!.svg.getBoundingClientRect();
  const d = (e: Element) => { const r = e.getBoundingClientRect(); return Math.hypot(r.left + r.width / 2 - me.left, r.top + r.height / 2 - me.top); };
  return els.sort((a, b) => d(a) - d(b))[0] ?? null;
}
const loadedImg = (e: Element) => !(e instanceof HTMLImageElement) || (e.complete && e.naturalWidth > 0);

// ---- Tricks -------------------------------------------------------------------------
type Trick = { pick: () => Element | null; run: (bot: Bot, el: Element, t: number) => Promise<void> };

/** Leans on a card and pushes it a little; it springs back and bumps him. */
const nudge: Trick = {
  pick: () => nearest(visible(config.cards).filter((e) => canTouch(e, { w: 120, h: 60 }, { w: 700, h: 500 }))),
  async run(bot, el, t) {
    const { width: w } = origin();
    const r = el.getBoundingClientRect();
    const fromRight = r.right + w * 0.95 <= vw();   // room on the card's right?
    const dir = fromRight ? -1 : 1;                 // he pushes toward the card's other side
    // His pushing hand (left hand when the card is on his left) on the card's edge, mid-height.
    await flyPoint(fromRight ? r.right + 2 : r.left - 2, r.top + Math.min(r.height / 2, 60), fromRight ? 0.1 : 0.9, 0.75);
    setPose('');
    cls(bot, fromRight ? 'pushing' : 'pushing-r');
    await step(t, 350);
    let dx = 0;
    const held: Animation[] = [];
    for (let i = 0; i < 3; i++) {
      cls(bot, 'grunt');
      const to = dx + dir * 6;
      held.push(touch(el, [{ transform: `translateX(${dx}px)` }, { transform: `translateX(${to}px)` }],
        { duration: 220, easing: 'cubic-bezier(0.3, 0, 0.3, 1)', fill: 'forwards', composite: 'add' }));
      pilot.target = ((p) => () => ({ x: p.x + dir * 6, y: p.y }))({ ...pilot.pos }); // keeps his hand on it
      dx = to;
      await step(t, 300);
      uncls(bot, 'grunt');
      await step(t, 180);
    }
    // Lets go: the card springs back and bumps him.
    uncls(bot, 'pushing', 'pushing-r');
    touch(el, [
      { transform: `translateX(${dx}px)` }, { transform: `translateX(${-dx * 0.35}px)`, offset: 0.45 },
      { transform: `translateX(${dx * 0.12}px)`, offset: 0.75 }, { transform: 'translateX(0)' },
    ], { duration: 650, easing: 'ease-out', composite: 'add' });
    held.forEach((a) => a.cancel());
    await step(t, 220);
    cls(bot, 'startle', 'scared');
    bot.ant.v += 8;
    const p = { ...pilot.pos };
    void flyTo({ x: p.x - dir * 22, y: p.y - 6 }, 380);
    await step(t, 600);
    uncls(bot, 'startle', 'scared');
    say(bot.svg, 'Heavy.', 1300);
    await step(t, 1100);
  },
};

/** Rubs an image with his cloth until it shines. */
const polish: Trick = {
  pick: () => nearest(visible('img').filter((e) => loadedImg(e) && canTouch(e, { w: 100, h: 80 }))),
  async run(bot, el, t) {
    const r = el.getBoundingClientRect();
    await flyPoint(r.left + r.width * 0.62, r.top + r.height * 0.45, 0.9, 0.75);
    setPose('hover');
    cls(bot, 'hold-cloth', 'screwing');
    // Shine sweep (an overlay above the image, in his own layer) + a brightness pulse.
    const box = fxBox(r.left, r.top, r.width, r.height, { overflow: 'hidden', borderRadius: getComputedStyle(el).borderRadius });
    const band = document.createElement('div');
    Object.assign(band.style, { position: 'absolute', top: '-50%', left: '0', width: '35%', height: '200%', transform: 'rotate(20deg)',
      background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.55), rgba(255,255,255,0))' });
    box.appendChild(band);
    band.animate([{ translate: '-150% 0' }, { translate: `${(r.width / (r.width * 0.35)) * 100 + 50}% 0` }],
      { duration: 900, delay: 600, iterations: 2, easing: 'ease-in-out' });
    touch(el, [{ filter: 'brightness(1) saturate(1)' }, { filter: 'brightness(1.18) saturate(1.15)', offset: 0.5 }, { filter: 'brightness(1) saturate(1)' }],
      { duration: 2400, easing: 'ease-in-out' });
    await step(t, 2400);
    uncls(bot, 'screwing', 'hold-cloth');
    box.remove(); fxEls.delete(box);
    twinkle(el);
    cls(bot, 'happy');
    say(bot.svg, 'Squeaky clean.', 1400);
    await step(t, 1300);
    uncls(bot, 'happy');
  },
};

/** Takes a bite out of an image's corner. Crumbs. It grows back. */
const bite: Trick = {
  pick: () => nearest(visible('img').filter((e) => loadedImg(e) && canTouch(e, { w: 110, h: 90 }) && e.getBoundingClientRect().top > origin().height * 0.6)),
  async run(bot, el, t) {
    const r = el.getBoundingClientRect();
    const { width: w } = origin();
    const right = r.right + w * 0.5 <= vw();        // bite the top-right corner if he fits there
    const cx = right ? r.right : r.left, cy = r.top;
    const k = clamp(Math.min(r.width, r.height) * 0.22, 18, 46); // bite size
    // A scalloped corner, cut by clip-path; k -> ~0 animates it growing back.
    const W = r.width, H = r.height;
    const shape = (s: number) => {
      const a = s * 0.42;
      return right
        ? `path('M0 0 H${W - s} A${a} ${a} 0 0 0 ${W - s * 0.45} ${s * 0.55} A${a} ${a} 0 0 0 ${W} ${s} V${H} H0 Z')`
        : `path('M${s} 0 H${W} V${H} H0 V${s} A${a} ${a} 0 0 0 ${s * 0.45} ${s * 0.55} A${a} ${a} 0 0 0 ${s} 0 Z')`;
    };
    await flyPoint(cx + (right ? -6 : 6), cy + 4, 0.5, 0.573);  // mouth on the corner
    setPose('hover');
    cls(bot, 'yawn');                                  // mouth wide open
    await step(t, 650);
    uncls(bot, 'yawn');
    cls(bot, 'grunt');
    const bitten = touch(el, [{ clipPath: shape(0.5) }, { clipPath: shape(k) }], { duration: 90, fill: 'forwards' });
    dust(cx + (right ? -k * 0.4 : k * 0.4), cy + k * 0.4);
    bot.ant.v += 6;
    await step(t, 300);
    uncls(bot, 'grunt');
    cls(bot, 'happy');
    say(bot.svg, 'Crunchy!', 1300);
    const p = { ...pilot.pos };
    void flyTo({ x: p.x + (right ? 30 : -30), y: p.y - 20 }, 500);
    await step(t, 2600);
    uncls(bot, 'happy');
    // Grows back.
    touch(el, [{ clipPath: shape(k) }, { clipPath: shape(0.5) }], { duration: 700, easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)' });
    bitten.cancel();
    await step(t, 700);
    twinkle(el);
    await step(t, 600);
  },
};

export const TRICKS = { nudge, polish, bite };
export type TrickName = keyof typeof TRICKS;

// ---- Runner -------------------------------------------------------------------------
/** Not now: you're busy, the page is sensitive, he's busy, or motion is reduced. */
export function mayPlay(quietMs = 8000) {
  return !reduced && !!pilot.bot && !pilot.busy && !brainBusy() && !running
    && performance.now() - lastInput.t > quietMs && !pageIsSensitive()
    && !pilot.bot.svg.classList.contains('flying');
}

/** Stop the running trick and put the page back, right now (not when its current step ends). */
export function abortTrick(why: Reason = 'user') {
  if (!running) return;
  token++;          // the trick's next step() throws and it unwinds quietly
  release(why);
}

const userAbort = () => abortTrick('user');
const handover = () => abortTrick('handover');
const INPUTS = ['pointerdown', 'keydown', 'wheel', 'scroll'];
let owner: Bot | null = null;

/**
 * Undo everything the trick did and free him. Runs once: from abortTrick(), or when the
 * trick ends. 'handover': someone else takes him over (a grab: the throw sets busy itself).
 */
function release(why: Reason | null) {
  if (!running) return;
  running = false;
  for (const type of INPUTS) removeEventListener(type, userAbort, { capture: true });
  revertAll();
  fxEls.forEach((e) => e.remove()); fxEls.clear();
  classes.forEach((c) => owner?.svg.classList.remove(c)); classes.clear();
  if (pilot.interrupt === handover) pilot.interrupt = null;
  if (why !== 'handover') {
    pilot.busy = false;
    if (why !== 'leave' && pilot.bot && pilot.bot === owner) void goToSpot();
  }
  owner = null;
}

/**
 * Play one trick (a random one that has a target, or `name`). Resolves true if it played
 * to the end. `force` skips the "you're busy" checks (dev trigger), never the safety ones.
 */
export async function runTrick(name?: TrickName, force = false): Promise<boolean> {
  if (running || reduced || !pilot.bot || pageIsSensitive() || (!force && !mayPlay())) return false;
  const names = name ? [name] : (Object.keys(TRICKS) as TrickName[]).sort(() => Math.random() - 0.5);
  let pick: { trick: Trick; el: Element } | null = null;
  for (const n of names) { const el = TRICKS[n].pick(); if (el) { pick = { trick: TRICKS[n], el }; break; } }
  if (!pick) return false;

  const bot = pilot.bot, t = ++token;
  running = true; owner = bot;
  pilot.busy = true;
  pilot.interrupt = handover;                     // grabbed mid-trick: the throw takes over
  for (const type of INPUTS) addEventListener(type, userAbort, { capture: true, passive: true });
  try {
    await pick.trick.run(bot, pick.el, t);
    release(null);
    return true;
  } catch (e) {
    if (!(e instanceof Abort)) { release('user'); throw e; }
    return false;                                 // abortTrick() already released him
  }
}
