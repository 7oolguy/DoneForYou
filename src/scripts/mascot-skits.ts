// Skits and ambient moments for the mascot:
//  - big skits (while roaming): "drop" the wrench, "fix" a loose card, "trip" on a card edge
//  - ambient moments (anywhere): stretch, yawn, antenna check, chest tap, sneeze, drink,
//    and getting startled by a hovered link
// Movement goes through the shared pilot (mascot-pilot.ts); when a skit ends he flies to
// a fresh spot picked by the brain (mascot-brain.ts). Only dock/undock and hiding the tab
// abort a skit; scrolling is part of the physics.
import { bots, beforeFly, reduced, MAX_PUPIL, undockGuards, comeHome, robotOff, isMobile, type Bot } from '@dfy/pip-core/mascot';
import { pilot, flyTo, toOffset, goToSpot } from '@dfy/pip-core/pilot';
import { goTo, remember, brainBusy } from '@dfy/pip-core/brain';

const FIRST_DELAY = [10_000, 16_000];   // ms after load before the first skit check
const EVERY = [28_000, 50_000];         // ms between big skits / jobs (leave room to just react)
const QUIET_MS = 3000;                  // no scrolling for this long before a skit starts
const AMBIENT_EVERY = [12_000, 22_000]; // ms between small ambient moments
const STARTLE_COOLDOWN = 20_000;        // ms between link-hover startles
const STARTLE_CHANCE = 0.35;            // chance a link hover startles him
const HAMMER_MS = 340;                  // one hammer cycle; must match @keyframes hammer
const HAMMER_HIT = 0.72;                // point in the cycle where the wrench connects

const rand = ([a, b]: number[]) => a + Math.random() * (b - a);
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// ---- abort plumbing -------------------------------------------------------
// Every skit step awaits through `step()`, which throws once the skit has been
// aborted, so a skit never keeps going after the page moved on.
export class Aborted extends Error {}
let token = 0;
let running = false;
let cleanups: (() => void)[] = [];

function abort() {
  token++;
  running = false;
  cleanups.splice(0).forEach((f) => f());
}
export const step = async (t: number, ms: number) => { await sleep(ms); if (t !== token) throw new Aborted(); };
export const onCleanup = (f: () => void) => cleanups.push(f);
export const currentToken = () => token;
/** True while this skit is the one running. */
export const isRunning = (name: string) => running && history[0] === name;

// ---- effects --------------------------------------------------------------
const WRENCH = `<svg viewBox="0 0 40 40" width="100%" height="100%"><g transform="rotate(-35 20 20)">
  <rect x="16.5" y="15" width="7" height="24" rx="3.5" fill="#c9c4ba" stroke="#6b6860" stroke-width="2.5"/>
  <path d="M11 9 A9 9 0 0 0 29 9 L29 2 L24 2 L24 8 L16 8 L16 2 L11 2 Z" fill="#c9c4ba" stroke="#6b6860" stroke-width="2.5" stroke-linejoin="round"/>
</g></svg>`;
const SCREW = `<svg viewBox="0 0 20 20" width="100%" height="100%">
  <circle cx="10" cy="10" r="8" fill="#c9c4ba" stroke="#6b6860" stroke-width="2"/>
  <path d="M5.5 10 H14.5 M10 5.5 V14.5" stroke="#6b6860" stroke-width="2" stroke-linecap="round"/>
</svg>`;

