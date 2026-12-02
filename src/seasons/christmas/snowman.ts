// Christmas job: Pip TRIES to build a snowman. He catches snowflakes in his hand and packs
// a lumpy ball, pushes it along a card's top edge so it grows (wonky), packs a head and
// sets it on top (it starts to slide off; he shoves it back, still crooked), then puts the
// face and twigs on by hand: mismatched pebble eyes, a carrot nose that droops, one twig
// arm, and the second twig stuck on the head like his own antenna. Proud of it anyway.
// The result stays on that card for the visit.
// Loaded only by Christmas.astro while the season is on, so the mascot core never knows
// about it; it plugs in through the same `skits` registry as every other job.
import { MAX_PUPIL, type Bot } from '@dfy/pip-core/mascot';
import { pilot, flyTo, toOffset, setPose, goToSpot, origin } from '@dfy/pip-core/pilot';
import { isClear, remember } from '@dfy/pip-core/brain';
import { CARDS } from '../../scripts/pip-site';
// The site layer re-exports the core skit runtime and adds forcePlay (site dock) + devButton.
import {
  skits, step, Aborted, currentToken, onCleanup, overlay, setMood, armTo, lookAt, dust, pt, forcePlay, devButton,
} from '../../scripts/mascot-skits';

const MAX_SNOWMEN = 2; // per page visit: a couple is festive, a field of them is clutter
let built = 0;

const vh = () => document.documentElement.clientHeight;
const live = (t: number) => { if (t !== currentToken()) throw new Aborted(); };
const size = () => { const o = origin(); return { w: o.width, h: o.height }; };
const onView = (el: Element, pad = 80) => { const r = el.getBoundingClientRect(); return r.top > pad && r.bottom < vh() - pad && r.width > 0; };
type P = { x: number; y: number };

// ---- art: nothing here is round or straight on purpose ----------------------------------
const lump = (d: string) => `<svg viewBox="0 0 40 40" width="100%" height="100%" overflow="visible">
  <path d="${d}" fill="#fbfdff" stroke="#9fb3c8" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M9 27 Q19 35 31 26" fill="none" stroke="#dbe5ef" stroke-width="4" stroke-linecap="round"/></svg>`;
const BODY = lump('M21 3 C31 4 37 11 36 19 C39 27 31 37 20 36 C11 38 3 31 4 22 C1 13 10 2 21 3 Z');
const HEAD = lump('M19 4 C29 3 37 13 34 21 C36 31 26 36 17 35 C8 35 3 27 5 18 C4 10 12 5 19 4 Z');
const PEBBLE = `<svg viewBox="0 0 10 10" width="100%" height="100%"><path d="M5 1 C8 1 9 4 9 6 C9 9 6 9 4 9 C1 9 1 6 1 5 C1 2 3 1 5 1 Z" fill="#2b2a28"/></svg>`;
const SMALL_PEBBLE = `<svg viewBox="0 0 10 10" width="100%" height="100%"><circle cx="5" cy="5" r="4" fill="#2b2a28"/></svg>`;
// Carrot pointing right; held by its leafy end.
const CARROT = `<svg viewBox="0 0 24 10" width="100%" height="100%" overflow="visible"><path d="M4 2 Q14 3 23 5 Q14 7 4 8 Z" fill="#f08a24" stroke="#c4621a" stroke-width="1.2" stroke-linejoin="round"/><path d="M4 5 L0 1 M4 5 L0 5 M4 5 L1 9" stroke="#4caf50" stroke-width="1.6" stroke-linecap="round"/></svg>`;
// Twig lying left-to-right, a small fork near its far (left) end.
const TWIG = `<svg viewBox="0 0 30 12" width="100%" height="100%" overflow="visible" fill="none" stroke="#7a4f2c" stroke-width="2.4" stroke-linecap="round"><path d="M29 8 Q16 7 2 4 M8 5 L4 0"/></svg>`;
// Same twig standing up, with a snow blob on the tip: an antenna, like his.
const TWIG_UP = `<svg viewBox="0 0 12 30" width="100%" height="100%" overflow="visible"><path d="M6 29 Q7 16 5 4 M6 13 L10 9" fill="none" stroke="#7a4f2c" stroke-width="2.4" stroke-linecap="round"/><circle cx="5" cy="3.5" r="3.4" fill="#fbfdff" stroke="#9fb3c8" stroke-width="1.4"/></svg>`;

