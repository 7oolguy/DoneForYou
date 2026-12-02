// Skit runtime + Pip's generic skits, shared by the DoneForYou site and the extension.
//  - runtime: abortable steps, overlays (in config.fxLayer), moods, props from behind his
//    back, arm posing, the registry, run/pick/schedule and forcePlay
//  - skits: drop the wrench, stretch, yawn, antenna check, chest tap, sneeze, drink, and
//    getting startled by a hovered link
// Hosts register more skits into `skits` and call startSkits() once to start auto-play.
// Movement goes through the shared pilot; when a skit ends he flies to a fresh spot picked
// by the brain. Only dock/undock, hiding the tab, a strong wind or a grab abort a skit.
import { bots, beforeFly, reduced, MAX_PUPIL, undockGuards, comeHome, robotOff, isMobile, type Bot } from './mascot';
import { pilot, flyTo, toOffset, goToSpot } from './pilot';
import { goTo, brainBusy } from './brain';
import { config } from './config';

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

/** Stop the running skit now (its cleanups run). */
export function abortSkit() {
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
export const SCREW = `<svg viewBox="0 0 20 20" width="100%" height="100%">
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
  config.fxLayer().appendChild(el);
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
export function throwOff(el: HTMLElement, dx: number, peak: number, spin: number, ms: number, startRot = 0) {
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

// ---- scheduler ------------------------------------------------------------
// dock: needs him free-flying in the corner. big: the long skits (rarer).
export const skits: Record<string, { fn: (bot: Bot, t: number) => Promise<void>; dock: boolean; big: boolean; auto?: boolean; anyPose?: boolean }> = {
  drop: { fn: drop, dock: true, big: true },
  stretch: { fn: stretch, dock: false, big: false },
  yawn: { fn: yawn, dock: false, big: false },
  antennaCheck: { fn: antennaCheck, dock: false, big: false },
  chestTap: { fn: chestTap, dock: false, big: false },
  sneeze: { fn: sneeze, dock: false, big: false },
  drink: { fn: drink, dock: false, big: false },
  startled: { fn: startled, dock: false, big: false, auto: false },
};
export type SkitName = string;
let lastScroll = 0;
const history: SkitName[] = []; // recent picks, so he doesn't repeat himself

export async function run(name: SkitName) {
  const bot = bots.find((b) => b.svg.hasAttribute('data-dock'));
  if (!bot || running || reduced || !bot.visible || brainBusy() || robotOff() || pilot.busy) return;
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
    if (t === token) abortSkit(); // normal end: same cleanup path as an abort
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

/** Dev tools: what the runtime is doing right now. */
export const skitState = () => ({ running, token, history: [...history] });
/** What startled him (dev panel: replay the startle on a given link). */
export function setStartleTarget(el: Element | null) { startleTarget = el; }

let started = false;
/**
 * Start auto-play (once per page): two schedulers (big skits while roaming, small ambient
 * moments anywhere) and the hooks that abort a skit. Needs a roaming bot (svg[data-dock]).
 */
export function startSkits() {
  if (started || reduced || !bots.some((b) => b.svg.hasAttribute('data-dock'))) return;
  started = true;
  // Scrolling no longer ends a skit: the pilot, the wrench and the cards all react to it.
  // Only dock/undock and hiding the tab abort. New skits still wait for a quiet page.
  addEventListener('scroll', () => { lastScroll = performance.now(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden && running) abortSkit(); });
  beforeFly.push(() => { if (running) abortSkit(); });
  // Strong wind or a grab beats any skit. Chained: whoever set an interrupt before keeps it.
  const prev = pilot.interrupt;
  pilot.interrupt = () => { if (running) abortSkit(); prev?.(); };
  undockGuards.push(() => !running && !pilot.busy);
  schedule(rand(FIRST_DELAY), true);
  schedule(rand(AMBIENT_EVERY), false);

  document.addEventListener('pointerover', (e) => {
    const link = (e.target as Element).closest?.('a, button');
    if (!link || link.closest(config.ignore)) return;
    const now = performance.now();
    if (running || now - lastStartle < STARTLE_COOLDOWN || Math.random() > STARTLE_CHANCE) return;
    lastStartle = now;
    startleTarget = link;
    run('startled');
  });
}

/** What a host can do to make a forced skit possible (the site docks him, then tries other sections). */
export type ForceHost = {
  /** Get him roaming first (dock skits). */
  prepare?: () => Promise<void>;
  /** Nothing to act on here: move to another part of the page. Resolves false when out of places. */
  elsewhere?: () => Promise<boolean>;
};

/**
 * Start a skit NOW. Unlike run() (which politely does nothing when he's busy), this
 * cancels whatever skit is playing, gets him off a hang/peek spot, waits for flights to
 * land, and retries for up to 14s. Resolves true once the skit is actually running.
 */
export async function forcePlay(name: SkitName, host: ForceHost = {}): Promise<boolean> {
  const meta = skits[name];
  if (!meta) return false;
  if (meta.dock) await host.prepare?.();
  const bot = bots.find((b) => b.svg.hasAttribute('data-dock'));
  if (!bot) return false;
  const t0 = performance.now();
  while (performance.now() - t0 < 14000) {
    if (running && history[0] === name) return true;
    if (running) abortSkit();                               // stop the current skit
    else if (bot.svg.matches('.hang, .peek') && !meta.anyPose && pilot.bot) { await goTo('corner'); continue; }
    else if (!brainBusy() && !pilot.busy && !bot.svg.classList.contains('flying')) {
      const before = token;
      void run(name);
      await sleep(40);
      if (running && history[0] === name) return true;
      // It started and ended at once: nothing to act on in view (no card, no heading...).
      if (history[0] === name && token !== before && meta.dock && host.elsewhere) {
        if (await host.elsewhere()) continue;
        return false;
      }
    }
    await sleep(120);
  }
  return false;
}
