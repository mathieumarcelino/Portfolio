import { describe, expect, it } from 'vitest';
import { buildSeo, htmlToText, toOgLocale, truncate } from '../../src/lib/seo';
import { createTranslator, toLocales } from '../../src/lib/i18n';
import type { PageData } from '../../src/lib/types';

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
      image: { src: 'https://media.test/avatar.png', width: 400, height: 400, isSvg: false },
      descriptionHtml: '<p>Développeuse <strong>web</strong>, basée à Lyon.</p>',
    },
    links: [{ name: 'GitHub', url: 'https://github.com/example' }],
    experiences: [],
    educations: [],
    projects: [],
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
            period: '',
            isCurrent: true,
            description: [],
            isList: false,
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
