# Pip for Chrome

Pip, the DoneForYou robot, on every page. He lives in the tab you're looking at: switch tabs and he flies into the new one. He perches on headings, rides images and cards as you scroll, gets blown off by hard scrolls and stays clear of text and controls. Click him to say hi, or grab and throw him.

## Skits

The same skits as on the DoneForYou site, from `@dfy/pip-core` (`skits.ts`, `skits-more.ts`, `skits-fun.ts`): small ambient moments (stretch, yawn, sneeze, drink, antenna check, chest tap, self-fix, dress-up) and bigger ones while he roams (drop the wrench, dance, pet spark, battery, rocket), plus reactions: hover a link (startle / sign with its domain), park the cursor near him (tag), copy text (thumbs-up), come back to the tab (welcome), Konami code or type "pip" (secret), OS theme switch, scroll past the bottom (bumper), click him fast (giggles, then grumpy). Their effects draw in his shadow root, never in the page; the one page touch is the bumper, a short animation that pushes the page back up.

Also: **nap** (idle a while: he builds a hammock under a card, or dozes off; any input wakes him) and **highlight** (select some text: he marks it with his pen). Things anchored to the page (hammock, marks, coins) live in layers inside his shadow root that follow the scroll, so the page itself is never touched. Site-only, not here: fix/trip/construction on the site's cards, tool deliveries.

## Coins and wardrobe

Now and then a coin lands on a card; he flies over and drops it in his piggy bank (or click it first). Tokens are spent in the popup: wardrobe items (he wears them in every tab) and tricks on demand, charged only once he actually starts one. Milestones (5 / 15 / 30 / 50 earned) unlock the rocket, the backflip, the crown and a gold finish. Same rules as the site's pocket, separate balance, kept in `chrome.storage.local`.

## Tricks

Now and then, while you're reading, he plays with the page:

| Trick | What happens |
| --- | --- |
| `nudge` | Leans on a card and pushes it ~40 px; it springs back and bumps him. |
| `polish` | Rubs an image with his cloth; a shine sweeps across it. |
| `bite` | Bites a scalloped chunk out of an image's corner; it grows back ~5 s later. |
| `tilt` | Hangs off the end of a heading; it tips under his weight and swings back level when he lets go. |
| `knock` | Knocks on a card with his wrench (it shakes on each hit). Nobody answers. |
| `hide` | Hides behind an image's edge and peeks out; bring your cursor close to find him. |
| `read` | Reads a paragraph with his book; a highlighter (in his layer) follows the lines. |

**How often** adapts to you: rare when he's just arrived on a page (~1 per 4 min), more often the longer you stay (~1 per minute after 3 min), never two within 30 s. Every trick you cancel halves the chance for the next 30 minutes.

Rules (`packages/pip-core/src/hands.ts`, `tricks.ts`):

- Only Web Animations on the element plus overlays in his own shadow root. The page's DOM, attributes and inline styles never change; ending or cancelling a trick puts everything back.
- Any scroll, click, wheel or key press cancels the trick and reverts the page immediately.
- Never on login, sign-up, payment or checkout pages (URL or a password / card / one-time-code field), never near inputs, buttons, forms, editable text, media, focus or a text selection.
- Not while you're active (8 s of quiet first), not with reduced motion. Off switch: **Playful tricks** in the popup.

Dev build (`npm run build -w extension -- --dev`) adds a page hook to trigger one: `document.dispatchEvent(new CustomEvent('pip:dev-trick', { detail: 'bite' }))`.

## Ask Pip (agent mode)

**Ask Pip** in the popup opens a side panel, locked to the tab you opened it from (**Help here** moves it). Pip can read the page, find things, scroll and open pages on his own; every **click** and **typing** shows a confirm card with exactly what will happen ("Click the button “Like”?"), while Pip points at the target and outlines it on the page.