/** Fixed-position overlay element (tools, sparks, dust) that cleans itself up on abort. */
export function overlay(left: number, top: number, w: number, h = w, html = '') {
  const el = document.createElement('div');
  Object.assign(el.style, {
    position: 'fixed', left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px`,
    pointerEvents: 'none', zIndex: '51',
  });
  el.innerHTML = html;
  document.body.appendChild(el);
  onCleanup(() => el.remove());
  return el;
}

/** Impact: a white flash plus short hot streaks flying out from the hit point. */
export function sparks(x: number, y: number, bias = -Math.PI / 2) {
  const flash = overlay(x - 9, y - 9, 18);
  Object.assign(flash.style, { borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, rgba(255,230,150,0.8) 40%, rgba(255,200,80,0) 70%)' });
  flash.animate([{ transform: 'scale(0.4)', opacity: 1 }, { transform: 'scale(1.6)', opacity: 0 }],
    { duration: 160, easing: 'ease-out' }).onfinish = () => flash.remove();

  for (let i = 0; i < 9; i++) {
    const s = overlay(x - 1, y - 10, 2, 10);
    // Streak: hot at the head, fading at the tail; rotates to point where it flies.
    Object.assign(s.style, { borderRadius: '2px', transformOrigin: '50% 100%', background: 'linear-gradient(to top, #fff8d6, #ffb43d 60%, rgba(255,140,40,0))' });
    const a = bias + (Math.random() - 0.5) * Math.PI * 1.3;
    const d = 16 + Math.random() * 26;
    const deg = (a * 180) / Math.PI + 90;
    s.animate([
      { transform: `rotate(${deg}deg) translateY(0) scaleY(1.2)`, opacity: 1 },
      { transform: `rotate(${deg}deg) translateY(${-d}px) scaleY(0.3)`, opacity: 0 },
    ], { duration: 220 + Math.random() * 160, easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)' }).onfinish = () => s.remove();
  }
}

/** Soft dust puffs (when the card clunks down). */
export function dust(x: number, y: number) {
  for (let i = 0; i < 4; i++) {
    const size = 10 + Math.random() * 10;
    const p = overlay(x - size / 2, y - size / 2, size);
    Object.assign(p.style, { borderRadius: '50%', filter: 'blur(1.5px)', background: 'radial-gradient(circle, rgba(161,157,148,0.55), rgba(161,157,148,0) 70%)' });
    const dx = (i - 1.5) * 12 + (Math.random() - 0.5) * 6;
    p.animate([
      { transform: 'scale(0.4)', opacity: 0.9 },
      { transform: `translate(${dx}px, ${-6 - Math.random() * 8}px) scale(2.2)`, opacity: 0 },
    ], { duration: 700, easing: 'cubic-bezier(0.2, 0.6, 0.3, 1)' }).onfinish = () => p.remove();
  }
}

/** Something thrown with gravity: rises along an arc, then falls off the bottom of the screen. */
function throwOff(el: HTMLElement, dx: number, peak: number, spin: number, ms: number, startRot = 0) {
  const r = el.getBoundingClientRect();
  const fallY = innerHeight - r.top + 60;
  return el.animate([
    { transform: `rotate(${startRot}deg)`, easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)' },        // decelerate up
    { transform: `translate(${dx * 0.35}px, ${-peak}px) rotate(${startRot + spin * 0.3}deg)`, offset: 0.3, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' }, // accelerate down
    { transform: `translate(${dx}px, ${fallY}px) rotate(${startRot + spin}deg)` },
  ], { duration: ms, fill: 'forwards' });
}

/** Point the pupils at a screen point (or null to give eyes back to the pointer). */
export function lookAt(bot: Bot, x: number | null, y = 0) {
  if (x === null) { bot.flightLook = null; return; }
  const r = bot.svg.getBoundingClientRect();
  const dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height * 0.4), d = Math.hypot(dx, dy) || 1;
  bot.flightLook = { x: (dx / d) * MAX_PUPIL, y: (dy / d) * MAX_PUPIL };
}

// ---- juggling physics ------------------------------------------------------
// The in-hand wrench lives inside the arm group, so animating it there would make it
// swing with the arm. For a throw it is swapped for a page-level copy at the exact same
// spot/angle/size and simulated with gravity + spin; on a catch the copy is removed and
// the in-hand one shown again. Both share the same drawing, so the swap is invisible.
// px/s² at docked size, scaled by mascot size. Lower than "real" for this scale on
// purpose: a slightly floaty arc reads better than a physically exact 0.35s blip.
const GRAVITY = 1700;
let lastToolX = 0;    // where the wrench left the screen, so he dives after it

/** Where the wrench sits in his hand right now: centre, rotation, size (screen px). */
function handPose(inner: SVGGElement) {
  const m = inner.getScreenCTM()!;
  const c = new DOMPoint(20, 20).matrixTransform(m); // wrench drawing is 40x40, centre 20,20
  const scale = Math.hypot(m.a, m.b);
  return { x: c.x, y: c.y, angle: (Math.atan2(m.b, m.a) * 180) / Math.PI, size: 40 * scale };
}

type Toss = { height: number; spins: number; fumble?: boolean; onSlip?: () => void };

/** One throw. Resolves 'caught' when it lands back in his hand, 'lost' once it falls off-screen. */
function tossTool(bot: Bot, t: number, o: Toss): Promise<'caught' | 'lost'> {
  const svg = bot.svg;
  const inner = svg.querySelector<SVGGElement>('.tool > g')!;
  const k = svg.getBoundingClientRect().width / 92; // physics tuned at docked size
  const g = GRAVITY * k;

  const p = handPose(inner);
  const el = overlay(0, 0, p.size, p.size, WRENCH);
  Object.assign(el.style, { transformOrigin: '50% 50%', willChange: 'transform' });
  svg.classList.add('tool-out');

  let x = p.x, y = p.y, angle = p.angle;
  let vy = -Math.sqrt(2 * g * o.height * k);
  const T = (2 * -vy) / g;                          // time to come back to hand height
  let vx = o.fumble ? (-42 * k) / T : 0;            // fumble: drifts just out of reach
  let va = (o.spins * 360) / T;
  let bounced = false;
  let lastSY = scrollY;
  const place = () => { el.style.transform = `translate(${x - p.size / 2}px, ${y - p.size / 2}px) rotate(${angle}deg)`; };
  place();

  return new Promise((resolve) => {
    let last = performance.now(), elapsed = 0, reached = false;
    const tick = (now: number) => {
      if (t !== token) return resolve('lost');
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now; elapsed += dt;
      vy += g * dt; x += vx * dt; y += vy * dt; angle += va * dt;
      // World space: the wrench is "in the page", so scrolling carries it with the content.
      y -= scrollY - lastSY;
      lastSY = scrollY;
      const hand = handPose(inner);

      // Clean throws: drift with the (gently moving) hand and land the spin on its angle.
      if (!o.fumble) {
        x += (hand.x - x) * Math.min(1, dt * 8);
        if (elapsed > T * 0.75) {
          const target = hand.angle + 360 * Math.round((angle - hand.angle) / 360);
          angle += (target - angle) * Math.min(1, dt * 14);
        }
      }
      // Hand comes up to meet it shortly before it arrives.
      if (!reached && vy > 0 && elapsed > T * 0.7) { reached = true; svg.classList.add('reach'); }
      lookAt(bot, x, y);

      if (vy > 0 && y >= hand.y && !bounced) {
        svg.classList.remove('reach');
        // A scroll can yank it past his hand before he can close it: a real miss.
        const missed = y - hand.y > p.size * 0.9;
        if (missed) {
          bounced = true;
          vx = (Math.random() < 0.5 ? -1 : 1) * 60 * k;
          o.onSlip?.();
        } else if (!o.fumble) {
          // Catch: swap back to the in-hand wrench, hand gives a little.
          el.remove();
          svg.classList.remove('tool-out');
          setMood(bot, 'holding', 'windup');
          setTimeout(() => t === token && setMood(bot, 'holding'), 120);
          return resolve('caught');
        } else {
          // Fumble: clips the edge of his hand, pops up a little and tumbles away.
          bounced = true;
          vy = -Math.abs(vy) * 0.38;
          vx = -170 * k;
          va = -va * 0.55;
          o.onSlip?.();
        }
      }
      place();
      lastToolX = x;
      // Gone: off the bottom, or scrolled so far away it's not coming back.
      if (y - p.size > innerHeight || elapsed > 4) { el.remove(); return resolve('lost'); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/** Wind-up dip, flick, release. Returns once the wrench has left his hand. */
async function throwMotion(bot: Bot, t: number) {
  setMood(bot, 'holding', 'windup');
  await step(t, 150);
  setMood(bot, 'holding', 'tossing');
  await step(t, 70); // release near the top of the flick
}

export const MOODS = [
  'holding', 'windup', 'tossing', 'reach', 'startle', 'scared', 'embarrassed', 'alert', 'fixing', 'happy',
  'stretch', 'yawn', 'antenna-check', 'ah1', 'ah2', 'ah3', 'achoo', 'sniff', 'drinking', 'sipping', 'stumble', 'front',
  'has-mug', 'reach-back',
];
export function setMood(bot: Bot, ...classes: string[]) {
  bot.svg.classList.remove(...MOODS.filter((c) => !classes.includes(c)));
  bot.svg.classList.add(...classes);
}

/**
 * Take an item out from behind his back: eyes glance back, hand swings in behind the
 * body (hidden, since the real right arm is drawn behind it), a little rummage, the item
 * is attached while out of sight, then the arm swings back out holding it.
 * `keep` = mood classes to keep on (e.g. 'alert').
 */
export async function fromBack(bot: Bot, t: number, item: string, ...keep: string[]) {
  bot.flightLook = { x: MAX_PUPIL * 0.9, y: MAX_PUPIL * 0.2 };
  setMood(bot, 'reach-back', ...keep);
  await step(t, 380);
  setMood(bot, 'reach-back', item, ...keep);
  await step(t, 160);
  setMood(bot, item, ...keep);
  bot.flightLook = null;
  await step(t, 380);
}

/** Put an item away behind his back (reverse of fromBack). */
export async function toBack(bot: Bot, t: number, item: string) {
  bot.flightLook = { x: MAX_PUPIL * 0.9, y: MAX_PUPIL * 0.2 };
  setMood(bot, 'reach-back', item);
  await step(t, 380);
  setMood(bot, 'reach-back');
  await step(t, 160);
  setMood(bot);
  bot.flightLook = null;
  await step(t, 350);
}

// ---- skit: drop the wrench ------------------------------------------------
async function drop(bot: Bot, t: number) {
  const svg = bot.svg;
  const base = svg.getBoundingClientRect();

  // Pulls the wrench out from behind his back and admires it for a beat.
  await fromBack(bot, t, 'holding');
  lookAt(bot, base.right + 30, base.top + base.height * 0.6);
  await step(t, 700);

  // A throw: wind-up, flick, release; arm relaxes while it's airborne; eyes follow it.
  const toss = async (o: Toss) => {
    await throwMotion(bot, t);
    const flight = tossTool(bot, t, o);
    await step(t, 90);
    if (!o.fumble) setMood(bot, 'holding');
    return flight;
  };
  const slip = () => {
    setMood(bot, 'holding', 'tossing', 'startle', 'scared'); // hand jerks, whole body jumps
    bot.ant.v += 10;
  };
  // Two clean throws, then showing off: higher, it drifts, clips his hand and tumbles away.
  // Any of them can be lost early if a scroll carries the wrench out of reach.
  const throws: Toss[] = [
    { height: 46, spins: 1, onSlip: slip },
    { height: 58, spins: 2, onSlip: slip },
    { height: 78, spins: 2, fumble: true, onSlip: slip },
  ];
  for (const o of throws) {
    const result = await toss(o);
    if (t !== token) throw new Aborted();
    if (result === 'lost') break;
    await step(t, 300);
  }
  setMood(bot, 'holding', 'scared'); // empty hand still out, staring at where it went
  await step(t, 650);

  // Busted. Blushes and looks away from you. (Hand drops; wrench stays hidden.)
  setMood(bot, 'embarrassed');
  bot.flightLook = { x: MAX_PUPIL * 0.75, y: -MAX_PUPIL * 0.45 };
  await step(t, 1100);

  // Go get it: dive off the bottom of the screen right where it fell...
  setMood(bot);
  svg.classList.remove('tool-out'); // safe now: not holding, so nothing shows
  const diveX = Math.min(Math.max(lastToolX - base.width / 2, 8), innerWidth - base.width - 8);
  await flyTo(toOffset(diveX, innerHeight + 40), 1000);
  if (t !== token) throw new Aborted();
  await step(t, 650);

  // ...and come back holding it up, proud.
  setMood(bot, 'holding');
  await goToSpot();
  if (t !== token) throw new Aborted();
  setMood(bot, 'holding', 'happy');
  lookAt(bot, null);
  bot.ant.v += 6;
  await step(t, 900);
  setMood(bot, 'holding');
  await toBack(bot, t, 'holding'); // wrench goes back behind his back
}

// ---- skit: fix a loose card -----------------------------------------------
// Bordered cards only: a tilt is obvious on a box, invisible on loose text.
const FIXABLE = '.scope-col, .panel, .tier, .principle, .card, .empty, .why';

async function fix(bot: Bot, t: number) {
  const base = bot.svg.getBoundingClientRect();

  // Pick a card fully on screen, clear of the corner he sits in, not being hovered.
  const candidates = [...document.querySelectorAll<HTMLElement>(FIXABLE)].filter((el) => {
    const r = el.getBoundingClientRect();
    const onScreen = r.top > 70 && r.bottom < innerHeight - 20 && r.left >= 0 && r.right <= innerWidth;
    const clearOfBot = r.right < base.left - 10 || r.bottom < base.top - 10;
    return r.width > 120 && onScreen && clearOfBot && !el.matches(':hover');
  });
  if (!candidates.length) return;
  const el = candidates[Math.floor(Math.random() * candidates.length)];
  const r = el.getBoundingClientRect();

  // Clunk: screw pops out of the top-left corner, that side drops and bounces (pivot top-right).
  const prevOrigin = el.style.transformOrigin;
  el.style.transformOrigin = 'right top';
  const screw = overlay(r.left + 8, r.top + 8, 12, 12, SCREW);
  throwOff(screw, -70 - Math.random() * 40, 50, -540, 1100);
  const broken = el.animate([
    { transform: 'none', easing: 'cubic-bezier(0.55, 0, 1, 0.45)' },              // falls...
    { transform: 'rotate(-4.2deg) translateY(4px)', offset: 0.32, easing: 'cubic-bezier(0, 0.5, 0.5, 1)' }, // ...hits, bounces
    { transform: 'rotate(-2.4deg) translateY(2px)', offset: 0.55, easing: 'cubic-bezier(0.5, 0, 1, 0.5)' },
    { transform: 'rotate(-3.4deg) translateY(3px)', offset: 0.78, easing: 'ease-out' },
    { transform: 'rotate(-3deg) translateY(3px)' },
  ], { duration: 700, fill: 'forwards' });
  onCleanup(() => { broken.cancel(); el.style.transformOrigin = prevOrigin; });
  await step(t, 230);
  const fallen = el.getBoundingClientRect();
  dust(fallen.left + 14, fallen.top + fallen.height * 0.9);

  // He notices: beat, then "!" pops, antenna springs, eyes lock on.
  await step(t, 350);
  setMood(bot, 'alert');
  bot.ant.v += 9;
  lookAt(bot, r.left + 20, r.top + r.height * 0.6);
  await step(t, 1000);

  // Grabs the wrench from behind his back, then flies next to the dropped (left) side.
  // No room on the left (card hugs the screen edge)? Hover above the dropped corner.
  await fromBack(bot, t, 'holding');
  const roomLeft = r.left >= base.width * 0.75 + 6;
  const sx = roomLeft ? r.left - base.width * 0.72 : r.left - base.width * 0.15;
  const sy = roomLeft ? r.top + r.height * 0.62 - base.height * 0.5 : r.top - base.height * 0.8;
  // Live target: same spot relative to the card, recomputed every frame. He belongs to
  // the card while working: scroll it off-screen and he goes with it and keeps working;
  // scroll back and he's still there (or, once done, flies back into view to his corner).
  const sx0 = Math.max(6, sx), sy0 = Math.max(6, sy);
  const dx = sx0 - r.left, dy = sy0 - r.top;
  const cardTarget = () => {
    const c = el.getBoundingClientRect();
    return toOffset(c.left + dx, c.top + dy);
  };

  await flyTo(cardTarget);
  if (t !== token) throw new Aborted();
  await step(t, 250); // settles, sizes up the job

  // Hammer it back into place. Sparks fire on the strike frame of each swing, and the
  // card straightens a bit per hit (stepped, not a smooth slide).
  setMood(bot, 'holding', 'fixing');
  bot.flightLook = roomLeft ? { x: MAX_PUPIL, y: MAX_PUPIL * 0.3 } : { x: MAX_PUPIL * 0.3, y: MAX_PUPIL };
  const HITS = 4;
  const tilt = [-3, -2.2, -1.4, -0.6, 0];
  let current: Animation = broken;
  await step(t, HAMMER_MS * HAMMER_HIT);
  for (let i = 0; i < HITS; i++) {
    const nr = el.getBoundingClientRect();
    if (roomLeft) sparks(nr.left + 4, nr.top + nr.height * 0.62, Math.PI);
    else sparks(nr.left + 22, nr.top + 4, -Math.PI / 2);
    bot.ant.v += 2.5;
    const next = el.animate([
      { transform: `rotate(${tilt[i]}deg) translateY(${-tilt[i]}px)` },
      { transform: `rotate(${tilt[i + 1] + (i === HITS - 1 ? 0.9 : 0.3)}deg) translateY(${-tilt[i + 1]}px)`, offset: 0.35 },
      { transform: `rotate(${tilt[i + 1]}deg) translateY(${-tilt[i + 1]}px)` },
    ], { duration: i === HITS - 1 ? 500 : 220, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)', fill: 'forwards' });
    onCleanup(() => next.cancel());
    current.cancel();
    current = next;
    await step(t, HAMMER_MS);
  }
  setMood(bot, 'holding');
  await step(t, 350);
  current.cancel(); // last keyframe is "rotate(0)" so this is invisible
  el.style.transformOrigin = prevOrigin;
  remember(el); // scroll back to it later and he'll show it off

  // Admires the work, little hop, look at you, then back to the corner.
  lookAt(bot, r.left + r.width / 2, r.top + r.height / 2);
  await step(t, 400);
  setMood(bot, 'holding', 'happy');
  lookAt(bot, null);
  bot.ant.v += 6;
  await step(t, 900);
  setMood(bot, 'holding');
  await toBack(bot, t, 'holding');
  await goToSpot();
  if (t !== token) throw new Aborted();
}

// ---- ambient moments ------------------------------------------------------------
// Small, short bits of life. They work in the hero spot and in the corner.

/** A point in the mascot's own drawing (viewBox units) -> screen px. */
export function pt(bot: Bot, x: number, y: number) {
  const m = bot.svg.getScreenCTM();
  return m ? new DOMPoint(x, y).matrixTransform(m) : new DOMPoint(x, y);
}

async function stretch(bot: Bot, t: number) {
  setMood(bot, 'stretch');
  bot.flightLook = { x: 0, y: -MAX_PUPIL };
  await step(t, 1100);
  bot.ant.v += 5;                       // tension released: antenna wobbles
  setMood(bot);
  lookAt(bot, null);
  await step(t, 500);
}

async function yawn(bot: Bot, t: number) {
  setMood(bot, 'yawn');
  await step(t, 1300);
  setMood(bot);
  await step(t, 250);
  bot.ant.v += 3;                       // little shake to wake up
  await step(t, 300);
}

async function antennaCheck(bot: Bot, t: number) {
  bot.flightLook = { x: 0, y: -MAX_PUPIL }; // eyes up first, then the hand follows
  await step(t, 350);
  setMood(bot, 'antenna-check');
  await step(t, 350);
  for (let i = 0; i < 2; i++) { bot.ant.v += 7; await step(t, 380); }
  const tip = pt(bot, 230, 72);
  sparks(tip.x, tip.y, -Math.PI / 2);   // tiny zap: works!
  await step(t, 400);
  setMood(bot);
  lookAt(bot, null);
  await step(t, 300);
}

/** Rotate the front arm around the shoulder (attribute transform: exact pivot). */
/**
 * Pose the front arm directly: rotation `a` around the shoulder, props kept upright.
 * dx/dy nudge the held prop in the hand (rubbing circles, etc.), in drawing units.
 */
export function setArm(bot: Bot, a: number, dx = 0, dy = 0) {
  const arm = bot.svg.querySelector<SVGGElement>('.front-arm')!;
  arm.setAttribute('transform', `rotate(${a.toFixed(2)} 308 205)`);
  arm.querySelector('.mug')?.setAttribute('transform', `translate(326 268) rotate(${(-a).toFixed(2)}) scale(1.8)`);
  arm.querySelectorAll<SVGGElement>('.upright').forEach((u) => u.setAttribute('transform',
    `translate(${326 + dx} ${268 + dy}) rotate(${(-a + Number(u.dataset.tilt ?? 0)).toFixed(2)}) scale(${u.dataset.s})`));
  arm.dataset.angle = String(a);
}

export function armTo(bot: Bot, t: number, to: number, ms: number, overshoot = 1.4): Promise<void> {
  const arm = bot.svg.querySelector<SVGGElement>('.front-arm')!;
  const from = Number(arm.dataset.angle ?? 0);
  const t0 = performance.now();
  // easeOutBack: a little overshoot so the arm lands with weight.
  const ease = (x: number) => 1 + (overshoot + 1) * Math.pow(x - 1, 3) + overshoot * Math.pow(x - 1, 2);
  return new Promise((resolve) => {
    const tick = (now: number) => {
      if (t !== token) return resolve();
      const x = Math.min(1, (now - t0) / ms);
      setArm(bot, x === 1 ? to : from + (to - from) * ease(x));
      x < 1 ? requestAnimationFrame(tick) : resolve();
    };
    requestAnimationFrame(tick);
  });
}

/** Decoration attached INSIDE an element (screws, tape...): always moves with it. */
export function onCard(card: HTMLElement, css: Partial<CSSStyleDeclaration>, html = '') {
  if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
  const el = document.createElement('div');
  Object.assign(el.style, { position: 'absolute', pointerEvents: 'none', zIndex: '3', ...css });
  el.innerHTML = html;
  card.appendChild(el);
  return el;
}

/**
 * Keep a held tool's tip (getTip, screen px) on a target point (screen px) while the
 * page and the target move: re-aims his position a few times, then tracks the target.
 * `base` = where he'd stand relative to the target before correction (pilot offset).
 */
export async function aimTip(t: number, base: () => { x: number; y: number }, getTip: () => { x: number; y: number }, target: () => { x: number; y: number }, rounds = 4) {
  let cx = 0, cy = 0;
  pilot.target = () => { const b = base(); return { x: b.x + cx, y: b.y + cy }; };
  for (let i = 0; i < rounds; i++) {
    await step(t, 180);
    const tip = getTip(), tg = target();
    const ex = tg.x - tip.x, ey = tg.y - tip.y;
    if (Math.hypot(ex, ey) < 1.5) break;
    cx += ex; cy += ey;
  }
  return { get cx() { return cx; }, get cy() { return cy; } };
}

async function chestTap(bot: Bot, t: number) {
  bot.flightLook = { x: -MAX_PUPIL * 0.3, y: MAX_PUPIL };
  setMood(bot, 'front');
  await armTo(bot, t, 52, 260);
  for (let i = 0; i < 2; i++) {          // pat, pat, pat
    await armTo(bot, t, 36, 120, 0);
    await armTo(bot, t, 54, 110, 0);
    bot.ant.v += 1.5;
  }
  await step(t, 150);
  await armTo(bot, t, 0, 320);
  setMood(bot);
  lookAt(bot, null);
  await step(t, 300);
}

/** Sneeze spray: soft puffs bursting out of the mouth plus a few comic spray lines. */
function sneezeBurst(x: number, y: number, k: number) {
  for (let i = 0; i < 8; i++) {
    // Mostly sideways and down-forward, like a burst toward the viewer.
    const a = Math.PI * (0.05 + Math.random() * 0.9) * (Math.random() < 0.5 ? 1 : -1) + Math.PI / 2;
    const d = (22 + Math.random() * 26) * k;
    const size = (8 + Math.random() * 8) * k;
    const p = overlay(x - size / 2, y - size / 2, size);
    Object.assign(p.style, { borderRadius: '50%', filter: 'blur(1px)', background: 'radial-gradient(circle, rgba(240,236,228,0.95), rgba(201,196,186,0.6) 50%, rgba(201,196,186,0) 72%)' });
    p.animate([
      { transform: 'scale(0.3)', opacity: 1 },
      { transform: `translate(${Math.cos(a) * d * 0.7}px, ${Math.sin(a) * d * 0.7}px) scale(1.6)`, opacity: 0.8, offset: 0.35 },
      { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d + 6 * k}px) scale(2.6)`, opacity: 0 },
    ], { duration: 650 + Math.random() * 250, easing: 'cubic-bezier(0.1, 0.7, 0.3, 1)' }).onfinish = () => p.remove();
  }
  // Comic "spray" lines radiating from the mouth.
  for (const deg of [-35, 0, 35]) {
    const len = 14 * k;
    const l = overlay(x - 1.5, y, 3, len);
    Object.assign(l.style, { borderRadius: '2px', transformOrigin: '50% 0', background: 'linear-gradient(#c9c4ba, rgba(201,196,186,0))' });
    l.animate([
      { transform: `rotate(${deg}deg) translateY(${4 * k}px) scaleY(0.2)`, opacity: 1 },
      { transform: `rotate(${deg}deg) translateY(${14 * k}px) scaleY(1)`, opacity: 0 },
    ], { duration: 280, easing: 'ease-out' }).onfinish = () => l.remove();
  }
}

