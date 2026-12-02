// Movement for the docked (free-roaming) mascot.
// While he's out of the hero, one pilot owns his position: an offset (px) from his
// laid-out corner spot, applied as an inline transform every frame. Flights are steered
// live (the destination can move, e.g. a card scrolling), then he "follows" the target
// so he stays attached to whatever he's standing on, hanging from or peeking out of.
import { bots, frameHooks, trail, bezier, easeInOut, CROUCH, LAND, MAX_PUPIL, type Bot } from './mascot';

export type Point = { x: number; y: number };
export type Target = () => Point; // offset (px) from his laid-out corner spot

/** Extra per-frame motion layered on top of the position (pendulum swing, peeking). */
export type Modifier = (now: number) => { dx?: number; dy?: number; rot?: number; pivotY?: number };

/** Where he is: perched on a card, riding it, hanging from it, peeking, hovering, corner. */
export const POSES = ['perch', 'ride', 'hang', 'peek', 'hover'] as const;
export type Pose = (typeof POSES)[number] | '';

export const pilot = {
  bot: null as Bot | null,
  pos: { x: 0, y: 0 } as Point,           // current offset, as rendered
  mode: 'idle' as 'idle' | 'flight' | 'follow',
  from: { x: 0, y: 0 } as Point,
  target: (() => ({ x: 0, y: 0 })) as Target,
  t0: 0, ms: 1100, lift: 40, approach: 50,
  done: null as (() => void) | null,
  modifier: null as Modifier | null,
  smoke: 0,
  busy: false,                            // a skit is running (brain keeps its hands off)
  steady: false,                          // he's scrolling the page himself (agent scenes): no wind
  interrupt: null as (() => void) | null, // set by skits: abort the running skit (strong wind)
};

function render(svg: SVGSVGElement, x: number, y: number, rot = 0, sx = 1, sy = 1, pivotY = 0.6) {
  const w = svg.clientWidth || svg.getBoundingClientRect().width;
  const h = svg.clientHeight || svg.getBoundingClientRect().height;
  svg.style.transform = `translate(${x + w / 2}px, ${y + h * pivotY}px) rotate(${rot}deg) scale(${sx}, ${sy}) translate(${-w / 2}px, ${-h * pivotY}px)`;
}

function tick(now: number) {
  const bot = pilot.bot;
  if (!bot) return;
  const svg = bot.svg;
  const tgt = pilot.target();

  if (pilot.mode === 'flight') {
    const t = Math.min(1, (now - pilot.t0) / pilot.ms);
    const { from } = pilot;
    if (t < CROUCH) {
      // Crouch on the spot while the thrusters spool up.
      const c = Math.sin((t / CROUCH) * Math.PI * 0.5);
      render(svg, from.x, from.y, 0, 1 + 0.08 * c, 1 - 0.12 * c, 1);
    } else if (t < LAND) {
      // Swoop along a curve whose end point is the *live* target.
      const u = easeInOut((t - CROUCH) / (LAND - CROUCH));
      const px = [from.x, from.x, tgt.x + (from.x - tgt.x) * 0.15, tgt.x];
      const py = [from.y, from.y - pilot.lift, tgt.y - pilot.approach, tgt.y];
      const x = bezier(px[0], px[1], px[2], px[3], u), y = bezier(py[0], py[1], py[2], py[3], u);
      const vx = x - pilot.pos.x, speed = Math.hypot(vx, y - pilot.pos.y);
      const stretch = Math.min(0.12, speed / 40);
      render(svg, x, y, Math.max(-24, Math.min(24, vx * 2.2)), 1 - stretch * 0.6, 1 + stretch);
      pilot.pos = { x, y };
      const d = Math.hypot(tgt.x - x, tgt.y - y) || 1;
      bot.flightLook = { x: ((tgt.x - x) / d) * MAX_PUPIL, y: ((tgt.y - y) / d) * MAX_PUPIL };
    } else {
      // Land: squash, small rebound, settle (on the live target).
      const l = (t - LAND) / (1 - LAND);
      const sq = l < 0.45 ? Math.sin((l / 0.45) * Math.PI) * 0.12 : -Math.sin(((l - 0.45) / 0.55) * Math.PI) * 0.04;
      render(svg, tgt.x, tgt.y, 0, 1 + sq * 0.8, 1 - sq, 1);
      pilot.pos = { ...tgt };
    }
    if (t >= 1) {
      pilot.mode = 'follow';
      clearInterval(pilot.smoke);
      svg.classList.remove('flying');
      bot.flightLook = null;
      bot.ant.v += 4;
      const done = pilot.done; pilot.done = null; done?.();
    }
  } else if (pilot.mode === 'follow') {
    // Stay attached to the target (it moves when the page scrolls). Snappy enough that
    // standing on a card reads as standing on it, with a hair of lag for weight.
    const k = 0.35;
    const nx = pilot.pos.x + (tgt.x - pilot.pos.x) * k, ny = pilot.pos.y + (tgt.y - pilot.pos.y) * k;
    pilot.pos = { x: nx, y: ny };
    const m = pilot.modifier?.(now) ?? {};
    render(svg, nx + (m.dx ?? 0), ny + (m.dy ?? 0), m.rot ?? 0, 1, 1, m.pivotY ?? 0.6);
  }
}
// Driven by the main mascot frame (between its reads and writes), not a rAF of its own.
frameHooks.push((now) => { if (pilot.bot) tick(now); });

