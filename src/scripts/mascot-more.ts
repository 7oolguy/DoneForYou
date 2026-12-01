// The rest of the backlog: small stories and reactions that make Pip feel alive.
//   selfFix    - a bolt pops off him, his arm droops, he screws it back on
//   battery    - long visit: dims, plugs a cable into a card, charges, perks up
//   petSpark   - a little spark zips around; he chases it; it lands on his antenna
//   theme      - OS switches to light: sunglasses ("too bright!"); to dark: takes them off
//   tag        - hold the cursor still near him: he sneaks up and tags it, then zooms off
//   tickle     - rapid clicks: giggles; too many: grumpy, flies off
//   secret     - Konami code or typing "pip": backflip + fireworks
//   rocket     - (rare) rides a rocket across the top, smoke spells FREE TOOLS
//   construction - (rare) cones + caution tape around a card, hard hat, works until clean
//   bumper     - keep scrolling past the end: he pushes back
//   linkSign   - hover an external link: he holds up a sign with where it goes
//   loading    - juggles while a download runs
//   donate     - click "Donations coming soon": happy jig + a smoke heart
import { bots, reduced, pointer, MAX_PUPIL, isMobile, robotOff, type Bot } from './mascot';
import { pilot, flyTo, toOffset, goToSpot, origin, setPose } from './mascot-pilot';
import { isClear, twinkle, CARDS } from './mascot-brain';
import {
  skits, run, step, Aborted, currentToken, onCleanup, overlay, sparks, dust, lookAt,
  setMood, fromBack, toBack, armTo, MOODS, forcePlay, devButton, pt, onCard,
} from './mascot-skits';

MOODS.push('low-battery', 'giggle', 'backflip', 'front-l');

const live = (t: number) => { if (t !== currentToken()) throw new Aborted(); };
const size = () => { const o = origin(); return { w: o.width, h: o.height }; };
const vw = () => document.documentElement.clientWidth;
const vh = () => document.documentElement.clientHeight;
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const mascot = () => bots.find((b) => b.svg.hasAttribute('data-dock'));
const onView = (el: Element, pad = 60) => { const r = el.getBoundingClientRect(); return r.top > pad && r.bottom < vh() - pad && r.width > 0; };

