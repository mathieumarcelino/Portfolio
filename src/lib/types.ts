// --- Réponses brutes de l'API Strapi ---

export interface StrapiMedia {
  url: string;
  width?: number | null;
  height?: number | null;
  mime?: string | null;
}

export interface StrapiLocale {
  code: string;
  name: string;
  isDefault: boolean;
}

export interface StrapiProfile {
  firstName: string;
  lastName: string;
  job: string;
  email: string;
  description: string | null;
  image: StrapiMedia | null;
  /** Adresse du CV en ligne (champ facultatif, propre à chaque langue). */
  cvUrl?: string | null;
}

export interface StrapiLink {
  name: string;
  url: string;
}

export interface StrapiTranslation {
  key: string;
  value: string;
}

export interface StrapiTimeline {
  name: string;
  place: string | null;
  url: string | null;
  detail: string | null;
  beginning: string;
  ending: string | null;
  isCurrent: boolean;
  isYearly: boolean;
  logo: StrapiMedia | null;
}

export interface StrapiProject {
  /** Identifiant commun à toutes les langues d'un même projet (Strapi 5). */
  documentId: string;
  name: string;
  /** Slug d'URL commun aux langues ; absent sur les projets créés avant ce champ. */
  slug: string | null;
  description: string;
  /** Article de la page projet, en Markdown (facultatif). */
  content: string | null;
  /** Images affichées en fin d'article (facultatif). */
  gallery: StrapiMedia[] | null;
  /** Logo du projet (facultatif ; absent tant que le CMS n'a pas le champ). */
  logo?: StrapiMedia | null;
  /** Image de démo (facultative). Tableau tant que le CMS a l'ancien champ multiple. */
  demo?: StrapiMedia | StrapiMedia[] | null;
  date: string;
  /** Projet en cours de développement (case à cocher, commune aux langues). */
  inProgress?: boolean | null;
  url: string | null;
  github: { name: string | null; url: string }[] | null;
  languages: { name: string; color: string; logo?: StrapiMedia | null }[] | null;
  image: StrapiMedia | null;
}

export interface StrapiSkillCategory {
  name: string;
  order: number | null;
  /** Dans l'ordre choisi par glisser-déposer dans l'admin Strapi. */
  technologies: { name: string; color: string; logo?: StrapiMedia | null }[] | null;
}

// --- Données consommées par les composants ---

/** Image Strapi prête à l'emploi : URL absolue et dimensions d'origine. */
export interface ImageData {
  /** URL publiée dans le HTML (STRAPI_PUBLIC_MEDIA_URL, sinon STRAPI_MEDIA_URL). */
  src: string;
  /** URL de téléchargement au build, pour les images optimisées (STRAPI_MEDIA_URL). */
  buildSrc: string;
  width: number;
  height: number;
  /** Les SVG sont servis tels quels (pas de conversion). */
  isSvg: boolean;
}

/** t(clé) : traduction Strapi, ou la clé elle-même si elle manque.
 *  t.has(clé) : vrai si la clé a une traduction non vide (sert à masquer un
 *  titre de section non traduit plutôt que d'afficher la clé). */
export interface Translator {
  (key: string): string;
  has(key: string): boolean;
}

export interface LocaleData {
  code: string;
  name: string;
  isDefault: boolean;
  /** Chemin de la page : "/" pour la langue par défaut, "/<code>/" sinon. */
  path: string;
}

export interface ProfileData {
  fullName: string;
  job: string;
  email: string;
  image: ImageData | null;
  /** Description du profil, déjà convertie de Markdown en HTML au build. */
  descriptionHtml: string;
  /** Adresse http(s) du CV, ou null : pas de ligne « Télécharger mon CV ». */
  cvUrl: string | null;
}

export interface LinkData {
  name: string;
  url: string;
}

export interface TimelineData {
  type: 'experience' | 'education';
  name: string;
  place: string | null;
  url: string | null;
  detail: string | null;
  period: string;
  /** Durée du poste (« 1 an et 2 mois »), expériences uniquement ; null sinon. */
  duration: string | null;
  isCurrent: boolean;
  logo: ImageData | null;
}

/** Un domaine de la box Compétences et ses technos, dans l'ordre d'affichage. */
export interface SkillGroup {
  /** Nom du domaine, déjà traduit. */
  name: string;
  skills: { name: string; color: string; logo: ImageData | null }[];
}

export interface ProjectData {
  name: string;
  description: string;
  year: string;
  /** Projet en cours de développement. */
  inProgress: boolean;
  /** Lien affiché (sans protocole), ou null si le projet n'a pas d'URL. */
  linkLabel: string | null;
  /** URL complète du projet, ou null. */
  href: string | null;
  image: ImageData | null;
  github: { name: string | null; url: string }[];
  /** Technos du projet ; color : code hexadécimal sûr (voir techColor). */
  languages: { name: string; color: string; logo: ImageData | null }[];
  /** Identifiant commun aux langues : relie les versions d'un même projet. */
  documentId: string;
  slug: string;
  /** Chemin de la page du projet, ex. /projets/pianoai/ ou /en/projets/pianoai/. */
  path: string;
  /** Article déjà converti de Markdown en HTML (chaîne vide sans article). */
  contentHtml: string;
  gallery: ImageData[];
  /** Logo et image de démo : si l'un au moins existe, ils remplacent `image`
   *  sur la page projet (une box chacun, logo en premier). */
  logo: ImageData | null;
  demo: ImageData | null;
}

/** Affichage d'une section de l'accueil (composant Strapi settings.section). */
export interface StrapiSection {
  visible: boolean | null;
  showTitle: boolean | null;
}

/** Single type Configuration, commun aux langues. Sections non renseignées : null. */
export interface StrapiConfiguration {
  maintenance: boolean | null;
  projects?: StrapiSection | null;
  experiences?: StrapiSection | null;
  educations?: StrapiSection | null;
  skills?: StrapiSection | null;
}

export type SectionName = 'projects' | 'experiences' | 'educations' | 'skills';

export interface SectionSettings {
  /** Section affichée. */
  visible: boolean;
  /** Titre de la section affiché (s'il est aussi traduit). */
  showTitle: boolean;
}

export interface SiteConfig {
  /** Le site n'affiche plus qu'une page de maintenance. */
  maintenance: boolean;
  sections: Record<SectionName, SectionSettings>;
}

export interface PageData {
  locale: LocaleData;
  locales: LocaleData[];
  t: Translator;
  profile: ProfileData;
  links: LinkData[];
  experiences: TimelineData[];
  educations: TimelineData[];
  projects: ProjectData[];
  skills: SkillGroup[];
  config: SiteConfig;
}