/** Take control of a docked mascot (keeps his current offset, 0 = corner). */
export function startPilot(bot: Bot) {
  if (pilot.bot === bot) return;
  stopPilot();
  Object.assign(pilot, { bot, pos: { x: 0, y: 0 }, mode: 'follow', target: () => ({ x: 0, y: 0 }), modifier: null });
}

/** Hand him back to the normal layout (undocking). Clears the inline transform. */
export function stopPilot() {
  clearInterval(pilot.smoke);
  const done = pilot.done; pilot.done = null; done?.();
  if (pilot.bot) {
    pilot.bot.svg.style.transform = '';
    pilot.bot.svg.classList.remove('flying');
    setPose('');
  }
  Object.assign(pilot, { bot: null, mode: 'idle', modifier: null, pos: { x: 0, y: 0 } });
}

/** Stop a pilot flight mid-air: he stays where he is now (follow his current position). */
export function haltFlight() {
  if (pilot.mode !== 'flight' || !pilot.bot) return;
  const here = { ...pilot.pos };
  clearInterval(pilot.smoke);
  pilot.bot.svg.classList.remove('flying');
  pilot.bot.flightLook = null;
  Object.assign(pilot, { mode: 'follow', target: () => here });
  const done = pilot.done; pilot.done = null; done?.();
}

/** Fly to a (possibly moving) target, offset from his corner spot. Resolves on landing. */
export function flyTo(target: Target | Point, ms = 1100): Promise<void> {
  const bot = pilot.bot;
  if (!bot) return Promise.resolve();
  const fn: Target = typeof target === 'function' ? target : () => target;
  const to = fn();
  const dist = Math.hypot(to.x - pilot.pos.x, to.y - pilot.pos.y);
  pilot.done?.();
  clearInterval(pilot.smoke);
  setPose('');
  Object.assign(pilot, {
    mode: 'flight', from: { ...pilot.pos }, target: fn, t0: performance.now(), ms,
    lift: Math.min(70, 20 + dist * 0.1), approach: Math.min(90, 20 + dist * 0.12),
  });
  bot.svg.classList.add('flying');
  pilot.smoke = trail(bot.svg, ms * CROUCH, ms * LAND);
  return new Promise((resolve) => { pilot.done = resolve; });
}

/** Switch pose class (sitting, hanging...) and its per-frame modifier. */
export function setPose(pose: Pose, modifier: Modifier | null = null) {
  const svg = pilot.bot?.svg;
  if (!svg) return;
  svg.classList.remove(...POSES);
  if (pose) svg.classList.add(pose);
  pilot.modifier = modifier;
}

/** His laid-out corner rect (where offset 0,0 is), regardless of where he is now. */
export function origin() {
  // From the docked CSS (position: fixed; right/bottom), not from the rendered box, so
  // rotation/scale from poses and flights never skews it. Not roaming (in his page spot):
  // his laid-out box is simply where he is.
  const svg = (pilot.bot ?? bots.find((b) => b.svg.hasAttribute('data-dock')))!.svg;
  const width = svg.clientWidth, height = svg.clientHeight;
  if (!pilot.bot) { const r = svg.getBoundingClientRect(); return { left: r.left, top: r.top, width, height }; }
  const cs = getComputedStyle(svg);
  const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
  return { left: vw - parseFloat(cs.right) - width, top: vh - parseFloat(cs.bottom) - height, width, height };
}

/** Convert a desired top-left screen position into a pilot offset. */
export function toOffset(left: number, top: number): Point {
  const o = origin();
  return { x: left - o.left, y: top - o.top };
}

// The brain registers how to pick his next spot; skits call goToSpot() when they finish.
let spotPicker: (() => Promise<void>) | null = null;
export function setSpotPicker(fn: () => Promise<void>) { spotPicker = fn; }
export function goToSpot() { return spotPicker ? spotPicker() : flyTo({ x: 0, y: 0 }); }