function say(anchor: Element, text: string, ms = 1600) {
  const r = anchor.getBoundingClientRect();
  const b = overlay(0, 0, 10, 10);
  b.textContent = text;
  Object.assign(b.style, { width: 'auto', height: 'auto', whiteSpace: 'nowrap', padding: '6px 10px', borderRadius: '12px', background: '#fffaf2', color: '#1c1b19', border: '2px solid #e2572b', font: '700 13px/1.1 system-ui, sans-serif', zIndex: '52' });
  const bw = b.offsetWidth || text.length * 7 + 20;
  b.style.left = `${Math.min(vw() - bw - 6, Math.max(6, r.left + r.width / 2 - bw / 2))}px`;
  b.style.top = `${Math.max(6, r.top - 36)}px`;
  b.animate([{ transform: 'translateY(6px) scale(0.7)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.12 }, { transform: 'none', opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }).onfinish = () => b.remove();
}

/** Soft smoke puff at a point (for trails, hearts, skywriting). */
function puff(x: number, y: number, size = 14, ms = 1400, color = 'rgba(240,236,228,0.9)') {
  const p = overlay(x - size / 2, y - size / 2, size, size);
  Object.assign(p.style, { borderRadius: '50%', filter: 'blur(1.5px)', background: `radial-gradient(circle, ${color}, rgba(240,236,228,0) 70%)`, zIndex: '49' });
  p.animate([{ transform: 'scale(0.4)', opacity: 1 }, { transform: 'scale(1.3)', opacity: 0.9, offset: 0.2 }, { transform: 'scale(1.8) translateY(-6px)', opacity: 0 }], { duration: ms, easing: 'ease-out' }).onfinish = () => p.remove();
}

const SCREW = '<svg viewBox="0 0 20 20" width="100%" height="100%"><circle cx="10" cy="10" r="8" fill="#c9c4ba" stroke="#6b6860" stroke-width="2"/><path d="M5.5 10 H14.5 M10 5.5 V14.5" stroke="#6b6860" stroke-width="2" stroke-linecap="round"/></svg>';

// ---- fixes himself --------------------------------------------------------------------
async function selfFix(bot: Bot, t: number) {
  // A bolt pops out of his shoulder; the arm droops.
  const sh = pt(bot, 300, 205);
  const b = overlay(sh.x - 5, sh.y - 5, 10, 10, SCREW);
  b.animate([{ transform: 'translate(0,0)', easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)' }, { transform: 'translate(18px,-26px) rotate(200deg)', offset: 0.35, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' }, { transform: 'translate(30px, 40px) rotate(500deg)' }], { duration: 800, fill: 'forwards' });
  setMood(bot, 'front');
  await armTo(bot, t, 38, 250, 0);              // droops (front arm swings limp)
  setMood(bot, 'front', 'startle', 'scared');
  bot.ant.v += 8;
  lookAt(bot, sh.x + 30, sh.y + 40);
  await step(t, 900);
  // Picks it up, screws it back with the other hand... well, the same hand. Somehow.
  b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' });
  setMood(bot, 'front', 'embarrassed');
  bot.flightLook = { x: MAX_PUPIL, y: -MAX_PUPIL * 0.3 };
  await armTo(bot, t, 0, 350, 1.2);
  setMood(bot);
  await fromBack(bot, t, 'hold-driver');
  setMood(bot, 'hold-driver', 'screwing');
  await step(t, 600);
  sparks(sh.x, sh.y, -Math.PI / 2);
  setMood(bot, 'hold-driver');
  await toBack(bot, t, 'hold-driver');
  setMood(bot, 'happy'); bot.ant.v += 4;
  await step(t, 600);
  setMood(bot);
  lookAt(bot, null);
}

// ---- battery low -------------------------------------------------------------------
const SESSION_START = performance.now();
let charged = false, forceBattery = false;
async function battery(bot: Bot, t: number) {
  // Only after a long visit (6+ min), once per visit.
  if (charged || (!forceBattery && performance.now() - SESSION_START < 6 * 60_000)) return;
  forceBattery = false;
  charged = true;
  const { w, h } = size();
  setMood(bot, 'low-battery');
  say(bot.svg, 'Battery low...', 1600);
  await step(t, 2200);
  // Drifts down onto a card and plugs in.
  const card = [...document.querySelectorAll<HTMLElement>(CARDS + ', .grid .card')].find((c) => onView(c, 120) && isClear(c.getBoundingClientRect().left + 20, c.getBoundingClientRect().top - h * 0.95, [0.1, 0.4, 0.7]));
  if (card) { await flyTo(() => { const r = card.getBoundingClientRect(); return toOffset(r.left + 20, r.top - h * 0.95); }, 1600); live(t); }
  const r = bot.svg.getBoundingClientRect();
  const cable = overlay(r.left + r.width * 0.15, r.top + r.height * 0.7, r.width * 0.4, 40,
    '<svg viewBox="0 0 40 40" width="100%" height="100%" fill="none"><path d="M36 2 Q36 30 4 34" stroke="#3a3835" stroke-width="3" stroke-linecap="round"/><rect x="0" y="30" width="8" height="8" rx="2" fill="#6b6860"/></svg>');
  const batt = overlay(r.left + r.width * 0.3, r.top - 26, 38, 18,
    '<svg viewBox="0 0 38 18" width="100%" height="100%"><rect x="1" y="1" width="32" height="16" rx="3" fill="none" stroke="#efede8" stroke-width="2"/><rect x="34" y="5" width="3" height="8" rx="1" fill="#efede8"/><rect class="lvl" x="3" y="3" width="2" height="12" rx="1.5" fill="#6cc070"/></svg>');
  const lvl = batt.querySelector('.lvl')!;
  for (let i = 1; i <= 10; i++) { lvl.setAttribute('width', String(2.8 * i)); await step(t, 260); }
  cable.remove(); batt.remove();
  setMood(bot, 'startle', 'happy');
  bot.ant.v += 12;
  say(bot.svg, 'Fully charged!', 1400);
  await step(t, 900);
  setMood(bot);
  await goToSpot(); live(t);
}

// ---- pet spark -----------------------------------------------------------------------
async function petSpark(bot: Bot, t: number) {
  const r0 = bot.svg.getBoundingClientRect();
  const sp = overlay(r0.left - 20, r0.top, 12, 12);
  Object.assign(sp.style, { borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, #ffcf5c 40%, rgba(255,207,92,0) 70%)', filter: 'drop-shadow(0 0 6px #ffcf5c)' });
  let sx = r0.left - 20, sy = r0.top;
  // It zips around him a few times; he watches, then chases it.
  for (let i = 0; i < 6; i++) {
    const r = bot.svg.getBoundingClientRect();
    const nx = Math.min(vw() - 20, Math.max(8, r.left + r.width / 2 + (Math.random() - 0.5) * 220));
    const ny = Math.min(vh() - 20, Math.max(8, r.top + r.height / 2 + (Math.random() - 0.5) * 160));
    await sp.animate([{ transform: `translate(${0}px, ${0}px)` }, { transform: `translate(${nx - sx}px, ${ny - sy}px)` }], { duration: 420, easing: 'cubic-bezier(0.3, 0, 0.3, 1)', fill: 'forwards' }).finished.catch(() => {});
    live(t);
    sp.getAnimations().forEach((a) => a.cancel());
    sp.style.left = `${nx}px`; sp.style.top = `${ny}px`; sx = nx; sy = ny;
    lookAt(bot, nx, ny);
    if (i === 3) { const { w, h } = size(); await flyTo(toOffset(nx - w / 2, ny - h * 0.3), 600); live(t); }
    if (i % 2) bot.ant.v += 4;
  }
  // Lands on his antenna, glows, fades.
  const tip = pt(bot, 230, 72);
  await sp.animate([{ transform: 'none' }, { transform: `translate(${tip.x - sx - 6}px, ${tip.y - sy - 6}px)` }], { duration: 500, easing: 'cubic-bezier(0.3, 0, 0.3, 1)', fill: 'forwards' }).finished.catch(() => {});
  setMood(bot, 'happy');
  bot.flightLook = { x: 0, y: -MAX_PUPIL };
  twinkle(sp);
  await step(t, 700);
  sp.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }).onfinish = () => sp.remove();
  await step(t, 500);
  setMood(bot);
  lookAt(bot, null);
}

// ---- theme switch -----------------------------------------------------------------------
async function themeLight(bot: Bot, t: number) {
  setMood(bot, 'startle');
  bot.flightLook = { x: 0, y: -MAX_PUPIL };
  say(bot.svg, 'Whoa, bright!', 1300);
  await step(t, 700);
  setMood(bot, 'front');
  await armTo(bot, t, -150, 350, 1.2);
  ['glasses', 'shades', 'cap', 'beanie', 'party'].forEach((a) => bot.svg.classList.remove(`acc-${a}`));
  bot.svg.classList.add('acc-shades');
  await armTo(bot, t, 0, 350, 0.8);
  setMood(bot, 'happy');
  await step(t, 800);
  setMood(bot);
  lookAt(bot, null);
}
async function themeDark(bot: Bot, t: number) {
  if (!bot.svg.classList.contains('acc-shades')) return;
  setMood(bot, 'front');
  await armTo(bot, t, -150, 350, 1.2);
  bot.svg.classList.remove('acc-shades');
  await armTo(bot, t, 0, 350, 0.8);
  say(bot.svg, 'Ahh, better.', 1200);
  await step(t, 900);
  setMood(bot);
}

// ---- cursor tag ---------------------------------------------------------------------
async function tag(bot: Bot, t: number) {
  const { w, h } = size();
  const target = { x: pointer.x, y: pointer.y };
  // Sneaks (slow, crouched), then a quick tap with the front arm.
  setMood(bot, 'front');
  bot.flightLook = { x: 0, y: 0 };
  lookAt(bot, target.x, target.y);
  await flyTo(toOffset(target.x - w * 0.95, target.y - h * 0.5), 1400); live(t);
  await armTo(bot, t, -80, 160, 1.6);
  sparks(target.x, target.y, -Math.PI / 2);
  say(bot.svg, 'Tag! You’re it!', 1300);
  await armTo(bot, t, 0, 200, 0.6);
  setMood(bot, 'happy');
  await step(t, 400);
  setMood(bot);
  await goToSpot(); live(t);
}

// ---- tickle --------------------------------------------------------------------------
async function tickle(bot: Bot, t: number) {
  setMood(bot, 'giggle');
  bot.ant.v += 10;
  say(bot.svg, pickOne(['Hehehe!', 'Haha, stop!', 'That tickles!']), 1100);
  await step(t, 1100);
  setMood(bot);
}
async function grumpy(bot: Bot, t: number) {
  setMood(bot, 'angry');
  bot.flightLook = { x: 0, y: 0 };
  say(bot.svg, 'Okay, ENOUGH.', 1300);
  await step(t, 1100);
  setMood(bot);
  if (pilot.bot) { await goToSpot(); live(t); }
}

// ---- secret trick: backflip + fireworks -------------------------------------------------
function fireworks(x: number, y: number) {
  const colors = ['#e2572b', '#ffcf5c', '#8fd0f5', '#6cc070', '#f39b8a'];
  for (let k = 0; k < 3; k++) {
    setTimeout(() => {
      const cx = x + (Math.random() - 0.5) * 200, cy = y - 60 - Math.random() * 80;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2, d = 40 + Math.random() * 30;
        const p = overlay(cx - 3, cy - 3, 6, 6);
        Object.assign(p.style, { borderRadius: '50%', background: colors[(i + k) % colors.length], zIndex: '60' });
        p.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d + 20}px) scale(0.3)`, opacity: 0 }], { duration: 900, easing: 'cubic-bezier(0.1, 0.7, 0.3, 1)' }).onfinish = () => p.remove();
      }
    }, k * 280);
  }
}
async function secret(bot: Bot, t: number) {
  setMood(bot, 'backflip');
  bot.ant.v += 12;
  await step(t, 900);
  const r = bot.svg.getBoundingClientRect();
  fireworks(r.left + r.width / 2, r.top);
  setMood(bot, 'happy');
  say(bot.svg, 'You found the secret!', 1700);
  await step(t, 1400);
  setMood(bot);
}

// ---- rocket ride (rare) -------------------------------------------------------------------
const lightTheme = () => matchMedia('(prefers-color-scheme: light)').matches;
async function rocket(bot: Bot, t: number) {
  const { w, h } = size();
  const y = 64;                              // his flight line (top of the screen)
  await flyTo(toOffset(-w - 60, y), 900); live(t);
  // Rocket under him; flame flickers at the tail.
  const rk = overlay(-200, y + h * 0.78, 80, 34,
    `<svg viewBox="-14 -4 84 38" width="100%" height="100%">
      <path class="flame" d="M0 11 L-12 15 L0 19 Z" fill="#ffcf5c"/>
      <path d="M6 15 Q6 4 30 4 L56 4 Q68 15 56 26 L30 26 Q6 26 6 15 Z" fill="#fffaf2" stroke="#e2572b" stroke-width="3"/>
      <circle cx="46" cy="15" r="5" fill="#8fd0f5" stroke="#3a8fc7" stroke-width="2"/>
      <path d="M14 4 L4 -2 L18 4 Z M14 26 L4 32 L18 26 Z" fill="#e2572b"/></svg>`);
  Object.assign(rk.style, { zIndex: '51' });
  rk.querySelector('.flame')!.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(1.8)' }], { duration: 90, iterations: Infinity, direction: 'alternate' });
  setPose('perch');                         // sits on it, legs dangling
  setMood(bot, 'happy');
  bot.flightLook = { x: MAX_PUPIL, y: 0 };

  // Smoke writing goes on its own line under the trail, so he never covers it, and in a
  // colour that shows on both themes.
  const ink = lightTheme() ? 'rgba(60,56,50,0.75)' : 'rgba(240,236,228,0.92)';
  const glow = lightTheme() ? '0 0 10px rgba(255,255,255,0.9)' : '0 0 10px rgba(255,255,255,0.5)';
  const puffColor = lightTheme() ? 'rgba(161,157,148,0.8)' : 'rgba(240,236,228,0.9)';
  const textY = y + h * 0.78 + 46;
  const DUR = Math.max(5500, vw() * 6);
  const t0 = performance.now();
  const text = 'FREE TOOLS';
  const tx0 = vw() * 0.12, tx1 = vw() * 0.88;
  let shown = 0;
  while (performance.now() - t0 < DUR) {
    const p = (performance.now() - t0) / DUR;
    const x = -w - 60 + (vw() + 2 * w + 120) * p;
    const bob = Math.sin(p * 22) * 4;
    pilot.target = () => toOffset(x, y + bob);
    rk.style.left = `${x + w * 0.5 - 40}px`;
    rk.style.top = `${y + bob + h * 0.78}px`;
    const tail = x + w * 0.5 - 40;           // rocket's tail = where smoke comes out
    // Each letter puffs into place once the tail passes its spot.
    while (shown < text.length) {
      const lx = tx0 + ((tx1 - tx0) * (shown + 0.5)) / text.length;
      if (tail < lx) break;
      if (text[shown] !== ' ') {
        const letter = overlay(lx - 16, textY, 32, 38);
        letter.textContent = text[shown];
        Object.assign(letter.style, { font: '900 32px/1 system-ui, sans-serif', color: ink, textAlign: 'center', filter: 'blur(0.5px)', textShadow: glow, zIndex: '48' });
        letter.animate([{ opacity: 0, transform: 'scale(0.5)' }, { opacity: 1, transform: 'scale(1.05)', offset: 0.08 }, { opacity: 1, transform: 'scale(1)', offset: 0.7 }, { opacity: 0, transform: 'scale(1.3) translateY(-10px)', filter: 'blur(5px)' }],
          { duration: 5000 }).onfinish = () => letter.remove();
        for (let k = 0; k < 3; k++) puff(lx + (Math.random() - 0.5) * 24, textY + 18 + (Math.random() - 0.5) * 20, 16, 1600, puffColor);
      }
      shown++;
    }
    if (Math.random() < 0.6) puff(tail - 6, y + bob + h * 0.78 + 17, 12, 1000, puffColor);
    await step(t, 33);
  }
  rk.remove();
  setPose('');
  setMood(bot);
  await goToSpot(); live(t);
}

// ---- construction day (rare) -----------------------------------------------------------
const CONE = '<svg viewBox="0 0 24 30" width="100%" height="100%"><path d="M12 2 L20 26 H4 Z" fill="#ff8a3d" stroke="#c45a1c" stroke-width="2" stroke-linejoin="round"/><path d="M8 14 H16 M6 20 H18" stroke="#fffaf2" stroke-width="3"/><rect x="2" y="25" width="20" height="4" rx="1" fill="#3a3835"/></svg>';
async function construction(bot: Bot, t: number) {
  const card = [...document.querySelectorAll<HTMLElement>(CARDS + ', .grid .card')].find((c) => onView(c, 110) && c.getBoundingClientRect().width > 220);
  if (!card) return;
  const { w, h } = size();
  bot.svg.classList.add('acc-hardhat');
  onCleanup(() => bot.svg.classList.remove('acc-hardhat'));
  setMood(bot, 'happy');
  say(bot.svg, 'Construction time!', 1300);
  await step(t, 900);
  // Cones at the card's bottom corners, caution tape across it (inside the card).
  const cones = [onCard(card, { width: '24px', height: '30px', left: '-6px', bottom: '-6px', zIndex: '6' }, CONE), onCard(card, { width: '24px', height: '30px', right: '-6px', bottom: '-6px', zIndex: '6' }, CONE)];
  const tapeEl = onCard(card, { left: '-8px', right: '-8px', top: '50%', height: '16px', zIndex: '6',
    background: 'repeating-linear-gradient(-45deg, #ffcf5c 0 12px, #1c1b19 12px 24px)', transform: 'rotate(-4deg)', boxShadow: '0 2px 4px rgba(0,0,0,0.3)' });
  [...cones, tapeEl].forEach((el, i) => el.animate([{ transform: `${i === 2 ? 'rotate(-4deg) ' : ''}scale(0.2)`, opacity: 0 }, { transform: `${i === 2 ? 'rotate(-4deg) ' : ''}scale(1)`, opacity: 1 }], { duration: 300, delay: i * 200, easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)', fill: 'backwards' }));
  onCleanup(() => { cones.forEach((c) => c.remove()); tapeEl.remove(); });
  await fromBack(bot, t, 'holding');
  // Works along the card: three stops, a few hammer hits each.
  for (const fx of [0.15, 0.5, 0.85]) {
    await flyTo(() => { const r = card.getBoundingClientRect(); return toOffset(r.left + r.width * fx - w * 0.6, r.top - h * 0.8); }, 600); live(t);
    setMood(bot, 'holding', 'fixing');
    for (let i = 0; i < 3; i++) {
      await step(t, 245);
      const r = card.getBoundingClientRect();
      sparks(r.left + r.width * fx, r.top + 6, -Math.PI / 2);
      bot.ant.v += 2;
      await step(t, 95);
    }
    dust(card.getBoundingClientRect().left + card.getBoundingClientRect().width * fx, card.getBoundingClientRect().top + 10);
    setMood(bot, 'holding');
  }
  // Done: tape off, cones away, hat off.
  tapeEl.animate([{ opacity: 1 }, { opacity: 0, transform: 'rotate(-4deg) scaleX(0)' }], { duration: 400, fill: 'forwards' });
  cones.forEach((c) => c.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(10px)' }], { duration: 300, fill: 'forwards' }));
  twinkle(card);
  await toBack(bot, t, 'holding');
  say(bot.svg, 'All done!', 1100);
  setMood(bot, 'happy');
  await step(t, 900);
  bot.svg.classList.remove('acc-hardhat');
  setMood(bot);
  await goToSpot(); live(t);
}

// ---- overscroll bumper -------------------------------------------------------------------
async function bumper(bot: Bot, t: number) {
  const { w, h } = size();
  await flyTo(toOffset(vw() / 2 - w / 2, vh() - h - 6), 600); live(t);
  setMood(bot, 'front', 'front-l');
  bot.flightLook = { x: 0, y: MAX_PUPIL };
  await armTo(bot, t, 40, 200, 0);
  document.documentElement.animate([{ transform: 'none' }, { transform: 'translateY(-10px)' }, { transform: 'none' }], { duration: 400, easing: 'cubic-bezier(0.3, 1.6, 0.5, 1)' });
  bot.ant.v += 8;
  say(bot.svg, pickOne(['That’s the end!', 'Nothing down here!', 'Bottom of the page!']), 1500);
  await step(t, 1100);
  await armTo(bot, t, 0, 250, 0.8);
  setMood(bot);
  await goToSpot(); live(t);
}

// ---- external link sign ---------------------------------------------------------------
let signText = '';
async function linkSign(bot: Bot, t: number) {
  if (!signText) return;
  setMood(bot, 'front');
  await armTo(bot, t, -150, 350, 1.2);
  const hand = bot.svg.querySelector('.front-arm rect')!.getBoundingClientRect();
  const sign = overlay(hand.left - 30, hand.top - 34, 10, 10);
  sign.textContent = `${signText} ↗`;
  Object.assign(sign.style, { width: 'auto', height: 'auto', padding: '6px 10px', borderRadius: '6px', background: '#fffaf2', color: '#1c1b19', border: '2px solid #e2572b', font: '700 12px/1 ui-monospace, Menlo, monospace', whiteSpace: 'nowrap' });
  sign.animate([{ transform: 'translateY(12px) scale(0.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 250, easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)' });
  await step(t, 1800);
  sign.remove();
  await armTo(bot, t, 0, 300, 0.8);
  setMood(bot);
}

// ---- loading buddy: juggles while a download runs ---------------------------------------
async function loading(bot: Bot, t: number) {
  await fromBack(bot, t, 'holding');
  for (let i = 0; i < 3; i++) {
    setMood(bot, 'holding', 'windup'); await step(t, 150);
    setMood(bot, 'holding', 'tossing');
    const tool = bot.svg.querySelector('.tool')!;
    await (tool as SVGGElement).animate([{ transform: 'none' }, { transform: 'translateY(-60px) rotate(180deg)', offset: 0.5, easing: 'ease-in' }, { transform: 'rotate(360deg)' }], { duration: 650, easing: 'ease-out' }).finished.catch(() => {});
    live(t);
    setMood(bot, 'holding');
    await step(t, 120);
  }
  await toBack(bot, t, 'holding');
}

// ---- donation thank-you: jig + smoke heart -----------------------------------------------
async function donate(bot: Bot, t: number) {
  setMood(bot, 'dancing');
  bot.flightLook = { x: 0, y: 0 };
  await step(t, 1200);
  setMood(bot, 'happy');
  // Draws a heart in the air with smoke, above him.
  const r = bot.svg.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top - 50, s = Math.max(1.4, r.width / 60);
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(a), 3), y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
    puff(cx + x * s, cy + y * s, 12, 2400, 'rgba(255,160,170,0.9)');
    await step(t, 30);
  }
  say(bot.svg, 'Thank you!!', 1600);
  await step(t, 1400);
  setMood(bot);
}

Object.assign(skits, {
  selfFix: { fn: selfFix, dock: false, big: false },
  battery: { fn: battery, dock: true, big: false },
  petSpark: { fn: petSpark, dock: true, big: false },
  rocket: { fn: rocket, dock: true, big: true },
  construction: { fn: construction, dock: true, big: true },
  themeLight: { fn: themeLight, dock: false, big: false, auto: false },
  themeDark: { fn: themeDark, dock: false, big: false, auto: false },
  tag: { fn: tag, dock: true, big: false, auto: false },
  tickle: { fn: tickle, dock: false, big: false, auto: false, anyPose: true },
  grumpy: { fn: grumpy, dock: false, big: false, auto: false, anyPose: true },
  secret: { fn: secret, dock: false, big: false, auto: false, anyPose: true },
  bumper: { fn: bumper, dock: true, big: false, auto: false, anyPose: true },
  linkSign: { fn: linkSign, dock: false, big: false, auto: false },
  loading: { fn: loading, dock: false, big: false, auto: false, anyPose: true },
  donate: { fn: donate, dock: false, big: false, auto: false, anyPose: true },
});

// ---- triggers -------------------------------------------------------------------------
let forceRare = false; // dev: skip the rarity roll once
const bot0 = mascot();
if (!reduced && bot0) {
  // Rare ones: rocket and construction get skipped most of the time (keeps them special).
  const rareGate = (name: string, chance: number) => {
    const meta = skits[name];
    const orig = meta.fn;
    meta.fn = async (b, t) => { if (forceRare || Math.random() < chance) { forceRare = false; await orig(b, t); } };
  };
  rareGate('rocket', 0.25);
  rareGate('construction', 0.35);
  if (isMobile()) { skits.rocket.auto = false; skits.construction.auto = false; }

  // Theme switch (OS light/dark).
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', (e) => void forcePlay(e.matches ? 'themeLight' : 'themeDark'));

  // Cursor tag: cursor parked still near him for 1.6s.
  let stillSince = 0, lastTag = 0, lastXY = { x: 0, y: 0 };
  setInterval(() => {
    if (robotOff() || !pilot.bot || pilot.busy) { stillSince = 0; return; }
    const r = bot0.svg.getBoundingClientRect();
    const d = Math.hypot(pointer.x - (r.left + r.width / 2), pointer.y - (r.top + r.height / 2));
    const moved = Math.hypot(pointer.x - lastXY.x, pointer.y - lastXY.y) > 3;
    lastXY = { x: pointer.x, y: pointer.y };
    if (d < 260 && d > r.width && !moved) { if (!stillSince) stillSince = performance.now(); }
    else stillSince = 0;
    if (stillSince && performance.now() - stillSince > 1600 && performance.now() - lastTag > 60_000 && Math.random() < 0.6) {
      lastTag = performance.now(); stillSince = 0; void run('tag');
    }
  }, 200);

  // Tickle: rapid clicks on him.
  document.addEventListener('dfy:pip-click', (e) => {
    const n = (e as CustomEvent).detail.count as number;
    if (n === 4) void forcePlay('tickle');
    if (n === 9) void forcePlay('grumpy');
  });

  // Secret: Konami code, or type "pip" (outside form fields).
  const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let keys: string[] = [];
  addEventListener('keydown', (e) => {
    if ((e.target as Element).closest?.('input, textarea, select, [contenteditable]')) return;
    keys = [...keys, e.key].slice(-10);
    const typed = keys.join('').toLowerCase();
    if (keys.join(',') === KONAMI.join(',') || typed.endsWith('pip')) { keys = []; void forcePlay('secret'); }
  });

  // Bumper: keep wheeling down at the very bottom.
  let pushes = 0, lastBump = 0;
  addEventListener('wheel', (e) => {
    const atBottom = scrollY + vh() >= document.documentElement.scrollHeight - 2;
    if (!atBottom || e.deltaY <= 0) { pushes = 0; return; }
    if (++pushes > 6 && performance.now() - lastBump > 20_000 && pilot.bot) { pushes = 0; lastBump = performance.now(); void forcePlay('bumper'); }
  }, { passive: true });

  // External link sign.
  document.addEventListener('pointerover', (e) => {
    const a = (e.target as Element).closest?.('a[href^="http"]') as HTMLAnchorElement | null;
    if (!a || a.host === location.host || pilot.busy) return;
    signText = a.host.replace(/^www\./, '');
    void run('linkSign');
  });

  // Loading buddy + donation thank-you.
  document.addEventListener('dfy:download-start', () => void forcePlay('loading'));
  document.querySelector('[data-donate-soon]')?.addEventListener('click', () => void forcePlay('donate'));
  (document.querySelector('[data-donate-soon]') as HTMLElement | null)?.style.setProperty('cursor', 'pointer');

  if (import.meta.env.DEV) {
    setTimeout(() => {
      for (const n of ['selfFix', 'petSpark', 'rocket', 'construction', 'themeLight', 'themeDark', 'tag', 'tickle', 'grumpy', 'secret', 'bumper', 'loading', 'donate']) {
        devButton(n, () => { forceRare = true; return forcePlay(n); }, 'extra');
      }
      devButton('battery', () => { charged = false; forceBattery = true; return forcePlay('battery'); }, 'extra');
    }, 60);
  }
}
