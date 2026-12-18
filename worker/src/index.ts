/**
 * Request relay: lets people without a GitHub account ask for a tool.
 *
 * POST /request (JSON from the site's /request form)
 *   1. CORS: only the site's origins.
 *   2. Honeypot + Cloudflare Turnstile (bot check) + rate limit per IP (hashed, never stored raw).
 *   3. Validates and trims every field.
 *   4. Opens a public issue on GitHub with the "tool request" label, same shape as
 *      .github/ISSUE_TEMPLATE/tool-request.yml.
 *   5. Optional email: stored ONLY in KV under the issue number (never in the issue), used once
 *      to tell the person their tool is done (worker/scripts/notify.mjs), then deleted.
 *
 * DRY_RUN=1 (local dev): skips GitHub and returns a fake issue, so the form can be tested end to end.
 */
export interface Env {
  REQUESTS: KVNamespace;     // rate limits + private emails
  GITHUB_TOKEN: string;      // fine-grained, DoneForYou repo only, Issues: read & write
  TURNSTILE_SECRET: string;
  GITHUB_REPO: string;       // "7oolguy/DoneForYou"
  ALLOWED_ORIGINS: string;   // comma separated
  DRY_RUN?: string;
}

const LIMITS = { title: 80, problem: 2000, workaround: 1000, related: 60, audience: 200, email: 254 };
const PLATFORMS = ['macOS', 'Windows', 'Linux', 'Browser (extension or web app)', 'Phone', 'Command line', "Doesn't matter"];
const RATE = { max: 5, windowSec: 3600 };          // per IP per hour
// Conservative on purpose: the address ends up in a mailto: link (notify.mjs), so no ? & = # , or control chars.
const EMAIL_RE = /^[a-z0-9._%+-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const EMAIL_TTL = 60 * 60 * 24 * 365;              // forget unclaimed emails after a year

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origin = req.headers.get('Origin') ?? '';
    const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim());
    const cors = {
      'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : allowed[0],
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      Vary: 'Origin',
    };
    const json = (status: number, body: unknown) =>
      new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (new URL(req.url).pathname !== '/request' || req.method !== 'POST') return json(404, { error: 'Not found.' });
    if (!allowed.includes(origin)) return json(403, { error: 'Requests only come from the DoneForYou site.' });

    let data: Record<string, unknown>;
    try {
      const parsed: unknown = await req.json();
      // `null`, arrays and primitives are valid JSON but not a form.
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('shape');
      data = parsed as Record<string, unknown>;
    } catch { return json(400, { error: 'That didn’t look like a form.' }); }

    // Honeypot: a hidden field people never see. Pretend it worked so bots don't adapt.
    if (str(data.hp_trap)) return json(200, { number: 0, url: '' });

    const ip = req.headers.get('CF-Connecting-IP') ?? '0.0.0.0';
    const human = await turnstileOk(env, str(data.turnstile), ip);
    if (human === null) return json(502, { error: 'Couldn’t verify the “I’m human” check just now. Please try again in a minute.' });
    if (!human) return json(400, { error: 'The “I’m human” check failed. Please try again.' });
    try {
      if (!(await underRateLimit(env, ip))) return json(429, { error: 'Too many requests from your connection. Try again in an hour.' });
    } catch (e) { console.error('rate limit KV failed', e); return json(503, { error: 'Something went wrong on our side. Please try again in a minute.' }); }

    const f = {
      title: clip(data.title, LIMITS.title),
      problem: clip(data.problem, LIMITS.problem),
      workaround: clip(data.workaround, LIMITS.workaround),
      related: clip(data.related, LIMITS.related),
      audience: clip(data.audience, LIMITS.audience),
      platforms: (Array.isArray(data.platforms) ? data.platforms : []).filter((p): p is string => PLATFORMS.includes(p as string)),
      email: str(data.email).trim().slice(0, LIMITS.email).toLowerCase(),   // not clip(): keeps the @
    };
    const missing = [!f.title && 'what the tool should do', !f.problem && 'the problem it solves'].filter(Boolean);
    if (missing.length) return json(400, { error: `Please fill in ${missing.join(' and ')}.` });
    if (f.email && !EMAIL_RE.test(f.email)) return json(400, { error: 'That email address doesn’t look right.' });

    if (env.DRY_RUN === '1') {
      // Local testing: no GitHub call; return what the issue would say.
      if (f.email) await env.REQUESTS.put('email:9999', f.email, { expirationTtl: EMAIL_TTL });
      return json(201, { number: 9999, url: `https://github.com/${env.GITHUB_REPO}/issues/9999`, preview: issueText(f) });
    }
    let issue;
    try { issue = await openIssue(env, f); } catch (e) { console.error('GitHub fetch failed', e); issue = null; }
    if (!issue) return json(502, { error: 'GitHub didn’t accept the request just now. Please try again in a minute.' });

    // The issue already exists: a KV failure must not turn into an error, or the retry opens a duplicate.
    if (f.email) {
      try { await env.REQUESTS.put(`email:${issue.number}`, f.email, { expirationTtl: EMAIL_TTL }); }
      catch (e) { console.error('KV put failed for issue', issue.number, e); }
    }
    return json(201, { number: issue.number, url: issue.html_url });
  },
};

