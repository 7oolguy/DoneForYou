// Two Pips meet: the browser extension's Pip (the guest) visiting the DoneForYou site,
// where the site's own Pip (the host) lives. They are separate copies of this package in
// separate JS worlds (the extension's content script is isolated from the page), so they
// talk through DOM events on `document`, with the detail as a JSON string (objects don't
// cross worlds reliably).
//
// The guest leads: it asks "hello", the host answers with where its Pip is, then the guest
// starts a scene and sends cues; the host's Pip acts each cue out where it stands (it never
// flies: on the site he may be sitting in the hero). Any page can fire these events too,
// which is harmless: the worst it does is make Pip act (host skits are allowlisted).
//
// First time on a page: a greeting. After that, now and then, something together.
//   greetings  - pointing (the two-identical-heroes-pointing-at-each-other meme), mirror, high five
//   activities - coffee, contagious yawn, sneezes, stretch, dance, hide and seek, story time
import type { Bot } from './mascot';
import { bots, MAX_PUPIL } from './mascot';
import { flyTo, toOffset, origin, goToSpot } from './pilot';
import { skits, step, setMood, lookAt, sparks, overlay, onCleanup, MOODS } from './skits';
import { say } from './fx';

const EVENT = 'pip:meet';
MOODS.push('point-l', 'point-r', 'waving', 'interested', 'dancing', 'hold-book', 'reading');
/** Generic skits (skits.ts) both sides have and either may play in place, on cue. */
const SHARED = ['drink', 'stretch', 'yawn', 'sneeze', 'chestTap', 'antennaCheck'];

type Rect = { left: number; top: number; width: number; height: number };
type Look = 'guest' | 'left' | 'right' | 'up' | 'down';
/**
 * One beat for the host: mood classes (`point` = toward the guest), where to look (default:
 * at the guest), a line, an antenna hop, or one of the SHARED skits (answered with 'done').
 */
type Act = { mood?: string[]; look?: Look; say?: string; hop?: number; ms?: number; skit?: string };
type Wire =
  | { to: 'host'; cue: 'hello' }
  | { to: 'host'; cue: 'start' }
  | { to: 'host'; cue: 'act'; act: Act; guest: Rect }
  | { to: 'host'; cue: 'end' }
  | { to: 'guest'; cue: 'here'; ready: boolean; rect: Rect | null }
  | { to: 'guest'; cue: 'started'; ok: boolean }
  | { to: 'guest'; cue: 'done' };

const send = (w: Wire) => document.dispatchEvent(new CustomEvent(EVENT, { detail: JSON.stringify(w) }));
function listen(to: Wire['to'], fn: (w: Wire) => void) {
  const h = (e: Event) => {
    let w: Wire;
    try { w = JSON.parse(String((e as CustomEvent).detail)); } catch { return; }
    if (w && w.to === to) fn(w);
  };
  document.addEventListener(EVENT, h);
  return () => document.removeEventListener(EVENT, h);
}
/** Wait for one message to the guest matching `cue` (null on timeout). */
function reply<C extends Wire['cue']>(cue: C, ms: number): Promise<Extract<Wire, { cue: C }> | null> {
  return new Promise((res) => {
    const off = listen('guest', (w) => { if (w.cue === cue) { off(); clearTimeout(timer); res(w as Extract<Wire, { cue: C }>); } });
    const timer = setTimeout(() => { off(); res(null); }, ms);
  });
}
const rectOf = (el: Element): Rect => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; };
const mid = (r: Rect) => ({ x: r.left + r.width / 2, y: r.top + r.height * 0.4 });
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const LOOK: Record<Exclude<Look, 'guest'>, { x: number; y: number }> = {
  left: { x: -MAX_PUPIL, y: 0 }, right: { x: MAX_PUPIL, y: 0 }, up: { x: 0, y: -MAX_PUPIL }, down: { x: 0, y: MAX_PUPIL * 0.6 },
};

