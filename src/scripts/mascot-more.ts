// Site layer for the "more" skits (generic ones live in @dfy/pip-core/skits-more):
//   construction - (rare) cones + caution tape inside a card, hard hat, works until clean
// plus the site triggers: click counter (tickle), downloads (loading), [data-thanks]
// (donate), the rocket's FREE TOOLS, and the DEV buttons.
import { bots, reduced, isMobile, type Bot } from '@dfy/pip-core/mascot';
import { flyTo, toOffset, goToSpot, origin } from '@dfy/pip-core/pilot';
import { twinkle } from '@dfy/pip-core/brain';
import { say } from '@dfy/pip-core/fx';
import {
  startMoreTriggers, onPipClicks, setRocketText, forceNextRare, resetBattery, rareGate,
} from '@dfy/pip-core/skits-more';
import { CARDS } from './pip-site';
import {
  skits, step, Aborted, currentToken, onCleanup, sparks, dust, setMood, fromBack, toBack,
  forcePlay, devButton, onCard,
} from './mascot-skits';

const live = (t: number) => { if (t !== currentToken()) throw new Aborted(); };
const size = () => { const o = origin(); return { w: o.width, h: o.height }; };
const vh = () => document.documentElement.clientHeight;
const onView = (el: Element, pad = 60) => { const r = el.getBoundingClientRect(); return r.top > pad && r.bottom < vh() - pad && r.width > 0; };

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

Object.assign(skits, { construction: { fn: construction, dock: true, big: true } });

const bot0 = bots.find((b) => b.svg.hasAttribute('data-dock'));
if (!reduced && bot0) {
  setRocketText('FREE TOOLS');
  rareGate('construction', 0.35);
  if (isMobile()) skits.construction.auto = false;
  startMoreTriggers(forcePlay);
  // Tickle: rapid clicks on him (counted by the hero dock, mascot-dock.ts).
  document.addEventListener('dfy:pip-click', (e) => onPipClicks((e as CustomEvent).detail.count as number, forcePlay));
  // Loading buddy + donation thank-you.
  document.addEventListener('dfy:download-start', () => void forcePlay('loading'));
  document.querySelectorAll('[data-thanks]').forEach((el) => el.addEventListener('click', () => void forcePlay('donate')));

  if (import.meta.env.DEV) {
    setTimeout(() => {
      for (const n of ['selfFix', 'petSpark', 'rocket', 'construction', 'themeLight', 'themeDark', 'tag', 'tickle', 'grumpy', 'secret', 'bumper', 'loading', 'donate']) {
        devButton(n, () => { forceNextRare(); return forcePlay(n); }, 'extra');
      }
      devButton('battery', () => { resetBattery(); return forcePlay('battery'); }, 'extra');
    }, 60);
  }
}
