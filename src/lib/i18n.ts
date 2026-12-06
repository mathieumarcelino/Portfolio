import type { LocaleData, StrapiLocale, StrapiTranslation, Translator } from './types';

/** Construit la liste des langues, langue par défaut en premier. */
export function toLocales(raw: StrapiLocale[]): LocaleData[] {
  const list = [...raw].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  if (list.length > 0 && !list.some((l) => l.isDefault)) list[0] = { ...list[0], isDefault: true };
  return list.map((l) => ({
    code: l.code,
    name: l.name,
    isDefault: l.isDefault,
    path: l.isDefault ? '/' : `/${l.code}/`,
  }));
}

/** Traductions d'interface Strapi : la clé sert de texte si elle n'est pas traduite. */
export function createTranslator(translations: StrapiTranslation[]): Translator {
  const map = new Map(translations.map(({ key, value }) => [key, value]));
  const t = ((key: string) => map.get(key) ?? key) as Translator;
  t.has = (key) => Boolean(map.get(key)?.trim());
  return t;
}

/** "2019-10-01" -> "Oct. 2019" (fr), "Oct 2019" (en), ou "2019" si isYearly. */
export function formatDate(date: string | null, isYearly: boolean, locale: string): string {
  if (!date) return '';
  const [year, month] = date.split('-').map(Number);
  if (isYearly || !month) return String(year);
  const text = new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, 1)),
  );
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

export function formatPeriod(
  start: string,
  end: string | null,
  isCurrent: boolean,
  isYearly: boolean,
  locale: string,
  t: Translator,
): string {
  const startText = formatDate(start, isYearly, locale);
  const endText = isCurrent ? t('Present') : formatDate(end, isYearly, locale);
  return endText ? `${startText} - ${endText}` : startText;
}

/**
 * Durée d'un poste, ex. « 1 an et 2 mois » (« 1 year and 2 months » en
 * anglais) : unités et conjonction viennent d'Intl, sans clé de traduction.
 * Les mois de début et de fin comptent tous les deux (oct. 2019 - sept. 2023
 * = 4 ans). Un poste en cours se termine à `now`, c'est-à-dire à la date du
 * build : la durée affichée avance à chaque reconstruction du site.
 * Renvoie null sans date de fin, pour des dates à l'année (isYearly) ou
 * incohérentes.
 */
export function formatDuration(
  start: string,
  end: string | null,
  isCurrent: boolean,
  isYearly: boolean,
  locale: string,
  now: Date = new Date(),
): string | null {
  if (isYearly) return null;
  const [startYear, startMonth] = start.split('-').map(Number);
  let endYear: number;
  let endMonth: number;
  if (isCurrent) {
    endYear = now.getUTCFullYear();
    endMonth = now.getUTCMonth() + 1;
  } else if (end) {
    [endYear, endMonth] = end.split('-').map(Number);
  } else {
    return null;
  }
  const months = (endYear - startYear) * 12 + (endMonth - startMonth) + 1;
  if (!Number.isFinite(months) || months < 1) return null;

  const unit = (value: number, name: 'year' | 'month') =>
    new Intl.NumberFormat(locale, { style: 'unit', unit: name, unitDisplay: 'long' }).format(value);
  const parts = [];
  if (months >= 12) parts.push(unit(Math.floor(months / 12), 'year'));
  if (months % 12 > 0) parts.push(unit(months % 12, 'month'));
  return new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(parts);
}