async function sneeze(bot: Bot, t: number) {
  // "ah..." "ah...!" "AH...!!" each one bigger, with a little hold before the next.
  const holds = [520, 480, 620];
  for (let i = 0; i < 3; i++) {
    setMood(bot, `ah${i + 1}`);
    bot.flightLook = { x: 0, y: -MAX_PUPIL * (0.3 + i * 0.25) };
    await step(t, holds[i]);
    // Tiny relax between "ah"s (false alarm...), back one level, never fully closed.
    if (i === 1) { setMood(bot, 'ah1'); await step(t, 180); }
  }
  // "CHOO!": snap forward, eyes shut, spray.
  setMood(bot, 'achoo');
  bot.ant.v += 14;
  const m = pt(bot, 230, 213);
  sneezeBurst(m.x, m.y, bot.svg.getBoundingClientRect().width / 140);
  await step(t, 700);

  // Recover: quick head shake (eyes dart), sniff sniff.
  setMood(bot);
  for (const dir of [1, -1, 1, 0]) {
    bot.flightLook = { x: dir * MAX_PUPIL, y: 0 };
    bot.ant.v += dir * 3;
    await step(t, 110);
  }
  setMood(bot, 'sniff');
  await step(t, 520);
  setMood(bot);
  lookAt(bot, null);
  await step(t, 300);
}

