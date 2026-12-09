// Page tools, Pip's part: each tool you click in the popup plays a little scene while the
// work happens (the heavy work lives in tools.ts, injected on demand).
//   markdown   - reads the page with his book, a document flies off to your downloads
//   pdf        - a sheet rolls out of him ("Printing..."), then Chrome's print dialog
//   screenshot - "Say cheese!", flash, he steps out of frame while the page is captured
//   video      - flies to the video, packs it in a box, the box flies off to your downloads
import { skits, forcePlay, skitState, step, setMood, fromBack, toBack, overlay, MOODS, type SkitName } from '@dfy/pip-core/skits';
import { flyTo, toOffset, origin } from '@dfy/pip-core/pilot';
import { say } from '@dfy/pip-core/fx';
import { touch, revertAll } from '@dfy/pip-core/hands';
import { abortTrick } from '@dfy/pip-core/tricks';
import type { Bot } from '@dfy/pip-core/mascot';
import type { PipTools } from './tools';
import type { Msg } from './settings';

export type ToolName = 'markdown' | 'pdf' | 'screenshot' | 'video';
export type ToolResult = { ok: boolean; note: string };

MOODS.push('hold-book', 'reading', 'hold-box');

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const vw = () => document.documentElement.clientWidth;
const vh = () => document.documentElement.clientHeight;
const tools = () => (globalThis as unknown as { __pipTools?: PipTools }).__pipTools;

const DOC = '<svg viewBox="0 0 30 36" width="100%" height="100%"><path d="M3 2 H20 L27 9 V34 H3 Z" fill="#fffaf2" stroke="#e2572b" stroke-width="2" stroke-linejoin="round"/><path d="M20 2 V9 H27" fill="none" stroke="#e2572b" stroke-width="2" stroke-linejoin="round"/><path d="M8 16 H22 M8 21 H22 M8 26 H17" stroke="#c9c4ba" stroke-width="2" stroke-linecap="round"/></svg>';
const BOX = '<svg viewBox="0 0 34 30" width="100%" height="100%"><rect x="2" y="6" width="30" height="22" rx="2" fill="#d9a066" stroke="#9c6b38" stroke-width="2"/><rect x="14" y="6" width="6" height="22" fill="#e2572b" opacity="0.85"/><path d="M2 12 H32" stroke="#9c6b38" stroke-width="1.5"/></svg>';

// ---- Scenes (registered as skits: they wait their turn and cancel cleanly) --------------
async function toolRead(bot: Bot, t: number) {
  await fromBack(bot, t, 'hold-book');
  setMood(bot, 'hold-book', 'reading');
  bot.flightLook = { x: 0, y: 6 };
  await step(t, 1700);
  setMood(bot, 'hold-book');
  bot.flightLook = null;
  await toBack(bot, t, 'hold-book');
}
async function toolPrint(bot: Bot, t: number) {
  say(bot.svg, 'Printing…', 1500);
  const r = bot.svg.getBoundingClientRect();
  const sheet = overlay(r.left + r.width * 0.3, r.top + r.height * 0.55, r.width * 0.4, r.width * 0.5, DOC);
  sheet.animate([{ transform: 'translateY(-30%) scaleY(0.1)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 900, easing: 'ease-out', fill: 'forwards' });
  bot.ant.v += 4;
  await step(t, 1300);
}
async function toolSnap(bot: Bot, t: number) {
  setMood(bot, 'happy');
  say(bot.svg, 'Say cheese!', 1100);
  bot.flightLook = { x: 0, y: 0 };
  await step(t, 1000);
  const flash = overlay(0, 0, vw(), vh());
  flash.style.background = '#fff';
  flash.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 350, easing: 'ease-out', fill: 'forwards' });
  await step(t, 350);
  setMood(bot);
  bot.flightLook = null;
}
let videoRect: DOMRect | null = null;
async function toolPack(bot: Bot, t: number) {
  if (videoRect) {
    const { width: w, height: h } = origin();
    const left = Math.min(vw() - w, Math.max(0, videoRect.right - w * 0.4)), top = Math.min(vh() - h, Math.max(0, videoRect.top - h * 0.3));
    await flyTo(toOffset(left, top), 900);
  }
  await fromBack(bot, t, 'hold-box');
  say(bot.svg, 'Packing it up!', 1300);
  await step(t, 1200);
  await toBack(bot, t, 'hold-box');
}
Object.assign(skits, {
  toolRead: { fn: toolRead, dock: false, big: false, auto: false, anyPose: true },
  toolPrint: { fn: toolPrint, dock: false, big: false, auto: false, anyPose: true },
  toolSnap: { fn: toolSnap, dock: false, big: false, auto: false, anyPose: true },
  toolPack: { fn: toolPack, dock: false, big: false, auto: false, anyPose: true },
});

/** Play a scene and wait until it's over (skipped when he isn't on this page). */
async function scene(name: SkitName, here: boolean) {
  if (!here || !(await forcePlay(name))) return;
  while (skitState().running) await sleep(100);
}

/** Something flies from him into the bottom-right corner (where downloads show up). */
function toDownloads(svg: SVGSVGElement, html: string) {
  const r = svg.getBoundingClientRect();
  const el = overlay(r.left + r.width * 0.3, r.top + r.height * 0.3, 30, 34, html);
  el.animate([{ transform: 'none' }, { transform: `translate(${vw() - r.left - 60}px, ${vh() - r.top - 40}px) scale(0.35)`, opacity: 0.2 }],
    { duration: 800, easing: 'cubic-bezier(0.5, 0, 0.7, 1)', fill: 'forwards' }).onfinish = () => el.remove();
}

/** Save a blob as a download (a same-origin blob: link, no downloads permission needed). */
function saveBlob(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}

/**
 * Safari (no downloads API): fetch the file here and save it as a blob. Cross-origin files
 * without CORS can't be read, so those open in a new tab instead (save from there).
 */
async function saveFromPage(url: string, name: string) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    saveBlob(await res.blob(), name);
  } catch {
    window.open(url, '_blank', 'noopener');
  }
  return true;
}

