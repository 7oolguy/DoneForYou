// Pip on any page. Runs in every http(s) tab, but he's only visible in the one the
// service worker says he's in (the active tab of the focused window).
// He lives in a closed shadow root: page CSS can't reach him and his can't leak out.
import { configure } from '@dfy/pip-core/config';
import { addBot, fly, reduced, rebindBot } from '@dfy/pip-core/mascot';
import { resolveCharacter, checkCharacter, aiPrompt, BUILT_IN, type Character } from '@dfy/pip-core/character';
import { pilot, flyTo } from '@dfy/pip-core/pilot';
import '@dfy/pip-core/brain'; // registers the roaming brain (starts when he docks)
import { enableThrowing } from '@dfy/pip-core/throw';
import { say } from '@dfy/pip-core/fx';
import { runTrick, abortTrick, mayPlay, TRICKS, type TrickName } from '@dfy/pip-core/tricks';
import { startSkits, forcePlay, skits } from '@dfy/pip-core/skits';
import { startMoreTriggers, onPipClicks } from '@dfy/pip-core/skits-more';
import { startFunTriggers } from '@dfy/pip-core/skits-fun';
import { PIP_SVG, PIP_VIEWBOX } from '@dfy/pip-core/body';
import css from '@dfy/pip-core/pip.css';
import { load, DEFAULTS, type Msg, type Where } from './settings';
import { startCoins, spawnCoin } from '@dfy/pip-core/coins';
import { onWallet, dress, wearing } from '@dfy/pip-core/wallet';
import { setWornCheck } from '@dfy/pip-core/skits-fun';
import { connectWallet } from './wallet-store';
import { runTool } from './tool-moves';
import * as agentPage from './agent/page';
import { perform } from './agent/scenes';
import { startWatching } from './watch';
import { startBehaviors } from './behaviors';
import type { AgentMsg, Action } from './agent/protocol';
import { skitState } from '@dfy/pip-core/skits';

// ---- Mount ----------------------------------------------------------------------
// An older copy of this script may still run here (the extension was reloaded, or the
// popup injected us into a tab that already had one): tell it to step down first, and
// drop any Pip it left behind.
document.dispatchEvent(new CustomEvent('pip:retire'));
document.querySelectorAll('pip-host').forEach((el) => el.remove());

// A custom element, so no page rule written for div/span hits it; `all: initial` blocks
// inherited styles. The host is 0x0: his svg is position:fixed (docked) inside it.
const host = document.createElement('pip-host');
host.style.cssText = 'all: initial; position: fixed; top: 0; left: 0; width: 0; height: 0; z-index: 2147483647; pointer-events: none; display: none;';
const root = host.attachShadow({ mode: 'closed' });
root.innerHTML = `<style>${css}
svg.mascot { pointer-events: auto; }
</style><div class="fx"></div><svg class="mascot" data-dock viewBox="${PIP_VIEWBOX}" role="img" aria-label="Pip, the DoneForYou robot">${PIP_SVG}</svg>`;
const svg = root.querySelector<SVGSVGElement>('svg.mascot')!;
const fx = root.querySelector<HTMLElement>('.fx')!;

// Page layers: things anchored to the page (a hammock under a card, marks on your
// selection, coins) live in his shadow root too, in layers shifted by the scroll offset
// so they move with the content. One layer per stacking level (Pip himself is at 50).
const pageLayers = new Map<number, HTMLElement>();
const follow = (l: HTMLElement) => { l.style.transform = `translate(${-scrollX}px, ${-scrollY}px)`; };
function pageLayer(z: number) {
  let l = pageLayers.get(z);
  if (!l) {
    l = document.createElement('div');
    l.style.cssText = `position: fixed; left: 0; top: 0; width: 0; height: 0; z-index: ${z}; pointer-events: none;`;
    root.append(l);
    pageLayers.set(z, l);
    follow(l);
  }
  return l;
}
addEventListener('scroll', () => pageLayers.forEach(follow), { passive: true });

let active = false;
let arrivedAt = 0; // when he last arrived in this tab (trick cadence grows with your stay)
let retired = false;
let settings = DEFAULTS;

