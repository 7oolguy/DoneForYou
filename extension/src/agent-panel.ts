// "Ask Pip" side panel. Locked to the tab it was opened from (you can move it with
// "Help here"). Your messages run as commands for now; once an AI provider is registered
// (agent/providers.ts) they go to the agent loop instead. Either way, page-changing
// actions show a confirm card first, and Pip points at the target on the page.
import { NEEDS_OK, type Action, type ActionResult, type AgentMsg, type ElementRef, type PageSnapshot } from './agent/protocol';
import { parse, HELP, type Intent, type Target } from './agent/commands';
import { PROVIDERS, getKey, setKey, type ChatTurn } from './agent/providers';
import { runAgent } from './agent/loop';

const $ = <T extends Element>(s: string) => document.querySelector<T>(s)!;
const log = $<HTMLElement>('[data-log]');
const input = $<HTMLTextAreaElement>('[data-input]');
let tabId: number | undefined;

// ---- Tab lock --------------------------------------------------------------------------------
async function lockTo(tab: chrome.tabs.Tab | undefined) {
  tabId = tab?.id;
  $('[data-tab]').textContent = tab ? [tab.title, tab.url && new URL(tab.url).host].filter(Boolean).join(' · ') || 'This page' : 'No tab';
  $<HTMLElement>('[data-moved]').hidden = true;
}
// Framed in the page (Safari build): locked to that page's tab, given in the URL; the
// "you switched tabs" banner doesn't apply (it goes away with the page).
const embedded = Number(new URLSearchParams(location.search).get('tab')) || undefined;
if (embedded !== undefined) {
  tabId = embedded;
  void chrome.tabs.get(embedded).then(lockTo, () => {});
  const close = $<HTMLButtonElement>('[data-close]');
  close.hidden = false;
  close.addEventListener('click', () => void chrome.tabs.sendMessage(embedded, { type: 'pip:panel', open: false }));
} else {
  void chrome.tabs.query({ active: true, currentWindow: true }).then(([t]) => lockTo(t));
  chrome.tabs.onActivated.addListener(({ tabId: id }) => { $<HTMLElement>('[data-moved]').hidden = id === tabId; });
}
chrome.tabs.onUpdated.addListener((id, info, tab) => { if (id === tabId && info.title) void lockTo(tab); });
$('[data-here]').addEventListener('click', async () => {
  const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
  await lockTo(t);
  pip('Okay, helping in this tab now.');
});

// ---- Talking to the page ------------------------------------------------------------------------
async function send<T>(msg: AgentMsg): Promise<T | null> {
  if (tabId === undefined) return null;
  const go = () => chrome.tabs.sendMessage<AgentMsg, T>(tabId!, msg);
  try { return await go(); } catch {
    // No content script there yet (tab predates the extension): add it, try once more.
    try { await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] }); return await go(); } catch { return null; }
  }
}
const run = async (a: Action): Promise<ActionResult> => (await send<ActionResult>({ type: 'pip:agent', op: 'run', action: a })) ?? { ok: false, error: "Pip can't reach this page (browser pages and the Web Store are off limits)." };

// ---- Log ------------------------------------------------------------------------------------------
function bubble(cls: string, text: string) {
  const el = document.createElement('div');
  el.className = `msg ${cls}`;
  el.textContent = text;
  log.append(el);
  el.scrollIntoView({ block: 'end' });
  return el;
}
const you = (t: string) => bubble('you', t);
const pip = (t: string, err = false) => bubble(err ? 'pip err' : 'pip', t);
function list(title: string, items: ElementRef[]) {
  const el = pip(title);
  const ol = document.createElement('ol');
  for (const it of items) {
    const li = document.createElement('li');
    li.textContent = `${it.id} · ${it.kind} “${it.label}”`;
    if (it.detail) { const s = document.createElement('span'); s.textContent = ` ${it.detail}`; li.append(s); }
    ol.append(li);
  }
  el.append(ol);
}

