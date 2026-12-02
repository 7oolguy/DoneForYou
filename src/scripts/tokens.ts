/**
 * The site's wallet: @dfy/pip-core/wallet kept in this browser's localStorage, with every
 * change announced as 'dfy:tokens' (the pocket UI and Pip's skits listen to it).
 */
import { useStore, onWallet, type TokenEvent } from '@dfy/pip-core/wallet';
export * from '@dfy/pip-core/wallet';

const KEY = 'dfy-tokens';

useStore({
  load() {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    // Older versions stored only the count as a plain number.
    return typeof v === 'number' ? { earned: v } : v;
  },
  save(s) { localStorage.setItem(KEY, JSON.stringify(s)); },
});
onWallet((detail) => document.dispatchEvent(new CustomEvent<TokenEvent>('dfy:tokens', { detail })));
