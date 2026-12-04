// Client Strapi utilisé uniquement pendant le build (pages statiques).
// Le token ne quitte jamais la machine de build.
import { STRAPI_MEDIA_URL, STRAPI_PUBLIC_MEDIA_URL, STRAPI_TOKEN, STRAPI_URL } from 'astro:env/server';
import type { ImageData, StrapiMedia } from './types';

const API_URL = STRAPI_URL.replace(/\/$/, '');
// Médias téléchargés par le build (images optimisées en WebP)
const MEDIA_URL = (STRAPI_MEDIA_URL ?? STRAPI_URL).replace(/\/$/, '');
// Médias publiés tels quels dans le HTML (SVG, og:image, JSON-LD, images du
// Markdown) : par défaut la même URL que pour le build
const PUBLIC_MEDIA_URL = (STRAPI_PUBLIC_MEDIA_URL ?? MEDIA_URL).replace(/\/$/, '');
const TIMEOUT_MS = 15_000;

type Params = Record<string, string | string[]>;

/** Réponse HTTP en erreur de Strapi (le code permet de traiter un 404 à part). */
export class StrapiHttpError extends Error {
  constructor(
    readonly status: number,
    readonly path: string,
  ) {
    super(`Strapi a répondu ${status} sur /api/${path}`);
    this.name = 'StrapiHttpError';
  }
}

/**
 * Appelle l'API Strapi. Toute erreur (réseau, statut HTTP, délai dépassé)
 * fait échouer le build : la version déjà en ligne reste alors en place.
 */
export async function fetchStrapi<T>(path: string, params: Params = {}): Promise<T> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      value.forEach((v, i) => query.append(`${key}[${i}]`, v));
    } else {
      query.append(key, value);
    }
  }
  const qs = query.toString();
  const url = `${API_URL}/api/${path}${qs ? `?${qs}` : ''}`;

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (STRAPI_TOKEN) headers.Authorization = `Bearer ${STRAPI_TOKEN}`;

  let res: Response;
  try {
    res = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (error) {
    throw new Error(`Strapi injoignable (${API_URL}/api/${path}) : ${String(error)}`, { cause: error });
  }
  if (!res.ok) {
    throw new StrapiHttpError(res.status, path);
  }
  const json = await res.json();
  // Les collections renvoient { data, meta } ; i18n/locales renvoie un tableau.
  return (json && typeof json === 'object' && 'data' in json ? json.data : json) as T;
}

function absoluteMediaUrl(base: string, url: string): string {
  return /^https?:\/\//.test(url) ? url : `${base}${url}`;
}

/** Transforme un chemin de média Strapi (/uploads/…) en URL absolue publique. */
export function resolveMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return absoluteMediaUrl(PUBLIC_MEDIA_URL, url);
}

/** Média Strapi -> image avec URL absolue et dimensions (null si absent). */
export function resolveImage(media: StrapiMedia | null | undefined): ImageData | null {
  const src = resolveMediaUrl(media?.url);
  if (!media || !src) return null;
  const isSvg = media.mime === 'image/svg+xml' || /\.svg(\?|$)/i.test(media.url);
  // Strapi fournit toujours les dimensions des images matricielles ; valeur
  // carrée par défaut pour un SVG sans dimensions.
  return {
    src,
    buildSrc: absoluteMediaUrl(MEDIA_URL, media.url),
    width: media.width ?? 100,
    height: media.height ?? 100,
    isSvg,
  };
}