// ---- hand ------------------------------------------------------------------------------
/** His right hand (front arm), in screen px: the prop anchor (326,268) turned with the arm. */
function hand(bot: Bot): P {
  const arm = bot.svg.querySelector<SVGGElement>('.front-arm')!;
  const a = (Number(arm.dataset.angle ?? 0) * Math.PI) / 180;
  const dx = 326 - 308, dy = 268 - 205; // anchor relative to the shoulder pivot
  const p = pt(bot, 308 + dx * Math.cos(a) - dy * Math.sin(a), 205 + dx * Math.sin(a) + dy * Math.cos(a));
  return { x: p.x, y: p.y };
}

/**
 * Move so his HAND lands on a (live) screen point: a short, low slide (no take-off swoop),
 * so he shuffles and bobs up on his jets instead of flying around the snowman. The hand-to-
 * body offset is measured at rest, before moving. `stand` keeps his feet on the card and
 * only follows the x of the point.
 */
async function reach(bot: Bot, t: number, at: () => P, ms = 450, stand: (() => number) | null = null) {
  const h = hand(bot), o = origin(), { h: bh } = size();
  const gx = h.x - (o.left + pilot.pos.x), gy = h.y - (o.top + pilot.pos.y);
  const goal = () => { const a = at(); return toOffset(a.x - gx, stand ? stand() - bh * 0.86 : a.y - gy); };
  const from = { ...pilot.pos }, t0 = performance.now();
  setPose(stand ? 'perch' : 'hover');
  pilot.target = () => {
    const u = Math.min(1, (performance.now() - t0) / ms), e = u * u * (3 - 2 * u), g = goal();
    // A little hop in the middle of each shuffle, so it reads as a step, not a glide.
    return { x: from.x + (g.x - from.x) * e, y: from.y + (g.y - from.y) * e - Math.sin(u * Math.PI) * 5 };
  };
  await step(t, ms);
  pilot.target = goal;        // then stays on it (follows the page and moving targets)
  await step(t, 140);         // follow mode eases in the last few px
  live(t);
}

