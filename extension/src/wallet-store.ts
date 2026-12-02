// The extension's wallet: @dfy/pip-core/wallet kept in chrome.storage.local (this browser
// only), separate from the DoneForYou site's tokens. Every tab and the popup load it, and
// a change anywhere (a coin caught in one tab, a hat bought in the popup) reaches the rest
// through storage.onChanged.
import { useStore, replaceState, type WalletState } from '@dfy/pip-core/wallet';

const KEY = 'wallet';

/** Load the wallet and keep it in sync. Resolves once the saved state is in. */
export async function connectWallet() {
  // chrome.storage is async: start empty, then swap in what's saved.
  useStore({ load: () => null, save: (s) => { void chrome.storage.local.set({ [KEY]: s }); } });
  const saved = (await chrome.storage.local.get(KEY))[KEY] as WalletState | undefined;
  if (saved) replaceState(saved);
  chrome.storage.onChanged.addListener((changes, area) => {
    const next = changes[KEY]?.newValue as WalletState | undefined;
    if (area === 'local' && next) replaceState(next);
  });
}
