/**
 * Site languages. English lives at the root (/DoneForYou/…), Portuguese under /pt-br/ (Astro i18n,
 * see astro.config.mjs). Page copy sits next to each view, keyed by Lang; only strings shared by
 * the layout and components are here. Pip's speech bubbles stay in English for now.
 */
import { href } from '../config/site';
import type { Tool } from '../data/tools';

export const langs = { en: 'English', 'pt-br': 'Português' } as const;
export type Lang = keyof typeof langs;
/** BCP 47 tag for <html lang>, hreflang and date formatting. */
export const tag: Record<Lang, string> = { en: 'en', 'pt-br': 'pt-BR' };

/** Astro.currentLocale is undefined outside i18n routes (404 etc.): fall back to English. */
export const getLang = (locale?: string): Lang => (locale === 'pt-br' ? 'pt-br' : 'en');

/** Internal link in the given language: '/about' → '/DoneForYou/pt-br/about/'. */
export const lhref = (lang: Lang, path: string) => href(lang === 'en' ? path : `/${lang}${path === '/' ? '/' : path}`);

/** The same page in another language: strips the base and any locale prefix from a pathname. */
export function switchHref(pathname: string, to: Lang) {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const path = pathname.slice(base.length).replace(/^\/pt-br(?=\/|$)/, '') || '/';
  return lhref(to, path);
}

export const fmtDate = (lang: Lang, d: string) =>
  new Date(d + 'T00:00:00').toLocaleDateString(tag[lang], { year: 'numeric', month: 'short', day: 'numeric' });

const kinds: Record<Tool['kind'], string> = {
  'Web app': 'App web', 'Desktop app': 'App desktop', CLI: 'CLI',
  'Browser extension': 'Extensão de navegador', Script: 'Script', Library: 'Biblioteca',
};

/** Strings shared by the layout and components. */
export const ui = {
  en: {
    tagline: 'Spare your tokens.',
    description: 'Small, free tools that each do one job well. I already built them, so you don’t spend your time, money or tokens on them.',
    ogAlt: 'Small, free, open-source tools.',
    home: 'home',
    nav: { tools: 'Tools', request: 'Request', about: 'About' },
    switchTo: 'Português', switchLabel: 'Ver em português',
    footer: 'Free tools, no strings attached.',
    hide: 'Hide', show: 'Show',
    kind: (k: Tool['kind']) => k,
    example: 'Example', wip: 'Work in progress', latest: 'Latest',
    getIt: 'Get it', details: 'Details',
    downloadFor: (os: string) => `Download for ${os}`, get: (name: string) => `Get ${name}`,
    skip: 'Skip',
    away: 'Out on a job', back: 'Back soon!', call: (n: string) => `Call ${n}`, robot: 'DoneForYou robot mascot',
    upscaleAlt: (n: string) => `${n}: a pixelated wallpaper on the left, the same picture sharp on the right.`,
    before: 'Before', after: 'After',
  },
  'pt-br': {
    tagline: 'Poupe seus tokens.',
    description: 'Ferramentas pequenas e gratuitas, cada uma fazendo bem uma coisa só. Eu já fiz, então você não gasta seu tempo, dinheiro nem tokens com elas.',
    ogAlt: 'Ferramentas pequenas, gratuitas e de código aberto.',
    home: 'início',
    nav: { tools: 'Ferramentas', request: 'Pedidos', about: 'Sobre' },
    switchTo: 'English', switchLabel: 'View in English',
    footer: 'Ferramentas grátis, sem pegadinha.',
    hide: 'Esconder', show: 'Mostrar',
    kind: (k: Tool['kind']) => kinds[k],
    example: 'Exemplo', wip: 'Em construção', latest: 'Novidade',
    getIt: 'Baixar', details: 'Detalhes',
    downloadFor: (os: string) => `Baixar para ${os}`, get: (name: string) => `Obter ${name}`,
    skip: 'Pular',
    away: 'Saiu para um serviço', back: 'Volta logo!', call: (n: string) => `Ligar para o ${n}`, robot: 'Robô mascote do DoneForYou',
    upscaleAlt: (n: string) => `${n}: um papel de parede pixelado à esquerda, a mesma imagem nítida à direita.`,
    before: 'Antes', after: 'Depois',
  },
} satisfies Record<Lang, unknown>;

export const useUi = (locale?: string) => ui[getLang(locale)];
