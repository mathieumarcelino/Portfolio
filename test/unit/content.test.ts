// Couche de données (src/lib/content.ts + strapi.ts), avec un fetch simulé
// qui répond à partir des données fictives de test/fixtures/.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fixtureResponse } from '../fixtures/strapi-data.mjs';
import { getLocales, getPageData, getSkills, getTranslator, slugify, webUrl } from '../../src/lib/content';

const requests: { url: URL; headers: Record<string, string> }[] = [];

function stubFetch(override?: (url: URL) => Response | undefined) {
  vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    requests.push({ url, headers: (init?.headers ?? {}) as Record<string, string> });
    const custom = override?.(url);
    if (custom) return custom;
    const { status, body } = fixtureResponse(url.pathname, url.searchParams);
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  });
}

beforeEach(() => {
  requests.length = 0;
  stubFetch();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function frPage() {
  const locales = await getLocales();
  return getPageData(locales[0], locales);
}

describe('requêtes vers Strapi', () => {
  it('envoie le token et sérialise les tableaux en key[0]=…', async () => {
    await frPage();
    const projects = requests.find((r) => r.url.pathname === '/api/projects')!;
    expect(projects.headers.Authorization).toBe('Bearer jeton-de-test');
    expect(projects.url.searchParams.get('sort[0]')).toBe('date:desc');
    expect(projects.url.searchParams.get('pagination[pageSize]')).toBe('100');
    expect(projects.url.searchParams.get('locale')).toBe('fr');
  });

  it('fait échouer le build si Strapi répond en erreur', async () => {
    stubFetch((url) => (url.pathname === '/api/links' ? new Response('{}', { status: 500 }) : undefined));
    await expect(frPage()).rejects.toThrow('Strapi a répondu 500 sur /api/links');
  });

  it('fait échouer le build si Strapi est injoignable', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('fetch failed');
    });
    await expect(getLocales()).rejects.toThrow(/Strapi injoignable/);
  });

  it('fait échouer le build si le profil d’une langue est introuvable (404)', async () => {
    await expect(getPageData({ code: 'de', name: 'Deutsch', isDefault: false, path: '/de/' }, [])).rejects.toThrow(
      'Strapi a répondu 404 sur /api/profile',
    );
  });

  it('fait échouer le build si le profil d’une langue est vide', async () => {
    stubFetch((url) =>
      url.pathname === '/api/profile' ? new Response(JSON.stringify({ data: null, meta: {} }), { status: 200 }) : undefined,
    );
    const locales = await getLocales();
    await expect(getPageData(locales[0], locales)).rejects.toThrow('Aucun profil publié dans Strapi pour la langue "fr"');
  });
});

