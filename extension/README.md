# Pip for Chrome

Pip, the DoneForYou robot, on every page. He lives in the tab you're looking at: switch tabs and he flies into the new one. He perches on headings, rides images and cards as you scroll, gets blown off by hard scrolls and stays clear of text and controls. Click him to say hi, or grab and throw him.

## Tricks

Now and then, while you're reading, he plays with the page: **nudges** a card (it springs back), **polishes** an image, or takes a **bite** out of one (it grows back). Rules (`packages/pip-core/src/hands.ts`, `tricks.ts`):

- Only Web Animations on the element plus overlays in his own shadow root. The page's DOM, attributes and inline styles never change; ending or cancelling a trick puts everything back.
- Any scroll, click, wheel or key press cancels the trick and reverts the page immediately.
- Never on login, sign-up, payment or checkout pages (URL or a password / card / one-time-code field), never near inputs, buttons, forms, editable text, media, focus or a text selection.
- Not while you're active (8 s of quiet first), not with reduced motion. Off switch: **Playful tricks** in the popup.

Dev build (`npm run build -w extension -- --dev`) adds a page hook to trigger one: `document.dispatchEvent(new CustomEvent('pip:dev-trick', { detail: 'bite' }))`.

His drawing, styles and brain come from `@dfy/pip-core` (`packages/pip-core`), the same code the site uses.

## Build and load

```bash
npm install
npm run build -w extension
```

Open `chrome://extensions`, enable Developer mode, click **Load unpacked** and pick `extension/dist`. In tabs that were already open, click **Call Pip** in the toolbar popup (or reload the tab).

`npm run watch -w extension` rebuilds on change; press the reload icon on the extension card afterwards.

## What it touches

- **Content script on http/https pages**: mounts Pip in a closed shadow root at the end of `<html>`. Looks at element positions (where to perch, what to play with), never at page text or form values. Never changes the page: tricks are temporary animations (see Tricks). Not injected into `chrome://` pages, the Web Store or iframes.
- **`activeTab` + `scripting`**: only when you click **Call Pip** on a tab that doesn't have him yet (opened before install), to inject him there. No access to any tab you didn't click on.
- **`storage` permission**: three settings in `chrome.storage.local` (paused, tricks on/off, sites he stays off) plus which tab he's in (`chrome.storage.session`).
- **No network requests, no analytics, no accounts.** Nothing leaves your browser.

## Layout

| File | Job |
| --- | --- |
| `src/content.ts` | Shadow-DOM host, generic page map for the brain, arrive/leave |
| `src/background.ts` | One Pip per browser: tracks the active tab, hands him over on tab/window switch |
| `src/popup.ts`, `static/popup.html` | Call Pip, pause everywhere, tricks on/off, hide on this site |
| `src/settings.ts` | Settings storage and message types |
| `build.mjs` | Rolldown: one IIFE per entry, `pip.css` inlined as text, static files copied |
