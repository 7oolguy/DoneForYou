// Toolbar popup: call Pip into this tab, pause him everywhere, or hide him on this site.
// The site's hostname comes from the page's own content script, so the extension needs
// no "tabs" permission to read URLs.
import { load, save, type Msg, type Where } from './settings';

const $ = <T extends Element>(sel: string) => document.querySelector<T>(sel)!;
const paused = $<HTMLInputElement>('[data-paused]');
const hidden = $<HTMLInputElement>('[data-hidden]');
const tricks = $<HTMLInputElement>('[data-tricks]');
const status = $('[data-status]');
const hostEl = $('[data-host]');
const siteRow = $('[data-site-row]');
const callBtn = $<HTMLButtonElement>('[data-call]');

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
  callBtn.addEventListener('click', async () => {
    if (tab?.id === undefined) return;
    callBtn.disabled = true;
    if (!where) {
      const injected = await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] }).then(() => true, () => false);
      if (injected) where = await ask();
    }
    if (!where) { status.textContent = "Pip can't visit this page."; callBtn.disabled = false; return; }
    settings.paused = false;
    settings.hidden = settings.hidden.filter((h) => h !== where!.host);
    await save({ paused: false, hidden: settings.hidden });
    const ok = await chrome.runtime.sendMessage<Msg, boolean>({ type: 'pip:call', tabId: tab.id }).catch(() => false);
    render();
    status.textContent = ok ? 'On his way!' : "Couldn't reach him. Try reloading the page.";
    callBtn.disabled = false;
    if (ok) setTimeout(() => window.close(), 700); // get out of the way so you can see him land
  });

  render();
})();
