// Where the free-roaming mascot hangs out. The corner is just one spot among many:
//   perch  - sits on a card's (or heading's) top edge, legs dangling
//   ride   - stands on a card and travels with it as you scroll; hops to the next card
//   hover  - drifts in an empty side margin next to what you're reading
//   peek   - half hidden behind the screen edge; ducks when the cursor comes close
//   hang   - hooks his antenna on a card's bottom edge and dangles; scroll swings him,
//            too hard = he slips off and flies away
//   corner - the old bottom-right spot
// Rules: never over text or controls, never the same kind of spot twice in a row,
// stays a while (or until the spot scrolls away), then picks somewhere new.
import { bots, reduced, scroll, pointer, onDock, MAX_PUPIL, robotOff, isMobile, type Bot } from './mascot';
import { config } from './config';
import { pilot, startPilot, stopPilot, flyTo, haltFlight, setPose, origin, toOffset, setSpotPicker, type Target, type Pose, type Modifier } from './pilot';

type Kind = 'perch' | 'ride' | 'hover' | 'peek' | 'hang' | 'elevator' | 'corner';
type Spot = { kind: Kind; target: Target; pose: Pose; modifier?: Modifier; valid: () => boolean };

const WEIGHTS: Record<Kind, number> = { perch: 3, ride: 2.2, hover: 2, peek: 2, hang: 1.4, elevator: 1.6, corner: 0.8 };
const DWELL = [9_000, 18_000];          // ms he stays put before wandering
// Bordered boxes (config.cards) and headings (config.perches) are the edges he uses.

// Mascot drawing geometry as fractions of his box (viewBox 110..350 x 40..342).
const FEET = 0.95;     // bottom of feet
const SEAT = 0.86;     // bottom of body, where he sits on an edge
const HOOK = 0.106;    // antenna ball centre (hang pose pivot)

const rand = ([a, b]: number[]) => a + Math.random() * (b - a);
const vw = () => document.documentElement.clientWidth;
const vh = () => document.documentElement.clientHeight;

let current: Spot | null = null;
let since = 0, dwell = 0, moving = false;
const recent: Kind[] = [];

/** Size of the docked mascot box. */
const size = () => { const o = origin(); return { w: o.width, h: o.height }; };

/**
 * True if a mascot box at (left, top) wouldn't cover text or controls. Samples his body
 * area and checks what's underneath (ignoring the mascot itself and big containers).
 */
export function isClear(left: number, top: number, fys = [0.15, 0.4, 0.65, 0.88]) {
  const { w, h } = size();
  if (left < 0 || top < 0 || left + w > vw() || top + h > vh()) return false;
  // Phones: keep out of the thumb zone (bottom third of the screen).
  if (isMobile() && top + h > vh() * 0.68) return false;
  for (const fx of [0.22, 0.5, 0.78]) {
    for (const fy of fys) {
      const x = left + w * fx, y = top + h * fy;
      const hit = document.elementsFromPoint(x, y).find((e) => !e.closest(config.ignore));
      if (!hit) continue;
      // Controls and media block by their whole box.
      if (hit.closest('a, button, input, textarea, select, label, img, code, pre, nav')) return false;
      // Text blocks (headings, paragraphs...) only block where the text actually is:
      // a short heading's empty right side is free space.
      const block = hit.closest('p, h1, h2, h3, h4, li, em, strong, span');
      if (block && overText(block, x, y)) return false;
    }
  }
  return true;
}
/** Is (x, y) on one of the element's rendered text lines (with a little margin)? */
function overText(el: Element, x: number, y: number) {
  const range = document.createRange();
  range.selectNodeContents(el);
  for (const r of range.getClientRects()) {
    if (x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 4 && y <= r.bottom + 4) return true;
  }
  return false;
}
// Which parts of his box to test: above the edge he sits/stands on, below the one he hangs from.
const ABOVE_EDGE = [0.08, 0.3, 0.55, 0.78];
const BELOW_EDGE = [0.2, 0.45, 0.7, 0.95];