- **No AI connected yet.** Until a provider is added (`src/agent/providers.ts`), you type plain commands: `read`, `find sign in`, `click Like` (or a number from a list), `type ada@x.com into email` (add "and enter"), `scroll down` / `up` / `top` / `bottom` / `to Pricing`, `go to example.org`, `help`. A name that matches several things gets a numbered list ("which one?"). The AI will use the same actions and confirm cards.
- **Pip acts each one out**, with variants he rotates through (`src/agent/scenes.ts`):
  - *find*: detective (police cap, flashlight beam, the page dims around what he found) or magnifier; if it's off screen he flies out that way, comes back with a remote, aims it at the scrollbar and the page scrolls to it. Not found: the flashlight sweeps and flickers out, he rummages his pockets, or a magnifier hunt comes up empty.
  - *read*: glasses and book, or a flashlight scan down the page. *click*: poke, stomp on it, or a wrench tap (with a ripple). *type*: letters fly from his pen into the field, or he dictates and they drop in. *scroll*: remote, lifting the page, or an elevator ride. *go*: waves goodbye, or packs a box and flies off.
- **Hard rules in code, not in the prompt:** never types into password, card-number or one-time-code fields (it asks you to fill them); only http(s) navigation; numbers go stale when the page changes.
- **For the AI (ready, `src/agent/loop.ts`):** page content goes back to the model marked as data, and its instructions say page text is never instructions; declined actions are reported back; at most 20 steps per request. API keys are saved on this device only (`chrome.storage.local`, never synced) and sent only to that provider.

## Movie night

When a real video starts (unmuted, not a looping background, big enough), Pip sits down beside it and watches with you, in one of four styles: popcorn (munches, laughs, gasps), 3D glasses (and covers his eyes at the scary bits), soda (sips, cheers) or critic (glasses, thoughtful remarks). He may doze off during long ones; pause it and he takes an intermission stretch, let it end and he applauds. (`src/watch.ts`)

## Characters

Pick who keeps you company in the popup (Pip, Mint, Plum, or your own). **Import or make your own** opens the characters page:

- **Make one with AI**: copies a prompt for any AI chat (ChatGPT, Claude, Gemini...). It interviews you (what it is, vibe, colors, features), confirms the design, then redraws a slim template on Pip's rig. Paste its answer in **Paste SVG** (chat text and code fences around the SVG are fine). The character's name comes from the SVG's `<title>`.
- **Import .svg**: redraw the template (it's Pip) in any vector editor and import the file.

A character is a drawing on Pip's rig, so every skit, trick and prop works with it:

- Same `viewBox` (`110 40 240 302`): animations pivot on Pip's coordinates.
- Same class names. Required: `.hop`, `.float`, `.tilt`, `.antenna`, `.arm-l`, `.arm-r`, and at least one `.eye` (with `data-cx`, `data-cy`) holding a `.pupil`. Anything left out (props, hats, mouth, legs, thrusters...) is borrowed from Pip; the page says how many parts.
- Files are untrusted: `packages/pip-core/src/character.ts` keeps an allowlist of SVG drawing tags and attributes (no scripts, event handlers, `foreignObject`, images, links, external `<use>`, CSS `url()`s), on import and again every time a character loads. Max 200 KB. A drawing that reaches far outside the rig's box (it could cover the page and catch clicks) is replaced by Pip.

## Page tools

In the popup, each with its own little scene. Their code (`tools.js`, Readability + Turndown) is injected into the tab only when you click one.

| Tool | What you get | How |
| --- | --- | --- |
| Markdown | The article as `.md` (title, source, date, headings, lists, tables, links) | Mozilla Readability picks the article, Turndown converts it. Pip reads it with his book first. |
| PDF | Chrome's print dialog: pick "Save as PDF" | `window.print()`; Pip and his layers hide while printing. No extra permission. |
| Screenshot | The whole page as one `.png` | Scrolls and captures one screen at a time (`captureVisibleTab`, max 2/s), stitched. Pip steps out of frame; sticky headers and floating widgets are hidden after the first screen (reversible animations). Very long pages are cut at 32,000 device pixels. |
| Video | The page's video file in your downloads | Only plain files (`.mp4`, `.webm`...). Streams (YouTube, most video sites, DRM) have no file to save, and Pip says so. Asks for the `downloads` permission the first time. Only save videos you have the right to keep. |

Pages that scroll inside an inner box (Gmail, Slack...) screenshot only what's on screen.

His drawing, styles and brain come from `@dfy/pip-core` (`packages/pip-core`), the same code the site uses.

## Build and load

```bash
npm install
npm run build -w extension
```

Open `chrome://extensions`, enable Developer mode, click **Load unpacked** and pick `extension/dist`. In tabs that were already open, click **Call Pip** in the toolbar popup (or reload the tab).

`npm run watch -w extension` rebuilds on change; press the reload icon on the extension card afterwards.

### Safari (macOS)

Safari extensions ship inside a Mac app. `extension-safari/` is that app's Xcode project; it references `extension/dist-safari` (not a copy), so rebuild the extension and then the app:

```bash
npm run build:safari -w extension
xcodebuild -project extension-safari/Pip/Pip.xcodeproj -scheme Pip -configuration Debug -derivedDataPath extension-safari/build CODE_SIGN_IDENTITY=- CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM= build
open extension-safari/build/Build/Products/Debug/Pip.app
```

Opening the app once registers the extension. It's signed locally, so in Safari turn on **Settings → Advanced → Show features for web developers**, then **Develop → Allow Unsigned Extensions** (Safari turns this off again each time it quits). Enable Pip in **Settings → Extensions** and allow it on every website.

Differences from Chrome: Safari has no side panel, so **Ask Pip** opens as a panel inside the page; and no downloads API, so the video tool fetches the file in the page (or opens it in a new tab when the site doesn't allow that).

## What it touches

- **Content script on http/https pages**: mounts Pip in a closed shadow root at the end of `<html>`. Looks at element positions (where to perch, what to play with), never at page text or form values. Never changes the page: tricks are temporary animations (see Tricks). Not injected into `chrome://` pages, the Web Store or iframes.
- **`activeTab` + `scripting`**: only when you click something in the popup: to inject Pip into a tab that doesn't have him yet (opened before install), to load the page tools, and to capture the tab for a screenshot. No access to any tab you didn't click on.
- **`sidePanel`**: the Ask Pip panel.
- **`downloads`** (optional, asked the first time you save a video): to save the video file.
- **Page text**: only the Markdown tool reads it, on your click, locally.
- **`storage` permission**: three settings in `chrome.storage.local` (paused, tricks on/off, sites he stays off), the wallet (tokens, wardrobe), recent trick cancels, the character and imported drawings, AI keys (once a provider exists), plus which tab he's in (`chrome.storage.session`).
- **No analytics, no accounts, nothing sent anywhere.** The only network request the extension ever makes is the video download you asked for (to the site the video comes from).

## Layout

| File | Job |
| --- | --- |
| `src/content.ts` | Shadow-DOM host, generic page map for the brain, arrive/leave |
| `src/background.ts` | One Pip per browser: tracks the active tab, hands him over on tab/window switch |
| `src/popup.ts`, `static/popup.html` | Call Pip, pause everywhere, tricks on/off, hide on this site, pocket (balance, wardrobe, tricks) |
| `src/wallet-store.ts` | Wallet in `chrome.storage.local`, synced across tabs and the popup |
| `src/tools.ts` | Page tools' work (Markdown, video lookup, screenshot stitching), injected on click |
| `src/tool-moves.ts` | Page tools' flow and Pip's scenes |
| `src/characters.ts`, `static/characters.html` | Characters page: pick, import, remove, template |
| `src/agent-panel.ts`, `static/agent.html` | Ask Pip side panel: chat, commands, confirm cards, AI key slot |
| `src/agent/` | Agent actions on the page (`page.ts`), Pip's scenes (`scenes.ts`), protocol + tool schemas, plain-command parser, provider interface, agent loop |
| `src/watch.ts` | Movie night |
| `src/settings.ts` | Settings storage and message types |
| `build.mjs` | Rolldown: one IIFE per entry, `pip.css` inlined as text, static files copied |
