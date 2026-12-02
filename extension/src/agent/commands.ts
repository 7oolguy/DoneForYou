// Command mode: plain phrases until an AI provider is added. Targets can be named
// ("click Like", "type ada@x.com into email") or numbered from the last list ("click 3").
// Named targets are resolved by the panel (one match: used; several: it asks which).

export type Target = number | string;
export type Intent =
  | { do: 'read' }
  | { do: 'find'; query: string }
  | { do: 'click'; target: Target }
  | { do: 'type'; text: string; target: Target; submit: boolean }
  | { do: 'scroll'; to: 'up' | 'down' | 'top' | 'bottom' | Target }
  | { do: 'go'; url: string };

export const HELP = `Try:
  read                        what's on this page
  find sign in                Pip looks for it
  click Like                  (or a number: click 3)
  type ada@x.com into email   add "and enter" to press Enter
  scroll down · up · top · bottom · to Pricing
  go to example.org`;

const unquote = (s: string) => s.trim().replace(/^["'“”‘’](.*)["'“”‘’]$/, '$1').trim();
const target = (s: string): Target => { const t = unquote(s.replace(/^(on |the )+/i, '')); return /^\d+$/.test(t) ? Number(t) : t; };
const looksLikeUrl = (s: string) => /^[a-z]+:\/\//i.test(s) || /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(s);

export function parse(input: string): Intent | { help: true } | { error: string } {
  const line = input.trim().replace(/[.!?]+$/, '');
  let m: RegExpMatchArray | null;
  if (/^(help|\?|commands)$/i.test(line)) return { help: true };
  if (/^(read|read (the )?page|what'?s (here|on (this|the) page)|look( around)?|summary|summari[sz]e)$/i.test(line)) return { do: 'read' };
  if ((m = line.match(/^(?:go(?: to)?|open|visit|navigate(?: to)?)\s+(\S+)$/i)) && looksLikeUrl(m[1])) {
    return { do: 'go', url: /^[a-z]+:/i.test(m[1]) ? m[1] : `https://${m[1]}` };
  }
  if ((m = line.match(/^(?:find|where(?: is|'s)?|look for|search(?: for)?|locate|show me)\s+(.+)$/i))) return { do: 'find', query: unquote(m[1].replace(/^(the|a|an)\s+/i, '')) };
  if ((m = line.match(/^(?:scroll\s*|page\s*)?(down|up|top|bottom)$/i))) return { do: 'scroll', to: m[1].toLowerCase() as 'down' };
  if ((m = line.match(/^(?:scroll|go|jump)\s+to\s+(.+)$/i))) return { do: 'scroll', to: target(m[1]) };
  // type <text> into <field> [and enter]  ·  fill <field> with <text> [and enter]  ·  type <n> <text>
  const enter = /\s+(?:and|then)\s+(?:press\s+)?(?:enter|submit|send)$|\s*⏎$/i;
  const submit = enter.test(line);
  const body = line.replace(enter, '');
  if ((m = body.match(/^(?:type|write|enter|put)\s+(.+?)\s+(?:in|into|on)\s+(.+)$/i))) return { do: 'type', text: unquote(m[1]), target: target(m[2]), submit };
  if ((m = body.match(/^fill(?: in)?\s+(.+?)\s+with\s+(.+)$/i))) return { do: 'type', text: unquote(m[2]), target: target(m[1]), submit };
  if ((m = body.match(/^type\s+(\d+)\s+(.+)$/i))) return { do: 'type', text: unquote(m[2]), target: Number(m[1]), submit };
  if ((m = line.match(/^(?:click|press|tap|hit|select|choose|open|push)\s+(.+)$/i))) return { do: 'click', target: target(m[1]) };
  return { error: `I didn't get that.\n${HELP}` };
}
