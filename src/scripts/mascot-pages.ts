// One interaction per page, on top of everything Pip does anywhere:
//   /about       - writes in his diary; slams it shut when your cursor comes close
//   /request     - reads over your shoulder while you type; stamps RECEIVED when you send
//   /tools/<x>   - demos the tool when you arrive; cheers when your download finishes
import { bots, reduced, pointer, MAX_PUPIL, type Bot } from './mascot';
import { pilot, flyTo, toOffset, goToSpot, origin } from './mascot-pilot';
import { twinkle } from './mascot-brain';
import {
  skits, run, step, Aborted, currentToken, overlay, dust, lookAt, setMood, fromBack, toBack,
  armTo, setArm, onCard, MOODS, forcePlay, devButton,
} from './mascot-skits';

MOODS.push('hold-stamp', 'stamping', 'raise');

const live = (t: number) => { if (t !== currentToken()) throw new Aborted(); };
const size = () => { const o = origin(); return { w: o.width, h: o.height }; };
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const mascot = () => bots.find((b) => b.svg.hasAttribute('data-dock'));
// Path without the deploy base (/DoneForYou on GitHub Pages), so checks below stay '/about' etc.
const page = location.pathname.slice(import.meta.env.BASE_URL.replace(/\/$/, '').length).replace(/\/$/, '') || '/';