describe('getPageData (fr)', () => {
  it('assemble le profil, avec le Markdown rendu et le HTML brut échappé', async () => {
    const { profile } = await frPage();
    expect(profile.fullName).toBe('Camille Martin');
    expect(profile.descriptionHtml).toContain('<strong>web</strong>');
    expect(profile.descriptionHtml).toContain('&lt;script&gt;');
    expect(profile.descriptionHtml).not.toContain('<script>');
  });

  it('rend les URL de médias absolues avec STRAPI_MEDIA_URL', async () => {
    const { profile, experiences } = await frPage();
    expect(profile.image).toEqual({
      src: 'https://site.test/uploads/avatar.png',
      buildSrc: 'https://media.test/uploads/avatar.png',
      width: 400,
      height: 400,
      isSvg: false,
    });
    expect(experiences[0].logo).toMatchObject({ src: 'https://site.test/uploads/acme.svg', isSvg: true });
  });

  it('met en forme les expériences et formations', async () => {
    const { experiences, educations } = await frPage();
    expect(experiences[0]).toMatchObject({
      type: 'experience',
      period: "Oct. 2023 - Aujourd'hui",
      isCurrent: true,
    });
    // Version compacte : plus de liste de réalisations
    expect(experiences[0]).not.toHaveProperty('description');
    // Détail facultatif : vide ou blanc devient null
    expect(experiences[1].detail).toBeNull();
    expect(experiences[1].url).toBeNull();
    expect(educations[0]).toMatchObject({ type: 'education', period: '2021 - 2023' });
    expect(educations[1]).toMatchObject({ period: '2018 - 2021', detail: null, duration: null });
  });

  it('ajoute https:// aux URL de projets et n’invente pas de lien sans URL', async () => {
    const { projects } = await frPage();
    expect(projects[0]).toMatchObject({ href: 'https://alpha.example.com', linkLabel: 'alpha.example.com', year: '2025' });
    expect(projects[1]).toMatchObject({ href: null, linkLabel: null, image: null, github: [], languages: [] });
  });

  it('donne aux technos des projets une seule couleur, celle de la pastille, et leur logo', async () => {
    const { projects } = await frPage();
    expect(projects[0].languages).toEqual([
      { name: 'Go', color: '#00ADD8', logo: expect.objectContaining({ src: expect.stringMatching(/\/uploads\/acme\.svg$/), isSvg: true }) },
      { name: 'TypeScript', color: '#3178C6', logo: null },
    ]);
  });

  it('traduit l’interface et retombe sur la clé si besoin', async () => {
    const t = await getTranslator('en');
    expect(t('Present')).toBe('Present');
    expect(t('Projects')).toBe('Projects');
    expect((await frPage()).t('Projects')).toBe('Projets');
  });
});

describe('pages projet', () => {
  it('donne à chaque projet un slug et l’adresse de sa page', async () => {
    const { projects } = await frPage();
    expect(projects.map((p) => [p.slug, p.path])).toEqual([
      ['alpha', '/projets/alpha/'],
      // Sans slug dans Strapi : déduit du nom
      ['projet-beta', '/projets/projet-beta/'],
    ]);
    expect(projects[0].documentId).toBe('projet-alpha');
  });

  it('préfixe l’adresse par la langue hors langue par défaut', async () => {
    const locales = await getLocales();
    const { projects } = await getPageData(locales[1], locales);
    expect(projects.map((p) => p.path)).toEqual(['/en/projets/alpha/']);
  });

  it('convertit l’article et résout les images de la galerie', async () => {
    const { projects } = await frPage();
    expect(projects[0].contentHtml).toContain('<h2>Le projet</h2>');
    expect(projects[0].gallery).toEqual([
      { src: 'https://site.test/uploads/alpha.png', buildSrc: 'https://media.test/uploads/alpha.png', width: 1200, height: 675, isSvg: false },
      {
        src: 'https://site.test/uploads/alpha-mobile.png',
        buildSrc: 'https://media.test/uploads/alpha-mobile.png',
        width: 450,
        height: 800,
        isSvg: false,
      },
    ]);
    expect(projects[0].demo).toEqual({
      src: 'https://site.test/uploads/alpha-mobile.png',
      buildSrc: 'https://media.test/uploads/alpha-mobile.png',
      width: 450,
      height: 800,
      isSvg: false,
    });
    expect(projects[0].logo).toMatchObject({ src: 'https://site.test/uploads/acme.svg', isSvg: true });
    expect(projects[1]).toMatchObject({ contentHtml: '', gallery: [], logo: null, demo: null, href: null, linkLabel: null, inProgress: false });
    expect(projects[0].inProgress).toBe(true);
  });

  it('fait échouer le build si deux projets ont la même adresse', async () => {
    stubFetch((url) => {
      if (url.pathname !== '/api/projects') return undefined;
      const { body } = fixtureResponse(url.pathname, url.searchParams) as { body: { data: Record<string, unknown>[] } };
      const data = body.data.map((p) => ({ ...p, slug: 'meme-slug' }));
      return new Response(JSON.stringify({ ...body, data }), { status: 200 });
    });
    await expect(frPage()).rejects.toThrow(/même adresse \/projets\/meme-slug\//);
  });

  it('crée des slugs sans accents ni caractères spéciaux', () => {
    expect(slugify('Projet Été 2024 !')).toBe('projet-ete-2024');
    expect(slugify('  PianoAI  ')).toBe('pianoai');
    expect(slugify('???')).toBe('projet');
  });
});

describe('adresse du CV', () => {
  it('ajoute https:// sans protocole, et null quand le champ est vide', async () => {
    const locales = await getLocales();
    expect((await getPageData(locales[0], locales)).profile.cvUrl).toBe('https://cv.example.com/');
    expect((await getPageData(locales[1], locales)).profile.cvUrl).toBeNull();
  });

  it('ne laisse passer que du http(s)', () => {
    expect(webUrl('https://cv.example.com/fr', 'test')).toBe('https://cv.example.com/fr');
    expect(webUrl('http://cv.example.com', 'test')).toBe('http://cv.example.com/');
    expect(webUrl('  cv.example.com:8080/cv  ', 'test')).toBe('https://cv.example.com:8080/cv');
    expect(webUrl('', 'test')).toBeNull();
    expect(webUrl(undefined, 'test')).toBeNull();
    expect(webUrl('javascript:alert(1)', 'test')).toBeNull();
    expect(webUrl('mailto:a@b.c', 'test')).toBeNull();
    expect(webUrl('https://', 'test')).toBeNull();
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('javascript:alert(1)'));
  });
});

