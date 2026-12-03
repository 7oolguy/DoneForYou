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
 */
export const tools: Tool[] = [
  {
    slug: 'copy-full-path',
    name: 'Copy Full Path',
    summary: 'Puts “Copy Full Path” right in Finder’s right-click menu.',
    description: 'Adds “Copy Full Path” to Finder’s right-click menu. Right-click files, folders or empty space, and the paths go to your clipboard.',
    details: 'Getting a file’s path on a Mac means remembering ⌥⌘C, or holding Option at the right moment, or digging through Quick Actions. Copy Full Path adds one plain item to the top level of Finder’s right-click menu. Right-click files or folders and their full paths go to the clipboard, one per line. Right-click empty space in a window and you get that folder’s path. It works on every disk, external drives and network shares included. It’s a tiny Finder Sync extension (about 41 KB, universal) that only wakes up when Finder builds the menu.',
    kind: 'Desktop app', icon: 'path', tags: ['finder', 'clipboard', 'macos', 'swift'],
    version: '1.0.1', license: 'MIT', updated: '2026-12-02',
    touches: [
      'Paths of what you right-click, only when you choose the item.',
      'Your clipboard: replaced with those paths.',
      'Finder: one menu item. Sandboxed, no network.',
    ],
    data: 'Nothing.',
    install: [
      // One action per step: the app has no window, so first-timers get lost between Gatekeeper and the extension toggle.
      { title: 'Needs macOS 13 or newer (Apple Silicon or Intel). Download the zip, unzip it and drag CopyFullPath.app into your Applications folder.' },
      { title: 'Double-click the app. macOS blocks it the first time because it isn’t notarized yet: click Done.' },
      { title: 'Open System Settings → Privacy & Security, scroll down and click Open Anyway next to CopyFullPath. Confirm with your password or Touch ID.' },
      { title: 'The app opens the extension settings for you. Turn on Copy Full Path. (To find it yourself: on macOS 15 or newer, System Settings → General → Login Items & Extensions → Extensions; on macOS 13–14, Privacy & Security → Extensions → Added Extensions.)' },
      { title: 'Done. The app has no window: it lives in Finder. Right-click files or folders and choose Copy Full Path to copy their paths, one per line. Right-click empty space in a window to copy that folder’s path.' },
      { title: 'If the item doesn’t show up, restart Finder from Terminal:', code: 'killall Finder' },
      { source: true, title: 'Or build from source (needs Xcode):', code: 'git clone https://github.com/7oolguy/CopyFullPath.git && cd CopyFullPath && ./build.sh install' },
    ],
    changelog: [
      { version: '1.0.1', date: '2026-12-02', notes: 'Universal build: runs natively on Apple Silicon and Intel Macs.' },
      { version: '1.0.0', date: '2026-12-02', notes: 'First release: Copy Full Path in Finder’s main right-click menu, for selected items or the current folder.' },
    ],
    platforms: [
      { label: 'macOS (Apple Silicon + Intel)', file: 'CopyFullPath-1.0.1-macos-universal.zip', size: '41 KB', url: 'https://github.com/7oolguy/CopyFullPath/releases/download/v1.0.1/CopyFullPath-1.0.1-macos-universal.zip', sha256: 'ed042b12d14e98ad5a5a008c53c332e620b8cb4f201b14b19240454fc208e101' },
      { label: 'Source code (GitHub)', store: 'https://github.com/7oolguy/CopyFullPath#build-from-source' },
    ],
    repo: 'https://github.com/7oolguy/CopyFullPath',
    highlights: ['Top-level menu item', 'Files or current folder', 'Apple Silicon + Intel', '41 KB'],
    screenshot: { src: '/screenshots/copy-full-path-menu.png', alt: 'Finder’s right-click menu with Copy Full Path at the top level, right below Quick Actions.' },
  },
  {
    slug: 'wallup',
    name: 'WallUp',
    summary: 'Makes pixelated Pinterest pics sharp enough for a 4K wallpaper.',
    description: 'Upscales a small image 4× with AI on your GPU, then crops and fits it to your screens. Your original is always kept.',
    details: 'Found a great wallpaper on Pinterest and it’s a blurry 736 px on your 4K screen? WallUp upscales it 4× with AI (Real-ESRGAN, on your GPU), then frames it to your exact screens: crop, drag to reframe, fill or fit, rotate, exposure, contrast, warmth. Each image picks its own model and denoise, starting from how compressed the JPEG is, and heavy JPEG blocks get cleaned before the AI so they don’t turn into fake detail. A before/after slider shows what the AI did. Try it as your real wallpaper with Keep / Revert, save it to a plain-folder library, or set it on one or all displays. The original image is always kept, so you can re-crop later at full quality.',
    kind: 'Desktop app', icon: 'image', appIcon: '/icons/wallup.png', tags: ['wallpaper', 'ai-upscale', 'macos', 'windows', 'python'],
    version: '0.1.2', license: 'MIT', updated: '2026-12-01',
    touches: [
      'Images you open, paste or drop (read only).',
      'Image links you paste: fetched once (Pinterest: full size first).',
      'AI model (~12 MB): fetched once from the official Real-ESRGAN release, hash-checked.',
      'Saves to ~/Pictures/WallUp, a plain folder.',
      'Your wallpaper: only on Preview or Set; Revert undoes it.',
    ],
    data: 'Nothing. Images stay on your computer.',
    install: [
      { title: 'macOS (Apple Silicon): download, unzip and move WallUp.app to Applications. It isn’t signed yet: open it once, then System Settings → Privacy & Security → Open Anyway.' },
      { title: 'Windows (experimental, not tested yet): download, unzip and run WallUp\\WallUp.exe. If SmartScreen warns, choose More info → Run anyway.' },
      { title: 'Open an image, drop one in, or paste one (⌘V / Ctrl+V works with Pinterest links too). Pick your screen, adjust, then Preview or Save.' },
      { source: true, title: 'Or run from source on any OS, with Python 3.10–3.14.', code: 'git clone https://github.com/7oolguy/WallUp.git && cd WallUp' },
      { source: true, title: 'Install and run:', code: 'python3 -m venv .venv && .venv/bin/pip install -e . && .venv/bin/python -m wallup' },
    ],
    changelog: [
      { version: '0.1.2', date: '2026-12-01', notes: 'Model and denoise chosen per image (denoise starts from the JPEG’s estimated quality); automatic JPEG clean-up before the AI; first Windows build (experimental). Releases are now built by GitHub.' },
      { version: '0.1.1', date: '2026-12-01', notes: 'New app icon.' },
      { version: '0.1.0', date: '2026-12-01', notes: 'First release: AI upscale with denoise, screen presets, non-destructive crop, before/after, desktop preview, library. Windows support written but not yet tested.' },
    ],
    platforms: [
      { label: 'macOS (Apple Silicon)', file: 'WallUp-0.1.2-macos-arm64.zip', size: '72.1 MB', url: 'https://github.com/7oolguy/WallUp/releases/download/v0.1.2/WallUp-0.1.2-macos-arm64.zip', sha256: 'f20617985ca9b0459b07a40c32933f66e10cbac9d5d48a2fe59566be68f56a2e' },
      { label: 'Windows x64 (experimental)', file: 'WallUp-0.1.2-windows-x64.zip', size: '96.3 MB', url: 'https://github.com/7oolguy/WallUp/releases/download/v0.1.2/WallUp-0.1.2-windows-x64.zip', sha256: 'df4f9befb81e067f36b85a9f948fbc1fca37381fe1e1e4252395ab097bf52333' },
      { label: 'Source code (GitHub)', store: 'https://github.com/7oolguy/WallUp#run-from-source' },
    ],
    repo: 'https://github.com/7oolguy/WallUp',
    highlights: ['4× AI upscale', 'Runs on your GPU', 'Fits any screen', 'Nothing uploaded'],
    visual: 'upscale',
  },
  {
    slug: 'pip',
    name: 'Pip for Chrome',
    summary: 'Pip, this site’s robot, keeps you company on every page you visit.',
    description: 'A browser extension that lets Pip leave this site and live in your browser. He flies into whichever tab you’re on, perches on headings, rides images as you scroll, plays the same skits as here, and now and then plays a harmless trick on the page that’s always undone. He watches videos with you (popcorn optional), collects coins for his wardrobe, and can be swapped for another character, even one you design with an AI chat. Ask Pip, in a side panel, reads the page, finds things (in a police cap, with a flashlight) and clicks or types for you, always asking first. Page tools save the article as Markdown, a PDF, a full-page screenshot or the video file. It’s a work in progress: no store release yet, you build it from source and load it unpacked.',
    kind: 'Browser extension', icon: 'tabs', appIcon: '/favicon.svg', tags: ['chrome', 'mascot', 'agent', 'typescript', 'work in progress'],
    version: '0.1.0', license: 'MIT', updated: '2026-12-02',
    touches: [
      'Every http(s) page: Pip lives in a closed shadow root at the end of the page. He looks at where things are (to perch and play), not at what they say.',
      'Page text: only when you use a page tool (Markdown) or Ask Pip read/find, locally, on your click.',
      'Clicks and typing: only from Ask Pip, each one confirmed by you first; never in password, card or one-time-code fields.',
      'storage: settings, his wallet and wardrobe, your characters, which tab he’s in. activeTab + scripting: only on the tab you click the toolbar button on. sidePanel: Ask Pip. downloads (optional, asked first): saving a video.',
    ],
    data: 'Nothing. No accounts, analytics or uploads; everything stays in your browser. The only request it makes is a video download you asked for.',
    install: [
      { title: 'Work in progress: there’s no Chrome Web Store release yet. Build it from source (needs Node 22+):', code: 'git clone https://github.com/7oolguy/DoneForYou.git && cd DoneForYou && npm install && npm run build -w extension' },
      { title: 'Open chrome://extensions, turn on Developer mode, click Load unpacked and pick the extension/dist folder.' },
      { title: 'Click the Pip icon in the toolbar: Call Pip, Ask Pip, page tools, characters and his pocket are all there.' },
    ],
    changelog: [
      { version: '0.1.0', date: '2026-12-02', notes: 'Work in progress: Pip on every page, skits and tricks, movie night, coins and wardrobe, characters (built-in, imported or AI-made), page tools, and Ask Pip with commands (an AI provider comes later).' },
    ],
    platforms: [
      { label: 'Source code (GitHub)', store: 'https://github.com/7oolguy/DoneForYou/tree/main/extension' },
    ],
    repo: 'https://github.com/7oolguy/DoneForYou/tree/main/extension',
    highlights: ['Pip on every page', 'Movie night', 'Ask Pip', 'Work in progress'],
    wip: true,
  },
];

export const toolBySlug = (slug: string) => tools.find((t) => t.slug === slug);

/** The catalog in a site language: Portuguese text from tools.pt-br.ts laid over the English entries. */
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