const onScreen = (top: number, h: number) => top > -h * 0.25 && top + h < vh() + h * 0.25;
const visibleEls = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)].filter((el) => {
  const r = el.getBoundingClientRect();
  return r.width > 100 && r.bottom > 60 && r.top < vh() - 60;
});
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/** Stand or sit on an element's top edge, at a random clear spot along it. */
function onTop(kind: 'perch' | 'ride', els: HTMLElement[], frac: number, exclude?: Element): Spot | null {
  const { w, h } = size();
  for (const el of els.sort(() => Math.random() - 0.5)) {
    if (el === exclude) continue;
    const r = el.getBoundingClientRect();
    const xs = [0.15, 0.5, 0.85].map((f) => r.left + (r.width - w) * f).sort(() => Math.random() - 0.5);
    for (const x of xs) {
      const top = r.top - h * frac;
      if (!isClear(x, top, ABOVE_EDGE)) continue;
      const dx = x - r.left;
      const target: Target = () => { const c = el.getBoundingClientRect(); return toOffset(c.left + dx, c.top - h * frac); };
      const valid = () => { const c = el.getBoundingClientRect(); return onScreen(c.top - h * frac, h); };
      const modifier: Modifier | undefined = kind === 'ride'
        // Surfing the scroll: leans into the scroll direction, small balancing wobble.
        ? (now) => ({ rot: Math.max(-7, Math.min(7, -scroll.v * 0.005)) + Math.sin(now / 700) * 1.2, pivotY: FEET })
        : undefined;
      return { kind, target, pose: kind, modifier, valid };
    }
  }
  return null;
}

function perch(): Spot | null { return onTop('perch', visibleEls(`${config.cards}, ${config.perches}`), SEAT); }
function ride(exclude?: Element): Spot | null { return onTop('ride', visibleEls(config.cards), FEET, exclude); }

/** Float in an empty side margin, at reading height. Viewport-anchored (doesn't scroll). */
function hover(): Spot | null {
  const { w, h } = size();
  const box = document.querySelector(config.content)?.getBoundingClientRect();
  if (!box) return null;
  const sides = [
    { room: box.left, x: (box.left - w) / 2 },
    { room: vw() - box.right, x: box.right + (vw() - box.right - w) / 2 },
  ].filter((s) => s.room >= w + 16);
  if (!sides.length) return null;
  const s = pickOne(sides);
  const top = vh() * rand([0.25, 0.55]);
  if (!isClear(s.x, top)) return null;
  return {
    kind: 'hover', pose: 'hover', valid: () => true,
    target: () => toOffset(s.x, top),
    modifier: (now) => ({ dy: Math.sin(now / 650) * 5, rot: Math.sin(now / 1300) * 2 }),
  };
}

/** Half hidden behind a screen edge, leaning in. Ducks away from the cursor, pops out after scrolls. */
function peek(): Spot | null {
  const { w, h } = size();
  const side = Math.random() < 0.5 ? 'left' : 'right';
  const top = vh() * rand([0.3, 0.65]);
  let shown = 0.45;
  return {
    kind: 'peek', pose: 'peek', valid: () => true,
    target: () => {
      const near = Math.abs(pointer.y - (top + h / 2)) < h && (side === 'right' ? pointer.x > vw() - w * 2 : pointer.x < w * 2);
      const want = near ? 0.18 : Math.abs(scroll.v) > 300 ? 0.7 : 0.45;
      shown += (want - shown) * 0.08; // slide in/out smoothly
      const left = side === 'right' ? vw() - w * shown : -w * (1 - shown);
      return toOffset(left, top);
    },
    modifier: () => ({ rot: side === 'right' ? -12 : 12, pivotY: 0.8 }),
  };
}

/**
 * Hooks his antenna on a card's bottom edge and dangles. A pendulum driven by scroll
 * acceleration: scrolling swings him, a hard flick unhooks him and he flies off.
 */
