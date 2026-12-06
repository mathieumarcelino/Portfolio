// Page d'accueil rendue avec l'API Container d'Astro, sur les données
// fictives (fetch simulé) : la section Projets n'apparaît que s'il y a des
// projets.
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fixtureResponse } from '../fixtures/strapi-data.mjs';

function stubFetch({ withProjects, links }: { withProjects: boolean; links?: { name: string; url: string }[] }) {
  vi.stubGlobal('fetch', async (input: string) => {
    const url = new URL(input);
    const empty = !withProjects && url.pathname === '/api/projects';
    const override = links && url.pathname === '/api/links' ? { data: links, meta: {} } : null;
    const { status, body } = empty
      ? { status: 200, body: { data: [], meta: {} } }
      : override
        ? { status: 200, body: override }
        : fixtureResponse(url.pathname, url.searchParams);
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  });
}

// Modules rechargés à chaque rendu : getPageDataCached garde les données
// d'une langue en mémoire, un test ne doit pas réutiliser celles d'un autre.
async function renderHome() {
  vi.resetModules();
  const { getLocales } = await import('../../src/lib/content');
  const { default: Page } = await import('../../src/pages/[...lang].astro');
  const locales = await getLocales();
  const container = await AstroContainer.create({ astroConfig: { site: 'https://mathi3u.com' } });
  return container.renderToString(Page, { props: { locale: locales[0], locales } });
}

const h2s = (html: string) => [...html.matchAll(/<h2[^>]*>([^<]*)/g)].map((m) => m[1].trim());

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('page d’accueil', () => {
  it('affiche les sections dans l’ordre : Projets, Expériences, Formations, Compétences', async () => {
    stubFetch({ withProjects: true });
    const html = await renderHome();
    expect(html).toContain('id="projets"');
    expect(h2s(html)).toEqual(['Projets', 'Expériences', 'Formations', 'Compétences']);
  });

  // Le nombre de boutons par ligne en découle en CSS (requêtes de conteneur)
  it('réseaux sociaux : classe selon le nombre de liens (7 = 7 ou plus)', async () => {
    stubFetch({ withProjects: true });
    expect(await renderHome()).toContain('profile-socials--n3');
    const link = (name: string) => ({ name, url: `https://${name.toLowerCase()}.example` });
    stubFetch({ withProjects: true, links: ['GitHub', 'Instagram', 'LinkedIn', 'X'].map(link) });
    expect(await renderHome()).toContain('profile-socials--n4');
    stubFetch({ withProjects: true, links: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'].map(link) });
    expect(await renderHome()).toContain('profile-socials--n7');
  });

  it('sans projet, n’affiche pas la section Projets', async () => {
    stubFetch({ withProjects: false });
    const html = await renderHome();
    expect(html).not.toContain('id="projets"');
    expect(h2s(html)).toEqual(['Expériences', 'Formations', 'Compétences']);
  });
});
