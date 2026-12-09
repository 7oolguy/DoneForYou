// One interaction per page, on top of everything Pip does anywhere:
//   /about       - writes in his diary; slams it shut when your cursor comes close
//   /tools/<x>   - demos the tool when you arrive; cheers when your download finishes
import { t as tr } from '@dfy/pip-core/config';
import { bots, reduced, pointer, MAX_PUPIL, type Bot } from '@dfy/pip-core/mascot';
import { twinkle } from '@dfy/pip-core/brain';
import {
  skits, run, step, Aborted, currentToken, overlay, lookAt, setMood, fromBack, toBack,
  armTo, setArm, forcePlay, devButton,
} from './mascot-skits';

const live = (t: number) => { if (t !== currentToken()) throw new Aborted(); };
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const mascot = () => bots.find((b) => b.svg.hasAttribute('data-dock'));
// Path without the deploy base (/DoneForYou on GitHub Pages) and the /pt-br prefix, so checks below stay '/about' etc.
const page = location.pathname.slice(import.meta.env.BASE_URL.replace(/\/$/, '').length).replace(/^\/pt-br(?=\/|$)/, '').replace(/\/$/, '') || '/';

function say(anchor: Element, text: string, ms = 1600) {
  const r = anchor.getBoundingClientRect();
  const b = overlay(0, 0, 10, 10);
  text = tr(text);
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
