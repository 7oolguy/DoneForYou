// Core mascot behavior, shared by the DoneForYou site and the browser extension.
// One loop drives every mascot on the page. Eyes and lean use plain SVG
// transform attributes so they never fight the CSS animations on parent groups.
import { config, t as tr } from './config';

export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const MAX_PUPIL = 8;   // px in viewBox units: keeps pupil inside the eye ring
const MAX_TILT = 5;           // degrees of lean toward the pointer
const IDLE_MS = 2500;         // pointer still this long -> eyes wander on their own

/** Called before any dock/undock flight, so running skits can bail out first. */
export const beforeFly: ((svg: SVGSVGElement) => void)[] = [];
/**
 * Return false to keep him out roaming when the hero comes back into view (he's busy: in
 * a skit, hiding, being thrown). The hero then shows the "away" sign + phone instead,
 * and comeHome() brings him back once he's free.
 */
export const undockGuards: (() => boolean)[] = [];
let wantHome: (() => void) | null = null;
/** He's free now: if the visitor is at the top, fly home. */
export function comeHome() { wantHome?.(); }
/** The host's "fly home if you can" handler (the site's hero dock); comeHome() calls it. */
export function setHomeCall(fn: () => void) { wantHome = fn; }
/** Called right after the docked state changes (before the flight is measured). */
export const onDock: ((svg: SVGSVGElement, docked: boolean, animated: boolean) => void)[] = [];

export const pointer = { x: -9999, y: -9999, last: -Infinity };
addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.last = performance.now(); }, { passive: true });
document.addEventListener('pointerleave', () => { pointer.last = -Infinity; });

export type Bot = {
  svg: SVGSVGElement;
  tilt: SVGGElement;
  antenna: SVGGElement;
  eyes: { el: SVGGElement; cx: number; cy: number; x: number; y: number }[];
  lean: number;
  ant: { a: number; v: number }; // antenna angle + angular velocity (spring)
  sway: { y: number; v: number }; // scroll inertia: vertical lag spring (viewBox units)
  flightLook: { x: number; y: number } | null; // pupil target override (flights, skits)
  wander: { x: number; y: number; until: number };
  visible: boolean;
  ctm: DOMMatrix | null; // cached screen matrix (see frame())
};

export const bots: Bot[] = [];

// Skip work for mascots that are scrolled out of view.
const io = new IntersectionObserver((entries) => entries.forEach((e) => {
  const bot = bots.find((b) => b.svg === e.target);
  if (bot) bot.visible = e.isIntersecting;
}));

/**
 * Bring a Pip drawing (svg.mascot with the markup from ./body) to life: eyes, lean,
 * antenna, blinking, click hop. Mascots already in the page at load are added
 * automatically; hosts that mount him later (the extension) call this themselves.
 */
/**
 * The drawing inside his svg was replaced (another character): pick up its parts again.
 * Springs and eyes restart from rest; state classes on the svg itself are kept.
 */
export function rebindBot(bot: Bot) {
  bot.tilt = bot.svg.querySelector<SVGGElement>('.tilt')!;
  bot.antenna = bot.svg.querySelector<SVGGElement>('.antenna')!;
  bot.eyes = [...bot.svg.querySelectorAll<SVGGElement>('.eye')].map((eye) => ({
    el: eye.querySelector<SVGGElement>('.pupil')!,
    cx: Number(eye.dataset.cx), cy: Number(eye.dataset.cy), x: 0, y: 0,
  })).filter((e) => e.el);
  Object.assign(bot, { lean: 0, ant: { a: 0, v: 0 }, sway: { y: 0, v: 0 } });
  bot.ctm = null;
}

export function addBot(svg: SVGSVGElement): Bot {
  const found = bots.find((b) => b.svg === svg);
  if (found) return found;
  const bot: Bot = {
    svg,
    tilt: svg.querySelector<SVGGElement>('.tilt')!,
    antenna: svg.querySelector<SVGGElement>('.antenna')!,
    ant: { a: 0, v: 0 },
    sway: { y: 0, v: 0 },
    flightLook: null,
    eyes: [...svg.querySelectorAll<SVGGElement>('.eye')].map((eye) => ({
      el: eye.querySelector<SVGGElement>('.pupil')!,
      cx: Number(eye.dataset.cx), cy: Number(eye.dataset.cy), x: 0, y: 0,
    })),
    lean: 0,
    wander: { x: 0, y: 0, until: 0 },
    visible: true,
    ctm: null,
  };
  bots.push(bot);
  io.observe(svg);
  if (!reduced) animateBot(bot);
  if (bots.length === 1) requestAnimationFrame(frame);
  return bot;
}

