// Site layer for Pip's skits. The runtime and the generic skits live in @dfy/pip-core/skits
// (re-exported here, so the other site modules keep importing from './mascot-skits');
// this file adds the skits that need the site's cards (fix a loose card, trip on a card
// edge), decorations that stay inside a card (onCard), forcePlay with the site's dock and
// sections, and the DEV panel.
import { bots, reduced, MAX_PUPIL, type Bot } from '@dfy/pip-core/mascot';
import { pilot, flyTo, toOffset, goToSpot } from '@dfy/pip-core/pilot';
import { goTo, remember } from '@dfy/pip-core/brain';
import {
  skits, run, step, Aborted, onCleanup, overlay, sparks, dust, lookAt, setMood, fromBack, toBack, pt,
  currentToken, abortSkit, skitState, setStartleTarget, startSkits, throwOff, SCREW,
  forcePlay as forcePlayCore, type SkitName,
} from '@dfy/pip-core/skits';
import { CARDS } from './pip-site';
export * from '@dfy/pip-core/skits';

const HAMMER_MS = 340;                  // one hammer cycle; must match @keyframes hammer
const HAMMER_HIT = 0.72;                // point in the cycle where the wrench connects
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// ---- skit: fix a loose card -----------------------------------------------
// Bordered cards only: a tilt is obvious on a box, invisible on loose text.
const FIXABLE = CARDS;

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
  if (t !== currentToken()) throw new Aborted();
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
  if (t !== currentToken()) throw new Aborted();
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
  if (t !== currentToken()) throw new Aborted();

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
  if (t !== currentToken()) throw new Aborted();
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

Object.assign(skits, {
  fix: { fn: fix, dock: true, big: true },
  trip: { fn: trip, dock: true, big: false },
});

/** Dock him (scroll the hero away) and wait for the dock flight to land. */
async function ensureDocked() {
  const svg = bots.find((b) => b.svg.hasAttribute('data-dock'))!.svg;
  if (svg.classList.contains('docked') && pilot.bot) return;
  scrollTo({ top: svg.parentElement!.getBoundingClientRect().bottom + scrollY + 40, behavior: 'instant' });
  for (let i = 0; i < 40 && !(svg.classList.contains('docked') && pilot.bot && !svg.classList.contains('flying')); i++) await sleep(100);
}

/**
 * Start a skit NOW (dev panel, pocket tricks, events): docks him first and, when the skit
 * finds nothing to act on in view, tries the page's other sections in turn.
 */
export function forcePlay(name: SkitName): Promise<boolean> {
  const sections = [...document.querySelectorAll<HTMLElement>('main > section')].filter((sec) => !sec.querySelector('.mascot-slot'));
  let next = 0;
  return forcePlayCore(name, {
    prepare: ensureDocked,
    elsewhere: async () => {
      if (next >= sections.length) return false;
      sections[next++].scrollIntoView({ block: 'start', behavior: 'instant' });
      scrollBy({ top: -80, behavior: 'instant' });
      await sleep(1000);
      return true;
    },
  });
}

if (!reduced && bots.some((b) => b.svg.hasAttribute('data-dock'))) {
  startSkits();
  document.addEventListener('dfy:robot-toggle', () => { if (skitState().running) abortSkit(); });
  if (import.meta.env.DEV) devPanel();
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
  (window as unknown as { mascotState: () => object }).mascotState = () => ({ ...skitState(), pose: pilot.bot?.svg.getAttribute('class'), pos: { ...pilot.pos } });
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
  devButton('Startle', () => { setStartleTarget(document.querySelector('a.btn')); return forcePlay('startled'); });
  for (const k of ['perch', 'ride', 'hover', 'peek', 'hang', 'corner'] as const) {
    devButton(`→ ${k}`, async () => {
      await ensureDocked();
      if (skitState().running) abortSkit();
      const before = pilot.bot?.svg.getAttribute('class');
      await goTo(k);
      return k === 'corner' || pilot.bot?.svg.classList.contains(k === 'hover' ? 'hover' : k) || before !== pilot.bot?.svg.getAttribute('class');
    }, 'spot');
  }
  devButton('Dock', async () => { await ensureDocked(); return svg.classList.contains('docked'); }, 'spot');
  devButton('Undock', async () => { scrollTo({ top: 0, behavior: 'instant' }); await sleep(1600); return !svg.classList.contains('docked') || slot.classList.contains('away'); }, 'spot');
  devButton('Hop', () => { if (svg.classList.contains('docked')) return false; svg.dispatchEvent(new MouseEvent('click')); return true; }, 'spot');
}
