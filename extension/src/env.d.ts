/** Replaced at build time (build.mjs): true for --dev / --watch builds. */
declare const __PIP_DEV__: boolean;
/** Dev builds: random per build; dev hooks only answer events carrying it. '' otherwise. */
declare const __PIP_DEV_TOKEN__: string;

/** turndown-plugin-gfm ships no types. */
declare module 'turndown-plugin-gfm' {
  import type TurndownService from 'turndown';
  export const gfm: TurndownService.Plugin;
}