/** viewBox point -> screen pixels, so the pointer and the eye share one space. */
function toScreen(m: DOMMatrix | null, x: number, y: number) {
  return m ? new DOMPoint(x, y).matrixTransform(m) : new DOMPoint(x, y);
}

/**
 * Per-frame work that reads layout and writes position (the pilot). Runs inside the main
 * frame, after its layout reads and before its attribute writes: a layout read right
 * after a write forces a full style/layout pass (1+ ms each on big pages).
 */
export const frameHooks: ((now: number) => void)[] = [];
const CTM_MS = 100;
let ctmAt = -Infinity;

// Scroll velocity (px/s, smoothed) so the mascot reacts physically to the page moving.
// scrollY is cached from scroll events: reading it inside the frame, after his CSS
// animations dirtied style, forces a full page layout (1+ ms per frame on big pages).
let pageY = scrollY;
addEventListener('scroll', () => { pageY = scrollY; }, { passive: true });
let lastFrame = performance.now(), lastScrollY = pageY;
export const scroll = { v: 0 };

/** The robot is switched off (site footer, extension pause): everything pauses. */
export const robotOff = () => config.off();
/** Phone-sized screen: calmer behavior, out of the thumb zone. */
export const isMobile = () => document.documentElement.clientWidth < 640;

function frame(now: number) {
  if (robotOff()) { requestAnimationFrame(frame); return; }
  const idle = now - pointer.last > IDLE_MS;
  const dt = Math.max(1, now - lastFrame) / 1000;
  lastFrame = now;
  const sv = (pageY - lastScrollY) / dt;
  lastScrollY = pageY;
  scroll.v += (sv - scroll.v) * 0.25;
  if (Math.abs(scroll.v) < 1) scroll.v = 0;

  // Read phase: one screen matrix per bot, before anything is written this frame, and only
  // every CTM_MS: his CSS animations dirty style every frame, so even one read forces a
  // style pass. Pupils ease toward their target, so a slightly stale matrix doesn't show.
  if (!idle && now - ctmAt > CTM_MS) {
    ctmAt = now;
    for (const b of bots) b.ctm = b.visible ? b.svg.getScreenCTM() : null;
  }
  const ctms = bots.map((b) => (idle ? null : b.ctm));
  for (const hook of frameHooks) hook(now);

  // Write phase.
  bots.forEach((bot, i) => {
    if (!bot.visible) return;
    const ctm = ctms[i];

    // Idle: pick a new spot to look at every 1.2-3s (sometimes straight ahead).
    if (idle && now > bot.wander.until) {
      const a = Math.random() * Math.PI * 2, r = Math.random() < 0.3 ? 0 : MAX_PUPIL * (0.4 + Math.random() * 0.6);
      bot.wander = { x: Math.cos(a) * r, y: Math.sin(a) * r, until: now + 1200 + Math.random() * 1800 };
    }

    for (const eye of bot.eyes) {
      let tx = bot.wander.x, ty = bot.wander.y;
      if (bot.flightLook) { tx = bot.flightLook.x; ty = bot.flightLook.y; }
      else if (!idle) {
        const c = toScreen(ctm, eye.cx, eye.cy);
        const dx = pointer.x - c.x, dy = pointer.y - c.y, d = Math.hypot(dx, dy) || 1;
        // Near the face the pupils move less, so he doesn't go cross-eyed at the cursor.
        const r = Math.min(MAX_PUPIL, d * 0.06);
        tx = (dx / d) * r; ty = (dy / d) * r;
      }
      eye.x += (tx - eye.x) * 0.18;
      eye.y += (ty - eye.y) * 0.18;
      eye.el.setAttribute('transform', `translate(${eye.x.toFixed(2)} ${eye.y.toFixed(2)})`);
    }

    if (!reduced) {
      const c = toScreen(ctm, 230, 200);
      const target = idle ? 0 : Math.max(-MAX_TILT, Math.min(MAX_TILT, (pointer.x - c.x) / 80));
      const prev = bot.lean;
      bot.lean += (target - bot.lean) * 0.08;

      // Scroll inertia: scrolling drags him against the motion (scroll down -> he sags,
      // as if the page pulled him), a spring brings him back with a little overshoot.
      const sw = bot.sway;
      const swayTarget = Math.max(-22, Math.min(22, scroll.v * 0.014));
      sw.v += (swayTarget - sw.y) * 0.12;
      sw.v *= 0.78;
      sw.y += sw.v;
      const pitch = sw.y * 0.35; // nose dips with the drag
      bot.tilt.setAttribute('transform', `translate(0 ${sw.y.toFixed(2)}) rotate(${(bot.lean + pitch).toFixed(2)} 230 320)`);
      bot.svg.classList.toggle('boost', Math.abs(scroll.v) > 900); // thrusters flare on hard scrolls

      // Antenna = damped spring. Lean changes and scroll jolts kick it the opposite way
      // (inertia), so it lags, overshoots and settles instead of looping on a timer.
      const ant = bot.ant;
      ant.v += -ant.a * 0.06 - (bot.lean - prev) * 2.2 - sw.v * 0.5;
      ant.v *= 0.9;
      ant.a += ant.v;
      bot.antenna.setAttribute('transform', `rotate(${ant.a.toFixed(2)} 230 112)`);
    }
  });
  requestAnimationFrame(frame);
}

