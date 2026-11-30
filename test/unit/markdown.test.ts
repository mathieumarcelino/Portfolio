import { describe, expect, it } from 'vitest';
import { renderMarkdown } from '../../src/lib/markdown';

describe('renderMarkdown', () => {
  it('rend le Markdown usuel (gras, liens, paragraphes)', async () => {
    expect(await renderMarkdown('Dev **React** à [Paris](https://example.com).')).toBe(
      '<p>Dev <strong>React</strong> à <a href="https://example.com">Paris</a>.</p>',
    );
    expect(await renderMarkdown('Ligne 1\n\nLigne 2')).toBe('<p>Ligne 1</p>\n<p>Ligne 2</p>');
  });

  it('ne laisse pas de saut de ligne final (conteneur en white-space: pre-line)', async () => {
    expect(await renderMarkdown('Texte\n')).toBe('<p>Texte</p>');
  });

  it('échappe le HTML brut', async () => {
    expect(await renderMarkdown('Bonjour <script>alert(1)</script>')).toBe(
      '<p>Bonjour &lt;script&gt;alert(1)&lt;/script&gt;</p>',
    );
    expect(await renderMarkdown('<img src=x onerror="alert(1)">')).not.toContain('<img');
  });

  it('neutralise les liens dangereux', async () => {
    for (const href of ['javascript:alert(1)', 'data:text/html,x', '//evil.example']) {
      expect(await renderMarkdown(`[x](${href})`)).toBe('<p><a href="#">x</a></p>');
    }
  });

  it('garde les liens http(s), mailto et internes', async () => {
    const html = await renderMarkdown('[a](https://a.example) [b](mailto:b@c.d) [c](/en/) [d](#projets)');
    expect(html).toContain('href="https://a.example"');
    expect(html).toContain('href="mailto:b@c.d"');
    expect(html).toContain('href="/en/"');
    expect(html).toContain('href="#projets"');
  });

  it('sert les images de la médiathèque depuis Strapi, chargées à la demande', async () => {
    const html = await renderMarkdown('![Écran <b>principal</b>](/uploads/ecran.png)');
    expect(html).toContain('src="https://media.test/uploads/ecran.png"');
    expect(html).toContain('loading="lazy"');
    expect(html).not.toContain('<b>');
  });

  it('neutralise une image en data: ou javascript:', async () => {
    expect(await renderMarkdown('![x](javascript:alert(1))')).toContain('src="#"');
  });
});
