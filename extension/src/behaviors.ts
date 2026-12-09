// Things Pip notices on pages on his own (besides movie night, watch.ts), each with variants:
//   music     - an <audio> starts playing: headphones + bopping, or conducting with a baton
//   lost page - a 404 / "not found" page: flashlight search, or squinting at his map
//   sent      - you submit a form: thumbs-up, a happy hop, or a salute
//   read along - long article, you're reading (slow scrolling a while): he sits by the
//               text with glasses and a book and reads along for a bit
//   home visit - on the DoneForYou site, the site's own Pip is there too: they meet
//               (pointing at each other, mirror, high five: @dfy/pip-core/meet)
import { skits, run, forcePlay, step, setMood, fromBack, toBack, armTo, overlay, MOODS, onCleanup } from '@dfy/pip-core/skits';
import { pilot, flyTo, toOffset, origin, setPose, goToSpot } from '@dfy/pip-core/pilot';
import { reduced, MAX_PUPIL, scroll, type Bot } from '@dfy/pip-core/mascot';
import { isClear } from '@dfy/pip-core/brain';
import { say } from '@dfy/pip-core/fx';
import { findHost } from '@dfy/pip-core/meet';

MOODS.push('dancing', 'hold-pen', 'screwing', 'hold-book', 'reading', 'hold-flashlight', 'point-r', 'present', 'embarrassed',
  'front', 'hold-thumb', 'happy', 'waving', 'interested', 'grunt');

