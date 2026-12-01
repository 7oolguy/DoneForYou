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
  description: string;
  kind: 'Web app' | 'Desktop app' | 'CLI' | 'Browser extension' | 'Script' | 'Library';
  icon: 'tabs' | 'table' | 'palette' | 'file' | 'image';
  appIcon?: string;   // the tool's real app icon (path under public/, without the base), shown instead of `icon`
  tags: string[];
  version: string;
  license: string;
  updated: string;    // ISO date
  touches: string[];  // what it reads/writes/needs (permissions with reasons)
  data: string;       // what it collects
  install: { title: string; code?: string }[];
  changelog: { version: string; date: string; notes: string }[];
  platforms: Platform[];
  repo?: string;
  highlights?: string[];      // 2–4 short selling points, shown as chips on the spotlight and tool page
  visual?: 'upscale';         // custom showcase in ToolVisual.astro; omitted = the icon, large
  example?: boolean;  // demo entry: shown with an "Example" badge, downloads are mocked
}

/**
 * The catalog, newest first: the first entry gets the home-page spotlight.
 * Binaries come only from each tool's GitHub Releases; checksums are copied
 * from the release's .sha256 file. `example: true` marks made-up demo entries (mocked downloads).
 */
export const tools: Tool[] = [
  {
    slug: 'wallup',
    name: 'WallUp',
    summary: 'Makes pixelated Pinterest pics sharp enough for a 4K wallpaper.',
    description: 'Found a great wallpaper on Pinterest and it’s a blurry 736 px on your 4K screen? WallUp upscales it 4× with AI (Real-ESRGAN, on your GPU), then frames it to your exact screens: crop, drag to reframe, fill or fit, rotate, exposure, contrast, warmth. Each image picks its own model and denoise, starting from how compressed the JPEG is, and heavy JPEG blocks get cleaned before the AI so they don’t turn into fake detail. A before/after slider shows what the AI did. Try it as your real wallpaper with Keep / Revert, save it to a plain-folder library, or set it on one or all displays. The original image is always kept, so you can re-crop later at full quality.',
    kind: 'Desktop app', icon: 'image', appIcon: '/icons/wallup.png', tags: ['wallpaper', 'ai-upscale', 'macos', 'windows', 'python'],
    version: '0.1.2', license: 'MIT', updated: '2026-12-01',
    touches: [
      'The images you open, paste or drop (read).',
      'Image links you paste: downloaded once to open them (Pinterest links try the full-size original first).',
      'Model weights (~12 MB): downloaded on first use from the official Real-ESRGAN GitHub release, checked against pinned SHA-256 hashes.',
      'Writes wallpapers and their originals to ~/Pictures/WallUp, a plain folder you can manage yourself.',
      'Changes your desktop wallpaper only when you click Preview or Set as wallpaper; Revert restores the previous one.',
    ],
    data: 'Nothing. No accounts, analytics or uploads; images are processed on your computer.',
    install: [
      { title: 'macOS (Apple Silicon): download, unzip and move WallUp.app to Applications. It isn’t signed yet: open it once, then System Settings → Privacy & Security → Open Anyway.' },
      { title: 'Windows (experimental, not tested yet): download, unzip and run WallUp\\WallUp.exe. If SmartScreen warns, choose More info → Run anyway.' },
      { title: 'Open an image, drop one in, or paste one (⌘V / Ctrl+V works with Pinterest links too). Pick your screen, adjust, then Preview or Save.' },
      { title: 'Or run from source on any OS, with Python 3.10–3.14.', code: 'git clone https://github.com/7oolguy/WallUp.git && cd WallUp' },
      { title: 'Install and run:', code: 'python3 -m venv .venv && .venv/bin/pip install -e . && .venv/bin/python -m wallup' },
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
];

export const toolBySlug = (slug: string) => tools.find((t) => t.slug === slug);