function hang(): Spot | null {
  const { w, h } = size();
  for (const el of visibleEls(config.cards).sort(() => Math.random() - 0.5)) {
    const r = el.getBoundingClientRect();
    const x = r.left + (r.width - w) * rand([0.2, 0.8]);
    const top = r.bottom - h * HOOK;
    if (!isClear(x, top, BELOW_EDGE)) continue;
    const dx = x - r.left;
    let angle = 0, vel = 0, lastV = scroll.v, last = performance.now(), lost = false;
    const spot: Spot = {
      kind: 'hang', pose: 'hang',
      target: () => { const c = el.getBoundingClientRect(); return toOffset(c.left + dx, c.bottom - h * HOOK); },
      valid: () => { const c = el.getBoundingClientRect(); return !lost && onScreen(c.bottom - h * HOOK, h); },
      modifier: (now) => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        const accel = (scroll.v - lastV) / Math.max(dt, 0.001); lastV = scroll.v;
        vel += (-angle * 26 - vel * 2 - accel * 0.0022) * dt; // gravity, damping, scroll kick
        angle += vel * dt * 60;
        if (Math.abs(angle) > 26 && !lost) { lost = true; letGo(); }
        return { rot: angle, pivotY: HOOK };
      },
    };
    return spot;
  }
  return null;
}

/**
 * Elevator: hovers still at a fixed screen height while the page scrolls past him, and
 * waves at each section heading as it goes by (see reactions()).
 */
function elevator(): Spot | null {
  const { w, h } = size();
  for (const fx of [0.82, 0.08, 0.5].sort(() => Math.random() - 0.5)) {
    const left = (vw() - w) * fx, top = vh() * rand([0.3, 0.5]);
    if (!isClear(left, top)) continue;
    return { kind: 'elevator', pose: 'hover', valid: () => true, target: () => toOffset(left, top),
      modifier: (now) => ({ dy: Math.sin(now / 900) * 2 }) };
  }
  return null;
}

function corner(): Spot {
  return { kind: 'corner', pose: '', valid: () => true, target: () => ({ x: 0, y: 0 }) };
}

const MAKERS: Record<Kind, () => Spot | null> = { perch, ride: () => ride(), hover, peek, hang, elevator, corner };

/** Weighted random kind, skipping the last two he used. */
// Phones: fewer, calmer spots (no margins to hover in, no hanging/peeking over content).
const MOBILE_OFF: Kind[] = ['hover', 'hang', 'elevator', 'peek'];
function nextKinds(): Kind[] {
  const kinds = (Object.keys(WEIGHTS) as Kind[]).filter((k) => !recent.slice(0, 2).includes(k) && !(isMobile() && MOBILE_OFF.includes(k)));
  const out: Kind[] = [];
  while (kinds.length) {
    const total = kinds.reduce((s, k) => s + WEIGHTS[k], 0);
    let r = Math.random() * total;
    const i = kinds.findIndex((k) => (r -= WEIGHTS[k]) <= 0);
    out.push(...kinds.splice(Math.max(0, i), 1));
  }
  return [...out, 'corner'];
}

async function moveTo(spot: Spot) {
  moving = true;
  current = spot;
  recent.unshift(spot.kind); recent.length = Math.min(recent.length, 4);
  const p = spot.target();
  const dist = Math.hypot(p.x - pilot.pos.x, p.y - pilot.pos.y);
  await flyTo(spot.target, Math.min(1300, 650 + dist * 0.9));
  if (windy) { moving = false; return; } // a gust interrupted the trip; wind owns him now
  if (current === spot && pilot.bot) setPose(spot.pose, spot.modifier ?? null);
  since = performance.now();
  dwell = rand(DWELL);
  moving = false;
}

/** Pick somewhere new (used by the brain loop and by skits when they finish). */
async function wander(prefer?: Kind) {
  const kinds = prefer ? [prefer, ...nextKinds()] : nextKinds();
  for (const k of kinds) {
    const spot = MAKERS[k]();
    if (spot) return moveTo(spot);
  }
}

/** Lost his grip: startled flail, then flies off to a new spot. */
async function letGo() {
  const bot = pilot.bot;
  if (!bot) return;
  bot.svg.classList.add('startle', 'scared');
  bot.ant.v += 12;
  bot.flightLook = { x: 0, y: MAX_PUPIL };
  setTimeout(() => bot.svg.classList.remove('startle', 'scared'), 900);
  await wander();
}

// ---- scroll reactions -------------------------------------------------------------
const WIND_START = 1300;   // px/s: scroll this fast and he gets blown around
const WIND_END = 160;      // px/s: calm again
const RACE_HOLD = 500;     // ms of steady one-direction scrolling before he races ahead
const RACE_COOLDOWN = 8000;