async function drink(bot: Bot, t: number) {
  // Gets the mug from behind his back (real arm, behind the body)...
  await fromBack(bot, t, 'has-mug');
  // ...swaps to the identical front arm (drawn over the body) and brings it up to belly
  // height. The mug stays upright; at 45deg the straw tip sits right on his mouth.
  setMood(bot, 'front', 'drinking');
  bot.flightLook = { x: MAX_PUPIL * 0.35, y: MAX_PUPIL * 0.7 }; // eyes on the mug
  await armTo(bot, t, 45, 600, 1.1);
  await step(t, 400);
  for (let i = 0; i < 2; i++) {         // two long sips: oil runs up the straw
    setMood(bot, 'front', 'drinking', 'sipping');
    bot.flightLook = { x: 0, y: MAX_PUPIL * 0.2 };
    await step(t, 900);
    setMood(bot, 'front', 'drinking');
    await step(t, 450);
  }
  // "Ahh." Lowers the mug, swaps back to the real arm and puts it away behind his back.
  await armTo(bot, t, 0, 450, 0.8);
  setMood(bot, 'has-mug');
  await toBack(bot, t, 'has-mug');
  setMood(bot, 'happy');                // satisfied little hop
  bot.ant.v += 4;
  await step(t, 700);
  setMood(bot);
  lookAt(bot, null);
}

