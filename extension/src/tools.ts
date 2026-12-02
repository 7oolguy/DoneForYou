// Page tools, the heavy part: injected into the tab only when you click a tool in the popup
// (so the per-page content script stays small). Pure work, no Pip: it registers
// globalThis.__pipTools for the content script, which plays Pip's part (tool-moves.ts).
// Runs locally in your tab; nothing is sent anywhere.
import { Readability } from '@mozilla/readability';
import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';

export type PipTools = typeof tools;

/** Safe file name from a page title. */
export const fileName = (title: string, ext: string) =>
  `${(title || location.hostname).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'page'}.${ext}`;

const tools = {
  /** The page's main article as Markdown (Readability picks the article, Turndown converts). Null when no article is found. */
  markdown(): { title: string; md: string } | null {
    const doc = document.cloneNode(true) as Document;      // Readability mutates what it reads
    const article = new Readability(doc, { keepClasses: false }).parse();
    if (!article?.content) return null;
    const td = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-' });
    td.use(gfm);                                            // tables, strikethrough, task lists
    td.remove(['script', 'style', 'noscript', 'iframe']);
    const title = article.title || document.title;
    const meta = [`Source: ${location.href}`, article.byline ? `By: ${article.byline}` : '', `Saved: ${new Date().toISOString().slice(0, 10)}`].filter(Boolean);
    const md = `# ${title}\n\n> ${meta.join('  \n> ')}\n\n${td.turndown(article.content)}\n`;
    return { title, md };
  },

  /**
   * The page's saveable video: a <video> playing a plain file (http(s) .mp4/.webm...).
   * Streams (blob: / MediaSource, used by YouTube and DRM players) can't be saved: the
   * file never exists as a whole, so those are reported instead.
   */
  video(): { url: string; name: string; el: HTMLVideoElement } | { reason: 'none' | 'stream' } {
    const vids = [...document.querySelectorAll('video')];
    if (!vids.length) return { reason: 'none' };
    const src = (v: HTMLVideoElement) => v.currentSrc || v.src || v.querySelector('source[src]')?.getAttribute('src') || '';
    const area = (v: HTMLVideoElement) => { const r = v.getBoundingClientRect(); return r.width * r.height; };
    const files = vids.map((v) => ({ v, url: new URL(src(v) || 'about:blank', location.href) }))
      .filter(({ url }) => url.protocol === 'https:' || url.protocol === 'http:')
      .sort((a, b) => Number(!b.v.paused) - Number(!a.v.paused) || area(b.v) - area(a.v)); // playing, then biggest
    if (!files.length) return { reason: 'stream' };
    const { v, url } = files[0];
    const ext = url.pathname.match(/\.(mp4|webm|ogv|mov|m4v)$/i)?.[1] ?? 'mp4';
    return { url: url.href, name: fileName(document.title, ext), el: v };
  },

  /**
   * Stitch viewport captures into one full-page PNG. `capture` returns the visible tab as
   * a data URL; `prepare(i)` scrolls to slice i and returns the scroll offset reached.
   */
  async stitch(slices: number, prepare: (i: number) => Promise<number>, capture: () => Promise<string>, size: { w: number; h: number; vh: number }) {
    const dpr = devicePixelRatio || 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(size.w * dpr);
    canvas.height = Math.round(size.h * dpr);
    const ctx = canvas.getContext('2d')!;
    for (let i = 0; i < slices; i++) {
      const y = await prepare(i);
      const img = new Image();
      img.src = await capture();
      await img.decode();
      ctx.drawImage(img, 0, Math.round(y * dpr), img.width, img.height);
    }
    return new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('toBlob'))), 'image/png'));
  },

  fileName,
};

(globalThis as unknown as { __pipTools: PipTools }).__pipTools = tools;
