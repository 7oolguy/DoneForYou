// Playful page tricks: small, harmless, always undone. Pip nudges a card, polishes or bites
// an image, tilts a heading by hanging off it, knocks on a card, hides behind an image, or
// reads a paragraph. Everything goes through ./hands (Web Animations + overlays in his fx
// layer), so the page itself never changes. Any scroll, click or key press cancels the
// trick and reverts the page at once.
import { config } from './config';
import { reduced, pointer, MAX_PUPIL, type Bot } from './mascot';
import { pilot, flyTo, setPose, toOffset, origin, goToSpot } from './pilot';
import { brainBusy, twinkle, isClear } from './brain';
import { touch, revertAll, overlay, canTouch, pageIsSensitive, lastInput, blockOf, isBlock } from './hands';
import { dust, say } from './fx';

class Abort extends Error {}
type Reason = 'user' | 'handover' | 'leave';
/** How a trick ended: played through, cancelled by you, taken over (grab / tab switch), or nothing to do. */
export type TrickResult = 'done' | 'cancelled' | 'interrupted' | 'skipped';

let token = 0;
let running = false;
let endedBy: Reason | null = null;
const classes = new Set<string>();
const fxEls = new Set<HTMLElement>();
const cleanups: (() => void)[] = [];

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const vw = () => document.documentElement.clientWidth;
const vh = () => document.documentElement.clientHeight;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/** Wait, then bail out if the trick was cancelled meanwhile. */
async function step(t: number, ms: number) { await sleep(ms); if (t !== token) throw new Abort(); }
function cls(bot: Bot, ...c: string[]) { c.forEach((x) => { classes.add(x); bot.svg.classList.add(x); }); }
function uncls(bot: Bot, ...c: string[]) { c.forEach((x) => { classes.delete(x); bot.svg.classList.remove(x); }); }
function fxBox(...a: Parameters<typeof overlay>) { const e = overlay(...a); fxEls.add(e); return e; }

/** Where to put his top-left so point (fx, fy) of his box (fractions) lands on (x, y), on screen. */
function spotFor(x: number, y: number, fx: number, fy: number) {
  const { width: w, height: h } = origin();
  return { left: clamp(x - w * fx, 0, vw() - w), top: clamp(y - h * fy, 0, vh() - h) };
}
function flyPoint(x: number, y: number, fx: number, fy: number, ms = 1000) {
  const { left, top } = spotFor(x, y, fx, fy);
  return flyTo(() => toOffset(left, top), ms);
}

const all = (sel: string) => [...document.querySelectorAll(sel)];
/** Closest candidates to where he is first, so he doesn't cross the whole screen. */
function nearest(els: Element[]) {
  const me = pilot.bot!.svg.getBoundingClientRect();
  const d = (e: Element) => { const r = e.getBoundingClientRect(); return Math.hypot(r.left + r.width / 2 - me.left, r.top + r.height / 2 - me.top); };
  return els.sort((a, b) => d(a) - d(b))[0] ?? null;
}
const loadedImg = (e: Element) => !(e instanceof HTMLImageElement) || (e.complete && e.naturalWidth > 0);
const images = (min: { w: number; h: number }) => all('img').filter((e) => loadedImg(e) && canTouch(e, min));
/** The rendered text's box (a heading's text is often much narrower than its block). */
function textBox(el: Element) { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); }

// Body landmarks as fractions of his box (viewBox 110..350 x 40..342).
const HAND_R = { x: 0.9, y: 0.755 }, HAND_L = { x: 0.1, y: 0.755 };
const MOUTH = { x: 0.5, y: 0.573 }, HOOK = { x: 0.5, y: 0.106 };

// ---- Tricks -------------------------------------------------------------------------
type Trick = { pick: () => Element | null; run: (bot: Bot, el: Element, t: number) => Promise<void> };