/** Blinking and the click hop (skipped under reduced motion). */
function animateBot(bot: Bot) {
  // Natural blinking: random gaps, occasional double blink.
  const blink = (bot: Bot) => {
    bot.svg.classList.add('blink');
    setTimeout(() => bot.svg.classList.remove('blink'), 130);
  };
  {
    const loop = () => {
      blink(bot);
      if (Math.random() < 0.25) setTimeout(() => blink(bot), 260);
      setTimeout(loop, 2200 + Math.random() * 3800);
    };
    setTimeout(loop, 1000 + Math.random() * 2000);

    // Click/tap: hop + wave. Restart cleanly if clicked again mid-animation.
    bot.svg.addEventListener('click', () => {
      if (bot.svg.classList.contains('docked')) return; // docked click = back to top (dock code)
      bot.svg.classList.remove('happy');
      void bot.svg.getBoundingClientRect();
      bot.svg.classList.add('happy');
      bot.ant.v += 6; // jump flings the antenna; the spring settles it
      setTimeout(() => bot.svg.classList.remove('happy'), 900);
    });
  }
}

// ---- Flight: dock/undock and skit trips share one curve ----
// FLIP: measure where he is, switch to the new spot, then animate from the old spot
// to the new one. The flight is sampled into keyframes so it can follow a curve:
//   crouch (thrusters ignite) -> lift off -> swoop along a cubic Bezier -> squash landing.
const FLIGHT_MS = 1400;
const flights = new WeakMap<SVGSVGElement, Animation>(); // latest flight per mascot
export const CROUCH = 0.12, LAND = 0.86; // timeline split: crouch | flight | landing

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const bezier = (p0: number, p1: number, p2: number, p3: number, u: number) => {
  const v = 1 - u;
  return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3;
};

/** Switch between his page spot and the docked corner (FLIP flight unless animate is false). */
export function fly(svg: SVGSVGElement, dock: boolean, animate: boolean) {
  // Measure first: while roaming he may be anywhere on screen (pilot transform), and the
  // flight back to the hero must start from there, before the hooks clear that transform.
  const first = svg.getBoundingClientRect();
  beforeFly.forEach((f) => f(svg));
  svg.getAnimations().forEach((a) => a.id === 'flight' && a.cancel());
  svg.classList.toggle('docked', dock);
  onDock.forEach((f) => f(svg, dock, animate && !reduced));
  svg.setAttribute('aria-label', tr(dock ? 'Back to top' : 'DoneForYou robot mascot'));
  svg.setAttribute('role', dock ? 'button' : 'img');
  dock ? svg.setAttribute('tabindex', '0') : svg.removeAttribute('tabindex');
  if (!animate || reduced) return;

  const last = svg.getBoundingClientRect();
  const x0 = first.left - last.left;
  // When docking, the hero has mostly scrolled away: start him no higher than
  // half-hidden at the top edge so the crouch + takeoff stay on screen.
  const y0 = Math.max(first.top - last.top, -last.top - first.height * 0.45);
  const frames = flightFrames({
    x0, y0, x1: 0, y1: 0, S0: first.width / last.width, w: last.width, h: last.height,
    lift: dock ? 50 : 150, // small hop off the top edge vs. big lift out of the corner
    approach: 170,
  });

  const bot = bots.find((b) => b.svg === svg);
  // Eyes look where he's heading for the whole trip.
  const d = Math.hypot(x0, y0) || 1;
  if (bot) bot.flightLook = { x: (-x0 / d) * MAX_PUPIL, y: (-y0 / d) * MAX_PUPIL };

  svg.classList.add('flying');
  const anim = svg.animate(frames, { duration: FLIGHT_MS, easing: 'linear', id: 'flight' });
  flights.set(svg, anim);
  const smoke = trail(svg, FLIGHT_MS * CROUCH, FLIGHT_MS * LAND);
  anim.onfinish = () => { if (bot) bot.ant.v += 5; }; // landing jolts the antenna
  // Finish/cancel events arrive async: a flight that ended just as the next one began
  // must not strip the new flight's state, so only the current flight cleans up.
  const done = () => {
    clearInterval(smoke);
    if (flights.get(svg) !== anim) return;
    svg.classList.remove('flying');
    if (bot) bot.flightLook = null;
  };
  anim.addEventListener('finish', done);
  anim.addEventListener('cancel', done);
}

