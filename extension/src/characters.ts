// Characters page: pick a character, import one (.svg on Pip's rig), download the template.
// Imports are cleaned and checked by @dfy/pip-core/character before they're stored.
import { BUILT_IN, checkCharacter, loadCharacter, templateSvg, aiPrompt, type Character } from '@dfy/pip-core/character';
import { PIP_VIEWBOX } from '@dfy/pip-core/body';
import css from '@dfy/pip-core/pip.css';

// Pip's styles, so previews hide props/hats the way the live character does.
document.head.append(Object.assign(document.createElement('style'), { textContent: css }));

const $ = <T extends Element>(s: string) => document.querySelector<T>(s)!;
const note = $<HTMLElement>('[data-note]');
const file = $<HTMLInputElement>('[data-file]');
const say = (text: string, err = false) => { note.textContent = text; note.classList.toggle('err', err); };

type Store = { character: string; characters: Character[] };
const get = () => chrome.storage.local.get({ character: 'pip', characters: [] }) as Promise<Store>;

/** A preview: the character's drawing in a plain svg (already cleaned; it's our own page). */
const preview = (c: Character) => `<svg class="mascot" viewBox="${PIP_VIEWBOX}" aria-hidden="true">${c.svg}</svg>`;

async function render() {
  const { character, characters } = await get();
  const custom = characters.map((c) => loadCharacter(c)).filter((c): c is Character => !!c);
  $('[data-grid]').innerHTML = [...BUILT_IN, ...custom].map((c) => {
    const on = c.id === character, mine = !BUILT_IN.includes(c);
    return `<div class="card${on ? ' on' : ''}">${preview(c)}<b>${escape(c.name)}</b><div class="row">
      <button type="button" data-use="${c.id}"${on ? ' disabled' : ''}>${on ? 'In use' : 'Use'}</button>
      ${mine ? `<button type="button" data-remove="${c.id}">Remove</button>` : ''}</div></div>`;
  }).join('');
}
const escape = (s: string) => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

$('[data-grid]').addEventListener('click', async (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('button');
  if (!b) return;
  const { character, characters } = await get();
  if (b.dataset.use) { await chrome.storage.local.set({ character: b.dataset.use }); say('Switched. He changes in every tab.'); }
  if (b.dataset.remove) {
    await chrome.storage.local.set({ characters: characters.filter((c) => c.id !== b.dataset.remove), ...(character === b.dataset.remove ? { character: 'pip' } : {}) });
    say('Removed.');
  }
  void render();
});

/** Clean, check, store and switch to a character from SVG text. True when it worked. */
async function add(src: string, name: string) {
  const r = checkCharacter(src, name);
  if (!r.ok) { say(r.error, true); return false; }
  const { characters } = await get();
  await chrome.storage.local.set({ characters: [...characters, r.character], character: r.character.id });
  say(`Now using ${r.character.name}.${r.borrowed.length ? ` Borrowed from Pip: ${r.borrowed.length} part${r.borrowed.length === 1 ? '' : 's'}.` : ''}`);
  void render();
  return true;
}

$('[data-import]').addEventListener('click', () => file.click());
file.addEventListener('change', async () => {
  const f = file.files?.[0];
  file.value = '';
  if (f) await add(await f.text(), f.name.replace(/\.svg$/i, ''));
});

// Make one with AI: copy a prompt for any AI chat (it interviews you, then draws on Pip's
// rig); the SVG it returns comes back through Paste SVG.
$('[data-ai]').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(aiPrompt()); say('Prompt copied.'); }
  catch { say("Couldn't copy the prompt. Check the clipboard permission and try again.", true); return; }
  $<HTMLElement>('[data-ai-steps]').hidden = false;
});

// Paste SVG: an AI's answer (or any SVG code). Code fences around it are fine.
const pasteBox = $<HTMLElement>('[data-paste]'), pasteText = $<HTMLTextAreaElement>('[data-paste-text]');
$('[data-paste-open]').addEventListener('click', () => { pasteBox.hidden = false; pasteText.focus(); });
$('[data-paste-cancel]').addEventListener('click', () => { pasteBox.hidden = true; pasteText.value = ''; });
$('[data-paste-go]').addEventListener('click', async () => {
  const raw = pasteText.value, i = raw.indexOf('<svg'), j = raw.lastIndexOf('</svg>');
  if (i < 0 || j < i) { say('No <svg> found in what you pasted.', true); return; }
  if (await add(raw.slice(i, j + 6), 'My character')) { pasteBox.hidden = true; pasteText.value = ''; }
});

$('[data-template]').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([templateSvg()], { type: 'image/svg+xml' }));
  a.download = 'pip-character-template.svg';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
});

chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && ('character' in c || 'characters' in c)) void render(); });
void render();