/** Flies to land on the top edge of a card, catches his foot, stumbles, recovers, goes home. */
async function trip(bot: Bot, t: number) {
  const base = bot.svg.getBoundingClientRect();
  const cards = [...document.querySelectorAll<HTMLElement>(FIXABLE)].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 120 && r.top > base.height + 20 && r.top < innerHeight - 40 && r.right < innerWidth;
  });
  if (!cards.length) return;
  const el = cards[Math.floor(Math.random() * cards.length)];
  const r0 = el.getBoundingClientRect();
  const ox = r0.right - base.width - 20 - r0.left; // stand near the card's right end
  const onEdge = () => {
    const r = el.getBoundingClientRect();
    return toOffset(r.left + ox, r.top - base.height + 6);
  };
  await flyTo(onEdge, 1000);
  if (t !== token) throw new Aborted();

  setMood(bot, 'stumble', 'scared');    // foot catches the edge
  bot.ant.v += 10;
  const foot = pt(bot, 230, 330);
  dust(foot.x, foot.y);
  await step(t, 800);
  setMood(bot, 'embarrassed');          // ...did anyone see that?
  lookAt(bot, base.left, innerHeight / 2);
  await step(t, 900);
  setMood(bot);
  lookAt(bot, null);
  await goToSpot();
  if (t !== token) throw new Aborted();
}

