import toolsJson from './tools.json';
import { ptBR } from './tools.pt-br';
import type { Lang } from '../i18n';

/** Where a tool can be downloaded/installed from. */
export interface Platform {
  label: string;      // e.g. "macOS (Apple Silicon)", "Chrome Web Store"
  file?: string;      // release asset name, for binaries
  size?: string;      // e.g. "4.2 MB"
  sha256?: string;    // checksum of `file`
  url?: string;       // direct download URL of `file` (a GitHub Release asset)
  store?: string;     // official store URL instead of a file
}

/** One published tool or project shown on the site. */
export interface Tool {
  slug: string;
  name: string;
  summary: string;    // one line: what it saves you from doing
  description: string; // two lines at most: what it does, shown up front
  details?: string;    // the longer explanation, folded behind "More details"
  kind: 'Web app' | 'Desktop app' | 'CLI' | 'Browser extension' | 'Script' | 'Library';
  icon: 'tabs' | 'table' | 'palette' | 'file' | 'image' | 'path';
  appIcon?: string;   // the tool's real app icon (path under public/, without the base), shown instead of `icon`
  tags: string[];
  version: string;
  license: string;
  updated: string;    // ISO date
  touches: string[];  // what it reads/writes/needs (permissions with reasons)
  data: string;       // what it collects
  install: { title: string; code?: string; source?: boolean }[];  // source: folded under "Run from source"
  changelog: { version: string; date: string; notes: string }[];
  platforms: Platform[];
  repo?: string;
  highlights?: string[];      // 2–4 short selling points, shown as chips on the spotlight and tool page
  visual?: 'upscale';         // custom showcase in ToolVisual.astro; omitted = the icon, large
  screenshot?: { src: string; alt: string };  // real screenshot (path under public/), shown when there is no `visual`
  example?: boolean;  // demo entry: shown with an "Example" badge, downloads are mocked
  wip?: boolean;      // still being built: "Work in progress" badge, no release yet (build from source)
}

/**
 * The catalog, newest first: the first entry gets the home-page spotlight.
 * Binaries come only from each tool's GitHub Releases; checksums are copied
 * from the release's .sha256 file. `example: true` marks made-up demo entries (mocked downloads).
 *
 * Data lives in tools.json so the dev-only /admin page (src/admin) can write it; edit it there or by hand.
 * copy-full-path install: one action per step: the app has no window, so first-timers get lost
 * between Gatekeeper and the extension toggle.
 */
export const tools = toolsJson as Tool[];

export const toolBySlug = (slug: string) => tools.find((t) => t.slug === slug);

/** The catalog in a site language: Portuguese text from tools.pt-br.json laid over the English entries. */
export function toolsFor(lang: Lang): Tool[] {
  if (lang === 'en') return tools;
  return tools.map((t) => {
    const p = ptBR[t.slug];
    if (!p) return t;
    const { install, changelog, platforms, screenshotAlt, ...text } = p;
    return {
      ...t, ...text,
      install: t.install.map((s, i) => ({ ...s, title: install?.[i] ?? s.title })),
      changelog: t.changelog.map((c) => ({ ...c, notes: changelog?.[c.version] ?? c.notes })),
      platforms: t.platforms.map((pl, i) => ({ ...pl, label: platforms?.[i] ?? pl.label })),
      screenshot: t.screenshot && { ...t.screenshot, alt: screenshotAlt ?? t.screenshot.alt },
    };
  });
}