// ---- helpers ------------------------------------------------------------------------------
const str = (v: unknown) => (typeof v === 'string' ? v : '');
/** Trimmed, length-capped, and with @mentions defused so a request can't ping GitHub users. */
const clip = (v: unknown, max: number) => str(v).trim().slice(0, max).replace(/@(?=\w)/g, '@​');

/** true/false = verdict; null = couldn't ask Cloudflare (network, non-2xx, bad JSON), so not the user's fault. */
async function turnstileOk(env: Env, token: string, ip: string): Promise<boolean | null> {
  if (!token) return false;
  const body = new FormData();
  body.append('secret', env.TURNSTILE_SECRET);
  body.append('response', token);
  body.append('remoteip', ip);
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    if (!r.ok) { console.error('Turnstile', r.status); return null; }
    return ((await r.json()) as { success?: boolean }).success === true;
  } catch (e) { console.error('Turnstile failed', e); return null; }
}

/** Fixed window per hashed IP in KV. Good enough against floods; not a precise counter. */
async function underRateLimit(env: Env, ip: string) {
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip)))]
    .slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
  const key = `rate:${hash}`;
  const n = Number((await env.REQUESTS.get(key)) ?? 0);
  if (n >= RATE.max) return false;
  await env.REQUESTS.put(key, String(n + 1), { expirationTtl: RATE.windowSec });
  return true;
}

type Fields = { title: string; problem: string; workaround: string; related: string; audience: string; platforms: string[]; email: string };

/** Issue title + body, same sections as the GitHub issue form. The email is never part of it. */
function issueText(f: Fields) {
  const section = (h: string, v: string) => `### ${h}\n\n${v || '_No response_'}\n`;
  const body = [
    section('What’s the tool?', f.title),
    section('What problem does it solve?', f.problem),
    section('Current workaround', f.workaround),
    section('Related tool', f.related),
    section('Who else would use it?', f.audience),
    section('Where should it run?', f.platforms.join(', ')),
    `---\n_Sent from the DoneForYou website by someone without a GitHub account.${f.email ? ' They asked to be emailed when it ships (address kept private).' : ''}_`,
  ].join('\n');
  return { title: `[Request] ${f.title}`, body };
}

async function openIssue(env: Env, f: Fields) {
  const { title, body } = issueText(f);
  const r = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/issues`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'doneforyou-request-relay',
    },
    body: JSON.stringify({ title, body, labels: ['tool request'] }),
  });
  if (!r.ok) { console.error('GitHub', r.status, await r.text()); return null; }
  return (await r.json()) as { number: number; html_url: string };
}