// ---- scheduler ------------------------------------------------------------
// dock: needs him free-flying in the corner. big: the long skits (rarer).
export const skits: Record<string, { fn: (bot: Bot, t: number) => Promise<void>; dock: boolean; big: boolean; auto?: boolean; anyPose?: boolean }> = {
  drop: { fn: drop, dock: true, big: true },
  fix: { fn: fix, dock: true, big: true },
  trip: { fn: trip, dock: true, big: false },
  stretch: { fn: stretch, dock: false, big: false },
  yawn: { fn: yawn, dock: false, big: false },
  antennaCheck: { fn: antennaCheck, dock: false, big: false },
  chestTap: { fn: chestTap, dock: false, big: false },
  sneeze: { fn: sneeze, dock: false, big: false },
  drink: { fn: drink, dock: false, big: false },
  startled: { fn: startled, dock: false, big: false, auto: false },
};
type SkitName = string;
let lastScroll = 0;
const history: SkitName[] = []; // recent picks, so he doesn't repeat himself

export async function run(name: SkitName) {
  const bot = bots.find((b) => b.svg.hasAttribute('data-dock'));
  if (!bot || running || reduced || !bot.visible || brainBusy() || robotOff()) return;
  const roaming = pilot.bot === bot;
  if ((skits[name].dock && !roaming) || bot.svg.classList.contains('flying')) return;
  // Hanging by his antenna or peeking from the edge: his hands aren't free. Wait for the
  // brain to move him somewhere he can act (the scheduler retries later).
  if (bot.svg.matches('.hang, .peek') && !skits[name].anyPose) return;
  running = true;
  pilot.busy = true;
  history.unshift(name); history.length = Math.min(history.length, 3);
  const t = token;
  onCleanup(() => {
    pilot.busy = false;
    setMood(bot);
    bot.svg.classList.remove('flying');
    bot.svg.classList.remove('tool-out');
    const arm = bot.svg.querySelector<SVGGElement>('.front-arm');
    if (arm) { arm.setAttribute('transform', 'rotate(0 308 205)'); arm.dataset.angle = '0'; }
    arm?.querySelector('.mug')?.setAttribute('transform', 'translate(326 268) rotate(0) scale(1.8)');
    bot.flightLook = null;
  });
  try {
    await skits[name].fn(bot, t);
  } catch (e) {
    if (!(e instanceof Aborted)) throw e;
  } finally {
    if (t === token) abort(); // normal end: same cleanup path as an abort
    setTimeout(comeHome, 50); // if you went back to the top meanwhile, he heads home now
  }
}

/** Random pick among eligible skits, skipping the last two he did. */
function pick(big: boolean): SkitName | null {
  const docked = bots.find((b) => b.svg.hasAttribute('data-dock'))?.svg.classList.contains('docked');
  const names = (Object.keys(skits) as SkitName[]).filter((n) =>
    skits[n].auto !== false && skits[n].big === big && (!skits[n].dock || docked) && !history.slice(0, 2).includes(n));
  return names.length ? names[Math.floor(Math.random() * names.length)] : null;
}

function schedule(delay: number, big: boolean) {
  setTimeout(() => {
    const quiet = performance.now() - lastScroll > QUIET_MS;
    if (quiet && document.visibilityState === 'visible') {
      const name = pick(big);
      if (name) run(name);
    }
    // Phones: about half as often (small screen, more in the way).
    schedule((big ? rand(EVERY) : rand(AMBIENT_EVERY)) * (isMobile() ? 1.8 : 1), big);
  }, delay);
}

// ---- startled by a link -----------------------------------------------------
// Hovering a link/button sometimes makes him jump (its hover color "flashes" at him).
let lastStartle = 0;
let startleTarget: Element | null = null;
async function startled(bot: Bot, t: number) {
  const r = startleTarget?.getBoundingClientRect();
  setMood(bot, 'startle', 'scared');
  bot.ant.v += 9;
  if (r) lookAt(bot, r.left + r.width / 2, r.top + r.height / 2);
  await step(t, 550);
  setMood(bot, 'embarrassed');          // ...it was just a link.
  await step(t, 700);
  setMood(bot);
  lookAt(bot, null);
}

if (!reduced && bots.some((b) => b.svg.hasAttribute('data-dock'))) {
  // Scrolling no longer ends a skit: the pilot, the wrench and the cards all react to it.
  // Only dock/undock and hiding the tab abort. New skits still wait for a quiet page.
  addEventListener('scroll', () => { lastScroll = performance.now(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden && running) abort(); });
  beforeFly.push(() => { if (running) abort(); });
  pilot.interrupt = () => { if (running) abort(); }; // strong wind beats any skit
  document.addEventListener('dfy:robot-toggle', () => { if (running) abort(); });
  undockGuards.push(() => !running && !pilot.busy);
  schedule(rand(FIRST_DELAY), true);
  schedule(rand(AMBIENT_EVERY), false);

  document.addEventListener('pointerover', (e) => {
    const link = (e.target as Element).closest?.('a, button');
    if (!link || link.closest('svg.mascot, [data-dev-panel]')) return;
    const now = performance.now();
    if (running || now - lastStartle < STARTLE_COOLDOWN || Math.random() > STARTLE_CHANCE) return;
    lastStartle = now;
    startleTarget = link;
    run('startled');
  });

  if (import.meta.env.DEV) devPanel();
}

