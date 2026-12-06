// sitemap.xml généré au build : l'accueil de chaque langue Strapi et chaque
// page projet, chacune avec ses alternatives hreflang. lastmod = date du
// build, puisqu'un build a lieu à chaque publication dans Strapi.
import type { APIRoute } from 'astro';
import { getLocales, getPageDataCached } from '../lib/content';
import type { LocaleData } from '../lib/types';

export const GET: APIRoute = async ({ site }) => {
  const base = site!;
  const locales = await getLocales();
  const defaultLocale = locales.find((l) => l.isDefault) ?? locales[0];
  const lastmod = new Date().toISOString().slice(0, 10);
  const href = (path: string) => new URL(path, base).href;

  /** Une entrée par langue d'une même page ; paths : chemin de la page par code de langue. */
  const entries = (paths: Record<string, string>) => {
    const available = locales.filter((l: LocaleData) => paths[l.code]);
    const alternates = [
      ...available.map((l) => ({ hreflang: l.code, href: href(paths[l.code]) })),
      ...(paths[defaultLocale.code] ? [{ hreflang: 'x-default', href: href(paths[defaultLocale.code]) }] : []),
    ]
      .map((alt) => `    <xhtml:link rel="alternate" hreflang="${alt.hreflang}" href="${alt.href}"/>`)
      .join('\n');
    return available.map(
      (l) => `  <url>\n    <loc>${href(paths[l.code])}</loc>\n    <lastmod>${lastmod}</lastmod>\n${alternates}\n  </url>`,
    );
  };

  // Accueil de chaque langue
  const urls = entries(Object.fromEntries(locales.map((l) => [l.code, l.path])));

  // Pages projet, regroupées par projet (documentId Strapi commun aux langues)
  const pages = await Promise.all(locales.map((locale) => getPageDataCached(locale, locales)));
  const byDocument = new Map<string, Record<string, string>>();
  for (const data of pages) {
    // Pages projet absentes en maintenance ou section Projets masquée
    if (data.config.maintenance || !data.config.sections.projects.visible) continue;
    for (const project of data.projects) {
      const paths = byDocument.get(project.documentId) ?? {};
      paths[data.locale.code] = project.path;
      byDocument.set(project.documentId, paths);
    }
  }
  for (const paths of byDocument.values()) urls.push(...entries(paths));

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('\n')}
</urlset>
`;

  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
