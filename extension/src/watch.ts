// Movie night: when a real video starts playing (unmuted, not a looping background, big
// enough), Pip sits down beside it and watches with you, in one of a few styles, reacting
// now and then, until it's paused or over:
//   popcorn - munches, laughs, gasps
//   3d      - 3D glasses + popcorn, ducks and covers his eyes at the scary bits
//   soda    - sips through his straw, cheers
//   critic  - reading glasses, thoughtful remarks
// Long videos: he may doze off. Paused: intermission stretch. Ended: applause.
import { skits, run, isRunning, step, setMood, fromBack, toBack, armTo, lookAt, overlay, MOODS, onCleanup } from '@dfy/pip-core/skits';
import { pilot, flyTo, toOffset, origin, setPose } from '@dfy/pip-core/pilot';
import { reduced, type Bot } from '@dfy/pip-core/mascot';
import { say } from '@dfy/pip-core/fx';

MOODS.push('hold-popcorn', 'munch', 'cover', 'happy', 'startle', 'scared', 'waving', 'interested', 'stretch', 'nap', 'doze',
  'front', 'drinking', 'sipping', 'has-mug', 'grunt');

const vw = () => document.documentElement.clientWidth;
const vh = () => document.documentElement.clientHeight;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const rand = (a: number, b: number) => a + Math.random() * (b - a);

type Style = 'popcorn' | '3d' | 'soda' | 'critic';
let lastStyle: Style | null = null;
let video: HTMLVideoElement | null = null;

const playing = (v: HTMLVideoElement) => !v.paused && !v.ended && v.isConnected;
const inView = (v: HTMLVideoElement) => { const r = v.getBoundingClientRect(); return r.bottom > 0 && r.top < vh() && r.width > 0; };

/** A seat beside the video (right, else left), or on its top edge when it fills the width. */
function seat(v: HTMLVideoElement) {
  return () => {
    const r = v.getBoundingClientRect(), { width: w, height: h } = origin();
    if (r.right + w + 8 <= vw()) return toOffset(r.right + 8, clamp(r.bottom - h, 0, vh() - h));
    if (r.left - w - 8 >= 0) return toOffset(r.left - w - 8, clamp(r.bottom - h, 0, vh() - h));
    return toOffset(clamp(r.right - w - 16, 0, vw() - w), clamp(r.top - h * 0.86, 0, vh() - h));
  };
}

