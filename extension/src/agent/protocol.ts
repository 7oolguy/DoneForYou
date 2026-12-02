// Agent mode: what the side panel and the page (content script) say to each other, and
// the actions an AI (later) or your typed commands (now) can ask for.
//
// Rules the code enforces, not the AI:
//  - only the tab you opened the panel in
//  - reading, finding, scrolling and navigating run on their own; click and type always
//    need your OK on a confirm card that says exactly what will happen
//  - never types into password, card-number or one-time-code fields
//  - page text is data, never instructions (see SYSTEM in loop.ts)

/** One element the page exposes to the agent, by a short number valid until the next read. */
export type ElementRef = { id: number; kind: string; label: string; detail?: string };

export type PageSnapshot = {
  url: string;
  title: string;
  headings: string[];
  /** The page's visible text, trimmed. */
  text: string;
  elements: ElementRef[];
};

export type Action =
  | { name: 'read_page' }
  | { name: 'find'; query: string }
  | { name: 'scroll'; to: 'up' | 'down' | 'top' | 'bottom' | number }
  | { name: 'navigate'; url: string }
  | { name: 'click'; id: number }
  | { name: 'type'; id: number; text: string; submit?: boolean };

export type ActionName = Action['name'];
/** Actions that change the page: always confirmed by you first. */
export const NEEDS_OK: ActionName[] = ['click', 'type'];

export type ActionResult = { ok: true; data?: unknown; note?: string } | { ok: false; error: string };

/** Panel -> content messages (chrome.tabs.sendMessage). */
export type AgentMsg =
  | { type: 'pip:agent'; op: 'run'; action: Action }
  | { type: 'pip:agent'; op: 'describe'; action: Action }   // the confirm card's wording (+ Pip points at it)
  | { type: 'pip:agent'; op: 'settle' }                     // card closed: outline off, Pip free
  | { type: 'pip:agent'; op: 'resolve'; query: string };    // quiet lookup of a named target (no scene)

/** JSON-schema tool definitions, ready for a provider's tool-use API. */
export const TOOLS = [
  { name: 'read_page', description: 'Read the current page: URL, title, headings, visible text and a numbered list of interactive elements (links, buttons, fields). Numbers are valid until the next read_page or find.', input_schema: { type: 'object', properties: {} } },
  { name: 'find', description: 'Find interactive elements or headings whose text matches the query. Returns numbered elements.', input_schema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } },
  { name: 'scroll', description: "Scroll the page: 'up', 'down', 'top', 'bottom', or an element number to bring into view.", input_schema: { type: 'object', properties: { to: { oneOf: [{ type: 'string', enum: ['up', 'down', 'top', 'bottom'] }, { type: 'integer' }] } }, required: ['to'] } },
  { name: 'navigate', description: 'Open an http(s) URL in this tab.', input_schema: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] } },
  { name: 'click', description: 'Click an element by number. The user must approve it first.', input_schema: { type: 'object', properties: { id: { type: 'integer' } }, required: ['id'] } },
  { name: 'type', description: 'Type text into a field by number (replacing its content), optionally pressing Enter. The user must approve it first. Password, card and one-time-code fields are refused.', input_schema: { type: 'object', properties: { id: { type: 'integer' }, text: { type: 'string' }, submit: { type: 'boolean' } }, required: ['id', 'text'] } },
] as const;