// Generic page map: any site's boxes, headings and footer. elementsFromPoint() sees the
// shadow host (not his svg), so that's what the clear-spot probe must ignore.
configure({
  cards: 'article, aside, figure, img, video, pre, table, blockquote, [class*="card" i], [class*="panel" i], [class*="tile" i]',
  perches: 'h1, h2, h3',
  content: 'main, [role="main"], article',
  headings: 'h2, h3',
  landmarks: 'h1, h2, footer',
  footer: 'footer, [role="contentinfo"]',
  ignore: 'pip-host',
  fxLayer: () => fx,
  pageLayer,
  off: () => !active,
});

const bot = addBot(svg);

// Grab and throw him (motion-sensitive users get a still Pip: no physics).
if (!reduced) enableThrowing(bot);

/** Hop and wave. */
function hop() {
  if (reduced) return;
  svg.classList.remove('happy');
  void svg.getBoundingClientRect(); // restart the animation
  svg.classList.add('happy');
  bot.ant.v += 6;
  setTimeout(() => svg.classList.remove('happy'), 900);
}
// Click: hop and wave (the site uses a docked click for "back to top"; here he just says hi).
svg.addEventListener('click', hop);

// ---- Skits (the same ones as on the DoneForYou site) -----------------------------------
// Ambient moments and big skits on their own schedule, plus their page triggers (theme
// switch, cursor tag, Konami / typing "pip", link signs, copy, coming back to the tab...).
// He's always docked here, so a forced skit needs no preparing.
const play = (name: string) => forcePlay(name);
startSkits();
startMoreTriggers(play);
startFunTriggers();
startWatching(() => active); // movie night: he watches videos you play
startBehaviors(() => active); // music, lost pages, forms you send, reading along

// ---- Wallet: coins, wardrobe, paid tricks (separate from the site's tokens) -------------
// Coins land on cards now and then; he collects them (or you click them first). What you
// bought in the popup is what he wears, in every tab.
startCoins();
setWornCheck(wearing);
onWallet((e) => {
  dress(svg);
  if (e.unlocked.length && active) say(svg, e.unlocked.length > 1 ? 'Milestones!' : 'Milestone!', 1800);
});
void connectWallet().then(() => dress(svg));

// ---- Character (picked in the popup; built-in or imported) -----------------------------
// Same rig, other drawing: swap the svg's insides and re-find its parts. Imported drawings
// are re-cleaned on every load (character.ts), and one that draws far outside the rig's box
// (it could cover the page and catch your clicks) is replaced by Pip.
const CHAR_DEFAULTS = { character: 'pip', characters: [] as Character[] };
let drawn = '';
function draw(c: Character) {
  if (drawn === c.id) return;
  drawn = c.id;
  svg.innerHTML = c.svg;
  rebindBot(bot);
  dress(svg);
  if (host.style.display !== 'none') checkSize();
}
function checkSize() {
  if (drawn === 'pip') return;
  const b = svg.querySelector<SVGGraphicsElement>('.hop')?.getBBox();
  const tooBig = !b || b.x < 110 - 120 || b.y < 40 - 150 || b.x + b.width > 350 + 120 || b.y + b.height > 342 + 150;
  if (tooBig) draw(BUILT_IN[0]);
}
async function applyCharacter() {
  const { character, characters } = await chrome.storage.local.get(CHAR_DEFAULTS) as typeof CHAR_DEFAULTS;
  draw(resolveCharacter(character, characters));
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && ('character' in changes || 'characters' in changes)) { drawn = ''; void applyCharacter(); }
});
void applyCharacter().catch(() => {});
// Rapid clicks: 4 = giggles, 9 = grumpy.
let clicks = 0, clickTimer = 0;
svg.addEventListener('click', () => {
  clicks++;
  onPipClicks(clicks, play);
  clearTimeout(clickTimer);
  clickTimer = window.setTimeout(() => { clicks = 0; }, 600);
});

// ---- Arrive / leave -----------------------------------------------------------------
const allowedHere = () => !settings.paused && !settings.hidden.includes(location.hostname);

