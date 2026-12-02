// Toolbar popup: pause Pip everywhere, or hide him on the current site.
// The site's hostname comes from the page's own content script, so the extension needs
// no "tabs" permission to read URLs.
import { load, save, type Msg, type Where } from './settings';

const $ = <T extends Element>(sel: string) => document.querySelector<T>(sel)!;
const paused = $<HTMLInputElement>('[data-paused]');
const hidden = $<HTMLInputElement>('[data-hidden]');
const status = $('[data-status]');
const hostEl = $('[data-host]');
const siteRow = $('[data-site-row]');

// Async main: the bundle is a classic script (IIFE), so no top-level await.
void (async () => {
  const settings = await load();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const where = tab?.id === undefined ? null
    : await chrome.tabs.sendMessage<Msg, Where>(tab.id, { type: 'pip:where' }).catch(() => null);

  function render() {
    paused.checked = settings.paused;
    hidden.checked = !!where && settings.hidden.includes(where.host);
    hostEl.textContent = where ? where.host : "Pip can't visit this page.";
    hidden.disabled = !where;
    siteRow.setAttribute('aria-disabled', String(!where));
    status.textContent = settings.paused ? 'Taking a break.'
      : !where ? 'Not allowed on this page.'
      : hidden.checked ? 'Staying off this site.'
      : 'Here with you.';
  }

  paused.addEventListener('change', () => { settings.paused = paused.checked; void save({ paused: settings.paused }); render(); });
  hidden.addEventListener('change', () => {
    if (!where) return;
    const rest = settings.hidden.filter((h) => h !== where.host);
    settings.hidden = hidden.checked ? [...rest, where.host] : rest;
    void save({ hidden: settings.hidden });
    render();
  });

  render();
})();
