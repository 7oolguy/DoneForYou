/**
 * Token coins: the visitor's little currency, kept only in this browser (localStorage).
 * Earned by catching coins, finding Pip in hide-and-seek and downloading tools; spent in
 * Pip's pocket (wardrobe + tricks). Milestones count everything ever earned, so spending
 * never takes an unlock back.
 *
 * No DOM or mascot code here: UI (pocket.ts) and Pip (mascot-*.ts) listen to 'dfy:tokens'.
 */
const KEY = 'dfy-tokens';

/** Wardrobe slots: one item per slot. Head/face reuse Pip's accessory art (.acc-<id>). */
export type Slot = 'head' | 'face' | 'neck' | 'finish';
export interface Item { id: string; name: string; slot: Slot; price: number; unlock?: number }
export const ITEMS: Item[] = [
  { id: 'glasses', name: 'Round glasses', slot: 'face', price: 4 },
  { id: 'cap', name: 'Cap', slot: 'head', price: 5 },
  { id: 'bowtie', name: 'Bow tie', slot: 'neck', price: 6 },
  { id: 'beanie', name: 'Beanie', slot: 'head', price: 8 },
  { id: 'shades', name: 'Shades', slot: 'face', price: 10 },
  { id: 'headphones', name: 'Headphones', slot: 'head', price: 12 },
  { id: 'crown', name: 'Crown', slot: 'head', price: 25, unlock: 30 },
  { id: 'gold', name: 'Gold finish', slot: 'finish', price: 0, unlock: 50 },
];

/** Tricks Pip performs on request, 1 token each. `skit` = name in the skits registry. */
export interface Trick { id: string; name: string; skit: string; unlock?: number }
export const TRICK_PRICE = 1;
export const TRICKS: Trick[] = [
  { id: 'dance', name: 'Dance', skit: 'dance' },
  { id: 'juggle', name: 'Juggle', skit: 'loading' },
  { id: 'spark', name: 'Play with his spark', skit: 'petSpark' },
  { id: 'fix', name: 'Fix himself', skit: 'selfFix' },
  { id: 'rocket', name: 'Rocket ride', skit: 'rocket', unlock: 5 },
  { id: 'backflip', name: 'Backflip + fireworks', skit: 'secret', unlock: 15 },
];

/** Milestones on tokens ever earned, with what each one unlocks. */
export const MILESTONES = [
  { at: 5, reward: 'Rocket ride trick' },
  { at: 15, reward: 'Backflip trick' },
  { at: 30, reward: 'Crown in the wardrobe' },
  { at: 50, reward: 'Gold finish (free)' },
];

/** First download of each tool pays this once. */
export const DOWNLOAD_BONUS = 5;

interface State { earned: number; spent: number; owned: string[]; wear: Partial<Record<Slot, string>>; downloads: string[] }

function load(): State {
  const empty: State = { earned: 0, spent: 0, owned: [], wear: {}, downloads: [] };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty;
    const v = JSON.parse(raw);
    // Older versions stored only the count as a plain number.
    if (typeof v === 'number') return { ...empty, earned: v };
    return { ...empty, ...v };
  } catch { return empty; } // private mode or a corrupt value: start over
}

let state = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: lives until reload */ } };

export interface TokenEvent { balance: number; earned: number; added: number; unlocked: typeof MILESTONES }
function emit(added = 0, unlocked: typeof MILESTONES = []) {
  document.dispatchEvent(new CustomEvent<TokenEvent>('dfy:tokens', { detail: { balance: balance(), earned: state.earned, added, unlocked } }));
}

export const balance = () => state.earned - state.spent;
export const earned = () => state.earned;
export const owns = (id: string) => state.owned.includes(id);
export const wearing = () => ({ ...state.wear });
export const isUnlocked = (x: { unlock?: number }) => !x.unlock || state.earned >= x.unlock;

/** Adds tokens; returns the new balance. Fires 'dfy:tokens' with any milestones just crossed. */
export function add(n = 1) {
  const before = state.earned;
  state.earned += n;
  save();
  emit(n, MILESTONES.filter((m) => before < m.at && state.earned >= m.at));
  return balance();
}

/** Download bonus, once per tool. Returns the tokens paid (0 if this tool already paid). */
export function downloadBonus(slug: string) {
  if (state.downloads.includes(slug)) return 0;
  state.downloads.push(slug);
  add(DOWNLOAD_BONUS);
  return DOWNLOAD_BONUS;
}

function spend(n: number) {
  if (balance() < n) return false;
  state.spent += n;
  return true;
}

/** Buys an item (if unlocked and affordable) and puts it on. */
export function buy(id: string) {
  const it = ITEMS.find((i) => i.id === id);
  if (!it || owns(id) || !isUnlocked(it) || !spend(it.price)) return false;
  state.owned.push(id);
  state.wear[it.slot] = id;
  save(); emit();
  return true;
}

/** Puts an owned item on (replacing its slot) or takes it off. */
export function toggleWear(id: string) {
  const it = ITEMS.find((i) => i.id === id);
  if (!it || !owns(id)) return;
  if (state.wear[it.slot] === id) delete state.wear[it.slot];
  else state.wear[it.slot] = id;
  save(); emit();
}

/** Pays for a trick; the caller plays it. */
export function payTrick(id: string) {
  const tr = TRICKS.find((x) => x.id === id);
  if (!tr || !isUnlocked(tr) || !spend(TRICK_PRICE)) return null;
  save(); emit();
  return tr;
}

/** DEV: wipe everything. */
export function reset() {
  state = { earned: 0, spent: 0, owned: [], wear: {}, downloads: [] };
  save(); emit();
}
