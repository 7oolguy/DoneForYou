// Builds the unpacked extension into dist/: one self-contained IIFE per entry (content
// scripts can't be ES modules), plus the static files (manifest, popup page, icons).
// Usage: node build.mjs [--watch | --dev] [--safari]
// --safari builds dist-safari/ for the Safari app (../extension-safari): no side panel or
// downloads API there, so Ask Pip opens in the page and files save from the page.
import { build, watch } from 'rolldown';
import { cp, readFile, rm, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';

const dir = (p) => new URL(p, import.meta.url).pathname;
const safari = process.argv.includes('--safari');
const OUT = dir(safari ? './dist-safari/' : './dist/');

// pip.css is injected into Pip's shadow root as text, not emitted as a stylesheet.
const cssText = {
  name: 'css-text',
  async load(id) {
    if (!id.endsWith('.css')) return null;
    return { code: `export default ${JSON.stringify(await readFile(id, 'utf8'))};`, moduleType: 'js' };
  },
};

// --dev (and --watch): dev-only hooks, e.g. triggering tricks from the page console.
const dev = process.argv.includes('--dev') || process.argv.includes('--watch');
// Dev hooks answer only events carrying this token (written to dev-token.txt, git-ignored).
const token = dev ? randomBytes(16).toString('hex') : '';
if (dev) await writeFile(dir('./dev-token.txt'), token);

const configs = ['content', 'background', 'popup', 'tools', 'characters', 'agent-panel'].map((name) => ({
  input: dir(`./src/${name}.ts`),
  platform: 'browser',
  plugins: [cssText],
  transform: { define: { __PIP_DEV__: JSON.stringify(dev), __PIP_DEV_TOKEN__: JSON.stringify(token), __PIP_SAFARI__: JSON.stringify(safari) } },
  output: { file: `${OUT}${name}.js`, format: 'iife' },
}));

// Safari's manifest: drop the Chrome-only keys, and let pages frame Ask Pip (in-page panel).
async function safariManifest() {
  const m = JSON.parse(await readFile(`${OUT}manifest.json`, 'utf8'));
  delete m.minimum_chrome_version;
  delete m.side_panel;
  delete m.optional_permissions;                      // downloads: Safari has no such API
  m.permissions = m.permissions.filter((p) => p !== 'sidePanel');
  m.web_accessible_resources = [{ resources: ['agent.html', 'agent-panel.js', 'icons/48.png'], matches: ['http://*/*', 'https://*/*'] }];
  m.browser_specific_settings = { safari: { strict_min_version: '17.4' } }; // @scope in pip.css
  await writeFile(`${OUT}manifest.json`, JSON.stringify(m, null, 2));
}
const copyStatic = async () => { await cp(dir('./static/'), OUT, { recursive: true }); if (safari) await safariManifest(); };

await rm(OUT, { recursive: true, force: true });
if (process.argv.includes('--watch')) {
  await copyStatic();
  watch(configs);
  console.log('Watching… reload the extension in chrome://extensions after changes.');
} else {
  for (const c of configs) await build(c);
  await copyStatic();
  console.log(`Built ${OUT}`);
}
