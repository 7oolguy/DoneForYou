// Characters page: pick a character, import one (.svg on Pip's rig), download the template.
// Imports are cleaned and checked by @dfy/pip-core/character before they're stored.
import { BUILT_IN, checkCharacter, loadCharacter, templateSvg, type Character } from '@dfy/pip-core/character';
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

$('[data-import]').addEventListener('click', () => file.click());
file.addEventListener('change', async () => {
  const f = file.files?.[0];
  file.value = '';
  if (!f) return;
  const r = checkCharacter(await f.text(), f.name.replace(/\.svg$/i, ''));
  if (!r.ok) { say(r.error, true); return; }
  const { characters } = await get();
  await chrome.storage.local.set({ characters: [...characters, r.character], character: r.character.id });
  say(`Now using ${r.character.name}.${r.borrowed.length ? ` Borrowed from Pip: ${r.borrowed.length} part${r.borrowed.length === 1 ? '' : 's'}.` : ''}`);
  void render();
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