/** A floating music note over a Pip. */
function note(svg: SVGSVGElement) {
  const r = svg.getBoundingClientRect();
  const n = overlay(r.left + r.width * (0.2 + Math.random() * 0.6), r.top + r.height * 0.1, 16, 18);
  Object.assign(n.style, { font: '700 16px/1 ui-serif, Georgia, serif', color: Math.random() < 0.5 ? '#e2572b' : '#7b4fd6', width: 'auto' });
  n.textContent = Math.random() < 0.5 ? '♪' : '♫';
  n.animate([{ transform: 'translate(0,0) scale(0.6)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: `translate(${(Math.random() - 0.5) * 40}px, -60px) scale(1.1)`, opacity: 0 }],
    { duration: 1500, easing: 'ease-out' }).onfinish = () => n.remove();
}

// ---- Host (the site) ----------------------------------------------------------------------
/**
 * Site side. `play` starts a skit by name the site's way (its forcePlay: drops what he's
 * doing, makes sure he's docked); `ready` says whether he can take part right now.
 */
export function hostMeetings(play: (name: string) => Promise<boolean>, ready: () => boolean) {
  const queue: Wire[] = [];
  let wake: (() => void) | null = null;
  const next = (ms: number) => new Promise<Wire | null>((res) => {
    if (queue.length) { res(queue.shift()!); return; }
    const timer = setTimeout(() => { wake = null; res(null); }, ms);
    wake = () => { clearTimeout(timer); wake = null; res(queue.shift() ?? null); };
  });

  /** The host's part: act out cues until the guest says it's over (or goes quiet). */
  async function meetHost(bot: Bot, t: number) {
    onCleanup(() => { queue.length = 0; });
    for (;;) {
      const w = await next(12000);
      await step(t, 0);                                   // aborted meanwhile? stop here
      if (!w || w.cue !== 'act') break;
      const { act, guest } = w;
      const g = mid(guest), me = mid(rectOf(bot.svg));
      const toward = g.x > me.x ? 'point-r' : 'point-l';
      if (act.skit) {
        if (SHARED.includes(act.skit)) { lookAt(bot, null); await skits[act.skit].fn(bot, t); setMood(bot); }
        send({ to: 'guest', cue: 'done' });
        continue;
      }
      setMood(bot, ...(act.mood ?? []).map((m) => (m === 'point' ? toward : m)));
      if (!act.look || act.look === 'guest') lookAt(bot, g.x, g.y); else bot.flightLook = LOOK[act.look];
      if (act.hop) bot.ant.v += act.hop;
      if (act.mood?.includes('dancing')) note(bot.svg);
      if (act.say) say(bot.svg, act.say, act.ms ?? 1500);
    }
    setMood(bot);
    lookAt(bot, null);
  }
  skits.meetHost = { fn: meetHost, dock: false, big: false, auto: false, anyPose: true };

  listen('host', (w) => {
    if (w.cue === 'hello') {
      const bot = bots.find((b) => b.svg.hasAttribute('data-dock'));
      const ok = !!bot && bot.visible && ready();
      send({ to: 'guest', cue: 'here', ready: ok, rect: bot && ok ? rectOf(bot.svg) : null });
    } else if (w.cue === 'start') {
      queue.length = 0;
      void play('meetHost').then((ok) => send({ to: 'guest', cue: 'started', ok }));
    } else {
      queue.push(w);
      wake?.();
    }
  });
}

// ---- Guest (the extension) ------------------------------------------------------------------
/** Is there a site Pip on this page who can meet now? Its box, or null. */
export async function findHost(): Promise<Rect | null> {
  const answer = reply('here', 600);
  send({ to: 'host', cue: 'hello' });
  const w = await answer;
  return w?.ready ? w.rect : null;
}

/** What a scene gets: the guest, the host's box, where the guest stands, and the cue helpers. */
type Scene = {
  bot: Bot; t: number; host: Rect; left: number; top: number; w: number;
  toward: 'point-l' | 'point-r';
  cue: (act: Act) => void;
  /** The host plays a SHARED skit; resolves when it's done. */
  hostSkit: (name: string) => Promise<unknown>;
  face: () => void;
  /** Fly to a spot `f` of the way from his spot toward the host (0 = his spot), `dy` up/down. */
  lean: (f: number, ms: number, dy?: number) => Promise<void>;
};

const GREETINGS: Record<string, (s: Scene) => Promise<void>> = {
  // The meme: both spot each other, then point at each other and freeze.
  async pointing({ bot, t, toward, cue, face }) {
    setMood(bot, 'alert'); face(); bot.ant.v += 9;
    cue({ mood: ['alert'], hop: 9 });
    await step(t, 900);
    say(bot.svg, '…wait.', 900);
    await step(t, 1000);
    setMood(bot, 'alert', toward); bot.ant.v += 6;
    cue({ mood: ['alert', 'point'], hop: 6 });
    await step(t, 350);
    say(bot.svg, pickOne(['You’re me?!', 'Hey, you’re ME!', 'Which one of us is real?']), 1500);
    await step(t, 1600);
    cue({ mood: ['alert', 'point'], say: pickOne(['No, YOU’RE me!', 'I was here first!', 'I’m the original!']), ms: 1600 });
    await step(t, 2200);
    setMood(bot, 'embarrassed');
    cue({ mood: ['embarrassed'] });
    say(bot.svg, pickOne(['Okay, this is weird.', 'This site isn’t big enough for two of us.', 'Let’s… never do that again.']), 1700);
    await step(t, 1900);
    cue({ mood: ['waving'], say: 'Welcome home!', ms: 1400 });
    setMood(bot, 'happy');
    await step(t, 1500);
  },
  // The host copies every move; the guest checks for glass.
  async mirror({ bot, t, toward, cue, face, lean }) {
    face();
    for (const m of [{ mood: ['waving'] }, { mood: ['happy'], hop: 10 }, { mood: [toward] }, { mood: ['stretch'] }]) {
      setMood(bot, ...m.mood); if (m.hop) bot.ant.v += m.hop;
      await step(t, 450);
      cue({ mood: m.mood.map((c) => (c === toward ? 'point' : c)), hop: m.hop }); // same move, mirrored
      await step(t, 650);
    }
    setMood(bot, 'interested');
    cue({ mood: ['interested'] });
    say(bot.svg, 'Is that… a mirror?', 1500);
    await step(t, 1600);
    await lean(0.25, 350);                                  // tap the glass
    setMood(bot, toward);
    cue({ mood: ['startle', 'scared'], hop: 12, say: 'Hey!', ms: 1000 });
    await step(t, 250);
    setMood(bot, 'startle', 'scared'); bot.ant.v += 12;
    await lean(0, 400);
    say(bot.svg, 'Not a mirror.', 1300);
    setMood(bot, 'embarrassed');
    cue({ mood: ['embarrassed'] });
    await step(t, 1500);
  },
  async highfive({ bot, t, host, toward, cue, face, lean }) {
    setMood(bot, 'happy'); face();
    say(bot.svg, pickOne(['Hey, it’s me from the website!', 'I’m home!', 'Hi, me!']), 1500);
    await step(t, 1600);
    cue({ mood: ['waving'], say: pickOne(['Hey, me from the browser!', 'Welcome back!', 'Where’ve you been?']), ms: 1500 });
    await step(t, 1700);
    setMood(bot, toward);
    cue({ mood: ['point'] });
    await step(t, 300);
    await lean(0.45, 300, -6);
    const a = rectOf(bot.svg);
    sparks((a.left + a.width / 2 + host.left + host.width / 2) / 2, Math.min(a.top, host.top) + Math.min(a.height, host.height) * 0.25);
    bot.ant.v += 12;
    cue({ mood: ['happy'], hop: 12, say: 'High five!', ms: 1200 });
    setMood(bot, 'happy');
    await lean(0, 450);
    await step(t, 1200);
  },
};

const ACTIVITIES: Record<string, (s: Scene) => Promise<void>> = {
  // Coffee together: same skit, same time, then a toast.
  async coffee({ bot, t, cue, hostSkit, face }) {
    face();
    say(bot.svg, pickOne(['Coffee break?', 'Cup of oil? I mean coffee.']), 1300);
    await step(t, 1300);
    cue({ mood: ['happy'], say: 'Always.', ms: 1000 });
    await step(t, 900);
    await Promise.all([skits.drink.fn(bot, t), hostSkit('drink')]);
    setMood(bot, 'happy'); face();
    cue({ mood: ['happy'], say: 'Ahh.', ms: 1000 });
    say(bot.svg, 'Ahh.', 1000);
    await step(t, 1100);
  },
  // Yawns are contagious, even for robots.
  async yawn({ bot, t, cue, hostSkit, face }) {
    await skits.yawn.fn(bot, t);
    setMood(bot);
    await hostSkit('yawn');
    face();
    say(bot.svg, 'Stop that, it’s contagious.', 1500);
    await step(t, 1300);
    cue({ mood: ['embarrassed'], say: 'You started it!', ms: 1300 });
    await step(t, 1400);
  },
  async sneeze({ bot, t, cue, hostSkit, face }) {
    await skits.sneeze.fn(bot, t);
    setMood(bot);
    cue({ mood: ['happy'], say: 'Bless you!', ms: 1100 });
    await step(t, 1200);
    await hostSkit('sneeze');
    face();
    say(bot.svg, 'Bless you!', 1100);
    await step(t, 900);
    setMood(bot, 'happy'); bot.ant.v += 8;
    cue({ mood: ['happy'], hop: 8 });
    await step(t, 900);
  },
  async stretch({ bot, t, cue, hostSkit, face }) {
    face();
    say(bot.svg, 'Stretch break! And… reach!', 1500);
    cue({ mood: ['happy'] });
    await step(t, 1200);
    await Promise.all([skits.stretch.fn(bot, t), hostSkit('stretch')]);
    setMood(bot, 'happy'); face();
    cue({ mood: ['happy'], say: 'Much better.', ms: 1200 });
    await step(t, 1300);
  },
  // Dance-off: they take turns, then dance together.
  async dance({ bot, t, cue, face }) {
    face();
    say(bot.svg, pickOne(['Dance-off!', 'Hit it!']), 1100);
    await step(t, 1000);
    for (let i = 0; i < 3; i++) { setMood(bot, 'dancing'); note(bot.svg); bot.ant.v += 6; await step(t, 500); }
    setMood(bot); face();
    for (let i = 0; i < 3; i++) { cue({ mood: ['dancing'], hop: 6 }); await step(t, 500); }
    cue({ mood: [] });
    say(bot.svg, 'Together!', 900);
    for (let i = 0; i < 5; i++) {
      setMood(bot, 'dancing'); note(bot.svg); cue({ mood: ['dancing'], hop: i % 2 ? 6 : 0 });
      await step(t, 550);
    }
    setMood(bot, 'happy'); face();
    cue({ mood: ['happy'], say: pickOne(['We should start a band.', 'Nailed it.']), ms: 1400 });
    await step(t, 1500);
  },
  // Hide and seek: he ducks off screen, the host looks around, he pops back. Boo.
  async hideSeek({ bot, t, cue, face, left, top, w }) {
    face();
    say(bot.svg, 'Hide and seek! Count to three!', 1400);
    await step(t, 1300);
    cue({ mood: ['embarrassed'], look: 'down', say: 'One… two…', ms: 1600 });
    const vw = document.documentElement.clientWidth;
    const away = left + w / 2 < vw / 2 ? -w - 60 : vw + 60;  // out his own side
    await flyTo(toOffset(away, top), 700);
    await step(t, 900);
    cue({ mood: ['interested'], look: 'left', say: 'Three! Ready or not…', ms: 1300 });
    await step(t, 1200);
    cue({ mood: ['interested'], look: 'right' });
    await step(t, 900);
    cue({ mood: ['interested'], look: 'up', say: 'Hmm.', ms: 800 });
    await step(t, 900);
    await flyTo(toOffset(left, top), 500);                   // pops back in
    setMood(bot, 'happy'); face(); bot.ant.v += 10;
    say(bot.svg, 'Boo!', 900);
    cue({ mood: ['startle', 'scared'], hop: 14 });
    await step(t, 900);
    cue({ mood: ['embarrassed'], say: pickOne(['Not fair, you left the page!', 'I knew you were there.']), ms: 1500 });
    await step(t, 1600);
  },
  // Story time: both read, one spoils the ending.
  async story({ bot, t, cue, face }) {
    face();
    say(bot.svg, 'Story time?', 1100);
    await step(t, 1000);
    setMood(bot, 'hold-book', 'reading');
    cue({ mood: ['hold-book', 'reading'], look: 'down' });
    bot.flightLook = LOOK.down;
    await step(t, 2800);
    say(bot.svg, pickOne(['Spoiler: the robot wins.', 'Oh no, page 404 is missing.']), 1500);
    await step(t, 800);
    cue({ mood: ['hold-book', 'embarrassed'], say: 'Hey!', ms: 900 });
    await step(t, 1300);
  },
};

let greeted = false;
const recent: string[] = [];

/** The guest's skit: fly up to the host and play a greeting (first time) or an activity. */
async function meetGuest(bot: Bot, t: number) {
  const host = await findHost();
  if (!host) return;
  const started = reply('started', 3000);
  send({ to: 'host', cue: 'start' });
  if (!(await started)?.ok) return;
  onCleanup(() => send({ to: 'host', cue: 'end' }));

  // Beside the host, level with it, on the side with more room.
  const { width: w, height: h } = origin();
  const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
  const gap = Math.max(24, host.width * 0.15);
  const left = vw - (host.left + host.width) >= host.left ? Math.min(vw - w - 4, host.left + host.width + gap) : Math.max(4, host.left - w - gap);
  const top = Math.min(vh - h - 4, Math.max(4, host.top + host.height - h));
  await flyTo(toOffset(left, top), 1000);
  await step(t, 150);

  const hostMid = mid(host);
  const s: Scene = {
    bot, t, host, left, top, w,
    toward: hostMid.x > left + w / 2 ? 'point-r' : 'point-l',
    cue: (act) => send({ to: 'host', cue: 'act', act, guest: rectOf(bot.svg) }),
    hostSkit: (name) => { const done = reply('done', 15000); s.cue({ skit: name }); return done; },
    face: () => lookAt(bot, hostMid.x, hostMid.y),
    lean: (f, ms, dy = 0) => flyTo(toOffset(left + (hostMid.x - (left + w / 2)) * f, top + dy), ms),
  };
  const book = greeted ? ACTIVITIES : GREETINGS;
  const name = pickOne(Object.keys(book).filter((n) => !recent.includes(n)));
  recent.unshift(name); recent.length = Math.min(recent.length, 3);
  greeted = true;
  await book[name](s);

  setMood(bot);
  lookAt(bot, null);
  send({ to: 'host', cue: 'end' });
  void goToSpot();
}
skits.meetGuest = { fn: meetGuest, dock: false, big: false, auto: false, anyPose: true };