let windy = false, calmSince = 0;
let dirSign = 0, dirSince = 0, lastRace = 0;
let endShown = false, endBusy = false;
let lastWave = 0, lastHeadingY = new Map<Element, number>();
let presenting = false;

/** Elements he worked on (fixed, polished...): scroll back to one and he shows it off. */
const worked = new Map<Element, { outSince: number; lastShown: number }>();
export function remember(el: Element) { worked.set(el, { outSince: 0, lastShown: performance.now() }); }

const cls = (...c: string[]) => pilot.bot?.svg.classList.add(...c);
const uncls = (...c: string[]) => pilot.bot?.svg.classList.remove(...c);
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Wind: holds on if standing on something, otherwise tumbles, then gets dizzy. */
function startWind() {
  windy = true;
  const bot = pilot.bot!;
  const holding = current && (current.kind === 'perch' || current.kind === 'ride');
  if (holding) {
    cls('brace');
    const base = current!.modifier;
    pilot.modifier = (now) => ({ ...(base?.(now) ?? {}), rot: Math.max(-18, Math.min(18, -scroll.v * 0.006)), pivotY: FEET });
    return;
  }
  // Blown free: pushed against the scroll, tumbling, arms flailing.
  cls('flail', 'scared');
  setPose('');
  let drift = 0, spin = 0, last = performance.now();
  pilot.modifier = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (windy) { drift = Math.max(-110, Math.min(110, drift + scroll.v * dt * 0.08)); spin += scroll.v * dt * 0.05; }
    else { drift *= 0.9; spin *= 0.9; }
    return { dy: drift, rot: spin % 360, pivotY: 0.55 };
  };
  bot.ant.v += 10;
}

async function endWind() {
  windy = false;
  const bot = pilot.bot!;
  if (bot.svg.classList.contains('brace')) {
    uncls('brace');
    if (current) setPose(current.pose, current.modifier ?? null);
    bot.ant.v += 6;
    return;
  }
  // Dizzy: eyes roll in circles, body wobbles, then a head shake and back to normal.
  uncls('flail', 'scared');
  const t0 = performance.now();
  const spinModifier = pilot.modifier;
  pilot.modifier = (now) => {
    const k = Math.max(0, 1 - (now - t0) / 1600);
    const settle = spinModifier?.(now) ?? {};
    return { dy: settle.dy, rot: (settle.rot ?? 0) + Math.sin((now - t0) / 90) * 7 * k, pivotY: 0.55 };
  };
  const eyes = setInterval(() => {
    const a = (performance.now() - t0) / 120;
    bot.flightLook = { x: Math.cos(a) * MAX_PUPIL, y: Math.sin(a) * MAX_PUPIL };
  }, 30);
  await sleep(1500);
  clearInterval(eyes);
  for (const d of [1, -1, 1, 0]) { bot.flightLook = { x: d * MAX_PUPIL, y: 0 }; bot.ant.v += d * 4; await sleep(110); }
  bot.flightLook = null;
  if (current) setPose(current.pose, current.modifier ?? null);
}

/** Bottom of the page: stands on the footer, leans, yawns, points back up. */
async function endOfPage() {
  const footer = document.querySelector<HTMLElement>(config.footer);
  if (!footer || endBusy) return;
  endBusy = true;
  const { w, h } = size();
  const r = footer.getBoundingClientRect();
  const left = Math.min(vw() - w - 12, Math.max(12, r.right - w - 40));
  const spot: Spot = {
    kind: 'ride', pose: 'ride', valid: () => true,
    target: () => { const c = footer.getBoundingClientRect(); return toOffset(left, c.top - h * FEET); },
  };
  await moveTo(spot);
  cls('lean');
  await sleep(700);
  cls('yawn');
  await sleep(1300);
  uncls('yawn');
  await sleep(300);
  if (pilot.bot) pilot.bot.flightLook = { x: 0, y: -MAX_PUPIL };
  cls('point-up');
  await sleep(1800);
  uncls('point-up', 'lean');
  if (pilot.bot) pilot.bot.flightLook = null;
  endBusy = false;
}