/** Leans on a card and pushes it along; it springs back and bumps him. */
const nudge: Trick = {
  pick: () => nearest(all(config.cards).filter((e) => isBlock(e) && canTouch(e, { w: 120, h: 60 }, { w: 700, h: 500 }))),
  async run(bot, el, t) {
    const { width: w } = origin();
    const r = el.getBoundingClientRect();
    const fromRight = r.right + w * 0.95 <= vw();   // room on the card's right?
    const dir = fromRight ? -1 : 1;                 // he pushes toward the card's other side
    const hand = fromRight ? HAND_L : HAND_R;
    await flyPoint(fromRight ? r.right + 2 : r.left - 2, r.top + Math.min(r.height / 2, 60), hand.x, hand.y);
    setPose('');
    cls(bot, fromRight ? 'pushing' : 'pushing-r');
    await step(t, 500);
    let dx = 0;
    const held: Animation[] = [];
    for (let i = 0; i < 4; i++) {
      cls(bot, 'grunt');
      const to = dx + dir * 11;
      held.push(touch(el, [{ transform: `translateX(${dx}px)` }, { transform: `translateX(${to}px)` }],
        { duration: 320, easing: 'cubic-bezier(0.3, 0, 0.3, 1)', fill: 'forwards', composite: 'add' }));
      pilot.target = ((p) => () => ({ x: p.x + dir * 11, y: p.y }))({ ...pilot.pos }); // hand stays on it
      dx = to;
      await step(t, 380);
      uncls(bot, 'grunt');
      await step(t, 260);
    }
    // Lets go: the card springs back and bumps him.
    uncls(bot, 'pushing', 'pushing-r');
    touch(el, [
      { transform: `translateX(${dx}px)` }, { transform: `translateX(${-dx * 0.35}px)`, offset: 0.45 },
      { transform: `translateX(${dx * 0.12}px)`, offset: 0.75 }, { transform: 'translateX(0)' },
    ], { duration: 850, easing: 'ease-out', composite: 'add' });
    held.forEach((a) => a.cancel());
    await step(t, 300);
    cls(bot, 'startle', 'scared');
    bot.ant.v += 8;
    const p = { ...pilot.pos };
    void flyTo({ x: p.x - dir * 30, y: p.y - 8 }, 450);
    await step(t, 800);
    uncls(bot, 'startle', 'scared');
    say(bot.svg, pickOne(['Heavy.', 'Stubborn one.', 'It pushed back!']), 1700);
    await step(t, 1500);
  },
};

/** Rubs an image with his cloth until it shines. */
const polish: Trick = {
  pick: () => nearest(images({ w: 100, h: 80 })),
  async run(bot, el, t) {
    const r = el.getBoundingClientRect();
    await flyPoint(r.left + r.width * 0.62, r.top + r.height * 0.45, HAND_R.x, HAND_R.y);
    setPose('hover');
    cls(bot, 'hold-cloth', 'screwing');
    // Shine sweep (an overlay above the image, in his own layer) + a brightness pulse.
    const box = fxBox(r.left, r.top, r.width, r.height, { overflow: 'hidden', borderRadius: getComputedStyle(el).borderRadius });
    const band = document.createElement('div');
    Object.assign(band.style, { position: 'absolute', top: '-50%', left: '0', width: '35%', height: '200%', transform: 'rotate(20deg)',
      background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.6), rgba(255,255,255,0))' });
    box.appendChild(band);
    band.animate([{ translate: '-150% 0' }, { translate: '340% 0' }], { duration: 1200, delay: 800, iterations: 2, easing: 'ease-in-out' });
    touch(el, [{ filter: 'brightness(1) saturate(1)' }, { filter: 'brightness(1.22) saturate(1.2)', offset: 0.5 }, { filter: 'brightness(1) saturate(1)' }],
      { duration: 3400, easing: 'ease-in-out' });
    await step(t, 3400);
    uncls(bot, 'screwing', 'hold-cloth');
    twinkle(el);
    cls(bot, 'happy');
    say(bot.svg, pickOne(['Squeaky clean.', 'Shiny!', 'Much better.']), 1700);
    await step(t, 1600);
    uncls(bot, 'happy');
  },
};

