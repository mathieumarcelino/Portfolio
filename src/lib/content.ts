// Récupération et mise en forme des données Strapi pour une page de langue.
import { renderMarkdown } from './markdown';
import { createTranslator, formatDuration, formatPeriod, toLocales } from './i18n';
import { fetchStrapi, resolveImage, StrapiHttpError } from './strapi';
import type {
  ImageData,
  LocaleData,
  PageData,
  ProjectData,
  SectionName,
  SiteConfig,
  StrapiConfiguration,
  StrapiLink,
  StrapiLocale,
  StrapiProfile,
  StrapiProject,
  StrapiSkillCategory,
  StrapiTimeline,
  SkillGroup,
  StrapiTranslation,
  TimelineData,
  Translator,
} from './types';

const PAGE_SIZE = '100';

export async function getLocales(): Promise<LocaleData[]> {
  const locales = toLocales(await fetchStrapi<StrapiLocale[]>('i18n/locales'));
  if (locales.length === 0) throw new Error('Aucune langue configurée dans Strapi (i18n/locales).');
  return locales;
}

/** Traductions d'interface d'une langue (pour les pages sans contenu, ex. 404). */
export async function getTranslator(code: string): Promise<Translator> {
  return createTranslator(
    await fetchStrapi<StrapiTranslation[]>('translations', { locale: code, 'pagination[pageSize]': PAGE_SIZE }),
  );
}

function mapTimeline(items: StrapiTimeline[], type: TimelineData['type'], locale: string, t: Translator): TimelineData[] {
  return items.map((e) => ({
    type,
    name: e.name,
    place: e.place,
    url: e.url,
    // Facultatif (expériences) : un détail vide ou blanc n'affiche ni texte ni séparateur
    detail: e.detail?.trim() || null,
    period: formatPeriod(e.beginning, e.ending, e.isCurrent, e.isYearly, locale, t),
    duration: type === 'experience' ? formatDuration(e.beginning, e.ending, e.isCurrent, e.isYearly, locale) : null,
    isCurrent: e.isCurrent,
    logo: resolveImage(e.logo),
  }));
}

/**
 * Couleur d'une techno (champ color : tuiles des projets et de la box
 * Compétences). Elle est insérée dans un attribut style : seul un code
 * hexadécimal passe, sinon couleur neutre du thème. Le nom garde la couleur
 * du thème : plus de contraste à forcer.
 */
function techColor(color: string | null | undefined): string {
  return color && /^#[0-9a-f]{3,8}$/i.test(color) ? color : 'var(--color-border)';
}

/**
 * Adresse web saisie dans le CMS, pour un lien : vide -> null ; sans
 * protocole, https:// est ajouté (comme les URL de projets). Seul le http(s)
 * passe (jamais de javascript: dans un href) ; sinon null, avec un
 * avertissement au build.
 */
export function webUrl(raw: string | null | undefined, field: string): string | null {
  const value = raw?.trim();
  if (!value) return null;
  // « exemple.com:8080 » n'a pas de protocole : un « : » suivi d'un chiffre est un port
  const withProtocol = /^[a-z][a-z\d+.-]*:(?!\d)/i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withProtocol);
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
  } catch {
    // Adresse invalide : traitée comme absente
  }
  console.warn(`[${field}] Adresse ignorée (http ou https attendu) : ${value}`);
  return null;
}

/**
 * Slug d'URL à partir d'un nom : minuscules, sans accents, mots séparés par
 * des tirets (« Projet Été 2024 » -> « projet-ete-2024 »).
 */
export function slugify(text: string): string {
  return (
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'projet'
  );
}

/**
 * Projets d'une langue. Chaque projet a sa page /projets/<slug>/ (préfixée
 * par la langue hors langue par défaut). Le slug vient de Strapi (commun aux
 * langues) ; à défaut, il est déduit du nom. Deux projets d'une même langue
 * avec le même slug feraient deux pages à la même adresse : le build échoue.
 */
