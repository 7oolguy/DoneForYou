// Grab and throw him: press and drag (he dangles from where you grabbed and swings with
// your hand), let go: physics, bounces off the screen edges, spin, then dizzy + laugh,
// and back to roaming. Works wherever the pilot is flying him (site corner or extension).
import { MAX_PUPIL, comeHome, type Bot } from './mascot';
import { pilot, haltFlight, setPose, toOffset, origin, goToSpot } from './pilot';
import { dust, say } from './fx';

const GRAVITY = 2400;
const vw = () => document.documentElement.clientWidth;
const vh = () => document.documentElement.clientHeight;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Make a roaming mascot grabbable. `canGrab` lets the host veto (the site: not while he's
 * hiding in a skit). A drag never counts as a click on him.
 */
export function enableThrowing(bot: Bot, canGrab: () => boolean = () => true) {
  const svg = bot.svg;
  let justDragged = false;

  svg.addEventListener('pointerdown', (down) => {
    if (pilot.bot !== bot || !canGrab() || down.button !== 0) return;
    down.preventDefault(); // no focus ring, no text selection starting under the pointer
    const start = { x: down.clientX, y: down.clientY };
    let dragging = false;
    let grab = { x: 0, y: 0 };
    const samples: { x: number; y: number; t: number }[] = [];
    let swing = 0, swingV = 0, lastX = start.x;
    const noSelect = (e: Event) => e.preventDefault();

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
        // No text selection while dragging: the site's .no-select CSS, plus a listener for
        // pages that don't have it (extension).
        document.documentElement.classList.add('no-select');
        document.addEventListener('selectstart', noSelect, true);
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
      document.removeEventListener('selectstart', noSelect, true);
      if (!dragging) return;              // plain click: let the normal click handler run
      justDragged = true;
      setTimeout(() => { justDragged = false; }, 0);
      svg.classList.remove('dragging');
      svg.classList.add('flail');
      const a = samples[0], b = samples[samples.length - 1];
      const dt = Math.max(16, (b?.t ?? 0) - (a?.t ?? 0)) / 1000;
      throwHim(bot, b ? (b.x - a.x) / dt : 0, b ? (b.y - a.y) / dt : 0);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  });

  // A drag must not count as a click. Capture runs before the host's click listeners.
  svg.addEventListener('click', (e) => { if (justDragged) { e.stopImmediatePropagation(); e.preventDefault(); } }, { capture: true });
}

/** Free flight after a throw: gravity, bounces off the screen edges, spin, then recover. */
function throwHim(bot: Bot, vx0: number, vy0: number) {
  const { width: w, height: h } = origin();
  const r = bot.svg.getBoundingClientRect();
  let x = r.left, y = r.top, vx = Math.max(-2600, Math.min(2600, vx0)), vy = Math.max(-2600, Math.min(2600, vy0));
  let spin = 0, last = performance.now(), restT = 0;
  pilot.modifier = () => ({ rot: spin, pivotY: 0.55 });
  pilot.target = () => toOffset(x, y);
  pilot.pos = toOffset(x, y);              // no easing lag: physics owns the position

  const bounce = (px: number, py: number) => { dust(px, py); bot.ant.v += 6; };
  const tick = (now: number) => {
    if (pilot.bot !== bot) return;         // he left (extension: tab switched mid-throw)
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    vy += GRAVITY * dt;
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
  if (pilot.bot !== bot) return;
  await goToSpot();
  comeHome(); // site: if you went to the top while he was flying around
}