// ---- Tools --------------------------------------------------------------------------------
type Ctx = { svg: SVGSVGElement; host: HTMLElement; here: boolean };

async function markdown({ svg, here }: Ctx): Promise<ToolResult> {
  const r = tools()!.markdown();
  if (!r) { if (here) say(svg, 'No article here to save.', 1800); return { ok: false, note: 'No article found on this page.' }; }
  await scene('toolRead', here);
  saveBlob(new Blob([r.md], { type: 'text/markdown;charset=utf-8' }), tools()!.fileName(r.title, 'md'));
  if (here) { toDownloads(svg, DOC); say(svg, 'Saved as Markdown!', 1600); }
  return { ok: true, note: 'Saved as Markdown.' };
}

let printHooked = false;
async function pdf({ host, here }: Ctx): Promise<ToolResult> {
  await scene('toolPrint', here);
  // He (and his coins, marks...) stay out of the printout.
  if (!printHooked) {
    printHooked = true;
    let before = '';
    addEventListener('beforeprint', () => { before = host.style.display; host.style.display = 'none'; });
    addEventListener('afterprint', () => { host.style.display = before; });
  }
  setTimeout(() => print(), 50);
  return { ok: true, note: 'Pick "Save as PDF" in the print dialog.' };
}

/** Full page = scroll and capture one viewport at a time, stitched (Chrome caps captures at 2/s). */
const MAX_PX = 32_000; // canvas height limit (device px)
async function screenshot({ svg, host, here }: Ctx): Promise<ToolResult> {
  abortTrick('user');
  await scene('toolSnap', here);
  const dpr = devicePixelRatio || 1;
  const view = vh(), W = vw();
  const full = document.documentElement.scrollHeight;
  const H = Math.min(full, Math.floor(MAX_PX / dpr));
  const slices = Math.ceil(H / view);
  const startY = scrollY;
  const hostVis = host.style.visibility;
  host.style.visibility = 'hidden';                     // he steps out of the frame
  // After the first slice, fixed/sticky bars (headers, chat bubbles) would repeat in every
  // slice: hidden with reversible animations (the page's styles aren't touched).
  const pinned = [...document.querySelectorAll('body *')].filter((el) => {
    const p = getComputedStyle(el).position;
    return p === 'fixed' || p === 'sticky';
  });
  let lastShot = 0;
  try {
    const blob = await tools()!.stitch(slices, async (i) => {
      scrollTo({ top: i * view, behavior: 'instant' });
      if (i === 1) pinned.forEach((el) => touch(el, [{ visibility: 'hidden' }, { visibility: 'hidden' }], { duration: 1, fill: 'forwards' }));
      await frame(); await frame(); await sleep(250);    // let lazy images and layout settle
      const wait = 600 - (performance.now() - lastShot);  // stay under 2 captures/s
      if (wait > 0) await sleep(wait);
      lastShot = performance.now();
      return scrollY;
    }, async () => {
      const url = await chrome.runtime.sendMessage<Msg, string | null>({ type: 'pip:capture' });
      if (!url) throw new Error('capture');
      return url;
    }, { w: W, h: H, vh: view });
    saveBlob(blob, tools()!.fileName(document.title, 'png'));
    if (here) { toDownloads(svg, DOC); say(svg, full > H ? 'Snap! (it was a long one: top part saved)' : 'Snap!', 1800); }
    return { ok: true, note: full > H ? 'Saved (the page was too long: top part only).' : 'Saved.' };
  } catch {
    if (here) say(svg, "Couldn't take that one.", 1800);
    return { ok: false, note: "Couldn't capture this page." };
  } finally {
    revertAll();
    scrollTo({ top: startY, behavior: 'instant' });
    host.style.visibility = hostVis;
  }
}

async function video({ svg, here }: Ctx): Promise<ToolResult> {
  const v = tools()!.video();
  if ('reason' in v) {
    const note = v.reason === 'none' ? 'No video on this page.' : "This video streams in pieces (like YouTube): there's no file to save.";
    if (here) say(svg, v.reason === 'none' ? 'No video here.' : 'This one streams. Can’t box it.', 2000);
    return { ok: false, note };
  }
  videoRect = v.el.getBoundingClientRect();
  await scene('toolPack', here);
  videoRect = null;
  const ok = __PIP_SAFARI__ ? await saveFromPage(v.url, v.name)
    : await chrome.runtime.sendMessage<Msg, boolean>({ type: 'pip:download', url: v.url, filename: v.name }).catch(() => false);
  if (here) { if (ok) toDownloads(svg, BOX); say(svg, ok ? 'On its way to your downloads!' : 'The download didn’t start.', 1800); }
  return { ok, note: ok ? 'Downloading.' : "The download didn't start." };
}

const TOOLS = { markdown, pdf, screenshot, video };

/** Run a page tool. `here` = he's on this page (plays the scenes); the work happens either way. */
export async function runTool(tool: ToolName, ctx: Ctx): Promise<ToolResult> {
  if (!tools()) return { ok: false, note: 'Tools not loaded. Try again.' };
  return TOOLS[tool](ctx);
}
