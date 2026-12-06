import { describe, expect, it } from 'vitest';
import { buildProjectSeo, buildSeo, htmlToText, toOgLocale, truncate } from '../../src/lib/seo';
import { createTranslator, toLocales } from '../../src/lib/i18n';
import type { PageData, ProjectData } from '../../src/lib/types';

const site = new URL('https://mathi3u.com');
const locales = toLocales([
  { code: 'fr', name: 'Français', isDefault: true },
  { code: 'en', name: 'English', isDefault: false },
  { code: 'pt-BR', name: 'Português', isDefault: false },
]);

function page(overrides: Partial<PageData> = {}): PageData {
  return {
    locale: locales[0],
    locales,
    t: createTranslator([]),
    profile: {
      fullName: 'Camille Martin',
      job: 'Développeuse',
      email: 'camille@example.com',
      image: { src: 'https://media.test/avatar.png', buildSrc: 'https://media.test/avatar.png', width: 400, height: 400, isSvg: false },
      descriptionHtml: '<p>Développeuse <strong>web</strong>, basée à Lyon.</p>',
      cvUrl: null,
    },
    links: [{ name: 'GitHub', url: 'https://github.com/example' }],
    experiences: [],
    educations: [],
    projects: [],
    skills: [],
    config: {
      maintenance: false,
      sections: Object.fromEntries(
        (['projects', 'experiences', 'educations', 'skills'] as const).map((n) => [n, { visible: true, showTitle: true }]),
      ) as PageData['config']['sections'],
    },
    ...overrides,
  };
}

describe('toOgLocale', () => {
  it('convertit les codes Strapi en locales Open Graph', () => {
    expect(['fr', 'en', 'pt', 'pt-BR', 'nl'].map(toOgLocale)).toEqual(['fr_FR', 'en_US', 'pt_PT', 'pt_BR', 'nl_NL']);
  });
});

describe('htmlToText / truncate', () => {
  it('n’ajoute pas d’espace avant la ponctuation après une balise en ligne', () => {
    expect(htmlToText('<p>React et <strong>Symfony</strong>, basé à Paris.</p><p>Suite</p>')).toBe(
      'React et Symfony, basé à Paris. Suite',
    );
  });

  it('décode les entités', () => {
    expect(htmlToText('A &amp; B &lt;3')).toBe('A & B <3');
  });

  it('coupe sur une fin de mot avec une ellipse', () => {
    const text = truncate('mot '.repeat(60));
    expect(text.length).toBeLessThanOrEqual(155);
    expect(text.endsWith('mot…')).toBe(true);
  });
});

describe('buildSeo', () => {
  it('utilise les clés Strapi meta.title et meta.description si elles existent', () => {
    const seo = buildSeo(
      page({ t: createTranslator([{ key: 'meta.title', value: 'Titre' }, { key: 'meta.description', value: 'Résumé' }]) }),
      site,
    );
    expect(seo).toMatchObject({ title: 'Titre', description: 'Résumé' });
  });

  it('retombe sur le nom et le début de la description du profil', () => {
    const seo = buildSeo(page(), site);
    expect(seo.title).toBe('Camille Martin | Portfolio');
    expect(seo.description).toBe('Développeuse web, basée à Lyon.');
    expect(seo.imageAlt).toBe('Camille Martin, Développeuse');
  });

  it('déclare chaque langue en hreflang, plus x-default', () => {
    const seo = buildSeo(page({ locale: locales[1] }), site);
    expect(seo.alternates).toEqual([
      { hreflang: 'fr', href: 'https://mathi3u.com/' },
      { hreflang: 'en', href: 'https://mathi3u.com/en/' },
      { hreflang: 'pt-BR', href: 'https://mathi3u.com/pt-BR/' },
      { hreflang: 'x-default', href: 'https://mathi3u.com/' },
    ]);
    expect(seo.ogLocale).toBe('en_US');
    expect(seo.ogLocaleAlternates).toEqual(['fr_FR', 'pt_BR']);
  });

  it('produit un JSON-LD Person avec l’entreprise actuelle et les profils sociaux', () => {
    const seo = buildSeo(
      page({
        experiences: [
          {
            type: 'experience',
            name: 'Dev',
            place: 'Acme',
            url: 'https://acme.example',
            detail: null,
            duration: null,
            period: '',
            isCurrent: true,
            logo: null,
          },
        ],
      }),
      site,
    );
    expect(seo.jsonLd).toMatchObject({
      '@type': 'Person',
      name: 'Camille Martin',
      url: 'https://mathi3u.com/',
      email: 'mailto:camille@example.com',
      jobTitle: 'Développeuse',
      image: 'https://media.test/avatar.png',
      worksFor: { '@type': 'Organization', name: 'Acme', url: 'https://acme.example' },
      sameAs: ['https://github.com/example'],
    });
  });

  it('omet les champs vides du JSON-LD', () => {
    const base = page();
    const seo = buildSeo(page({ profile: { ...base.profile, job: '', image: null }, links: [] }), site);
    expect(Object.keys(seo.jsonLd)).toEqual(['@context', '@type', 'name', 'url', 'email', 'description']);
  });
});

describe('buildProjectSeo', () => {
  const project: ProjectData = {
    name: 'PianoAI',
    description: 'IA qui compose des mélodies de piano.',
    year: '2023',
    inProgress: false,
    linkLabel: 'piano.example.com',
    href: 'https://piano.example.com',
    image: { src: 'https://media.test/piano.png', buildSrc: 'https://media.test/piano.png', width: 960, height: 540, isSvg: false },
    github: [],
    languages: [{ name: 'Python', color: '#3776ab', logo: null }],
    documentId: 'doc-piano',
    slug: 'pianoai',
    path: '/projets/pianoai/',
    contentHtml: '',
    gallery: [],
    logo: null,
    demo: null,
  };

  it('titre, description, image de partage et hreflang des seules langues traduites', () => {
    const seo = buildProjectSeo(project, page(), { fr: '/projets/pianoai/', en: '/en/projets/pianoai/' }, site);
    expect(seo.title).toBe('PianoAI | Camille Martin');
    expect(seo.description).toBe('IA qui compose des mélodies de piano.');
    expect(seo.image?.src).toBe('https://media.test/piano.png');
    expect(seo.alternates).toEqual([
      { hreflang: 'fr', href: 'https://mathi3u.com/projets/pianoai/' },
      { hreflang: 'en', href: 'https://mathi3u.com/en/projets/pianoai/' },
      { hreflang: 'x-default', href: 'https://mathi3u.com/projets/pianoai/' },
    ]);
    expect(seo.ogLocaleAlternates).toEqual(['en_US']);
  });

  it('JSON-LD CreativeWork avec auteur, technologies et site', () => {
    const { jsonLd } = buildProjectSeo(project, page(), { fr: '/projets/pianoai/' }, site);
    expect(jsonLd).toMatchObject({
      '@type': 'CreativeWork',
      name: 'PianoAI',
      url: 'https://mathi3u.com/projets/pianoai/',
      dateCreated: '2023',
      keywords: 'Python',
      sameAs: 'https://piano.example.com',
      author: { '@type': 'Person', name: 'Camille Martin', url: 'https://mathi3u.com/' },
    });
  });
});