/** Takes a bite out of an image's corner. Crumbs. It grows back. */
const bite: Trick = {
  pick: () => nearest(images({ w: 110, h: 90 }).filter((e) => e.getBoundingClientRect().top > origin().height * 0.6)),
  async run(bot, el, t) {
    const r = el.getBoundingClientRect();
    const { width: w } = origin();
    const right = r.right + w * 0.5 <= vw();        // bite the top-right corner if he fits there
    const cx = right ? r.right : r.left, cy = r.top;
    const k = clamp(Math.min(r.width, r.height) * 0.32, 24, 64); // bite size
    // A scalloped corner, cut by clip-path; k -> ~0 animates it growing back.
    const W = r.width, H = r.height;
    const shape = (s: number) => {
      const a = s * 0.42;
      return right
        ? `path('M0 0 H${W - s} A${a} ${a} 0 0 0 ${W - s * 0.45} ${s * 0.55} A${a} ${a} 0 0 0 ${W} ${s} V${H} H0 Z')`
        : `path('M${s} 0 H${W} V${H} H0 V${s} A${a} ${a} 0 0 0 ${s * 0.45} ${s * 0.55} A${a} ${a} 0 0 0 ${s} 0 Z')`;
    };
    await flyPoint(cx + (right ? -8 : 8), cy + 6, MOUTH.x, MOUTH.y);
    setPose('hover');
    cls(bot, 'yawn');                                  // mouth wide open
    await step(t, 850);
    uncls(bot, 'yawn');
    cls(bot, 'grunt');
    const bitten = touch(el, [{ clipPath: shape(0.5) }, { clipPath: shape(k) }], { duration: 110, fill: 'forwards' });
    dust(cx + (right ? -k * 0.4 : k * 0.4), cy + k * 0.4);
    dust(cx + (right ? -k * 0.7 : k * 0.7), cy + k * 0.2);
    bot.ant.v += 6;
    await step(t, 400);
    uncls(bot, 'grunt');
    cls(bot, 'happy');
    say(bot.svg, pickOne(['Crunchy!', 'Tastes like pixels.', 'Needs salt.']), 1800);
    const p = { ...pilot.pos };
    void flyTo({ x: p.x + (right ? 36 : -36), y: p.y - 24 }, 600);
    await step(t, 5000);                               // the bite stays a while
    uncls(bot, 'happy');
    // Grows back.
    touch(el, [{ clipPath: shape(k) }, { clipPath: shape(0.5) }], { duration: 900, easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)' });
    bitten.cancel();
    await step(t, 900);
    twinkle(el);
    await step(t, 700);
  },
};

/** Hangs off the end of a heading; it tilts under his weight, then swings back when he lets go. */
const tilt: Trick = {
  pick: () => nearest(all('h1, h2, h3').filter((e) => {
    const box = blockOf(e);                          // the box that can actually rotate
    if (!box || !canTouch(box, { w: 120, h: 18 }, { w: 1100, h: 220 })) return false;
    const tb = textBox(e);
    return tb.width > 90 && tb.bottom + origin().height * 0.9 < vh();
  })),
  async run(bot, heading, t) {
    const el = blockOf(heading)!;                    // rotates this box, around the heading's text
    const r = el.getBoundingClientRect(), tb = textBox(heading);
    const { width: w } = origin();
    const gripX = Math.min(tb.right, vw() - w * 0.5) - 6;   // under the last letters
    const span = Math.max(40, gripX - tb.left);
    const deg = clamp((Math.atan2(34, span) * 180) / Math.PI, 2, 7);
    const drop = Math.sin((deg * Math.PI) / 180) * span;
    const base = spotFor(gripX, tb.bottom, HOOK.x, HOOK.y);
    await flyTo(() => toOffset(base.left, base.top), 1000);
    setPose('hang');
    bot.ant.v += 6;
    await step(t, 300);
    // His weight tips it: rotate around the start of the text, with a little overshoot.
    // The pivot is its own (replacing) animation: with composite 'add', transform-origin
    // would be added to the page's own origin instead of replacing it.
    const pivot = `${tb.left - r.left}px 50%`;
    touch(el, [{ transformOrigin: pivot }, { transformOrigin: pivot }], { duration: 1, fill: 'forwards' }); // held until revert
    const tipped = touch(el, [{ transform: 'rotate(0deg)' }, { transform: `rotate(${deg}deg)` }],
      { duration: 900, easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)', fill: 'forwards', composite: 'add' });
    // He goes down with the end of the heading (follows the eased angle).
    pilot.target = () => { const k = tipped.effect?.getComputedTiming().progress ?? 1; return toOffset(base.left, base.top + drop * (k ?? 1)); };
    await step(t, 1000);
    say(bot.svg, pickOne(['Whoa—', 'Oops. Heavy title.', 'Hold on…']), 1800);
    await step(t, 2600);
    // Hops off: it swings back level.
    setPose('');
    const p = { ...pilot.pos };
    void flyTo({ x: p.x + 20, y: p.y - 80 }, 600);
    touch(el, [
      { transform: `rotate(${deg}deg)` }, { transform: `rotate(${-deg * 0.45}deg)`, offset: 0.35 },
      { transform: `rotate(${deg * 0.18}deg)`, offset: 0.7 }, { transform: 'rotate(0deg)' },
    ], { duration: 1200, easing: 'ease-out', composite: 'add' });
    tipped.cancel();
    await step(t, 1300);
  },
};

/** Knocks on a card with his wrench (it shakes on each hit). Nobody answers. */
const knock: Trick = {
  // The wrench is in his right hand: he needs room on the card's left.
  pick: () => nearest(all(config.cards).filter((e) => isBlock(e) && canTouch(e, { w: 120, h: 60 }, { w: 900, h: 600 })
    && e.getBoundingClientRect().left - origin().width * 0.95 >= 0)),
  async run(bot, el, t) {
    const r = el.getBoundingClientRect();
    await flyPoint(r.left - 4, r.top + Math.min(r.height / 2, 60), HAND_R.x, HAND_R.y);
    setPose('hover');
    cls(bot, 'holding');
    await step(t, 500);
    // The hammer animation strikes at 72% of its 340 ms cycle (Mascot CSS: .fixing).
    const knocks = async (n: number) => {
      cls(bot, 'fixing');
      for (let i = 0; i < n; i++) {
        await step(t, i === 0 ? 245 : 340);
        touch(el, [{ transform: 'translateX(0)' }, { transform: 'translateX(5px) rotate(0.6deg)' }, { transform: 'translateX(-2px)' }, { transform: 'translateX(0)' }],
          { duration: 160, composite: 'add' });
      }
      await step(t, 95);
      uncls(bot, 'fixing');
    };
    await knocks(2);
    say(bot.svg, 'Knock knock.', 1700);
    await step(t, 1900);
    await knocks(3);
    cls(bot, 'interested');
    say(bot.svg, pickOne(['Anyone home?', 'Hello-o?', 'Must be out.']), 1900);
    await step(t, 2100);
    uncls(bot, 'interested', 'holding');
  },
};

/** Hides behind an image's edge, peeks out; your cursor coming close finds him. */
const hide: Trick = {
  pick: () => nearest(images({ w: 130, h: 120 })),
  async run(bot, el, t) {
    const r = el.getBoundingClientRect();
    const { width: w, height: h } = origin();
    const behindRight = r.right + w * 0.6 <= vw();    // hides behind the right edge (or the left)
    const top = clamp(r.top + r.height / 2 - h * 0.55, r.top - h * 0.15, r.bottom - h * 0.85);
    // How much of his width is tucked behind the image (0.9 = only an edge shows).
    const at = (tucked: number) => toOffset(behindRight ? r.right - w * tucked : r.left - w * (1 - tucked), top);
    // He's drawn above the page, so "behind" is a clip of his own svg where it overlaps the image.
    let raf = 0;
    const clip = () => {
      const me = bot.svg.getBoundingClientRect();
      const cut = behindRight ? clamp(r.right - me.left, 0, me.width) : clamp(me.right - r.left, 0, me.width);
      bot.svg.style.clipPath = behindRight ? `inset(-40px -40px -40px ${cut}px)` : `inset(-40px ${cut}px -40px -40px)`;
      raf = requestAnimationFrame(clip);
    };
    cleanups.push(() => { cancelAnimationFrame(raf); bot.svg.style.clipPath = ''; });
    await flyTo(at(0.35), 900);
    raf = requestAnimationFrame(clip);
    setPose('');
    await flyTo(at(0.92), 500);                       // ducks behind it
    const found = () => {
      const me = bot.svg.getBoundingClientRect();
      return Math.hypot(pointer.x - (me.left + me.width / 2), pointer.y - (me.top + me.height / 2)) < 150 && performance.now() - pointer.last < 300;
    };
    let spotted = false;
    for (let i = 0; i < 6 && !spotted; i++) {
      await flyTo(at(i % 2 ? 0.92 : 0.6), 450);       // peek out ... back in
      bot.flightLook = { x: (behindRight ? 1 : -1) * MAX_PUPIL, y: 0 };
      for (let k = 0; k < 10 && !spotted; k++) { await step(t, 100); spotted = found(); }
    }
    bot.flightLook = null;
    if (spotted) {
      cls(bot, 'startle');
      bot.ant.v += 10;
      await flyTo(at(-0.25), 400);
      cls(bot, 'happy');
      say(bot.svg, pickOne(['Found me!', 'Aw, you saw me.', 'Your turn to hide.']), 1800);
    } else {
      await flyTo(at(-0.25), 600);
      cls(bot, 'interested');
      say(bot.svg, pickOne(['…nobody looked?', 'Best hider ever.', 'Too good at this.']), 1800);
    }
    await step(t, 1900);
    uncls(bot, 'startle', 'happy', 'interested');
  },
};

/** Reads a paragraph with his book; a highlighter (in his layer) follows the lines he reads. */
const read: Trick = {
  pick: () => nearest(all('p').filter((p) => canTouch(p, { w: 200, h: 40 }, { w: 1000, h: 700 }) && readSpot(p) !== null)),
  async run(bot, el, t) {
    const spot = readSpot(el)!;
    await flyTo(() => toOffset(spot.left, spot.top), 1000);
    setPose('hover');
    cls(bot, 'hold-book', 'reading');
    const range = document.createRange(); range.selectNodeContents(el);
    // One rect per rendered line (merge inline fragments that share a line).
    const lines: DOMRect[] = [];
    for (const rc of range.getClientRects()) {
      const last = lines[lines.length - 1];
      if (last && Math.abs(last.top - rc.top) < 4) lines[lines.length - 1] = new DOMRect(Math.min(last.left, rc.left), last.top, Math.max(last.right, rc.right) - Math.min(last.left, rc.left), Math.max(last.height, rc.height));
      else if (rc.width > 4) lines.push(rc);
    }
    const me = bot.svg.getBoundingClientRect();
    for (const ln of lines.slice(0, 4)) {
      const mark = fxBox(ln.left, ln.top + ln.height * 0.15, ln.width, ln.height * 0.75, {
        background: 'rgba(255, 207, 92, 0.32)', borderRadius: '3px', transformOrigin: '0 50%',
      });
      mark.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 1400, easing: 'linear', fill: 'forwards' });
      // Eyes run along the line.
      const t0 = performance.now(), dy = Math.sign(ln.top + ln.height / 2 - (me.top + me.height * 0.44));
      while (performance.now() - t0 < 1400) {
        const k = (performance.now() - t0) / 1400;
        const lx = ln.left + ln.width * k - (me.left + me.width / 2);
        bot.flightLook = { x: clamp(lx / 60, -1, 1) * MAX_PUPIL, y: dy * MAX_PUPIL * 0.6 };
        await step(t, 50);
      }
      await step(t, 200);
    }
    bot.flightLook = null;
    uncls(bot, 'reading');
    cls(bot, 'grunt');                                 // nods
    say(bot.svg, pickOne(['Hm. Fair.', 'Good bit.', "Didn't know that."]), 1800);
    await step(t, 600);
    uncls(bot, 'grunt');
    await step(t, 1300);
    uncls(bot, 'hold-book');
  },
};
/** A clear spot beside the paragraph (margin left or right), level with its first lines. */
function readSpot(p: Element) {
  const r = p.getBoundingClientRect();
  const { width: w, height: h } = origin();
  const top = clamp(r.top + 10 - h * 0.35, 0, vh() - h);
  for (const left of [r.right + 10, r.left - w - 10]) {
    if (left >= 0 && left + w <= vw() && isClear(left, top)) return { left, top };
  }
  return null;
}

