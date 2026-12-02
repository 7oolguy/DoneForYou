// Pip on any page. Runs in every http(s) tab, but he's only visible in the one the
// service worker says he's in (the active tab of the focused window).
// He lives in a closed shadow root: page CSS can't reach him and his can't leak out.
import { configure } from '@dfy/pip-core/config';
import { addBot, fly, reduced } from '@dfy/pip-core/mascot';
import { pilot, flyTo } from '@dfy/pip-core/pilot';
import '@dfy/pip-core/brain'; // registers the roaming brain (starts when he docks)
import { enableThrowing } from '@dfy/pip-core/throw';
import { say } from '@dfy/pip-core/fx';
import { PIP_SVG, PIP_VIEWBOX } from '@dfy/pip-core/body';
import css from '@dfy/pip-core/pip.css';
import { load, DEFAULTS, type Msg, type Where } from './settings';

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

let active = false;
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

// ---- Arrive / leave -----------------------------------------------------------------
const allowedHere = () => !settings.paused && !settings.hidden.includes(location.hostname);

function arrive() {
  if (active || retired || !allowedHere()) return;
  active = true;
  if (!host.isConnected) document.documentElement.append(host);
  host.style.display = 'block';
  fly(svg, true, false); // docked: the brain takes over, corner spot first
  if (reduced) return;
  // Fly in from past the right edge, as if he just came over from the last tab.
  pilot.pos = { x: 180, y: 0 };
  void flyTo({ x: 0, y: 0 }, 1300);
}

function leave() {
  if (!active) return;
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
  settings = { paused: false, hidden: settings.hidden.filter((h) => h !== location.hostname) };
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

chrome.runtime.onMessage.addListener((msg: Msg, _sender, reply) => {
  if (retired) return; // a newer copy answers for this tab
  if (msg.type === 'pip:arrive') arrive();
  else if (msg.type === 'pip:leave') leave();
  else if (msg.type === 'pip:call') { summon(); reply(true); }
  else if (msg.type === 'pip:where') reply({ host: location.hostname, active } satisfies Where);
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  for (const [k, { newValue }] of Object.entries(changes)) (settings as Record<string, unknown>)[k] = newValue ?? DEFAULTS[k as keyof typeof DEFAULTS];
  if (!allowedHere()) leave();
  else void hello();
});

void load().then((s) => { settings = s; return hello(); });