/**
 * DEV ONLY (stripped from production builds): floating buttons to trigger each
 * animation on demand. Also exposes mascotSkit('drop' | 'fix') in the console.
 * TODO: remove once the animations are signed off.
 */
/** Dock him (scroll the hero away) and wait for the dock flight to land. */
async function ensureDocked() {
  const svg = bots.find((b) => b.svg.hasAttribute('data-dock'))!.svg;
  if (svg.classList.contains('docked') && pilot.bot) return;
  scrollTo({ top: svg.parentElement!.getBoundingClientRect().bottom + scrollY + 40, behavior: 'instant' });
  for (let i = 0; i < 40 && !(svg.classList.contains('docked') && pilot.bot && !svg.classList.contains('flying')); i++) await sleep(100);
}

/**
 * DEV: start a skit NOW. Unlike run() (which politely does nothing when he's busy), this
 * cancels whatever skit is playing, gets him off a hang/peek spot, waits for flights to
 * land, and retries for up to 8s. Resolves true once the skit is actually running.
 */
export async function forcePlay(name: SkitName): Promise<boolean> {
  const meta = skits[name];
  if (!meta) return false;
  if (meta.dock) await ensureDocked();
  const bot = bots.find((b) => b.svg.hasAttribute('data-dock'))!;
  const t0 = performance.now();
  // Sections to try in turn when the skit finds nothing to act on where we are.
  const sections = [...document.querySelectorAll<HTMLElement>('main > section')].filter((sec) => !sec.querySelector('.mascot-slot'));
  let next = 0;
  while (performance.now() - t0 < 14000) {
    if (running && history[0] === name) return true;
    if (running) abort();                                   // stop the current skit
    else if (bot.svg.matches('.hang, .peek') && !meta.anyPose && pilot.bot) { await goTo('corner'); continue; }
    else if (!brainBusy() && !bot.svg.classList.contains('flying')) {
      const before = token;
      void run(name);
      await sleep(40);
      if (running && history[0] === name) return true;
      // It started and ended at once: nothing to act on in view (no card, no heading...).
      // Scroll to the next part of the page and try again there.
      if (history[0] === name && token !== before && meta.dock && next < sections.length) {
        sections[next++].scrollIntoView({ block: 'start', behavior: 'instant' });
        scrollBy({ top: -80, behavior: 'instant' });
        await sleep(1000);
        continue;
      }
    }
    await sleep(120);
  }
  return false;
}

/** DEV: panel group of a button (see the sections in devPanel). */
type DevTone = 'base' | 'spot' | 'job' | 'extra';

/** DEV: a panel button; shows busy (pulsing dot), then success (green) or failure (red). */
export function devButton(label: string, fn: () => Promise<boolean | void> | boolean | void, tone: DevTone = 'base') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'pd-btn';
  // 'selfFix' -> 'Self fix', so skit ids read as words.
  const words = label.replace(/([a-z])([A-Z])/g, (_, x: string, y: string) => `${x} ${y.toLowerCase()}`);
  b.textContent = words[0].toUpperCase() + words.slice(1);
  b.dataset.label = label.toLowerCase();
  b.addEventListener('click', async () => {
    if (b.dataset.state === 'busy') return;
    b.dataset.state = 'busy';
    let ok: boolean | void = true;
    try { ok = await fn(); } catch { ok = false; }
    b.dataset.state = ok === false ? 'fail' : 'ok';
    setTimeout(() => { delete b.dataset.state; }, 900);
  });
  const grid = document.querySelector(`[data-dev-panel] [data-group="${tone}"] .pd-grid`);
  grid?.append(b);
  document.dispatchEvent(new Event('dfy:dev-panel-changed'));
  return b;
}


