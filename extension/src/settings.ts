// User settings, kept in chrome.storage.local (this browser only, never synced or sent).
export type Settings = {
  /** Pip is switched off everywhere. */
  paused: boolean;
  /** Hostnames where Pip never shows up. */
  hidden: string[];
  /** Playful page tricks (nudge, polish, bite): harmless, temporary, always undone. */
  tricks: boolean;
};

export const DEFAULTS: Settings = { paused: false, hidden: [], tricks: true };

export async function load(): Promise<Settings> {
  return { ...DEFAULTS, ...(await chrome.storage.local.get(DEFAULTS)) } as Settings;
}

export const save = (s: Partial<Settings>) => chrome.storage.local.set(s);

/** Messages between the content script, the service worker and the popup. */
export type Msg =
  | { type: 'pip:hello' }   // content -> worker: "a page just loaded, am I where Pip is?"
  | { type: 'pip:arrive' }  // worker -> content: fly in
  | { type: 'pip:leave' }   // worker -> content: you're not the current tab any more
  | { type: 'pip:where' }   // popup -> content: which site is this, is Pip here?
  | { type: 'pip:call'; tabId?: number } // popup -> worker (with tabId) -> content: come here now
  | { type: 'pip:play'; skit: string }    // popup -> content: play this (a paid trick)
  | { type: 'pip:tool'; tool: 'markdown' | 'pdf' | 'screenshot' | 'video' } // popup -> content: run a page tool
  | { type: 'pip:panel'; tabId?: number; open?: boolean } // Safari: popup/panel -> content: show or close Ask Pip in the page
  | { type: 'pip:capture' }                // content -> worker: the visible tab as a PNG data URL
  | { type: 'pip:download'; url: string; filename: string }; // content -> worker: save a file (video)

export type Where = { host: string; active: boolean };