/** Sparkle on something he's proud of. */
export function twinkle(el: Element) {
  const r = el.getBoundingClientRect();
  for (let i = 0; i < 5; i++) {
    const s = document.createElement('div');
    const size = 10 + Math.random() * 8;
    Object.assign(s.style, {
      position: 'fixed', left: `${r.left + Math.random() * r.width - size / 2}px`, top: `${r.top + Math.random() * r.height - size / 2}px`,
      width: `${size}px`, height: `${size}px`, pointerEvents: 'none', zIndex: '51',
      background: '#ffcf5c', clipPath: 'polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%)',
    });
    config.fxLayer().appendChild(s);
    s.animate([{ transform: 'scale(0) rotate(0)', opacity: 1 }, { transform: 'scale(1.2) rotate(90deg)', opacity: 1, offset: 0.4 }, { transform: 'scale(0) rotate(180deg)', opacity: 0 }],
      { duration: 900, delay: i * 140, easing: 'ease-out' }).onfinish = () => s.remove();
  }
}

/** Scroll back to something he fixed: flies over, presents it with a flourish. */
async function present(el: Element) {
  presenting = true;
  const spot = onTop('perch', [el as HTMLElement], SEAT);
  if (spot) {
    await moveTo(spot);
    cls('present', 'happy');
    pilot.bot && (pilot.bot.ant.v += 6);
    twinkle(el);
    await sleep(1400);
    uncls('present', 'happy');
  }
  presenting = false;
}

/** Fast checks (100ms): wind, racing ahead, waving from the elevator, end of page, scroll-back. */
let cursorNearSince = 0;
function reactions() {
  const bot = pilot.bot;
  if (!bot || robotOff()) return;
  const now = performance.now();
  const v = scroll.v;

  // Don't sit under the visitor's cursor: if it lingers on him while he's just idling at
  // a spot (not peeking, not mid-anything), he politely moves somewhere else.
  const r = bot.svg.getBoundingClientRect();
  const over = pointer.x > r.left - 10 && pointer.x < r.right + 10 && pointer.y > r.top - 10 && pointer.y < r.bottom + 10;
  if (over && !pilot.busy && !moving && current && current.kind !== 'peek' && current.kind !== 'corner' && now - pointer.last < 1500) {
    if (!cursorNearSince) cursorNearSince = now;
    else if (now - cursorNearSince > 900) { cursorNearSince = 0; void wander(); return; }
  } else cursorNearSince = 0;

  // Wind comes first: a hard scroll interrupts whatever he's doing (except hanging,
  // which has its own swing physics, and the dock flight itself).
  const dockFlight = bot.svg.classList.contains('flying') && pilot.mode !== 'flight';
  if (!windy && !pilot.steady && Math.abs(v) > WIND_START && current?.kind !== 'hang' && !dockFlight && !endBusy) {
    if (pilot.busy) pilot.interrupt?.();
    haltFlight();
    startWind();
    return;
  }
  if (pilot.busy || endBusy || presenting) return;
  const free = !moving && !bot.svg.classList.contains('flying') && current?.kind !== 'hang';
  if (windy) {
    if (Math.abs(v) < WIND_END) { if (!calmSince) calmSince = now; else if (now - calmSince > 250) { calmSince = 0; void endWind(); } }
    else calmSince = 0;
    return;
  }

  // Racing ahead: steady scrolling in one direction -> perch on the next heading that way.
  const sign = Math.abs(v) > 300 ? Math.sign(v) : 0;
  if (sign !== dirSign) { dirSign = sign; dirSince = now; }
  // (Not from the elevator: riding the scroll in place is the whole point there.)
  if (free && sign && current?.kind !== 'elevator' && now - dirSince > RACE_HOLD && now - lastRace > RACE_COOLDOWN) {
    const band = sign > 0 ? [vh() * 0.55, vh() * 0.92] : [vh() * 0.12, vh() * 0.45];
    const heads = [...document.querySelectorAll<HTMLElement>(config.landmarks)]
      .filter((e) => { const t = e.getBoundingClientRect().top; return t > band[0] && t < band[1]; });
    const spot = heads.length ? onTop('perch', heads, SEAT) : null;
    if (spot) { lastRace = now; void moveTo(spot); return; }
  }

  // Floating still (elevator, hover, holding on mid-scroll): wave at headings as they pass.
  if ((current?.kind === 'elevator' || current?.kind === 'hover') && !moving) {
    const eyeY = bot.svg.getBoundingClientRect().top + size().h * 0.44;
    for (const hd of document.querySelectorAll(config.headings)) {
      const y = hd.getBoundingClientRect().top;
      const prev = lastHeadingY.get(hd);
      lastHeadingY.set(hd, y);
      if (prev !== undefined && (prev - eyeY) * (y - eyeY) < 0 && now - lastWave > 1500) {
        lastWave = now;
        const r = hd.getBoundingClientRect();
        bot.flightLook = { x: (r.left + r.width / 2 > bot.svg.getBoundingClientRect().left ? 1 : -1) * MAX_PUPIL, y: 0 };
        cls('waving');
        setTimeout(() => { uncls('waving'); if (pilot.bot) pilot.bot.flightLook = null; }, 900);
      }
    }
  }

  // End of page.
  const atBottom = scrollY + vh() >= document.documentElement.scrollHeight - 4;
  if (atBottom && !endShown && free && Math.abs(v) < 50) { endShown = true; void endOfPage(); return; }
  if (!atBottom) endShown = false;

  // Scroll-back to something he worked on.
  for (const [el, st] of worked) {
    const r = el.getBoundingClientRect();
    const visible = r.bottom > 80 && r.top < vh() - 80;
    if (!visible) { if (!st.outSince) st.outSince = now; continue; }
    if (st.outSince && now - st.outSince > 3000 && now - st.lastShown > 20000 && free && Math.abs(v) < 80) {
      st.outSince = 0; st.lastShown = now;
      void present(el);
      return;
    }
    st.outSince = 0;
  }
}