describe('compétences', () => {
  it('trie les domaines mais garde l’ordre des technos choisi par glisser-déposer', async () => {
    await getSkills();
    const req = requests.find((r) => r.url.pathname === '/api/skill-categories')!;
    expect(req.url.searchParams.get('sort[0]')).toBe('order:asc');
    // Aucun tri imposé : Strapi renvoie l'ordre de la relation
    expect([...req.url.searchParams.keys()].some((k) => k.startsWith('populate[technologies][sort]'))).toBe(false);
    expect(req.url.searchParams.getAll('populate[technologies][fields][0]')).toEqual(['name']);
    expect(req.url.searchParams.get('populate[technologies][populate][logo][fields][0]')).toBe('url');
  });

  it('groupe par domaine, masque les domaines vides et protège les couleurs', async () => {
    const skills = await getSkills();
    const names = (i: number) => skills[i].skills.map(({ name, color }) => ({ name, color }));
    expect(skills.map((g) => g.name)).toEqual(['Front-end', 'Back-end', 'Outils']);
    expect(names(0)).toEqual([{ name: 'React', color: '#61DAFB' }, { name: 'TypeScript', color: '#3178C6' }]);
    expect(names(1)).toEqual([{ name: 'Symfony', color: '#1a1a1a' }, { name: 'Go', color: '#00ADD8' }]);
    expect(names(2)).toEqual([{ name: 'Docker', color: '#2496ED' }, { name: 'Git', color: 'var(--color-border)' }]);
  });

  it('donne le logo de la techno (URL publique), ou null sans logo', async () => {
    const [front] = await getSkills();
    expect(front.skills[0].logo).toMatchObject({ src: 'https://site.test/uploads/acme.svg', isSvg: true });
    expect(front.skills[1].logo).toBeNull();
  });

  it('traduit les noms de domaines dans la page', async () => {
    const locales = await getLocales();
    const en = await getPageData(locales[1], locales);
    expect(en.skills.map((g) => g.name)).toEqual(['Front-end', 'Back-end', 'Tools']);
  });

  it('masque la box si le CMS ne connaît pas encore les compétences (404)', async () => {
    stubFetch((url) => (url.pathname === '/api/skill-categories' ? new Response('{}', { status: 404 }) : undefined));
    expect(await getSkills()).toEqual([]);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('box Compétences masquée'));
  });

  it('fait échouer le build sur toute autre erreur', async () => {
    stubFetch((url) => (url.pathname === '/api/skill-categories' ? new Response('{}', { status: 500 }) : undefined));
    await expect(getSkills()).rejects.toThrow('Strapi a répondu 500 sur /api/skill-categories');
  });
});
