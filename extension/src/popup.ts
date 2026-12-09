// Toolbar popup: call Pip into this tab, pause him everywhere, or hide him on this site.
// The site's hostname comes from the page's own content script, so the extension needs
// no "tabs" permission to read URLs.
import { load, save, type Msg, type Where } from './settings';
import { ITEMS, TRICKS, MILESTONES, balance, earned, owns, wearing, isUnlocked, buy, toggleWear, payTrick, onWallet, TRICK_PRICE } from '@dfy/pip-core/wallet';
import { connectWallet } from './wallet-store';
import { BUILT_IN, type Character } from '@dfy/pip-core/character';

const $ = <T extends Element>(sel: string) => document.querySelector<T>(sel)!;
const paused = $<HTMLInputElement>('[data-paused]');
const hidden = $<HTMLInputElement>('[data-hidden]');
const tricks = $<HTMLInputElement>('[data-tricks]');
const status = $('[data-status]');
const hostEl = $('[data-host]');
const siteRow = $('[data-site-row]');
const callBtn = $<HTMLButtonElement>('[data-call]');
const askBtn = $<HTMLButtonElement>('[data-ask]');
const note = $('[data-note]');

// Async main: the bundle is a classic script (IIFE), so no top-level await.
void (async () => {
  const settings = await load();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const ask = () => tab?.id === undefined ? Promise.resolve(null)
    : chrome.tabs.sendMessage<Msg, Where>(tab.id, { type: 'pip:where' }).catch(() => null);
  let where = await ask();

  function render() {
    paused.checked = settings.paused;
    tricks.checked = settings.tricks;
    hidden.checked = !!where && settings.hidden.includes(where.host);
    hostEl.textContent = where ? where.host : "Pip can't visit this page.";
    hidden.disabled = !where;
    siteRow.setAttribute('aria-disabled', String(!where));
    status.textContent = settings.paused ? 'Taking a break.'
      : !where ? 'Not allowed on this page.'
      : hidden.checked ? 'Staying off this site.'
      : 'Here with you.';
  }

  tricks.addEventListener('change', () => { settings.tricks = tricks.checked; void save({ tricks: settings.tricks }); });
  paused.addEventListener('change', () => { settings.paused = paused.checked; void save({ paused: settings.paused }); render(); });
  hidden.addEventListener('change', () => {
    const w = where;
    if (!w) return;
    const rest = settings.hidden.filter((h) => h !== w.host);
    settings.hidden = hidden.checked ? [...rest, w.host] : rest;
    void save({ hidden: settings.hidden });
    render();
  });

  // Call Pip: undo pause / hide-on-this-site, make this tab his home and bring him into
  // view. No answer from the page = no content script there (tab opened before the
  // extension was installed or reloaded): inject it now. Clicking the toolbar button
  // granted activeTab, so this needs no broad permission.
  /** Make sure this tab runs Pip's content script (injects it if the tab predates the extension). */
  async function ensureContent() {
    if (where || tab?.id === undefined) return !!where;
    const injected = await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] }).then(() => true, () => false);
    if (injected) where = await ask();
    return !!where;
  }

  callBtn.addEventListener('click', async () => {
    if (tab?.id === undefined) return;
    callBtn.disabled = true;
    if (!(await ensureContent())) { status.textContent = "Pip can't visit this page."; callBtn.disabled = false; return; }
    settings.paused = false;
    settings.hidden = settings.hidden.filter((h) => h !== where!.host);
    await save({ paused: false, hidden: settings.hidden });
    const ok = await chrome.runtime.sendMessage<Msg, boolean>({ type: 'pip:call', tabId: tab.id }).catch(() => false);
    render();
    status.textContent = ok ? 'On his way!' : "Couldn't reach him. Try reloading the page.";
    callBtn.disabled = false;
    if (ok) setTimeout(() => window.close(), 700); // get out of the way so you can see him land
  });

  // Ask Pip: the agent side panel, for this tab (opening it needs this click). Safari has
  // no side panel: the page shows it instead, framed in Pip's shadow root (content.ts).
  askBtn.addEventListener('click', async () => {
    if (tab?.id === undefined) return;
    if (__PIP_SAFARI__) {
      if (!(await ensureContent())) { note.textContent = "Pip can't visit this page."; return; }
      const ok = await chrome.tabs.sendMessage<Msg, boolean>(tab.id, { type: 'pip:panel', tabId: tab.id, open: true }).catch(() => false);
      if (ok) window.close(); else note.textContent = "Couldn't open Ask Pip here.";
      return;
    }
    void chrome.sidePanel.open({ tabId: tab.id }).then(() => window.close(), () => { note.textContent = "Couldn't open the side panel."; });
  });

  // ---- Character picker (importing lives on characters.html: file pickers can close popups) --
  const charSel = $<HTMLSelectElement>('[data-char]');
  const chars = await chrome.storage.local.get({ character: 'pip', characters: [] }) as { character: string; characters: Character[] };
  charSel.innerHTML = [...BUILT_IN, ...chars.characters].map((c) => `<option value="${c.id}">${c.name.replace(/[&<>"']/g, '')}</option>`).join('');
  charSel.value = chars.character;
  charSel.addEventListener('change', () => void chrome.storage.local.set({ character: charSel.value }));
  $('[data-manage]').addEventListener('click', (e) => { e.preventDefault(); void chrome.tabs.create({ url: chrome.runtime.getURL('characters.html') }); window.close(); });

  // ---- Page tools ------------------------------------------------------------------------
  // The tools' code (tools.js) is injected only now, on click. PDF and screenshot close the
  // popup right away (the print dialog / the capture shouldn't wait on it).
  $('.tools').addEventListener('click', async (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button[data-tool]');
    if (!b || tab?.id === undefined) return;
    const tool = b.dataset.tool as 'markdown' | 'pdf' | 'screenshot' | 'video';
    // Saving a video file needs the downloads permission: asked once, here, on your click.
    // (Safari has no downloads API: the page saves it itself, tool-moves.ts.)
    if (tool === 'video' && !__PIP_SAFARI__ && !(await chrome.permissions.request({ permissions: ['downloads'] }).catch(() => false))) {
      note.textContent = 'Pip needs permission to save files to your downloads.';
      return;
    }
    if (!(await ensureContent())) { note.textContent = "Pip can't visit this page."; return; }
    const loaded = await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['tools.js'] }).then(() => true, () => false);
    if (!loaded) { note.textContent = "Pip can't visit this page."; return; }
    const run = chrome.tabs.sendMessage<Msg, { ok: boolean; note: string }>(tab.id, { type: 'pip:tool', tool }).catch(() => null);
    if (tool === 'pdf' || tool === 'screenshot') { window.close(); return; }
    note.textContent = 'Working on it…';
    const res = await run;
    note.textContent = res?.note ?? 'Something went wrong. Try reloading the page.';
    if (res?.ok) setTimeout(() => window.close(), 900);
  });

  // ---- Pocket: tokens he collected, the wardrobe, paid tricks ---------------------------
  const btn = (label: string, act: string, id: string, disabled = false, on = false) =>
    `<button type="button" class="pk${on ? ' on' : ''}" data-act="${act}" data-id="${id}"${disabled ? ' disabled' : ''}>${label}</button>`;
  function renderWallet() {
    const bal = balance(), w = wearing();
    $('[data-balance]').textContent = String(bal);
    const next = MILESTONES.find((m) => earned() < m.at);
    $('[data-next]').textContent = next ? `${earned()}/${next.at}: ${next.reward}` : 'All unlocked';
    $('[data-wardrobe]').innerHTML = ITEMS.map((it) => {
      const worn = w[it.slot] === it.id;
      const action = owns(it.id) ? btn(worn ? 'Take off' : 'Wear', 'wear', it.id, false, worn)
        : !isUnlocked(it) ? btn(`At ${it.unlock} earned`, 'buy', it.id, true)
        : btn(it.price ? `${it.price}` : 'Free', 'buy', it.id, bal < it.price);
      return `<div class="row"><span>${it.name}</span>${action}</div>`;
    }).join('');
    $('[data-tricklist]').innerHTML = TRICKS.map((tr) => {
      const locked = !isUnlocked(tr);
      return `<div class="row"><span>${tr.name}</span>${btn(locked ? `At ${tr.unlock} earned` : 'Play', 'trick', tr.id, locked || !where?.active || bal < TRICK_PRICE)}</div>`;
    }).join('');
  }
  $('.wallet').addEventListener('click', async (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button[data-act]');
    if (!b || b.disabled) return;
    const id = b.dataset.id!;
    if (b.dataset.act === 'buy') { if (buy(id)) note.textContent = 'He put it on.'; }
    else if (b.dataset.act === 'wear') toggleWear(id);
    else if (b.dataset.act === 'trick' && tab?.id !== undefined) {
      const tr = TRICKS.find((x) => x.id === id)!;
      b.disabled = true;
      // Charged only once he actually starts it (busy, hidden, or no Pip here: free).
      const ok = await chrome.tabs.sendMessage<Msg, boolean>(tab.id, { type: 'pip:play', skit: tr.skit }).catch(() => false);
      if (ok) { payTrick(id); note.textContent = `${tr.name}!`; setTimeout(() => window.close(), 600); }
      else note.textContent = "He's busy right now. Try again in a moment.";
    }
    renderWallet();
  });
  onWallet(renderWallet);
  await connectWallet();

  render();
  renderWallet();
})();