async function mapProjects(items: StrapiProject[], locale: LocaleData): Promise<ProjectData[]> {
  const projects = await Promise.all(
    items.map(async (p): Promise<ProjectData> => {
      // URL facultative : vide ou absente, ni lien « Site web » ni bouton
      const url = p.url?.trim() || null;
      const linkLabel = url ? url.replace(/^https?:\/\//, '') : null;
      const slug = p.slug?.trim() ? slugify(p.slug) : slugify(p.name);
      return {
        name: p.name,
        description: p.description,
        year: p.date.substring(0, 4),
        inProgress: p.inProgress === true,
        linkLabel,
        href: url ? (/^https?:\/\//.test(url) ? url : `https://${url}`) : null,
        image: resolveImage(p.image),
        github: p.github ?? [],
        languages: (p.languages ?? []).map(({ name, color, logo }) => ({ name, color: techColor(color), logo: resolveImage(logo ?? null) })),
        documentId: p.documentId,
        slug,
        path: `${locale.path}projets/${slug}/`,
        contentHtml: p.content?.trim() ? await renderMarkdown(p.content) : '',
        gallery: (p.gallery ?? []).map(resolveImage).filter((image): image is ImageData => image !== null),
        logo: resolveImage(p.logo ?? null),
        // Ancien champ demo multiple (CMS pas encore mis à jour) : première image
        demo: resolveImage((Array.isArray(p.demo) ? p.demo[0] : p.demo) ?? null),
      };
    }),
  );
  const seen = new Map<string, string>();
  for (const project of projects) {
    const other = seen.get(project.slug);
    if (other) {
      throw new Error(
        `Deux projets (« ${other} » et « ${project.name} », langue ${locale.code}) ont la même adresse /projets/${project.slug}/ : changer le slug de l'un d'eux dans Strapi.`,
      );
    }
    seen.set(project.slug, project.name);
  }
  return projects;
}

/**
 * Box Compétences : domaines (skill-categories, triés par leur champ order)
 * et leurs technos publiées, dans l'ordre choisi par glisser-déposer dans
 * l'admin (ordre de la relation : aucun tri imposé). Domaines vides masqués.
 * Noms bruts : getPageData les traduit avec t() (clé = nom saisi dans Strapi).
 * Un CMS qui ne connaît pas encore ce type (404) donne une box absente
 * plutôt qu'un build en échec ; toute autre erreur fait échouer le build.
 */
export async function getSkills(): Promise<SkillGroup[]> {
  let categories: StrapiSkillCategory[];
  try {
    categories = await fetchStrapi<StrapiSkillCategory[]>('skill-categories', {
      sort: ['order:asc', 'name:asc'],
      'populate[technologies][fields]': ['name', 'color'],
      'populate[technologies][populate][logo][fields]': ['url', 'width', 'height', 'mime'],
      'pagination[pageSize]': PAGE_SIZE,
    });
  } catch (error) {
    if (error instanceof StrapiHttpError && error.status === 404) {
      console.warn('[compétences] Type « skill-categories » absent du CMS : box Compétences masquée.');
      return [];
    }
    throw error;
  }
  return categories
    .map((c) => ({
      name: c.name,
      skills: (c.technologies ?? []).map(({ name, color, logo }) => ({
        name,
        color: techColor(color),
        logo: resolveImage(logo),
      })),
    }))
    .filter((group) => group.skills.length > 0);
}

const SECTIONS: SectionName[] = ['projects', 'experiences', 'educations', 'skills'];

/**
 * Réglages du site (single type Configuration, commun aux langues). Tant
 * qu'ils n'ont pas été enregistrés dans Strapi (404, comme un CMS qui ne
 * connaît pas encore ce type), tout est affiché et le site n'est pas en
 * maintenance ; une section non renseignée est affichée avec son titre.
 */
export async function getConfig(): Promise<SiteConfig> {
  let raw: StrapiConfiguration | null = null;
  try {
    raw = await fetchStrapi<StrapiConfiguration | null>('configuration', { populate: '*' });
  } catch (error) {
    if (!(error instanceof StrapiHttpError && error.status === 404)) throw error;
  }
  const sections = Object.fromEntries(
    SECTIONS.map((name) => {
      const section = raw?.[name];
      return [name, { visible: section?.visible !== false, showTitle: section?.showTitle !== false }];
    }),
  ) as SiteConfig['sections'];
  return { maintenance: raw?.maintenance === true, sections };
}

export async function getPageData(locale: LocaleData, locales: LocaleData[]): Promise<PageData> {
  const code = locale.code;
  const timelineParams = { locale: code, populate: '*', sort: ['beginning:desc', 'isCurrent:desc'], 'pagination[pageSize]': PAGE_SIZE };

  const [profile, links, translations, experiences, educations, projects, skillCategories, config] = await Promise.all([
    fetchStrapi<StrapiProfile | null>('profile', { locale: code, populate: '*' }),
    fetchStrapi<StrapiLink[]>('links', { 'pagination[pageSize]': PAGE_SIZE }),
    fetchStrapi<StrapiTranslation[]>('translations', { locale: code, 'pagination[pageSize]': PAGE_SIZE }),
    fetchStrapi<StrapiTimeline[]>('experiences', timelineParams),
    fetchStrapi<StrapiTimeline[]>('educations', timelineParams),
    fetchStrapi<StrapiProject[]>('projects', {
      locale: code,
      // Comme populate '*', avec en plus le logo de chaque techno
      'populate[image]': 'true',
      'populate[gallery]': 'true',
      'populate[logo]': 'true',
      'populate[demo]': 'true',
      'populate[github]': 'true',
      'populate[languages][populate][logo][fields]': ['url', 'width', 'height', 'mime'],
      sort: ['date:desc'],
      'pagination[pageSize]': PAGE_SIZE,
    }),
    getSkills(),
    getConfig(),
  ]);

  if (!profile) throw new Error(`Aucun profil publié dans Strapi pour la langue "${code}".`);
  const t = createTranslator(translations);

  return {
    locale,
    locales,
    t,
    profile: {
      fullName: `${profile.firstName} ${profile.lastName}`,
      job: profile.job ?? '',
      email: profile.email,
      image: resolveImage(profile.image),
      descriptionHtml: profile.description ? await renderMarkdown(profile.description) : '',
      cvUrl: webUrl(profile.cvUrl, 'profil.cvUrl'),
    },
    links: links.map(({ name, url }) => ({ name, url })),
    experiences: mapTimeline(experiences, 'experience', code, t),
    educations: mapTimeline(educations, 'education', code, t),
    projects: await mapProjects(projects, locale),
    skills: skillCategories.map((group) => ({ ...group, name: t(group.name) })),
    config,
  };
}

// Données d'une langue mises en cache pendant le build : la page d'accueil et
// chaque page projet de cette langue réutilisent les mêmes requêtes Strapi.
const pageDataCache = new Map<string, Promise<PageData>>();

export function getPageDataCached(locale: LocaleData, locales: LocaleData[]): Promise<PageData> {
  let data = pageDataCache.get(locale.code);
  if (!data) {
    data = getPageData(locale, locales);
    pageDataCache.set(locale.code, data);
  }
  return data;
}