const vw = () => document.documentElement.clientWidth;
const vh = () => document.documentElement.clientHeight;
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const lastVariant = new Map<string, string>();
function variant<T extends string>(key: string, options: T[]): T {
  const v = pickOne(options.filter((o) => o !== lastVariant.get(key)));
  lastVariant.set(key, v);
  return v;
}
function wear(bot: Bot, acc: string) { if (!bot.svg.classList.contains(acc)) { bot.svg.classList.add(acc); onCleanup(() => bot.svg.classList.remove(acc)); } }
/** A floating music note near him. */
function note(bot: Bot) {
  const r = bot.svg.getBoundingClientRect();
  const n = overlay(r.left + r.width * (0.2 + Math.random() * 0.6), r.top + r.height * 0.1, 16, 18);
  Object.assign(n.style, { font: '700 16px/1 ui-serif, Georgia, serif', color: Math.random() < 0.5 ? '#e2572b' : '#7b4fd6', width: 'auto', zIndex: '52' });
  n.textContent = Math.random() < 0.5 ? '♪' : '♫';
  n.animate([{ transform: 'translate(0,0) scale(0.6)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: `translate(${(Math.random() - 0.5) * 40}px, -60px) scale(1.1)`, opacity: 0 }],
    { duration: 1500, easing: 'ease-out' }).onfinish = () => n.remove();
}

// ---- Music ---------------------------------------------------------------------------------------
let audio: HTMLAudioElement | null = null;
async function music(bot: Bot, t: number) {
  const a = audio;
  if (!a) return;
  const on = () => !a.paused && !a.ended && a.isConnected;
  if (variant('music', ['bop', 'conduct']) === 'bop') {
    wear(bot, 'acc-headphones');
    setMood(bot, 'happy');
    say(bot.svg, pickOne(['Ooh, a tune!', 'Good song.', 'Volume up!']), 1300);
    while (on()) { setMood(bot, 'dancing'); for (let i = 0; i < 4 && on(); i++) { note(bot); await step(t, 600); } setMood(bot); await step(t, 900); }
  } else {
    await fromBack(bot, t, 'hold-pen');               // his pen is a baton now
    say(bot.svg, pickOne(['And… a one, a two…', 'Maestro, please.']), 1400);
    while (on()) { setMood(bot, 'hold-pen', 'screwing'); note(bot); await step(t, 700); setMood(bot, 'hold-pen', 'grunt'); await step(t, 500); }
    setMood(bot, 'hold-pen');
    await toBack(bot, t, 'hold-pen');
  }
  setMood(bot, 'happy');
  say(bot.svg, pickOne(['Encore!', 'Nice one.', 'That was a bop.']), 1300);
  await step(t, 1000);
}

// ---- Lost page (404) ----------------------------------------------------------------------------
async function lostPage(bot: Bot, t: number) {
  if (variant('lost', ['flashlight', 'map']) === 'flashlight') {
    await fromBack(bot, t, 'hold-flashlight');
    const { width: w, height: h } = origin();
    for (const fx of [0.25, 0.7, 0.45]) {
      await flyTo(toOffset(vw() * fx - w / 2, vh() * 0.4 - h / 2), 600);
      setMood(bot, 'hold-flashlight', 'point-r'); await step(t, 500); setMood(bot, 'hold-flashlight');
    }
    setMood(bot, 'hold-flashlight', 'present', 'embarrassed');
    say(bot.svg, pickOne(['This page got lost…', 'Nothing here but echoes.', 'Hello? Anybody home?']), 2000);
    await step(t, 1800);
    await toBack(bot, t, 'hold-flashlight');
  } else {
    await fromBack(bot, t, 'hold-book');             // the book is a map
    setMood(bot, 'hold-book', 'reading', 'interested');
    bot.flightLook = { x: 0, y: MAX_PUPIL * 0.6 };
    say(bot.svg, 'Let me check the map…', 1400);
    await step(t, 1600);
    bot.flightLook = { x: MAX_PUPIL, y: -MAX_PUPIL * 0.3 };
    setMood(bot, 'hold-book', 'embarrassed');
    say(bot.svg, pickOne(['It’s not on the map either.', 'We took a wrong turn. Back?', '404: even my map gives up.']), 2000);
    await step(t, 1900);
    bot.flightLook = null;
    await toBack(bot, t, 'hold-book');
  }
}

// ---- Form sent ---------------------------------------------------------------------------------
async function sent(bot: Bot, t: number) {
  const how = variant('sent', ['thumb', 'hop', 'salute']);
  if (how === 'thumb') {
    setMood(bot, 'front', 'hold-thumb', 'happy');
    await armTo(bot, t, -125, 380, 1.5);
    say(bot.svg, pickOne(['Sent!', 'Off it goes!', 'Done and done.']), 1300);
    await step(t, 1100);
    await armTo(bot, t, 0, 350, 0.8);
  } else if (how === 'hop') {
    setMood(bot, 'happy'); bot.ant.v += 10;
    say(bot.svg, pickOne(['Woohoo, submitted!', 'Form: conquered.']), 1300);
    await step(t, 1100);
  } else {
    setMood(bot, 'point-l', 'interested');             // salute-ish: hand to his head
    say(bot.svg, 'Form delivered, captain.', 1400);
    await step(t, 1300);
  }
}

// ---- Read along ----------------------------------------------------------------------------------
async function readAlong(bot: Bot, t: number) {
  const { width: w, height: h } = origin();
  const main = document.querySelector('main, [role="main"], article') ?? document.body;
  const r = main.getBoundingClientRect();
  const spots = [{ left: r.right + 10, top: vh() * 0.35 }, { left: r.left - w - 10, top: vh() * 0.35 }].filter((s) => s.left >= 0 && s.left + w <= vw() && isClear(s.left, s.top));
  if (!spots.length) return;
  const s = spots[0];
  await flyTo(toOffset(s.left, s.top), 900);
  setPose('hover', (now) => ({ dy: Math.sin(now / 700) * 3 }));
  wear(bot, 'acc-glasses');
  await fromBack(bot, t, 'hold-book');
  setMood(bot, 'hold-book', 'reading');
  say(bot.svg, pickOne(['Mind if I read along?', 'Ooh, good article.', 'Reading buddy!']), 1600);
  const until = performance.now() + 20_000;
  while (performance.now() < until && Math.abs(scroll.v) < 900) {   // a big scroll: he's done
    bot.flightLook = { x: (Math.random() - 0.5) * MAX_PUPIL, y: MAX_PUPIL * 0.5 };
    await step(t, 1500);
  }
  bot.flightLook = null;
  setMood(bot, 'hold-book');
  await toBack(bot, t, 'hold-book');
  setPose('');
  void goToSpot();
}

Object.assign(skits, Object.fromEntries(Object.entries({ music, lostPage, sent, readAlong })
  .map(([k, fn]) => [k, { fn, dock: k === 'readAlong', big: false, auto: false, anyPose: true }])));

/** Watch the page for these moments. `here` = he's on this page. */
export function startBehaviors(here: () => boolean) {
  if (reduced) return;
  // Music: an <audio> playing (videos are movie night).
  document.addEventListener('play', (e) => {
    const a = e.target;
    if (!(a instanceof HTMLAudioElement) || a.muted || a.volume === 0 || !here()) return;
    audio = a;
    setTimeout(() => { if (!a.paused) void forcePlay('music'); }, 800);   // you started it: he drops what he's doing
  }, true);
  // Lost page: once, a little after load.
  setTimeout(() => {
    const title = `${document.title} ${document.querySelector('h1')?.textContent ?? ''}`;
    const short = (document.body.innerText ?? '').length < 4000;
    if (here() && short && /\b(404|not found|page not found|doesn.?t exist|no longer available)\b/i.test(title)) void forcePlay('lostPage');
  }, 4000);
  // Sent: any form you submit.
  document.addEventListener('submit', () => { if (here()) setTimeout(() => void forcePlay('sent'), 300); }, true); // your action wins over ambient skits
  // Home visit: a greeting a few seconds after he's here (retried for up to a minute of him
  // being here while the site's Pip is busy or out of view), then something together every
  // 1.5-3 minutes while both are on screen and nothing else is going on.
  if (document.querySelector('svg.mascot[data-dock]')) {
    let met = false, tries = 0, nextTogether = 0;
    setInterval(async () => {
      if (!here() || pilot.busy || document.visibilityState !== 'visible') return;
      if (!met) {
        if (tries++ > 12) return;
        if (await findHost()) { met = await forcePlay('meetGuest'); nextTogether = performance.now() + 90_000 + Math.random() * 90_000; }
      } else if (performance.now() > nextTogether && (await findHost())) {
        nextTogether = performance.now() + 90_000 + Math.random() * 90_000;
        void run('meetGuest');                                   // polite: not over a skit
      }
    }, 5000);
  }
  // Read along: long text, you've been reading (gentle scrolling) for 2+ minutes; at most every 5 minutes.
  let reading = 0, lastAlong = 0;
  setInterval(() => {
    const long = (document.querySelector('main, [role="main"], article') ?? document.body).textContent!.length > 6000;
    const gentle = Math.abs(scroll.v) > 0 && Math.abs(scroll.v) < 600;
    reading = long && document.visibilityState === 'visible' ? (gentle ? reading + 5 : reading) : 0;
    if (here() && reading > 120 && performance.now() - lastAlong > 300_000 && !pilot.busy && Math.random() < 0.3) {
      lastAlong = performance.now(); reading = 0; void run('readAlong');
    }
  }, 5000);
}