function arrive() {
  if (active || retired || !allowedHere()) return;
  active = true;
  arrivedAt = performance.now();
  if (!host.isConnected) document.documentElement.append(host);
  host.style.display = 'block';
  checkSize(); // a character drawn while hidden couldn't be measured
  fly(svg, true, false); // docked: the brain takes over, corner spot first
  if (reduced) return;
  // Fly in from past the right edge, as if he just came over from the last tab.
  pilot.pos = { x: 180, y: 0 };
  void flyTo({ x: 0, y: 0 }, 1300);
}

function leave() {
  if (!active) return;
  abortTrick('leave'); // puts the page back before he goes
  active = false;
  fly(svg, false, false); // undocked: brain loop stops, pilot lets go
  host.style.display = 'none';
}

/**
 * "Call Pip" from the popup: whatever kept him away (paused, hidden on this site) is
 * lifted, and if he's already here but lost (thrown off, stuck behind something) he flies
 * back into view and waves. The popup also saves the settings; applying them here first
 * means the call doesn't wait for the storage event.
 */
function summon() {
  settings = { ...settings, paused: false, hidden: settings.hidden.filter((h) => h !== location.hostname) };
  if (!active) { arrive(); setTimeout(() => say(svg, 'Here!', 1200), reduced ? 0 : 1400); return; }
  void flyTo({ x: 0, y: 0 }, 900).then(() => { hop(); say(svg, 'Here!', 1200); });
}

/** Step down for a newer copy of this script (or because the extension is gone). */
function retire() {
  if (retired) return;
  leave();
  retired = true;
  host.remove();
}
document.addEventListener('pip:retire', retire);

/** Ask the worker whether this tab is where Pip should be. */
const hello = () => chrome.runtime.sendMessage<Msg, boolean>({ type: 'pip:hello' })
  .then((home) => (home ? arrive() : leave()))
  .catch(retire); // extension reloaded/removed: this orphaned copy goes away

chrome.runtime.onMessage.addListener((msg: Msg | AgentMsg, _sender, reply) => {
  if (retired) return; // a newer copy answers for this tab
  // Agent mode (side panel): run an action, describe one for its confirm card, or settle.
  if (msg.type === 'pip:agent') {
    if (msg.op === 'run') { void perform(msg.action, agentPage.run, agentPage.element, active, agentPage.lastMatches).then(reply); return true; }
    if (msg.op === 'resolve') { reply(agentPage.lookup(msg.query)); return; }
    if (msg.op === 'describe') {
      const d = agentPage.describe(msg.action);
      if ('error' in d) reply(d); else { if (active) agentPage.point(bot, d.el); reply({ text: d.text }); }
      return;
    }
    agentPage.settle(bot); reply(true); return;
  }
  if (msg.type === 'pip:arrive') arrive();
  else if (msg.type === 'pip:leave') leave();
  else if (msg.type === 'pip:call') { summon(); reply(true); }
  else if (msg.type === 'pip:play') { void play(msg.skit).then(reply); return true; } // a trick paid in the popup
  else if (msg.type === 'pip:tool') { void runTool(msg.tool, { svg, host, here: active }).then(reply); return true; }
  else if (msg.type === 'pip:panel') { reply(panel(msg.open !== false, msg.tabId)); }
  else if (msg.type === 'pip:where') reply({ host: location.hostname, active } satisfies Where);
});

// ---- Ask Pip in the page (Safari: no side panel API) ------------------------------------
// The panel page (agent.html, web-accessible in that build) framed at the right edge, in
// his shadow root so page CSS can't touch the frame. It closes itself via 'pip:panel'.
let panelFrame: HTMLIFrameElement | null = null;
function panel(open: boolean, tabId?: number) {
  if (!__PIP_SAFARI__) return false;
  if (!open) { panelFrame?.remove(); panelFrame = null; return true; }
  if (panelFrame || tabId === undefined) return !!panelFrame;
  panelFrame = document.createElement('iframe');
  panelFrame.src = chrome.runtime.getURL(`agent.html?tab=${tabId}`);
  panelFrame.title = 'Ask Pip';
  panelFrame.style.cssText = 'position: fixed; top: 12px; right: 12px; bottom: 12px; width: min(380px, calc(100vw - 24px)); border: 0; border-radius: 14px; box-shadow: 0 12px 40px rgba(0,0,0,.28); pointer-events: auto; z-index: 60; background: transparent; color-scheme: normal;';
  root.append(panelFrame);
  return true;
}