function say(anchor: Element, text: string, ms = 1600) {
  const r = anchor.getBoundingClientRect();
  const b = overlay(0, 0, 10, 10);
  b.textContent = text;
  Object.assign(b.style, { width: 'auto', height: 'auto', whiteSpace: 'nowrap', padding: '6px 10px', borderRadius: '12px', background: '#fffaf2', color: '#1c1b19', border: '2px solid #e2572b', font: '700 13px/1.1 system-ui, sans-serif', zIndex: '52' });
  const bw = b.offsetWidth || text.length * 7 + 20;
  b.style.left = `${Math.min(innerWidth - bw - 6, Math.max(6, r.left + r.width / 2 - bw / 2))}px`;
  b.style.top = `${Math.max(6, r.top - 36)}px`;
  b.animate([{ transform: 'translateY(6px) scale(0.7)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.12 }, { transform: 'none', opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }).onfinish = () => b.remove();
}

// ---- /about: the diary ------------------------------------------------------------------
async function diary(bot: Bot, t: number) {
  await fromBack(bot, t, 'hold-book');
  setMood(bot, 'front', 'hold-book', 'reading');
  await armTo(bot, t, 40, 450, 1);
  bot.flightLook = { x: MAX_PUPIL * 0.3, y: MAX_PUPIL * 0.9 };
  const near = () => {
    const r = bot.svg.getBoundingClientRect();
    return Math.hypot(pointer.x - (r.left + r.width / 2), pointer.y - (r.top + r.height / 2)) < Math.max(140, r.width * 1.3);
  };
  // Scribbles: the hand jiggles, little ink squiggles pop off the page.
  const t0 = performance.now();
  let caught = false, lastInk = 0;
  while (performance.now() - t0 < 9000) {
    const k = (performance.now() - t0) / 1000;
    setArm(bot, 40 + Math.sin(k * 14) * 2.5, Math.cos(k * 22) * 2, Math.sin(k * 30) * 1.2);
    if (performance.now() - lastInk > 380) {
      lastInk = performance.now();
      const b = bot.svg.querySelector('.front-arm .it-book')!.getBoundingClientRect();
      const ink = overlay(b.left + b.width * (0.2 + Math.random() * 0.6), b.top - 4, 14, 8);
      ink.innerHTML = '<svg viewBox="0 0 14 8" width="100%" height="100%"><path d="M1 5 q2 -4 4 0 t4 0 t4 0" fill="none" stroke="#3a2a1f" stroke-width="1.5" stroke-linecap="round"/></svg>';
      ink.animate([{ transform: 'translateY(0)', opacity: 0.9 }, { transform: 'translateY(-10px)', opacity: 0 }], { duration: 700 }).onfinish = () => ink.remove();
    }
    if (near()) { caught = true; break; }
    await step(t, 16);
  }
  if (caught) {
    // Slams it shut, hides it, blushes, whistles innocently.
    bot.ant.v += 10;
    await armTo(bot, t, 0, 140, 0);
    setMood(bot, 'hold-book', 'embarrassed', 'reach-back');
    await step(t, 250);
    setMood(bot, 'embarrassed');
    bot.flightLook = { x: MAX_PUPIL * 0.8, y: -MAX_PUPIL * 0.5 };
    say(bot.svg, pickOne(['Nothing! It’s... nothing.', 'Hey, that’s private!', 'I wasn’t writing about you.']), 1700);
    for (let i = 0; i < 3; i++) {
      const r = bot.svg.getBoundingClientRect();
      const n = overlay(r.left + r.width * 0.6, r.top + r.height * 0.45, 14, 16);
      Object.assign(n.style, { font: '700 14px/1 ui-serif, Georgia, serif', color: '#a19d94' });
      n.textContent = '♪';
      n.animate([{ transform: 'translate(0,0)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'translate(18px,-30px)', opacity: 0 }], { duration: 1100 }).onfinish = () => n.remove();
      await step(t, 400);
    }
    await step(t, 600);
  } else {
    say(bot.svg, pickOne(['Dear diary: someone read my About page!', 'Dear diary: fixed 3 cards today.', 'Dear diary: still no hammock permit.']), 2000);
    await step(t, 1200);
    await armTo(bot, t, 0, 380, 0.8);
    setMood(bot, 'hold-book');
    await toBack(bot, t, 'hold-book');
  }
  setMood(bot);
  lookAt(bot, null);
}

// ---- /request: reading over your shoulder, then the stamp ----------------------------
let fieldTarget: HTMLElement | null = null;
let lastTyping = 0;
async function overShoulder(bot: Bot, t: number) {
  const field = fieldTarget;
  if (!field) return;
  const { w, h } = size();
  // Hovers just above the field's right end, looking at what you type.
  await flyTo(() => { const r = field.getBoundingClientRect(); return toOffset(Math.min(innerWidth - w - 8, r.right - w * 0.2), r.top - h * 0.95); }, 800); live(t);
  let nods = 0;
  while (performance.now() - lastTyping < 3500) {
    const r = field.getBoundingClientRect();
    lookAt(bot, r.left + Math.min(r.width - 10, ((field as HTMLInputElement).value?.length ?? 0) * 7.5 + 12), r.top + r.height / 2);
    if (Math.random() < 0.18) { setMood(bot, 'grunt'); bot.ant.v += 2; await step(t, 320); setMood(bot); nods++; }
    if (nods === 3 && Math.random() < 0.5) { say(bot.svg, pickOne(['Ooh, good one.', 'I’d use that!', 'Sounds tool-sized to me.']), 1500); nods++; }
    await step(t, 300);
  }
  lookAt(bot, null);
  await goToSpot(); live(t);
}

/** The RECEIVED mark itself, thumped onto the card. */
function stampMark(card: HTMLElement) {
  const mark = onCard(card, { top: '22px', right: '22px', padding: '6px 10px', border: '3px solid #d8383a', borderRadius: '6px', color: '#d8383a',
    font: '900 18px/1 ui-monospace, Menlo, monospace', letterSpacing: '0.12em', transform: 'rotate(-10deg)', opacity: '0.85' } as Partial<CSSStyleDeclaration>);
  mark.textContent = 'RECEIVED';
  mark.animate([{ transform: 'rotate(-10deg) scale(1.4)', opacity: 0 }, { transform: 'rotate(-10deg) scale(0.96)', opacity: 0.9, offset: 0.6 }, { transform: 'rotate(-10deg) scale(1)', opacity: 0.85 }], { duration: 260 });
  const r = mark.getBoundingClientRect();
  dust(r.left + r.width / 2, r.bottom);
  card.animate([{ transform: 'none' }, { transform: 'translateY(2px)' }, { transform: 'none' }], { duration: 160 });
}

async function stamp(bot: Bot, t: number) {
  const card = document.querySelector<HTMLElement>('[data-done]');
  if (!card || card.hidden) return;
  const { w, h } = size();
  await fromBack(bot, t, 'hold-stamp');
  if (pilot.bot !== bot) {
    // Still in his header spot: throws the stamp over; it thumps down and flies back.
    setMood(bot, 'hold-stamp', 'stamping', 'raise');
    const cr = card.getBoundingClientRect();
    lookAt(bot, cr.right - 80, cr.top + 30);
    await step(t, 400);
    const hand = bot.svg.querySelector('.arm-r .it-stamp')!.getBoundingClientRect();
    setMood(bot, 'stamping');
    const fly = overlay(hand.left, hand.top, 26, 26, '<svg viewBox="-12 -16 24 32" width="100%" height="100%"><rect x="-3" y="-8" width="6" height="12" rx="2" fill="#c9a27a"/><circle cx="0" cy="-10" r="5.5" fill="#c9a27a"/><rect x="-10" y="4" width="20" height="5" rx="1.5" fill="#9a958c"/><rect x="-9" y="9" width="18" height="5" rx="1.5" fill="#d8383a"/></svg>');
    const tx = cr.right - 90 - hand.left, ty = cr.top + 26 - hand.top;
    await fly.animate([
      { transform: 'translate(0,0) rotate(0)', easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)' },
      { transform: `translate(${tx * 0.5}px, ${Math.min(ty, 0) - 60}px) rotate(200deg)`, offset: 0.5, easing: 'cubic-bezier(0.5, 0, 1, 0.6)' },
      { transform: `translate(${tx}px, ${ty}px) rotate(360deg)` },
    ], { duration: 650, fill: 'forwards' }).finished.catch(() => {});
    live(t);
    bot.ant.v += 8;
    stampMark(card);
    await fly.animate([{ transform: `translate(${tx}px, ${ty}px)` }, { transform: `translate(${tx * 0.5}px, ${Math.min(ty, 0) - 40}px) rotate(-180deg)`, offset: 0.5 }, { transform: 'translate(0,0) rotate(-360deg)' }], { duration: 600, fill: 'forwards' }).finished.catch(() => {});
    fly.remove();
    live(t);
    setMood(bot, 'hold-stamp', 'happy');
    bot.flightLook = { x: 0, y: 0 };
    say(bot.svg, 'Official!', 1300);
    await step(t, 900);
    await toBack(bot, t, 'hold-stamp');
    setMood(bot);
    return;
  }
  // Stamp lands on the card's top-right area: he stands to its upper-left.
  const spotXY = () => { const r = card.getBoundingClientRect(); return { x: r.right - 90, y: r.top + 46 }; };
  await flyTo(() => { const p = spotXY(); return toOffset(p.x - w * 0.95, p.y - h * 0.78); }, 900); live(t);
  setMood(bot, 'hold-stamp', 'stamping', 'raise');
  bot.flightLook = { x: MAX_PUPIL, y: MAX_PUPIL * 0.6 };
  await step(t, 500);
  setMood(bot, 'hold-stamp', 'stamping');     // THUMP
  await step(t, 180);
  bot.ant.v += 8;
  stampMark(card);
  await step(t, 400);
  setMood(bot, 'hold-stamp', 'happy');
  bot.flightLook = { x: 0, y: 0 };
  say(bot.svg, 'Official!', 1300);
  await step(t, 900);
  await toBack(bot, t, 'hold-stamp');
  await goToSpot(); live(t);
}

// ---- /tools/<x>: the demo ------------------------------------------------------------
async function demo(bot: Bot, t: number) {
  const icon = document.querySelector('.title .icon svg');
  if (!icon) return;
  // Holds the tool's icon up high, gives it a spin, sparkles.
  say(bot.svg, 'Want to see it?', 1300);
  await step(t, 900);
  setMood(bot, 'front');
  await armTo(bot, t, -150, 420, 1.2);
  const hand = bot.svg.querySelector('.front-arm rect')!.getBoundingClientRect();
  const card = overlay(hand.left + hand.width / 2 - 24, hand.top - 46, 48, 48);
  Object.assign(card.style, { display: 'grid', placeItems: 'center', borderRadius: '12px', background: '#1c1b19', border: '2px solid #e2572b', color: '#e2572b' });
  card.innerHTML = icon.outerHTML;
  card.animate([{ transform: 'translateY(20px) scale(0.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)' });
  bot.flightLook = { x: MAX_PUPIL * 0.4, y: -MAX_PUPIL };
  await step(t, 600);
  await card.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg) scale(1.15)' }, { transform: 'rotate(360deg)' }], { duration: 700, easing: 'ease-in-out' }).finished.catch(() => {});
  live(t);
  twinkle(card);
  bot.ant.v += 6;
  bot.flightLook = { x: 0, y: 0 };
  say(bot.svg, pickOne(['It’s free!', 'Already built. Just grab it.', 'Made it so you don’t have to!']), 1600);
  await step(t, 1300);
  card.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-10px) scale(0.6)' }], { duration: 250, fill: 'forwards' }).onfinish = () => card.remove();
  await armTo(bot, t, 0, 350, 0.8);
  setMood(bot);
  lookAt(bot, null);
}

let downloadVerify = false;
async function cheer(bot: Bot, t: number) {
  setMood(bot, 'front', 'hold-thumb', 'happy');
  bot.flightLook = { x: 0, y: 0 };
  await armTo(bot, t, -125, 350, 1.4);
  say(bot.svg, downloadVerify ? 'Nice! Check that checksum!' : 'Enjoy it!', 1700);
  bot.ant.v += 8;
  await step(t, 1500);
  await armTo(bot, t, 0, 300, 0.8);
  setMood(bot);
  lookAt(bot, null);
}

Object.assign(skits, {
  diary: { fn: diary, dock: false, big: false, auto: false },
  overShoulder: { fn: overShoulder, dock: true, big: false, auto: false },
  stamp: { fn: stamp, dock: false, big: false, auto: false, anyPose: true },
  demo: { fn: demo, dock: false, big: false, auto: false },
  cheer: { fn: cheer, dock: false, big: false, auto: false, anyPose: true },
});

// ---- wiring ------------------------------------------------------------------------
const bot0 = mascot();
if (!reduced && bot0) {
  if (page === '/about') {
    // Writes now and then (first a few seconds after you arrive).
    const loop = () => { void run('diary'); setTimeout(loop, 25_000 + Math.random() * 20_000); };
    setTimeout(loop, 3500);
  }
  if (page === '/request') {
    document.addEventListener('input', (e) => {
      const f = (e.target as HTMLElement).closest('input[type="text"], input:not([type]), textarea') as HTMLElement | null;
      if (!f) return;
      lastTyping = performance.now();
      if (!pilot.bot) { const r = f.getBoundingClientRect(); lookAt(bot0, r.right, r.top); setTimeout(() => lookAt(bot0, null), 1200); return; }
      if (fieldTarget !== f || !pilot.busy) { fieldTarget = f; void run('overShoulder'); }
    });
    document.addEventListener('dfy:request-sent', () => { setTimeout(() => void forcePlay('stamp'), 700); });
  }
  if (page.startsWith('/tools/')) {
    setTimeout(() => void run('demo'), 2500);
    document.addEventListener('dfy:download-done', (e) => {
      downloadVerify = !!(e as CustomEvent).detail?.verify;
      void forcePlay('cheer');
    });
  }
  if (import.meta.env.DEV) {
    setTimeout(() => {
      if (page === '/about') devButton('diary', () => forcePlay('diary'), 'extra');
      if (page.startsWith('/tools/')) { devButton('demo', () => forcePlay('demo'), 'extra'); devButton('cheer', () => forcePlay('cheer'), 'extra'); }
    }, 50);
  }
}