/** Something in his hand: a fixed overlay glued to it every frame. (gx, gy) = grip point. */
function hold(bot: Bot, html: string, w: number, h: number, gx = 0.5, gy = 0.75) {
  const el = overlay(0, 0, w, h, html);
  const s = { w, h };
  let raf = 0;
  const glue = () => {
    const p = hand(bot);
    Object.assign(el.style, { left: `${p.x - s.w * gx}px`, top: `${p.y - s.h * gy}px`, width: `${s.w}px`, height: `${s.h}px` });
    raf = requestAnimationFrame(glue);
  };
  glue();
  onCleanup(() => cancelAnimationFrame(raf));
  /** Let go: returns where it was on screen. */
  const drop = () => { cancelAnimationFrame(raf); const r = el.getBoundingClientRect(); el.remove(); return r; };
  /**
   * Press it onto a spot: slide its grip point the last few px to `to`, then let go. His
   * hand only gets close (the flight lands near, not exact); without this the part would
   * be left floating wherever the hand stopped.
   */
  const press = async (t: number, to: P, ms = 140) => {
    cancelAnimationFrame(raf);
    const r = el.getBoundingClientRect();
    const dx = to.x - (r.left + r.width * gx), dy = to.y - (r.top + r.height * gy);
    el.animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px)` }], { duration: ms, easing: 'ease-in', fill: 'forwards' });
    await step(t, ms);
    el.remove();
  };
  return { el, s, drop, press };
}

/** Rummage behind his back and come out holding something. */
async function grab(bot: Bot, t: number, html: string, w: number, h: number, gx?: number, gy?: number) {
  bot.flightLook = { x: MAX_PUPIL * 0.9, y: MAX_PUPIL * 0.2 };
  setMood(bot, 'reach-back');
  await step(t, 420);
  setMood(bot, 'front');
  await armTo(bot, t, -35, 1, 0);
  const held = hold(bot, html, w, h, gx, gy);
  held.el.animate([{ transform: 'scale(0.3)' }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
  bot.flightLook = null;
  await step(t, 300);
  return held;
}

/** Snowflakes drift down into his hand; the ball he's holding grows with each one. */
async function gather(bot: Bot, t: number, html: string, flakes: number, to: number) {
  const held = hold(bot, html, 4, 4);
  bot.flightLook = { x: MAX_PUPIL * 0.3, y: -MAX_PUPIL };          // looks up at the snow
  for (let i = 0; i < flakes; i++) {
    const p = hand(bot);
    const sx = p.x + (Math.random() - 0.5) * 160, sy = Math.max(-10, p.y - 140 - Math.random() * 80);
    const f = overlay(sx - 3, sy - 3, 6, 6);
    Object.assign(f.style, { borderRadius: '50%', background: '#fff', boxShadow: '0 0 0 1px #b9c8d8, 0 0 6px #fff' });
    const ex = p.x - sx, ey = p.y - sy;  // sway on the way down, then into the hand
    f.animate([
      { transform: 'translate(0, 0)' },
      { transform: `translate(${ex * 0.2 + 14}px, ${ey * 0.45}px)`, offset: 0.45 },
      { transform: `translate(${ex * 0.55 - 10}px, ${ey * 0.8}px)`, offset: 0.8 },
      { transform: `translate(${ex}px, ${ey}px) scale(0.4)`, opacity: 0.6 },
    ], { duration: 900 + Math.random() * 300, easing: 'ease-in', fill: 'forwards' }).onfinish = () => {
      f.remove();
      held.s.w = held.s.h = Math.min(to, held.s.w + (to - 4) / flakes);
    };
    if (i === Math.floor(flakes / 2)) bot.flightLook = { x: MAX_PUPIL * 0.8, y: MAX_PUPIL * 0.6 }; // eyes to the ball
    await step(t, 170);
  }
  await step(t, 1300);
  held.s.w = held.s.h = to;
  for (let i = 0; i < 2; i++) {      // packs it: two squeezes
    held.el.animate([{ transform: 'none' }, { transform: 'scale(1.12, 0.86)' }, { transform: 'none' }], { duration: 260 });
    await step(t, 300);
  }
  bot.flightLook = null;
  return held;
}

// ---- the snowman's parts (page coordinates, so it stays on the card when you scroll) ---
function piece(x: number, y: number, w: number, h: number, html: string, made: HTMLElement[]) {
  const el = document.createElement('div');
  Object.assign(el.style, { position: 'absolute', left: `${x + scrollX}px`, top: `${y + scrollY}px`, width: `${w}px`, height: `${h}px`, pointerEvents: 'none', zIndex: '2' });
  el.innerHTML = html;
  document.body.appendChild(el);
  made.push(el);
  return el;
}

/** The head tilts around its bottom middle; things stuck on it ride along as children. */
type Head = { el: HTMLElement; w: number; h: number; rot: number };
const OY = 0.95; // pivot height (fraction of the head)
function headPivot(hd: Head): P {
  return { x: parseFloat(hd.el.style.left) - scrollX + hd.w / 2, y: parseFloat(hd.el.style.top) - scrollY + hd.h * OY };
}
/** Point on the head (fractions of its box) -> screen, with its current tilt. */
function onHead(hd: Head, fx: number, fy: number): P {
  const o = headPivot(hd), a = (hd.rot * Math.PI) / 180;
  const dx = (fx - 0.5) * hd.w, dy = (fy - OY) * hd.h;
  return { x: o.x + dx * Math.cos(a) - dy * Math.sin(a), y: o.y + dx * Math.sin(a) + dy * Math.cos(a) };
}
/**
 * Stick a part onto the head: its grip point (gx, gy: fractions of the part) goes exactly on
 * head point (fx, fy). Lives inside the head, so it tilts with it. `rot` = extra tilt.
 */
function stickOnHead(hd: Head, fx: number, fy: number, w: number, h: number, gx: number, gy: number, html: string, rot = 0) {
  const el = document.createElement('div');
  Object.assign(el.style, {
    position: 'absolute', left: `${fx * hd.w - gx * w}px`, top: `${fy * hd.h - gy * h}px`, width: `${w}px`, height: `${h}px`,
    rotate: `${rot}deg`, transformOrigin: `${gx * 100}% ${gy * 100}%`,
  });
  el.innerHTML = html;
  hd.el.appendChild(el);
  el.animate([{ transform: 'scale(1.25)' }, { transform: 'none' }], { duration: 180, easing: 'ease-out' }); // pressed in
  return el;
}
/** Tween the head's tilt (children follow, they're inside it). */
async function tilt(t: number, hd: Head, to: number, ms: number, easing: string) {
  const from = hd.rot;
  const a = hd.el.animate([{ rotate: `${from}deg` }, { rotate: `${to}deg` }], { duration: ms, easing, fill: 'forwards' });
  await step(t, ms);
  a.cancel();
  hd.el.style.rotate = `${to}deg`;
  hd.rot = to;
}

/** Card tabs drawn above its top edge (board style): [left, right] in px from the card's left. */
function tabsAbove(card: HTMLElement): [number, number][] {
  const out: [number, number][] = [];
  for (const pseudo of ['::before', '::after']) {
    const cs = getComputedStyle(card, pseudo);
    const top = parseFloat(cs.top), l = parseFloat(cs.left), w = parseFloat(cs.width);
    if (cs.content !== 'none' && cs.position === 'absolute' && top < 0 && !isNaN(l) && !isNaN(w)) out.push([l, l + w]);
  }
  return out;
}

// ---- the job ---------------------------------------------------------------------------
async function snowman(bot: Bot, t: number) {
  if (built >= MAX_SNOWMEN) return;
  const { w, h } = size();
  // About his height, so he works on it with his feet on the card and only hops up on his
  // jets for the head. (A tiny snowman had him hovering with parts floating at arm's length.)
  const base = Math.round(h * 0.5);
  const headD = Math.round(base * 0.8);
  const twigW = base * 0.8;
  // Snowman centre from the card's left: past him and the roll, and clear of the card's
  // hanger tabs (the board style draws them as ::before/::after above the top edge), so
  // it doesn't stand in front of one.
  const relXOf = (c: HTMLElement, r: DOMRect) => {
    let x = 16 + w * 0.95 + base * 1.9;
    for (const [l, rt] of tabsAbove(c)) {
      if (x + base * 0.7 > l - 4 && x - base * 0.7 - twigW < rt + 4) x = rt + 8 + twigW + base * 0.7;
    }
    return x + base * 0.8 < r.width ? x : null;
  };
  const spotOf = (r: DOMRect) => ({ left: r.left + 16, top: r.top - h * 0.86 });
  let relX = 0;
  const card = [...document.querySelectorAll<HTMLElement>(CARDS)].find((c) => {
    if (!onView(c) || c.dataset.snowman) return false;
    const r = c.getBoundingClientRect();
    const x = relXOf(c, r);
    if (x === null) return false;
    const p = spotOf(r);
    // Room for him, and for the whole snowman up to its antenna tip (~2.3x the body).
    const ok = isClear(p.left, p.top, [0.1, 0.4, 0.7]) && isClear(r.left + x - w / 2, r.top - base * 2.35, [0.02, 0.25, 0.5, 0.75]);
    if (ok) relX = x;
    return ok;
  });
  if (!card) return;
  const made: HTMLElement[] = [];
  let done = false;
  card.dataset.snowman = '1';
  onCleanup(() => { if (!done) { made.forEach((e) => e.remove()); delete card.dataset.snowman; } });
  const ground = () => card.getBoundingClientRect().top;
  const cx = () => card.getBoundingClientRect().left + relX;

  await flyTo(() => { const p = spotOf(card.getBoundingClientRect()); return toOffset(p.left, p.top); });
  live(t);
  setPose('perch');
  setMood(bot, 'front');
  await armTo(bot, t, -35, 450, 1);                    // hand out, palm up

  // 1. Body: packs a small lumpy ball, sets it down in front of him, then PUSHES it along
  // the card (walking behind it) so it rolls and grows.
  const small = Math.round(base * 0.5);
  const b1 = await gather(bot, t, BODY, 9, small);
  const r1 = b1.drop();
  const body = piece(r1.left, r1.top, small, small, BODY, made);
  body.style.transformOrigin = '50% 50%';
  body.animate([{ transform: 'none' }, { transform: `translateY(${ground() - r1.bottom}px)` }], { duration: 220, easing: 'cubic-bezier(0.5, 0, 1, 0.6)', fill: 'forwards' });
  await step(t, 220);
  body.getAnimations().forEach((a) => a.cancel());
  body.style.top = `${ground() - small + scrollY}px`;
  dust(r1.left + small / 2, ground());
  const ballRect = () => body.getBoundingClientRect();
  const behind = () => { const b = ballRect(); return { x: b.left + b.width * 0.12, y: b.top + b.height * 0.5 }; };
  await reach(bot, t, behind, 350, ground);
  setMood(bot, 'front', 'pushing-r');
  const x0 = r1.left, x1 = cx() - base * 0.56;
  const puff = setInterval(() => { const b = ballRect(); dust(b.left + b.width / 2, ground()); }, 380);
  onCleanup(() => clearInterval(puff));
  await new Promise<void>((res) => {
    const t0 = performance.now();
    const f = (now: number) => {
      if (t !== currentToken()) return res();
      const u = Math.min(1, (now - t0) / 1800), e = u * u * (3 - 2 * u);
      const s = small + (base - small) * e;  // grows as it picks up snow; ends squashed and turned
      Object.assign(body.style, {
        left: `${x0 + (x1 - x0) * e + scrollX}px`, top: `${ground() - s * 0.92 + scrollY}px`,
        width: `${s * 1.12}px`, height: `${s * 0.92}px`, rotate: `${e * 375}deg`,
      });
      u < 1 ? requestAnimationFrame(f) : res();
    };
    requestAnimationFrame(f);
  });
  clearInterval(puff);
  live(t);
  setMood(bot, 'front');
  // The lump's drawn top: from its final size (height base*0.92, shape starts ~8% in), not
  // its bounding box, which the 15deg tilt makes taller than what you see.
  const bodyTop = () => ground() - base * 0.92 * 0.92;
  const besideBody = () => ({ x: ballRect().left - 6, y: 0 });
  await reach(bot, t, besideBody, 350, ground);          // half a step back

  // 2. Head: too big. He hops up, sets it on off-centre... it starts sliding off. He
  // catches it and shoves it back. Crooked.
  const b2 = await gather(bot, t, HEAD, 7, headD);
  await armTo(bot, t, -60, 350, 1);
  const seat = () => ({ x: cx() + 4, y: bodyTop() - headD * 0.06 });   // grip = middle, 3/4 down; bottom sinks into the body
  await reach(bot, t, () => ({ x: seat().x, y: seat().y - headD * 0.5 }), 550);  // up over it
  await reach(bot, t, seat, 300);                                                  // press down
  await b2.press(t, seat());
  const s2 = seat();
  const hd: Head = { el: piece(s2.x - headD / 2, s2.y - headD * 0.75, headD, headD, HEAD, made), w: headD, h: headD, rot: 0 };
  hd.el.style.transformOrigin = `50% ${OY * 100}%`;
  hd.el.animate([{ transform: 'scale(1.1, 0.85)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
  await armTo(bot, t, -35, 250, 1);
  await reach(bot, t, besideBody, 400, ground);                                    // lands, steps back...
  lookAt(bot, cx(), bodyTop() - headD / 2);
  await step(t, 300);
  await tilt(t, hd, -26, 1100, 'cubic-bezier(0.5, 0, 0.9, 0.6)');               // ...and it tips toward him
  setMood(bot, 'front', 'startle', 'scared');
  bot.ant.v += 9;
  await step(t, 200);
  await reach(bot, t, () => onHead(hd, 0.1, 0.5), 260);                            // hops up, catches it
  setMood(bot, 'front', 'pushing-r', 'grunt');
  await tilt(t, hd, -8, 380, 'cubic-bezier(0.3, 1.5, 0.6, 1)');                   // shove: overshoots a bit, stays crooked
  setMood(bot, 'front');
  await step(t, 300);

  // 3. Eyes: two pebbles that don't match, at two different heights. He stays up by the
  // face, gets each from behind his back and presses it into the snow.
  const EYES = [{ fx: 0.34, fy: 0.32, d: Math.round(headD * 0.21), html: PEBBLE }, { fx: 0.68, fy: 0.22, d: Math.round(headD * 0.16), html: SMALL_PEBBLE }];
  for (const e of EYES) {
    const pe = await grab(bot, t, e.html, e.d, e.d, 0.5, 0.5);
    await reach(bot, t, () => onHead(hd, e.fx, e.fy), 380);
    await pe.press(t, onHead(hd, e.fx, e.fy));
    stickOnHead(hd, e.fx, e.fy, e.d, e.d, 0.5, 0.5, e.html);
    await step(t, 250);
  }

  // 4. Nose: pokes the carrot in; it holds for a beat, then droops.
  const carrotW = Math.round(headD * 0.5), carrotH = Math.round(carrotW * 0.42);
  const ca = await grab(bot, t, CARROT, carrotW, carrotH, 0.08, 0.5);
  await reach(bot, t, () => onHead(hd, 0.5, 0.5), 380);
  await ca.press(t, onHead(hd, 0.5, 0.5));
  const nose = stickOnHead(hd, 0.5, 0.5, carrotW, carrotH, 0.08, 0.5, CARROT);
  await reach(bot, t, besideBody, 400, ground);                                    // back down to look
  lookAt(bot, cx(), bodyTop() - headD * 0.4);
  await step(t, 500);
  nose.animate([{ rotate: '0deg' }, { rotate: '38deg', offset: 0.7 }, { rotate: '30deg' }], { duration: 700, easing: 'ease-in', fill: 'forwards' });
  await step(t, 750);
  setMood(bot, 'front', 'embarrassed');
  await step(t, 700);
  setMood(bot, 'front');

  // 5. Arms: first twig into the near side of the body, sticking out toward him.
  const twW = Math.round(twigW), twH = Math.round(twW * 0.4);
  const tw1 = await grab(bot, t, TWIG, twW, twH, 0.92, 0.65);
  const armAt = () => { const b = ballRect(); return { x: b.left + b.width * 0.18, y: b.top + b.height * 0.4 }; };
  await reach(bot, t, armAt, 350, ground);
  await tw1.press(t, armAt());
  const a1 = armAt();
  const arm1 = piece(a1.x - twW * 0.92, a1.y - twH * 0.65, twW, twH, TWIG, made);
  Object.assign(arm1.style, { rotate: '12deg', transformOrigin: '92% 65%' });
  arm1.animate([{ transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 160 });
  await step(t, 300);

  // ...the second twig should go on the far side. He looks over there. Too far.
  // So it goes on top of the head, standing up, like an antenna. Like his.
  const tw2 = await grab(bot, t, TWIG_UP, Math.round(twH * 1.1), twW, 0.5, 0.92);
  lookAt(bot, cx() + base * 0.8, bodyTop() + base * 0.3);
  await step(t, 700);
  bot.flightLook = { x: 0, y: -MAX_PUPIL };                 // looks up at his own antenna
  bot.ant.v += 6;
  await step(t, 800);
  await armTo(bot, t, -70, 300, 1);
  await reach(bot, t, () => onHead(hd, 0.5, 0.12), 500);
  await tw2.press(t, onHead(hd, 0.5, 0.12));
  const ant = stickOnHead(hd, 0.5, 0.12, Math.round(twH * 1.1), twW, 0.5, 0.92, TWIG_UP, -hd.rot);  // stands straight up
  done = true;
  built++;
  remember(card);

  // Admires it. Its antenna wobbles with his.
  await armTo(bot, t, 0, 300, 0.8);
  await reach(bot, t, () => ({ x: ballRect().left - w * 0.35, y: 0 }), 500, ground);  // steps back to admire
  setMood(bot, 'happy');
  lookAt(bot, cx(), bodyTop() - headD / 2);
  bot.ant.v += 8;
  ant.animate([{ rotate: '0deg' }, { rotate: '14deg' }, { rotate: '-10deg' }, { rotate: '6deg' }, { rotate: '0deg' }], { duration: 1100, easing: 'ease-out' });
  await step(t, 1500);
  setMood(bot);
  lookAt(bot, null);
  await goToSpot(); live(t);
}

Object.assign(skits, { snowman: { fn: snowman, dock: true, big: true } });
if (import.meta.env.DEV) devButton('snowman', () => forcePlay('snowman'), 'job');
