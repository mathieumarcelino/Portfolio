// Rendu Markdown -> HTML des textes saisis dans Strapi (description du
// profil, article des pages projet), inséré tel quel dans la page : on
// n'autorise que le Markdown.
import { Marked } from 'marked';
import { resolveMediaUrl } from './strapi';

const SAFE_URL = /^(https?:|mailto:|\/(?!\/)|#)/i;

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const markdown = new Marked({
  // HTML brut dans le texte (<script>, <img onerror>…) : affiché comme du texte.
  renderer: {
    html: ({ text }) => escapeHtml(text),
    // Images (articles) : chargées à la demande, sans bloquer l'affichage
    image: ({ href, title, text }) =>
      `<img src="${escapeHtml(href)}" alt="${escapeHtml(text)}"${title ? ` title="${escapeHtml(title)}"` : ''} loading="lazy" decoding="async">`,
  },
  // Liens et images : seulement http(s), mailto et les liens internes
  // (pas de javascript:, data:…).
  walkTokens(token) {
    if ((token.type === 'link' || token.type === 'image') && !SAFE_URL.test(token.href.trim())) {
      token.href = '#';
    }
    // Image insérée depuis la médiathèque Strapi (/uploads/…) : publiée telle
    // quelle, à l'URL publique des médias (Strapi, ou le site si le CMS est privé)
    if (token.type === 'image' && token.href.startsWith('/uploads/')) {
      token.href = resolveMediaUrl(token.href) ?? token.href;
    }
  },
});

export async function renderMarkdown(source: string): Promise<string> {
  // trim() : le saut de ligne final créerait une ligne vide
  // (le conteneur de la description est en white-space: pre-line).
  return (await markdown.parse(source)).trim();
}
