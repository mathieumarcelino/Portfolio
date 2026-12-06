import { describe, expect, it } from 'vitest';
import { createTranslator, formatDate, formatDuration, formatPeriod, toLocales } from '../../src/lib/i18n';

describe('toLocales', () => {
  it('met la langue par défaut en premier, à la racine', () => {
    const locales = toLocales([
      { code: 'en', name: 'English', isDefault: false },
      { code: 'fr', name: 'Français', isDefault: true },
    ]);
    expect(locales.map((l) => [l.code, l.path])).toEqual([
      ['fr', '/'],
      ['en', '/en/'],
    ]);
  });

  it('prend la première langue par défaut si aucune n’est marquée isDefault', () => {
    const locales = toLocales([
      { code: 'en', name: 'English', isDefault: false },
      { code: 'pt', name: 'Português', isDefault: false },
    ]);
    expect(locales[0]).toMatchObject({ code: 'en', isDefault: true, path: '/' });
  });
});

describe('createTranslator', () => {
  const t = createTranslator([{ key: 'Projects', value: 'Projets' }]);

  it('traduit une clé connue', () => {
    expect(t('Projects')).toBe('Projets');
  });

  it('retombe sur la clé elle-même si elle n’est pas traduite', () => {
    expect(t('Education')).toBe('Education');
  });

  it('has() dit si une clé a une traduction non vide', () => {
    const t2 = createTranslator([
      { key: 'Projects', value: 'Projets' },
      { key: 'Skills', value: '  ' },
    ]);
    expect(t2.has('Projects')).toBe(true);
    expect(t2.has('Skills')).toBe(false);
    expect(t2.has('Education')).toBe(false);
  });
});

describe('formatDate', () => {
  it('formate mois et année selon la langue, avec une majuscule', () => {
    expect(formatDate('2019-10-01', false, 'fr')).toBe('Oct. 2019');
    expect(formatDate('2019-10-01', false, 'en')).toBe('Oct 2019');
  });

  it('n’affiche que l’année si isYearly', () => {
    expect(formatDate('2019-10-01', true, 'fr')).toBe('2019');
  });

  it('renvoie une chaîne vide sans date', () => {
    expect(formatDate(null, false, 'fr')).toBe('');
  });
});

describe('formatPeriod', () => {
  const t = createTranslator([{ key: 'Present', value: "Aujourd'hui" }]);

  it('affiche « début - fin »', () => {
    expect(formatPeriod('2019-10-01', '2023-09-01', false, false, 'fr', t)).toBe('Oct. 2019 - Sept. 2023');
  });

  it('affiche la traduction de « Present » pour une entrée en cours', () => {
    expect(formatPeriod('2023-10-01', null, true, false, 'fr', t)).toBe("Oct. 2023 - Aujourd'hui");
  });

  it('n’affiche que le début sans date de fin', () => {
    expect(formatPeriod('2018-09-01', null, false, true, 'fr', t)).toBe('2018');
  });
});

describe('formatDuration', () => {
  const now = new Date(Date.UTC(2026, 10, 30)); // 30 novembre 2026
  // Intl sépare nombre et unité par une espace insécable (jamais coupée en
  // fin de ligne) : on la remplace par une espace simple pour comparer.
  const d = (...args: Parameters<typeof formatDuration>) => formatDuration(...args)?.replace(/[\u00a0\u202f]/g, ' ') ?? null;

  it('compte les mois de début et de fin', () => {
    expect(d('2019-10-01', '2023-09-01', false, false, 'fr')).toBe('4 ans');
    expect(d('2024-01-01', '2024-01-01', false, false, 'fr')).toBe('1 mois');
  });

  it('assemble années et mois dans la langue de la page', () => {
    expect(d('2023-10-01', '2024-11-01', false, false, 'fr')).toBe('1 an et 2 mois');
    expect(d('2023-10-01', '2024-11-01', false, false, 'en')).toBe('1 year and 2 months');
    expect(d('2023-10-01', '2024-07-01', false, false, 'fr')).toBe('10 mois');
  });

  it('arrête un poste en cours à la date du build', () => {
    expect(d('2023-10-01', null, true, false, 'fr', now)).toBe('3 ans et 2 mois');
  });

  it('ne calcule rien sans fin, à l’année ou avec des dates inversées', () => {
    expect(d('2023-10-01', null, false, false, 'fr', now)).toBeNull();
    expect(d('2021-09-01', '2023-06-01', false, true, 'fr')).toBeNull();
    expect(d('2024-05-01', '2023-01-01', false, false, 'fr')).toBeNull();
  });
});
