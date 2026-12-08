/**
 * Portuguese text for the catalog in tools.json, by slug (data in tools.pt-br.json, written by /admin).
 * Only words live here: versions, files, checksums, code and links stay in tools.json, so a release
 * updates one place. Lists follow the
 * English order (install[i] translates install[i].title); anything missing falls back to English.
 */
import type { Tool } from './tools';
import ptBRJson from './tools.pt-br.json';

export interface ToolText extends Partial<Pick<Tool, 'summary' | 'description' | 'details' | 'touches' | 'data' | 'highlights'>> {
  install?: string[];
  changelog?: Record<string, string>; // version → notes
  platforms?: string[];               // labels, same order as tools.json
  screenshotAlt?: string;
}

export const ptBR = ptBRJson as Record<string, ToolText>;