/**
 * Keyframes for one flight, shared by the dock flight and skit trips so every move
 * has the same feel: crouch (thrusters spool up) -> lift -> swoop along a cubic
 * Bezier (bank into the turn, stretch with speed) -> squash landing -> settle.
 * Coordinates are px offsets from the element's laid-out spot (transform-origin 0 0).
 */
export function flightFrames(o: {
  x0: number; y0: number; x1: number; y1: number; S0?: number; S1?: number;
  w: number; h: number; lift: number; approach: number;
}): Keyframe[] {
  const { x0, y0, x1, y1, w, h, lift, approach } = o;
  const S0 = o.S0 ?? 1, S1 = o.S1 ?? 1;
  const px = [x0, x0, x1 + (x0 - x1) * 0.15, x1];
  const py = [y0, y0 - lift, y1 - approach, y1];

  // Pivot inside the box: feet (pivotY 1) for squash, belly (0.6) for banking.
  const frame = (x: number, y: number, S: number, rot: number, sx: number, sy: number, pivotY: number) =>
    `translate(${x + (w * S) / 2}px, ${y + h * S * pivotY}px) rotate(${rot}deg) scale(${S * sx}, ${S * sy}) translate(${-w / 2}px, ${-h * pivotY}px)`;

  const frames: Keyframe[] = [
    { offset: 0, transform: frame(x0, y0, S0, 0, 1, 1, 1) },
    { offset: CROUCH * 0.7, transform: frame(x0, y0, S0, 0, 1.08, 0.88, 1), easing: 'cubic-bezier(0.5, 0, 0.8, 0.4)' },
  ];
  const N = 28;
  let prevX = x0, prevY = y0;
  for (let i = 0; i <= N; i++) {
    const t = i / N, u = easeInOut(t);
    const x = bezier(px[0], px[1], px[2], px[3], u), y = bezier(py[0], py[1], py[2], py[3], u);
    const vx = x - prevX, speed = Math.hypot(vx, y - prevY);
    prevX = x; prevY = y;
    const rot = Math.max(-24, Math.min(24, vx * 0.9));
    const stretch = Math.min(0.12, speed / 400);
    const S = S0 + (S1 - S0) * u;
    frames.push({ offset: CROUCH + (LAND - CROUCH) * t, transform: frame(x, y, S, i === N ? 0 : rot, 1 - stretch * 0.6, 1 + stretch, 0.6) });
  }
  frames.push({ offset: LAND + (1 - LAND) * 0.35, transform: frame(x1, y1, S1, 0, 1.1, 0.86, 1), easing: 'cubic-bezier(0.3, 0, 0.3, 1)' });
  frames.push({ offset: LAND + (1 - LAND) * 0.7, transform: frame(x1, y1, S1, 0, 0.97, 1.04, 1) });
  frames.push({ offset: 1, transform: frame(x1, y1, S1, 0, 1, 1, 1) });
  return frames;
}

/**
 * Exhaust while airborne: soft, blurred puffs that start warm at the nozzle and cool
 * to grey as they expand and sink. Plain fixed divs, self-removing.
 */
export function trail(svg: SVGSVGElement, startMs: number, endMs: number) {
  const t0 = performance.now();
  const id = setInterval(() => {
    const t = performance.now() - t0;
    if (t < startMs) return;
    if (t > endMs) return clearInterval(id);
    const r = svg.getBoundingClientRect();
    const size = Math.max(6, r.width * 0.09);
    const puff = document.createElement('div');
    Object.assign(puff.style, {
      position: 'fixed', left: `${r.left + r.width / 2 - size / 2 + (Math.random() - 0.5) * r.width * 0.22}px`,
      top: `${r.bottom - size * 0.6}px`, width: `${size}px`, height: `${size}px`, borderRadius: '50%',
      background: 'radial-gradient(circle, rgba(255,214,140,0.9) 0%, rgba(255,180,90,0.5) 45%, rgba(255,180,90,0) 70%)',
      filter: 'blur(1px)', pointerEvents: 'none', zIndex: '49',
    });
    config.fxLayer().appendChild(puff);
    const drift = (Math.random() - 0.5) * 16;
    puff.animate([
      { transform: 'scale(0.5)', opacity: 0.95 },
      { transform: `translate(${drift * 0.4}px, 8px) scale(1.4)`, opacity: 0.55, offset: 0.25 },
      { transform: `translate(${drift}px, 26px) scale(3)`, opacity: 0, filter: 'blur(3px) grayscale(1)' },
    ], { duration: 900, easing: 'cubic-bezier(0.2, 0.6, 0.3, 1)' }).onfinish = () => puff.remove();
  }, 70);
  return id;
}