// ---- brain loop -----------------------------------------------------------------
function think() {
  if (!pilot.bot || robotOff() || pilot.busy || moving || windy || endBusy || presenting || pilot.bot.svg.classList.contains('flying')) return;
  const now = performance.now();
  if (current && !current.valid()) {
    // Riding a card that's leaving: hop onto the next card coming into view.
    if (current.kind === 'ride') {
      const next = ride();
      if (next) { void moveTo(next); return; }
    }
    // Mid-scroll: don't chase a new spot, just hover where he is so the scroll reactions
    // (wind, racing, waving) can happen. He finds a new spot once the page settles.
    if (Math.abs(scroll.v) > 40) { holdHere(); return; }
    void wander();
  } else if ((!current || now - since > dwell) && Math.abs(scroll.v) < 40) {
    void wander(); // only relocate once the page is still
  }
}

/** True while the brain is mid-reaction (wind, presenting, end of page, moving): skits wait. */
export const brainBusy = () => windy || endBusy || presenting || moving;

/** Float in place at his current screen position (viewport-anchored). */
function holdHere() {
  const r = pilot.bot!.svg.getBoundingClientRect();
  const { w, h } = size();
  const left = Math.min(vw() - w, Math.max(0, r.left)), top = Math.min(vh() - h, Math.max(0, r.top));
  current = { kind: 'hover', pose: 'hover', valid: () => true, target: () => toOffset(left, top),
    modifier: (now) => ({ dy: Math.sin(now / 650) * 4 }) };
  pilot.target = current.target;
  setPose('hover', current.modifier);
  since = performance.now();
  dwell = 2500; // short: once the page is still he picks a real spot
}

/** Jump straight to a kind of spot (dev panel). */
export async function goTo(kind: Kind) { const s = MAKERS[kind](); if (s) await moveTo(s); }

if (!reduced) {
  let loop = 0;
  onDock.push((svg, docked, animated) => {
    const bot: Bot | undefined = bots.find((b) => b.svg === svg);
    if (!bot || !svg.hasAttribute('data-dock')) return;
    clearInterval(loop);
    current = docked ? corner() : null; // lands in the corner first
    if (!docked) {
      // Flying home mid-gust: the loop stops here, so end the wind now or he keeps bracing.
      windy = false;
      svg.classList.remove('brace', 'flail', 'scared');
      stopPilot();
      return;
    }
    startPilot(bot);
    // Let the dock flight land before wandering off.
    since = performance.now() - (animated ? DWELL[0] - 2500 : DWELL[0] - 4000);
    dwell = DWELL[0];
    loop = window.setInterval(() => { think(); reactions(); }, 100);
  });
  setSpotPicker(() => wander());
}
