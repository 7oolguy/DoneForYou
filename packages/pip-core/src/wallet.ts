/**
 * Pip's wallet: token coins, the wardrobe and paid tricks (shared: site + extension).
 * Earned by catching coins, finding Pip in hide-and-seek and (site) downloading tools;
 * spent on wardrobe items and tricks. Milestones count everything ever earned, so
 * spending never takes an unlock back.
 *
 * No DOM here. The host plugs in where the state lives (useStore: the site's localStorage,
 * the extension's chrome.storage) and listens for changes (onWallet).
 */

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

/** First download of each tool pays this once (site). */
export const DOWNLOAD_BONUS = 5;

export interface WalletState { earned: number; spent: number; owned: string[]; wear: Partial<Record<Slot, string>>; downloads: string[] }
/** Where the state lives. load() may return a partial or older shape (missing fields get defaults). */
export interface WalletStore { load(): Partial<WalletState> | null; save(s: WalletState): void }
export interface TokenEvent { balance: number; earned: number; added: number; unlocked: typeof MILESTONES }

const empty = (): WalletState => ({ earned: 0, spent: 0, owned: [], wear: {}, downloads: [] });
let state = empty();
let store: WalletStore | null = null;
const listeners: ((e: TokenEvent) => void)[] = [];

/** Plug in the storage and load from it (sync). Without a store the wallet lives in memory. */
export function useStore(s: WalletStore) {
  store = s;
  let saved: Partial<WalletState> | null = null;
  try { saved = s.load(); } catch { /* private mode or a corrupt value: start over */ }
  state = { ...empty(), ...(saved ?? {}) };
}
/** Replace the state (async storage just loaded, or another tab changed it) and notify. */
export function replaceState(s: Partial<WalletState>) { state = { ...empty(), ...s }; emit(); }
/** Called after every change, with any milestones just crossed. */
export function onWallet(fn: (e: TokenEvent) => void) { listeners.push(fn); }
/** The raw state (to persist or sync). */
export const snapshot = (): WalletState => structuredClone(state);

const save = () => { try { store?.save(state); } catch { /* storage unavailable: lives until reload */ } };
function emit(added = 0, unlocked: typeof MILESTONES = []) {
  const e = { balance: balance(), earned: state.earned, added, unlocked };
  listeners.forEach((f) => f(e));
}

export const balance = () => state.earned - state.spent;
export const earned = () => state.earned;
export const owns = (id: string) => state.owned.includes(id);
export const wearing = () => ({ ...state.wear });
export const isUnlocked = (x: { unlock?: number }) => !x.unlock || state.earned >= x.unlock;

/** Adds tokens; returns the new balance. Notifies with any milestones just crossed. */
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
  state = empty();
  save(); emit();
}

const ACC_CLASSES = ['glasses', 'shades', 'cap', 'beanie', 'party', 'santa', 'nightcap', 'hardhat', 'headphones', 'crown', 'bowtie', 'gold'].map((a) => `acc-${a}`);
const applied = new WeakMap<SVGSVGElement, string[]>();
/**
 * Put the worn items on an svg (.acc-<id>). Wearing something replaces any random
 * accessory he had on; with nothing worn, only what this put on comes off, so his own
 * random hats (dressUp) are left alone. (Same rules as the site's pocket.)
 */
export function dress(svg: SVGSVGElement) {
  const w = Object.values(state.wear).filter(Boolean).map((id) => `acc-${id}`);
  svg.classList.remove(...(w.length ? ACC_CLASSES : applied.get(svg) ?? []));
  svg.classList.add(...w);
  applied.set(svg, w);
}