// ---- Tricks -------------------------------------------------------------------------
// Adaptive cadence. Rare when he's just arrived on a page, more often the longer you
// stay with him there; every trick you cancelled (scroll/click/key mid-trick) in the
// last 30 minutes halves the chance. Never while you're active (mayPlay: 8 s of quiet),
// at least 30 s between tricks, never on login/payment pages (hands.ts).
// Expected: ~1 per 4 min at first, ~1 per 2 min after a minute, ~1 per minute after 3.
const CANCEL_WINDOW = 30 * 60_000;
let lastTrick = -Infinity;
const recentCancels = async () => ((await chrome.storage.local.get({ trickCancels: [] })).trickCancels as number[])
  .filter((at) => Date.now() - at < CANCEL_WINDOW);

setInterval(async () => {
  if (!active || !settings.tricks || !mayPlay()) return;
  const now = performance.now();
  if (now - lastTrick < 30_000) return;
  const stay = (now - arrivedAt) / 1000;
  const base = stay < 60 ? 0.04 : stay < 180 ? 0.12 : 0.25;  // per 10 s check
  const cancels = await recentCancels();
  if (Math.random() >= base * 0.5 ** cancels.length) return;
  lastTrick = now;
  if ((await runTrick()) === 'cancelled') void chrome.storage.local.set({ trickCancels: [...cancels, Date.now()].slice(-10) });
}, 10_000);

// Dev builds only (`npm run build -w extension -- --dev`): a bridge for testing from the
// page console. Every call carries the build's random token (extension/dev-token.txt), so
// sites can't use it:
//   document.dispatchEvent(new CustomEvent('pip:dev', { detail: { token, cmd: 'agent', arg: { name: 'find', query: 'Pricing' } } }))
// The answer comes back as 'pip:dev-done' { cmd, result }.
if (__PIP_DEV__) {
  const cmds: Record<string, (arg: any) => unknown> = {
    state: () => ({ active, classes: svg.getAttribute('class'), fx: fx.childElementCount, layers: [...pageLayers.values()].map((l) => l.childElementCount), skit: skitState(), scrollY }),
    agent: (a: Action) => perform(a, agentPage.run, agentPage.element, active, agentPage.lastMatches),
    skit: (name: string) => (name in skits ? play(name) : false),
    trick: (name: string) => runTrick(name in TRICKS ? (name as TrickName) : undefined, true),
    coin: () => spawnCoin(),
    prompt: () => aiPrompt(),
    character: (d: { svg?: string; id?: string }) => {
      const r = d.id ? { ok: true as const, character: BUILT_IN.find((c) => c.id === d.id)!, borrowed: [] } : checkCharacter(d.svg ?? '', 'Test');
      if (r.ok) { drawn = ''; draw(r.character); }
      return r.ok ? { ok: true, borrowed: r.borrowed, drawn } : r;
    },
    reload: () => chrome.runtime.sendMessage({ type: 'pip:dev-reload' }), // reloads the extension from disk
    summon: () => { summon(); return true; },                              // like Call Pip, for this tab
  };
  document.addEventListener('pip:dev', async (e) => {
    const d = (e as CustomEvent<{ token?: string; cmd?: string; arg?: unknown }>).detail;
    if (!d || d.token !== __PIP_DEV_TOKEN__ || !d.cmd || !(d.cmd in cmds)) return;
    let result: unknown;
    try { result = await cmds[d.cmd](d.arg); } catch (err) { result = { error: String(err) }; }
    document.dispatchEvent(new CustomEvent('pip:dev-done', { detail: JSON.parse(JSON.stringify({ cmd: d.cmd, result: result ?? null })) }));
  });
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  const keys = Object.keys(changes).filter((k) => k in DEFAULTS); // not trickCancels etc.
  if (!keys.length) return;
  for (const k of keys) (settings as Record<string, unknown>)[k] = changes[k].newValue ?? DEFAULTS[k as keyof typeof DEFAULTS];
  if (!settings.tricks) abortTrick();
  if (!allowedHere()) leave();
  else void hello();
});

void load().then((s) => { settings = s; return hello(); });