/** Confirm card: says exactly what will happen; Pip points at the target meanwhile. */
async function approve(a: Action): Promise<boolean> {
  const d = await send<{ text?: string; error?: string }>({ type: 'pip:agent', op: 'describe', action: a });
  if (!d?.text) { pip(d?.error ?? "Can't find that on the page.", true); return false; }
  const card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = '<p></p><div class="row"><button type="button" class="primary" data-yes>Do it</button><button type="button" data-no>Cancel</button></div>';
  card.querySelector('p')!.textContent = `${d.text}?`;
  log.append(card);
  card.scrollIntoView({ block: 'end' });
  (card.querySelector('[data-yes]') as HTMLButtonElement).focus();
  const yes = await new Promise<boolean>((res) => {
    card.querySelector('[data-yes]')!.addEventListener('click', () => res(true), { once: true });
    card.querySelector('[data-no]')!.addEventListener('click', () => res(false), { once: true });
  });
  card.classList.add('done');
  card.querySelectorAll('button').forEach((b) => { b.disabled = true; });
  card.querySelector('p')!.textContent = `${d.text}: ${yes ? 'approved' : 'cancelled'}.`;
  await send({ type: 'pip:agent', op: 'settle' });
  return yes;
}

/** Run one action (asking first when it changes the page) and show the result. */
async function act(a: Action) {
  if (NEEDS_OK.includes(a.name) && !(await approve(a))) return;
  const r = await run(a);
  if (!r.ok) { pip(r.error, true); return; }
  if (a.name === 'read_page') {
    const s = r.data as PageSnapshot;
    pip(`${s.title}\n${s.url}\n${s.headings.length ? `Sections: ${s.headings.slice(0, 8).join(' · ')}` : ''}`);
    if (s.headings.length) {
      const b = pip('Jump to a section:');
      const row = document.createElement('div');
      row.className = 'chips';
      for (const h of s.headings.slice(0, 6)) {
        const c = document.createElement('button');
        c.type = 'button'; c.textContent = h.length > 28 ? `${h.slice(0, 26)}…` : h;
        c.addEventListener('click', () => { you(`scroll to ${h}`); void handle({ do: 'scroll', to: h }); });
        row.append(c);
      }
      b.append(row);
    }
    list(`${s.elements.length} things to click or type in:`, s.elements.slice(0, 60));
  } else if (a.name === 'find') {
    const items = r.data as ElementRef[];
    if (items.length) list(`Found ${items.length}:`, items); else pip(r.note ?? 'Nothing matches.');
  } else pip(r.note ?? 'Done.');
}

// ---- Plain commands: named targets -> element numbers -----------------------------------------
const FIELD = /field|text area|editable|dropdown|textbox|combobox|searchbox/;
const HEADING = /^h[1-6]$/;
/**
 * Turn "Like" / "email" / 3 into an element number. One match: that one. Several: the exact
 * name if there is one, else a numbered list ("which one?"). None: Pip's not-found scene.
 */
async function pick(target: Target, want: 'click' | 'field' | 'any'): Promise<number | null> {
  if (typeof target === 'number') return target;
  const tries = [target, target.replace(/\s+(button|link|field|box|input|tab|menu|option)$/i, '')].filter((q, i, a) => q && a.indexOf(q) === i);
  let found: ElementRef[] = [];
  for (const q of tries) {
    found = (await send<ElementRef[]>({ type: 'pip:agent', op: 'resolve', query: q })) ?? [];
    const fit = found.filter((e) => (want === 'field' ? FIELD.test(e.kind) : want === 'click' ? !HEADING.test(e.kind) : true));
    if (fit.length) { found = fit; break; }
  }
  if (!found.length) { await act({ name: 'find', query: target }); return null; } // he searches, comes up empty
  if (found.length === 1) return found[0].id;
  const exact = found.filter((e) => e.label.toLowerCase() === target.toLowerCase());
  if (exact.length === 1) return exact[0].id;
  list(`More than one “${target}”. Which one? (e.g. ${want === 'field' ? 'type … into' : 'click'} ${found[0].id})`, found);
  return null;
}

