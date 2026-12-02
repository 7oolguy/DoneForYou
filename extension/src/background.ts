// One Pip for the whole browser. He lives in the active tab of the focused window; switch
// tabs and he leaves the old one and flies into the new one.
// The worker can be suspended at any time, so "where is he" lives in storage.session.
import type { Msg } from './settings';

const getHome = async () => (await chrome.storage.session.get('home')).home as number | undefined;

// Tabs without our content script (chrome://, the Web Store, PDFs...) reject messages: fine.
const send = (tabId: number, msg: Msg) => chrome.tabs.sendMessage(tabId, msg).catch(() => {});

async function moveTo(tabId: number) {
  const old = await getHome();
  await chrome.storage.session.set({ home: tabId });
  if (old !== undefined && old !== tabId) void send(old, { type: 'pip:leave' });
  void send(tabId, { type: 'pip:arrive' });
}

chrome.tabs.onActivated.addListener(({ tabId }) => void moveTo(tabId));

chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) return; // left the browser: he stays put
  const [tab] = await chrome.tabs.query({ active: true, windowId });
  if (tab?.id !== undefined) void moveTo(tab.id);
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  if ((await getHome()) === tabId) await chrome.storage.session.remove('home');
});

// "Call Pip" from the popup: this tab is his home now, whatever the worker thought.
async function call(tabId: number) {
  const old = await getHome();
  await chrome.storage.session.set({ home: tabId });
  if (old !== undefined && old !== tabId) void send(old, { type: 'pip:leave' });
  return chrome.tabs.sendMessage(tabId, { type: 'pip:call' } satisfies Msg).then(() => true, () => false);
}

// A page (re)loaded: it's Pip's home if it's the tab you're looking at.
chrome.runtime.onMessage.addListener((msg: Msg, sender, reply) => {
  // Dev builds: the page bridge can reload the extension from disk (content.ts, token-gated).
  if (__PIP_DEV__ && (msg as { type: string }).type === 'pip:dev-reload') { chrome.runtime.reload(); return; }
  // Page tools. Capture works through activeTab (you clicked the toolbar button on this tab).
  if (msg.type === 'pip:capture' && sender.tab) {
    void chrome.tabs.captureVisibleTab(sender.tab.windowId, { format: 'png' }).then(reply, () => reply(null));
    return true;
  }
  // Video files: needs the optional "downloads" permission, asked in the popup first.
  if (msg.type === 'pip:download') {
    if (!chrome.downloads) { reply(false); return; }
    void chrome.downloads.download({ url: msg.url, filename: msg.filename, conflictAction: 'uniquify' }).then(() => reply(true), () => reply(false));
    return true;
  }
  if (msg.type === 'pip:call' && msg.tabId !== undefined) { void call(msg.tabId).then(reply); return true; }
  if (msg.type !== 'pip:hello' || sender.tab?.id === undefined) return;
  const id = sender.tab.id;
  void chrome.tabs.query({ active: true, lastFocusedWindow: true }).then(async ([tab]) => {
    const home = tab?.id === id;
    if (home) {
      const old = await getHome();
      await chrome.storage.session.set({ home: id });
      if (old !== undefined && old !== id) void send(old, { type: 'pip:leave' });
    }
    reply(home);
  });
  return true; // reply is async
});