function devPanel() {
  (window as unknown as { mascotSkit: typeof run }).mascotSkit = run;
  (window as unknown as { mascotPlay: typeof forcePlay }).mascotPlay = forcePlay;
  (window as unknown as { mascotState: () => object }).mascotState = () => ({ running, token, history: [...history], pose: pilot.bot?.svg.getAttribute('class'), pos: { ...pilot.pos } });
  (window as unknown as { mascotGo: typeof goTo }).mascotGo = goTo;
  const svg = bots.find((b) => b.svg.hasAttribute('data-dock'))!.svg;
  const slot = svg.parentElement!;

  // Groups in display order; `tone` on devButton picks one.
  const groups: Record<DevTone, string> = { base: 'Skits', spot: 'Moves', job: 'Jobs', extra: 'Extras' };
  // Panel look: built from the site's tokens so it matches both themes. Injected once
  // because the panel is created by script (scoped Astro styles can't reach it).
  const css = `
  [data-dev-panel] { position: fixed; left: 12px; bottom: 12px; z-index: 100; font: 13px/1.3 var(--font); color: var(--text); }
  .pd-fab { display: inline-flex; align-items: center; gap: 8px; padding: 8px 12px 8px 10px; border-radius: 999px; cursor: pointer;
    font: 600 12px/1 var(--mono); color: var(--text); background: var(--surface); border: 1px solid var(--border);
    box-shadow: 0 6px 20px -8px rgba(0,0,0,.35); }
  .pd-fab:hover { border-color: var(--accent); }
  .pd-fab svg { color: var(--accent); }
  .pd-fab kbd, .pd-foot kbd { font: 11px/1 var(--mono); padding: 2px 5px; border-radius: 4px; border: 1px solid var(--border); color: var(--muted); }
  [data-dev-panel].open .pd-fab { display: none; }
  .pd-sheet { display: none; width: min(360px, calc(100vw - 24px)); max-height: min(70vh, 560px); flex-direction: column;
    background: var(--surface); border: 1px solid var(--border); border-radius: 14px; box-shadow: 0 18px 50px -18px rgba(0,0,0,.45); overflow: hidden; }
  [data-dev-panel].open .pd-sheet { display: flex; }
  .pd-head { display: flex; align-items: center; gap: 8px; padding: 10px 10px 10px 14px; border-bottom: 1px solid var(--border); }
  .pd-head b { font-size: 13px; }
  .pd-head .pd-tag { font: 600 10px/1 var(--mono); color: var(--accent); border: 1px solid var(--accent); border-radius: 4px; padding: 3px 4px; }
  .pd-head input { flex: 1; min-width: 0; font: 12px/1 var(--mono); padding: 7px 9px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg); color: var(--text); }
  .pd-head input:focus { outline: 1px solid var(--accent); }
  .pd-x { border: 0; background: none; color: var(--muted); font-size: 18px; line-height: 1; cursor: pointer; padding: 2px 4px; }
  .pd-x:hover { color: var(--text); }
  .pd-body { overflow-y: auto; padding: 4px 14px 12px; }
  .pd-sec h4 { margin: 12px 0 6px; font: 600 11px/1 var(--mono); text-transform: uppercase; letter-spacing: .05em; color: var(--muted); }
  .pd-sec[hidden] { display: none; }
  .pd-grid { display: flex; flex-wrap: wrap; gap: 5px; }
  .pd-btn { position: relative; font: 500 12px/1 var(--font); padding: 6px 9px; border-radius: 7px; cursor: pointer;
    color: var(--text); background: var(--bg); border: 1px solid var(--border); transition: border-color .15s, background .15s; }
  .pd-btn:hover { border-color: var(--accent); }
  .pd-btn[hidden] { display: none; }
  .pd-btn[data-state=busy] { border-color: var(--accent); padding-right: 20px; }
  .pd-btn[data-state=busy]::after { content: ''; position: absolute; right: 7px; top: 50%; width: 6px; height: 6px; margin-top: -3px;
    border-radius: 50%; background: var(--accent); animation: pd-pulse .8s ease-in-out infinite alternate; }
  .pd-btn[data-state=ok] { border-color: #2f9e5b; background: color-mix(in srgb, #2f9e5b 14%, var(--bg)); }
  .pd-btn[data-state=fail] { border-color: #d6453a; background: color-mix(in srgb, #d6453a 14%, var(--bg)); }
  @keyframes pd-pulse { from { opacity: .3; } }
  .pd-foot { padding: 8px 14px; border-top: 1px solid var(--border); font: 11px/1.3 var(--mono); color: var(--muted); }
  .pd-empty { padding: 16px 0 4px; color: var(--muted); font: 12px var(--mono); }
  `;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);

  // Collapsed: a small pill. Open: a sheet with a filter and one section per group.
  const panel = document.createElement('div');
  panel.dataset.devPanel = '';
  panel.innerHTML = `
    <button type="button" class="pd-fab" aria-label="Open Pip animations">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 3l14 9-14 9z"/></svg>
      Pip <span class="pd-n"></span><kbd>\`</kbd>
    </button>
    <div class="pd-sheet" role="dialog" aria-label="Pip animations">
      <div class="pd-head">
        <b>Pip</b><span class="pd-tag">DEV</span>
        <input type="search" placeholder="Filter…" aria-label="Filter animations" />
        <button type="button" class="pd-x" aria-label="Close">×</button>
      </div>
      <div class="pd-body">
        ${Object.entries(groups).map(([k, t]) => `<section class="pd-sec" data-group="${k}"><h4>${t}</h4><div class="pd-grid"></div></section>`).join('')}
        <p class="pd-empty" hidden>Nothing matches.</p>
      </div>
      <div class="pd-foot">Click plays it now · <kbd>\`</kbd> toggles · dev only</div>
    </div>`;
  document.body.append(panel);

  const KEY = 'dfy-dev-panel';
  const input = panel.querySelector('input')!;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ open: panel.classList.contains('open'), q: input.value })); } catch { /* private mode */ } };
  const setOpen = (open: boolean) => { panel.classList.toggle('open', open); if (open) input.focus({ preventScroll: true }); save(); };
  // Hide buttons that don't match, and sections left empty; also keeps the pill's count fresh.
  const filter = () => {
    const q = input.value.trim().toLowerCase();
    let shown = 0;
    panel.querySelectorAll<HTMLElement>('.pd-sec').forEach((sec) => {
      let n = 0;
      sec.querySelectorAll<HTMLElement>('.pd-btn').forEach((b) => { b.hidden = !!q && !b.dataset.label!.includes(q); if (!b.hidden) n++; });
      sec.hidden = n === 0;
      shown += n;
    });
    (panel.querySelector('.pd-empty') as HTMLElement).hidden = shown > 0;
    panel.querySelector('.pd-n')!.textContent = String(panel.querySelectorAll('.pd-btn').length);
  };
  panel.querySelector('.pd-fab')!.addEventListener('click', () => setOpen(true));
  panel.querySelector('.pd-x')!.addEventListener('click', () => setOpen(false));
  input.addEventListener('input', () => { filter(); save(); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (input.value) { input.value = ''; filter(); save(); } else setOpen(false); } });
  document.addEventListener('keydown', (e) => {
    if (e.key !== '`' || (e.target as Element).closest?.('input, textarea, select, [contenteditable]')) return;
    e.preventDefault(); setOpen(!panel.classList.contains('open'));
  });
  // Other modules add their buttons a tick later; re-apply the filter as they arrive.
  let pending = 0;
  document.addEventListener('dfy:dev-panel-changed', () => { cancelAnimationFrame(pending); pending = requestAnimationFrame(filter); });
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? '{}'); input.value = s.q ?? ''; if (s.open) panel.classList.add('open'); } catch { /* ignore */ }

  const skitButtons: [string, string][] = [
    ['Drop', 'drop'], ['Fix', 'fix'], ['Trip', 'trip'], ['Stretch', 'stretch'], ['Yawn', 'yawn'],
    ['Antenna', 'antennaCheck'], ['Chest', 'chestTap'], ['Sneeze', 'sneeze'], ['Drink', 'drink'],
  ];
  for (const [l, n] of skitButtons) devButton(l, () => forcePlay(n));
  devButton('Startle', () => { startleTarget = document.querySelector('a.btn'); return forcePlay('startled'); });
  for (const k of ['perch', 'ride', 'hover', 'peek', 'hang', 'corner'] as const) {
    devButton(`→ ${k}`, async () => {
      await ensureDocked();
      if (running) abort();
      const before = pilot.bot?.svg.getAttribute('class');
      await goTo(k);
      return k === 'corner' || pilot.bot?.svg.classList.contains(k === 'hover' ? 'hover' : k) || before !== pilot.bot?.svg.getAttribute('class');
    }, 'spot');
  }
  devButton('Dock', async () => { await ensureDocked(); return svg.classList.contains('docked'); }, 'spot');
  devButton('Undock', async () => { scrollTo({ top: 0, behavior: 'instant' }); await sleep(1600); return !svg.classList.contains('docked') || slot.classList.contains('away'); }, 'spot');
  devButton('Hop', () => { if (svg.classList.contains('docked')) return false; svg.dispatchEvent(new MouseEvent('click')); return true; }, 'spot');
}