/** A popcorn kernel hopping from the bucket to his mouth. */
function kernel(bot: Bot) {
  const b = bot.svg.querySelector('.arm-r .it-popcorn')?.getBoundingClientRect(), m = bot.svg.getBoundingClientRect();
  if (!b || !b.width) return;
  const k = overlay(b.left + b.width / 2 - 3, b.top, 7, 7);
  Object.assign(k.style, { borderRadius: '50%', background: '#fff3c4', boxShadow: 'inset -1px -1px 0 #e8c66a', zIndex: '52' });
  const tx = m.left + m.width * 0.5 - b.left - b.width / 2, ty = m.top + m.height * 0.57 - b.top;
  k.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${tx * 0.5}px, ${ty - 30}px)`, offset: 0.5 }, { transform: `translate(${tx}px, ${ty}px) scale(0.5)`, opacity: 0 }],
    { duration: 420, easing: 'ease-in-out', fill: 'forwards' });
}

async function watchVideo(bot: Bot, t: number) {
  const v = video;
  if (!v || !playing(v)) return;
  const style = pickOne((['popcorn', '3d', 'soda', 'critic'] as Style[]).filter((s) => s !== lastStyle));
  lastStyle = style;
  const where = seat(v);
  await flyTo(where, 900);
  setPose('perch');                                  // sits, legs dangling
  pilot.target = where;                              // stays with the video as you scroll
  const look = () => { const r = v.getBoundingClientRect(); lookAt(bot, r.left + r.width / 2, r.top + r.height / 2); };
  look();

  // Settle in.
  if (style === 'critic') { bot.svg.classList.add('acc-glasses'); onCleanup(() => bot.svg.classList.remove('acc-glasses')); }
  if (style === '3d') { bot.svg.classList.add('acc-3d'); onCleanup(() => bot.svg.classList.remove('acc-3d')); }
  const hold = style === 'soda' ? 'has-mug' : style === 'critic' ? '' : 'hold-popcorn';
  if (hold) await fromBack(bot, t, hold);
  const base = () => (style === 'soda' ? ['front', 'drinking'] : hold ? [hold] : []);
  if (style === 'soda') { setMood(bot, ...base()); await armTo(bot, t, 45, 600, 1.1); }
  say(bot.svg, pickOne(style === 'critic' ? ['Let’s see this.', 'Hmm, intriguing…'] : ['Ooh, a video!', 'Movie time!', 'Got my snacks.']), 1500);

  const started = performance.now();
  let dozing = false;
  while (playing(v)) {
    look();
    await step(t, rand(2500, 5500));
    if (!playing(v)) break;
    if (!inView(v)) { setMood(bot, ...base()); continue; }     // scrolled away: just waits
    // Long video, a while in: he may nod off (until it ends or is paused).
    if (!dozing && performance.now() - started > 4 * 60_000 && Math.random() < 0.15) {
      dozing = true;
      setMood(bot, ...base(), 'nap', 'doze');
      say(bot.svg, 'zzz…', 1500);
      continue;
    }
    if (dozing) continue;
    const r = Math.random();
    if (style === 'popcorn' || style === '3d') {
      if (r < 0.45) { setMood(bot, ...base(), 'munch'); for (let i = 0; i < 3; i++) { kernel(bot); await step(t, 300); } setMood(bot, ...base()); }
      else if (r < 0.65) { setMood(bot, ...base(), 'happy'); say(bot.svg, pickOne(['Haha!', 'lol', 'Hehe.']), 1000); await step(t, 900); setMood(bot, ...base()); }
      else if (r < 0.85) {
        if (style === '3d') { setMood(bot, 'cover'); say(bot.svg, pickOne(['Aah!', 'Too close!']), 900); await step(t, 1400); }
        else { setMood(bot, ...base(), 'startle', 'scared'); bot.ant.v += 8; await step(t, 700); }
        setMood(bot, ...base());
      } else { setMood(bot, ...base(), 'waving'); await step(t, 900); setMood(bot, ...base()); }
    } else if (style === 'soda') {
      if (r < 0.55) { setMood(bot, ...base(), 'sipping'); await step(t, 900); setMood(bot, ...base()); }
      else if (r < 0.8) { setMood(bot, ...base(), 'happy'); bot.ant.v += 5; await step(t, 800); setMood(bot, ...base()); }
      else { setMood(bot, ...base(), 'startle'); await step(t, 600); setMood(bot, ...base()); }
    } else {
      if (r < 0.5) { setMood(bot, 'interested'); await step(t, 1200); setMood(bot); }
      else say(bot.svg, pickOne(['Bold choice.', 'Hmm.', 'Cinema.', 'Interesting pacing.', 'I see what they did there.']), 1600);
    }
  }

  // Lights up.
  if (style === 'soda') await armTo(bot, t, 0, 400, 0.8);
  if (v.ended) { setMood(bot, ...base(), 'happy'); bot.ant.v += 8; say(bot.svg, pickOne(['Bravo!', 'What a ride.', 'Credits!']), 1600); }
  else { setMood(bot, 'stretch'); say(bot.svg, pickOne(['Intermission!', 'Paused? Snack refill.', 'Stretch break.']), 1500); }
  await step(t, 1300);
  setMood(bot, ...(hold ? [hold] : []));
  if (hold) await toBack(bot, t, hold);
  setPose('');
}

Object.assign(skits, { watchVideo: { fn: watchVideo, dock: true, big: false, auto: false, anyPose: true } });

/** Worth watching: a real video someone started, not a muted/looping background or a thumbnail. */
function worth(v: HTMLVideoElement) {
  const r = v.getBoundingClientRect();
  return !v.muted && v.volume > 0 && !v.loop && r.width >= 240 && r.height >= 135 && (v.duration > 15 || !Number.isFinite(v.duration));
}

/** Listen for videos starting; he joins when he's free (tries for a few seconds). */
export function startWatching(here: () => boolean) {
  if (reduced) return;
  document.addEventListener('play', (e) => {
    const v = e.target;
    if (!(v instanceof HTMLVideoElement) || !here() || !worth(v)) return;
    video = v;
    let tries = 0;
    const attempt = () => {
      if (video !== v || !playing(v) || tries++ > 8) return;
      void run('watchVideo');
      setTimeout(() => { if (!isRunning('watchVideo')) attempt(); }, 1500);
    };
    setTimeout(attempt, 1200);                       // let it actually be playing for a moment
  }, true);                                          // media events don't bubble: capture
}
