// Command mode: drive the agent's actions by typing, until an AI provider is added (and to
// test actions and confirm cards). Each command maps to exactly one action.
import type { Action } from './protocol';

export const HELP = `Commands:
  read                  what's on the page (numbered links, buttons, fields)
  find <text>           elements or headings matching the text
  click <n>             click element n (you confirm first)
  type <n> <text>       type into field n (you confirm); end with " ⏎" to press Enter
  scroll up|down|top|bottom|<n>
  go <url>              open a page in this tab
  help`;

export function parse(line: string): Action | { help: true } | { error: string } {
  const [cmd, ...rest] = line.trim().split(/\s+/);
  const arg = rest.join(' ');
  const num = (s: string) => (/^\d+$/.test(s) ? Number(s) : NaN);
  switch ((cmd ?? '').toLowerCase()) {
    case 'read': return { name: 'read_page' };
    case 'find': return arg ? { name: 'find', query: arg } : { error: 'find what?' };
    case 'click': return Number.isNaN(num(arg)) ? { error: 'click <number>' } : { name: 'click', id: num(arg) };
    case 'type': {
      const id = num(rest[0] ?? '');
      let text = rest.slice(1).join(' ');
      if (Number.isNaN(id) || !text) return { error: 'type <number> <text>' };
      const submit = text.endsWith('⏎');
      if (submit) text = text.slice(0, -1).trimEnd();
      return { name: 'type', id, text, submit };
    }
    case 'scroll': {
      if (['up', 'down', 'top', 'bottom'].includes(arg)) return { name: 'scroll', to: arg as 'up' };
      return Number.isNaN(num(arg)) ? { error: 'scroll up|down|top|bottom|<number>' } : { name: 'scroll', to: num(arg) };
    }
    case 'go': case 'open': return arg ? { name: 'navigate', url: /^[a-z]+:/i.test(arg) ? arg : `https://${arg}` } : { error: 'go <url>' };
    case 'help': case '?': return { help: true };
    default: return { error: `Unknown command. ${HELP}` };
  }
}
