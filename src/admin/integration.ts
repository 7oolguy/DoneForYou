/**
 * Dev-only catalog editor. Under `astro dev` it adds the /admin page and a small JSON API that
 * reads and writes src/data/tools.json + tools.pt-br.json. In `astro build` it does nothing, so
 * neither the page nor the API ever reaches GitHub Pages: changes ship as a normal commit.
 */
import type { AstroIntegration } from 'astro';
import type { Plugin } from 'vite';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const dataDir = new URL('../data/', import.meta.url);
const files = { tools: new URL('tools.json', dataDir), ptBR: new URL('tools.pt-br.json', dataDir) };
export const API = '/__admin/api';

// Mirrors the unions on Tool in src/data/tools.ts; checked here so a bad save can't break the build.
const KINDS = ['Web app', 'Desktop app', 'CLI', 'Browser extension', 'Script', 'Library'];
const ICONS = ['tabs', 'table', 'palette', 'file', 'image', 'path'];

type Json = Record<string, any>;

/** Returns the first problem with a catalog, or null. Only what would break pages, not style. */
function validate(tools: unknown, ptBR: unknown): string | null {
  if (!Array.isArray(tools)) return 'tools must be an array';
  if (!ptBR || typeof ptBR !== 'object' || Array.isArray(ptBR)) return 'ptBR must be an object';
  const seen = new Set<string>();
  for (const [i, t] of (tools as Json[]).entries()) {
    const at = `project ${i + 1} (${t?.slug || 'no slug'})`;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(t?.slug ?? '')) return `${at}: slug must be lowercase words joined by "-"`;
    if (seen.has(t.slug)) return `${at}: slug is used twice`;
    seen.add(t.slug);
    for (const k of ['name', 'summary', 'description', 'version', 'license', 'updated', 'data'])
      if (typeof t[k] !== 'string' || !t[k].trim()) return `${at}: "${k}" is required`;
    if (!KINDS.includes(t.kind)) return `${at}: unknown kind "${t.kind}"`;
    if (!ICONS.includes(t.icon)) return `${at}: unknown icon "${t.icon}"`;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t.updated)) return `${at}: "updated" must be YYYY-MM-DD`;
    for (const k of ['tags', 'touches', 'install', 'changelog', 'platforms'])
      if (!Array.isArray(t[k])) return `${at}: "${k}" must be a list`;
  }
  return null;
}

/** Write to a temp file, then rename: a crash mid-write never leaves half a JSON file behind. */
async function writeJson(url: URL, data: unknown) {
  const path = fileURLToPath(url);
  await writeFile(path + '.tmp', JSON.stringify(data, null, 2) + '\n');
  await rename(path + '.tmp', path);
}

function apiPlugin(): Plugin {
  return {
    name: 'dfy-admin-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        // Match on the path's end so it works with or without the /DoneForYou base.
        if (!req.url?.split('?')[0].endsWith(API)) return next();
        const send = (status: number, body: unknown) => {
          res.statusCode = status;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(body));
        };
        try {
          if (req.method === 'GET') {
            const [tools, ptBR] = await Promise.all([readFile(files.tools, 'utf8'), readFile(files.ptBR, 'utf8')]);
            return send(200, { tools: JSON.parse(tools), ptBR: JSON.parse(ptBR) });
          }
          if (req.method === 'PUT') {
            let raw = '';
            for await (const chunk of req) raw += chunk;
            const { tools, ptBR } = JSON.parse(raw);
            const problem = validate(tools, ptBR);
            if (problem) return send(400, { error: problem });
            await writeJson(files.tools, tools);
            await writeJson(files.ptBR, ptBR);
            return send(200, { ok: true });
          }
          send(405, { error: 'GET or PUT only' });
        } catch (e) {
          send(500, { error: String(e) });
        }
      });
    },
  };
}

export default function devAdmin(): AstroIntegration {
  return {
    name: 'dfy-dev-admin',
    hooks: {
      'astro:config:setup': ({ command, injectRoute, updateConfig }) => {
        if (command !== 'dev') return;
        injectRoute({ pattern: '/admin', entrypoint: new URL('./Admin.astro', import.meta.url) });
        updateConfig({ vite: { plugins: [apiPlugin()] } });
      },
    },
  };
}