export const TRICKS = { nudge, polish, bite, tilt, knock, hide, read };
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
let prevInterrupt: (() => void) | null = null;
let chained: (() => void) | null = null;

/**
 * Undo everything the trick did and free him. Runs once: from abortTrick(), or when the
 * trick ends. 'handover': someone else takes him over (a grab: the throw sets busy itself).
 */
function release(why: Reason | null) {
  if (!running) return;
  running = false;
  endedBy = why;
  for (const type of INPUTS) removeEventListener(type, userAbort, { capture: true });
  revertAll();
  cleanups.splice(0).forEach((f) => f());
  fxEls.forEach((e) => e.remove()); fxEls.clear();
  classes.forEach((c) => owner?.svg.classList.remove(c)); classes.clear();
  if (owner) owner.flightLook = null;
  if (pilot.interrupt === chained) pilot.interrupt = prevInterrupt; // give the skits' hook back
  chained = null; prevInterrupt = null;
  if (why !== 'handover') {
    pilot.busy = false;
    if (why !== 'leave' && pilot.bot && pilot.bot === owner) void goToSpot();
  }
  owner = null;
}

/**
 * Play one trick (a random one that has a target, or `name`). `force` skips the "you're
 * busy" checks (dev trigger), never the safety ones.
 */
export async function runTrick(name?: TrickName, force = false): Promise<TrickResult> {
  if (running || reduced || !pilot.bot || pageIsSensitive() || (!force && !mayPlay())) return 'skipped';
  const names = name ? [name] : (Object.keys(TRICKS) as TrickName[]).sort(() => Math.random() - 0.5);
  let pick: { trick: Trick; el: Element } | null = null;
  for (const n of names) { const el = TRICKS[n].pick(); if (el) { pick = { trick: TRICKS[n], el }; break; } }
  if (!pick) return 'skipped';

  const bot = pilot.bot, t = ++token;
  running = true; owner = bot; endedBy = null;
  pilot.busy = true;
  // Grabbed mid-trick (or strong wind): the throw takes over. Chained, so the skit runtime's
  // own interrupt (set at startup) still runs and comes back when the trick ends.
  prevInterrupt = pilot.interrupt;
  chained = () => { handover(); prevInterrupt?.(); };
  pilot.interrupt = chained;
  for (const type of INPUTS) addEventListener(type, userAbort, { capture: true, passive: true });
  try {
    await pick.trick.run(bot, pick.el, t);
    release(null);
    return 'done';
  } catch (e) {
    if (!(e instanceof Abort)) { release('user'); throw e; }
    return endedBy === 'user' ? 'cancelled' : 'interrupted'; // abortTrick() already released him
  }
}
