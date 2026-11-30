// Rendu Markdown -> HTML des textes saisis dans Strapi (description du
// profil), inséré tel quel dans la page : on n'autorise que le Markdown.
import { Marked } from 'marked';

const SAFE_URL = /^(https?:|mailto:|\/(?!\/)|#)/i;

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const markdown = new Marked({
  // HTML brut dans le texte (<script>, <img onerror>…) : affiché comme du texte.
  renderer: {
    html: ({ text }) => escapeHtml(text),
  },
  // Liens et images : seulement http(s), mailto et les liens internes
  // (pas de javascript:, data:…).
  walkTokens(token) {
    if ((token.type === 'link' || token.type === 'image') && !SAFE_URL.test(token.href.trim())) {
      token.href = '#';
    }
  },
});

export async function renderMarkdown(source: string): Promise<string> {
  // trim() : le saut de ligne final créerait une ligne vide
  // (le conteneur de la description est en white-space: pre-line).
  return (await markdown.parse(source)).trim();
}