async function handle(i: Intent) {
  switch (i.do) {
    case 'read': return act({ name: 'read_page' });
    case 'find': return act({ name: 'find', query: i.query });
    case 'go': return act({ name: 'navigate', url: i.url });
    case 'click': { const id = await pick(i.target, 'click'); if (id !== null) await act({ name: 'click', id }); return; }
    case 'type': { const id = await pick(i.target, 'field'); if (id !== null) await act({ name: 'type', id, text: i.text, submit: i.submit }); return; }
    case 'scroll': {
      if (typeof i.to === 'string' && ['up', 'down', 'top', 'bottom'].includes(i.to)) return act({ name: 'scroll', to: i.to as 'up' });
      const id = await pick(i.to, 'any');
      if (id !== null) await act({ name: 'scroll', to: id });
    }
  }
}

// ---- AI provider (none registered yet) -----------------------------------------------------------
let turns: ChatTurn[] = [];
let busy: AbortController | null = null;
const provider = () => PROVIDERS.find((p) => p.id === ($<HTMLSelectElement>('[data-provider]')?.value ?? ''));
if (PROVIDERS.length) {
  $('[data-ai-summary]').textContent = 'AI provider and key';
  $('[data-ai-body]').innerHTML = `<select data-provider aria-label="AI provider">${PROVIDERS.map((p) => `<option value="${p.id}">${p.name}</option>`).join('')}</select>
    <input type="password" data-key placeholder="API key (saved on this device only)" autocomplete="off" aria-label="API key">`;
  const keyEl = $<HTMLInputElement>('[data-key]');
  const loadKey = async () => { keyEl.value = await getKey(provider()!.id); };
  $('[data-provider]').addEventListener('change', () => void loadKey());
  keyEl.addEventListener('change', () => void setKey(provider()!.id, keyEl.value.trim()));
  void loadKey();
  input.placeholder = 'Ask Pip to do something on this page';
} else {
  $('[data-ai-body]').textContent = 'No AI provider is connected yet. Until one is, type commands (help). Clicks and typing always ask you first.';
}

// ---- Input ----------------------------------------------------------------------------------------
$('[data-form]').addEventListener('submit', async (e) => {
  e.preventDefault();
  const line = input.value.trim();
  if (!line || busy) return;
  input.value = '';
  remember(line);
  you(line);
  const p = provider(), key = p ? await getKey(p.id) : '';
  if (p && key && 'error' in parse(line)) {             // not a command: the AI takes it
    busy = new AbortController();
    turns.push({ role: 'user', text: line });
    try { await runAgent(p, key, turns, { run, approve, say: (t) => pip(t) }, busy.signal); }
    catch (err) { pip(`The AI request failed: ${(err as Error).message}`, true); }
    finally { busy = null; }
    return;
  }
  const c = parse(line);
  if ('help' in c) pip(HELP);
  else if ('error' in c) pip(c.error, true);
  else await handle(c);
});
// Command history: ↑ / ↓ walk through what you typed (this browser session).
const HISTORY = 'pip-agent-history';
const history: string[] = (() => { try { return JSON.parse(sessionStorage.getItem(HISTORY) ?? '[]'); } catch { return []; } })();
let at = history.length;
const remember = (line: string) => {
  if (history[history.length - 1] !== line) history.push(line);
  history.splice(0, Math.max(0, history.length - 50));
  at = history.length;
  try { sessionStorage.setItem(HISTORY, JSON.stringify(history)); } catch { /* fine without */ }
};
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $<HTMLFormElement>('[data-form]').requestSubmit(); return; }
  if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !input.value.includes('\n')) {
    if (e.key === 'ArrowUp' && at > 0) at--; else if (e.key === 'ArrowDown' && at < history.length) at++; else return;
    e.preventDefault();
    input.value = history[at] ?? '';
  }
});
// Quick chips: run right away, or prefill (Find…) and wait for the rest.
$('[data-chips]').addEventListener('click', (e) => {
  const c = (e.target as Element).closest<HTMLButtonElement>('button[data-chip]');
  if (!c) return;
  input.value = c.dataset.chip!;
  if (c.hasAttribute('data-fill')) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); return; }
  $<HTMLFormElement>('[data-form]').requestSubmit();
});
pip(`Hi! Tell me what to do on this page. I'll always ask before clicking or typing.\n\n${HELP}`);
