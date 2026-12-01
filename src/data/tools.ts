/** One published tool or project shown on the site. */
export interface Tool {
  name: string;
  summary: string; // one line: what it saves you from doing
  kind: 'Web app' | 'CLI' | 'Browser extension' | 'Script' | 'Library';
  tags: string[];
  url?: string; // live/download link
  repo?: string; // source code
}

/**
 * The catalog. Starts empty on purpose: add real entries here and the homepage
 * grid picks them up; while it's empty the page shows a "first tools coming" state.
 */
export const tools: Tool[] = [];
