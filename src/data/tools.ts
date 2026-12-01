/** Where a tool can be downloaded/installed from. */
export interface Platform {
  label: string;      // e.g. "macOS (Apple Silicon)", "Chrome Web Store"
  file?: string;      // release asset name, for binaries
  size?: string;      // e.g. "4.2 MB"
  sha256?: string;    // checksum of `file`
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
  example?: boolean;  // demo entry: shown with an "Example" badge, downloads are mocked
}

/**
 * The catalog. Real tools first; entries with `example: true` are made-up demos
 * (fake checksums) kept so the site can be seen end to end. Replace them over time.
 */
export const tools: Tool[] = [
  {
    slug: 'wallup',
    name: 'WallUp',
    summary: 'Makes pixelated Pinterest pics sharp enough for a 4K wallpaper.',
    description: 'Found a great wallpaper on Pinterest and it’s a blurry 736 px on your 4K screen? WallUp upscales it 4× with AI (Real-ESRGAN, on your GPU), then frames it to your exact screens: crop, drag to reframe, fill or fit, rotate, exposure, contrast, warmth. A before/after slider shows what the AI did. Try it as your real wallpaper with Keep / Revert, save it to a plain-folder library, or set it on one or all displays. The original image is always kept, so you can re-crop later at full quality.',
    kind: 'Desktop app', icon: 'image', tags: ['wallpaper', 'ai-upscale', 'macos', 'windows', 'python'],
    version: '0.1.0', license: 'MIT', updated: '2026-12-01',
    touches: [
      'The images you open, paste or drop (read).',
      'Image links you paste: downloaded once to open them (Pinterest links try the full-size original first).',
      'Model weights (~12 MB): downloaded on first use from the official Real-ESRGAN GitHub release, checked against pinned SHA-256 hashes.',
      'Writes wallpapers and their originals to ~/Pictures/WallUp, a plain folder you can manage yourself.',
      'Changes your desktop wallpaper only when you click Preview or Set as wallpaper; Revert restores the previous one.',
    ],
    data: 'Nothing. No accounts, analytics or uploads; images are processed on your computer.',
    install: [
      { title: 'No prebuilt download yet: run it from source (Python 3.10–3.14).', code: 'git clone https://github.com/7oolguy/WallUp.git && cd WallUp' },
      { title: 'Install:', code: 'python3 -m venv .venv && .venv/bin/pip install -e .' },
      { title: 'Run, then drop or paste an image (⌘V / Ctrl+V works with Pinterest links too):', code: '.venv/bin/python -m wallup' },
      { title: 'Optional: build the app yourself (macOS: dist/WallUp.app).', code: '.venv/bin/pip install -e ".[build]" && .venv/bin/pyinstaller --noconfirm wallup.spec' },
    ],
    changelog: [
      { version: '0.1.0', date: '2026-12-01', notes: 'First release: AI upscale with denoise, screen presets, non-destructive crop, before/after, desktop preview, library. Windows support written but not yet tested.' },
    ],
    platforms: [{ label: 'Source on GitHub (macOS, Windows)', store: 'https://github.com/7oolguy/WallUp' }],
    repo: 'https://github.com/7oolguy/WallUp',
  },
  {
    slug: 'tab-tamer',
    name: 'Tab Tamer',
    summary: 'Closes duplicate tabs and groups the rest by site, in one click.',
    description: 'Forty tabs, six of them the same docs page? Tab Tamer finds exact and near-duplicate tabs, closes the extras and groups what’s left by site. Pinned tabs and tabs playing audio are never touched.',
    kind: 'Browser extension', icon: 'tabs', tags: ['chrome', 'firefox', 'productivity'],
    version: '1.2.0', license: 'MIT', updated: '2026-11-12',
    touches: ['tabs: to read tab URLs and find duplicates', 'tabGroups: to group the remaining tabs by site'],
    data: 'Nothing. No network requests, no storage beyond your settings.',
    install: [{ title: 'Install from your browser’s extension store.' }, { title: 'Click the icon (or press Alt+T) to tame your tabs.' }],
    changelog: [
      { version: '1.2.0', date: '2026-11-12', notes: 'Near-duplicate detection (ignores tracking params).' },
      { version: '1.1.0', date: '2026-09-30', notes: 'Group by site; keyboard shortcut.' },
      { version: '1.0.0', date: '2026-08-02', notes: 'First release.' },
    ],
    platforms: [{ label: 'Chrome Web Store', store: '#' }, { label: 'Firefox Add-ons', store: '#' }],
    repo: '#', example: true,
  },
  {
    slug: 'csv-doctor',
    name: 'CSV Doctor',
    summary: 'Fixes broken CSVs: mixed delimiters, bad encodings, ragged rows.',
    description: 'Point it at a CSV that Excel mangled or an export that won’t import. It detects the delimiter and encoding, pads or flags ragged rows and writes a clean UTF-8 copy next to the original. The original is never modified.',
    kind: 'CLI', icon: 'table', tags: ['csv', 'data', 'cli'],
    version: '0.4.1', license: 'MIT', updated: '2026-10-28',
    touches: ['Reads the file you pass it.', 'Writes a fixed copy next to it (<name>.fixed.csv).'],
    data: 'Nothing. Works fully offline.',
    install: [
      { title: 'Download the binary for your system (below) or install with pipx:', code: 'pipx install csv-doctor' },
      { title: 'Fix a file:', code: 'csv-doctor fix export.csv' },
      { title: 'Just check, without writing:', code: 'csv-doctor check export.csv' },
    ],
    changelog: [
      { version: '0.4.1', date: '2026-10-28', notes: 'Handles BOM + Windows-1252 together.' },
      { version: '0.4.0', date: '2026-10-10', notes: '`check` command with a readable report.' },
    ],
    platforms: [
      { label: 'macOS (Apple Silicon)', file: 'csv-doctor-0.4.1-macos-arm64.tar.gz', size: '3.1 MB', sha256: '9f2c4e1b7a0d3c58e6f1a2b9c8d7e6f5a4b3c2d1e0f9a8b7c6d5e4f3a2b1c0d9' },
      { label: 'Windows (x64)', file: 'csv-doctor-0.4.1-windows-x64.zip', size: '3.4 MB', sha256: '1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b' },
      { label: 'Linux (x64)', file: 'csv-doctor-0.4.1-linux-x64.tar.gz', size: '3.0 MB', sha256: 'c0ffee00deadbeef1234567890abcdef1234567890abcdef1234567890abcdef' },
    ],
    repo: '#', example: true,
  },
  {
    slug: 'snap-palette',
    name: 'Snap Palette',
    summary: 'Drop an image, get its color palette as CSS variables.',
    description: 'Drag a screenshot or photo onto the page and get its main colors as hex, HSL and ready-to-paste CSS custom properties. The image never leaves your browser.',
    kind: 'Web app', icon: 'palette', tags: ['design', 'css', 'colors'],
    version: '2.0.0', license: 'MIT', updated: '2026-11-20',
    touches: ['The image you drop, read locally in your browser.'],
    data: 'Nothing. No upload, no analytics.',
    install: [{ title: 'Nothing to install: open it in the browser.' }],
    changelog: [
      { version: '2.0.0', date: '2026-11-20', notes: 'CSS variables export; dark/light pairs.' },
      { version: '1.0.0', date: '2026-07-15', notes: 'First release.' },
    ],
    platforms: [{ label: 'Open in browser', store: '#' }],
    repo: '#', example: true,
  },
  {
    slug: 'invoice-renamer',
    name: 'Invoice Renamer',
    summary: 'Renames PDF invoices to date + vendor, so the folder sorts itself.',
    description: 'Reads the text in each PDF invoice in a folder, finds the date and the vendor, and renames files like 2026-11-03_Acme.pdf. Shows you a preview first; nothing is renamed until you confirm.',
    kind: 'Script', icon: 'file', tags: ['pdf', 'finance', 'automation'],
    version: '1.0.3', license: 'MIT', updated: '2026-09-09',
    touches: ['PDF files in the folder you choose (read).', 'Renames those files after you confirm.'],
    data: 'Nothing. Runs locally.',
    install: [
      { title: 'Requires Python 3.11+. Download the script:', code: 'curl -LO https://example.invalid/invoice_renamer.py' },
      { title: 'Preview, then confirm:', code: 'python invoice_renamer.py ~/Invoices' },
    ],
    changelog: [{ version: '1.0.3', date: '2026-09-09', notes: 'Better vendor detection for scanned PDFs.' }],
    platforms: [{ label: 'Python script (any OS)', file: 'invoice_renamer.py', size: '14 KB', sha256: 'ab12cd34ef56ab12cd34ef56ab12cd34ef56ab12cd34ef56ab12cd34ef56ab12' }],
    repo: '#', example: true,
  },
];

export const toolBySlug = (slug: string) => tools.find((t) => t.slug === slug);
