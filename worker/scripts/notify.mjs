#!/usr/bin/env node
/**
 * Tell a requester their tool is done, by email, from your own mail app.
 *
 *   npm run notify -- <issue> <tool-page-url>          opens a ready-to-send email
 *   npm run notify -- <issue> --forget                 deletes the stored address (after sending)
 *
 * The address lives only in the Worker's KV (key email:<issue>), never in the public issue.
 * Sending stays manual until the site has its own domain (automatic email needs a verified sender).
 */
import { execFileSync } from 'node:child_process';

const [issue, arg] = process.argv.slice(2);
if (!/^\d+$/.test(issue ?? '')) {
  console.error('Usage: npm run notify -- <issue-number> <tool-page-url> | --forget');
  process.exit(1);
}
const kv = (...a) => execFileSync('npx', ['wrangler', 'kv', 'key', ...a, '--binding', 'REQUESTS', '--remote'], { encoding: 'utf8' }).trim();

if (arg === '--forget') {
  kv('delete', `email:${issue}`);
  console.log(`Forgot the address for #${issue}.`);
  process.exit(0);
}

let email;
try { email = kv('get', `email:${issue}`); } catch (e) {
  // Wrangler prints "Value not found" (to stdout or stderr, by version) for a missing key; anything else is a real failure.
  const out = `${e.stdout ?? ''}${e.stderr ?? ''}`;
  if (!/value not found/i.test(out)) {
    console.error(`Couldn't read the KV key email:${issue} (not logged in? KV id still REPLACE_WITH_KV_ID? offline?):\n${out || e.message}`);
    process.exit(1);
  }
  email = '';
}
if (!email || email.includes('Value not found')) {
  console.log(`#${issue}: no email stored (they didn't leave one, or it was already forgotten).`);
  process.exit(0);
}

const res = await fetch(`https://api.github.com/repos/7oolguy/DoneForYou/issues/${issue}`, { headers: { 'User-Agent': 'doneforyou-notify' } });
const title = res.ok ? (await res.json()).title.replace(/^\[Request\]\s*/, '') : `request #${issue}`;
// Same rule as the Worker: the address goes straight into a mailto: link, so refuse anything that could add ?cc=/&bcc=/&body=.
if (!/^[a-z0-9._%+-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(email)) {
  console.error(`#${issue}: the stored address isn't a plain email; refusing to build a mailto: link from it.`);
  process.exit(1);
}
const subject = `Your tool is ready: ${title}`;
const body = [
  'Hi!',
  '',
  `You asked DoneForYou for a tool: "${title}". It's done, and it's free:`,
  '',
  arg || `https://github.com/7oolguy/DoneForYou/issues/${issue}`,
  '',
  'If something doesn’t work the way you expected, just reply to this email.',
  '',
  'Thanks for the idea!',
].join('\n');

const mailto = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
execFileSync(process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'explorer' : 'xdg-open', [mailto]);
console.log(`Opened an email to the requester of #${issue}. After sending, run: npm run notify -- ${issue} --forget`);
