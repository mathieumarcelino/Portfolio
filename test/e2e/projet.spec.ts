// Pages projet : contenu, liens, langues, SEO et cas limites.
import { expect, test } from '@playwright/test';

test('la page d’un projet affiche l’article, la fiche et ses liens', async ({ page }) => {
  await page.goto('/projets/alpha/');
  await expect(page).toHaveTitle('Projet Alpha | Camille Martin');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Projet Alpha');
  await expect(page.locator('.project-lead')).toHaveText('Application de démonstration.');
  // Case « inProgress » cochée : pastille traduite à côté du titre
  await expect(page.locator('.project-title-row .status-badge')).toHaveText('En cours de développement');

  const fiche = page.getByRole('complementary', { name: 'Fiche projet' });
  await expect(fiche.getByRole('link', { name: /Voir le site/ })).toHaveAttribute('href', 'https://alpha.example.com');
  await expect(fiche.getByRole('link', { name: /Code Front/ })).toHaveAttribute('href', 'https://github.com/example/alpha');
  await expect(fiche.getByRole('listitem')).toHaveText(['Go', 'TypeScript']);

  // Article : Markdown rendu, HTML brut et lien javascript: neutralisés
  const article = page.locator('.project-article');
  await expect(article.getByRole('heading', { level: 2 })).toHaveText('Le projet');
  await expect(article.locator('li')).toHaveCount(2);
  await expect(article.locator('script')).toHaveCount(0);
  await expect(article.getByRole('link', { name: 'piège' })).toHaveAttribute('href', '#');
  // Image de la médiathèque : servie par Strapi, chargée à la demande
  await expect(article.locator('img')).toHaveAttribute('src', /^http:\/\/127\.0\.0\.1:1338\/uploads\/alpha\.png$/);
  await expect(article.locator('img')).toHaveAttribute('loading', 'lazy');

  await expect(page.locator('.project-gallery img')).toHaveCount(2);

  // Logo et démo renseignés : ils remplacent l'image principale
  await expect(page.locator('.project-cover')).toHaveCount(0);
  await expect(page.locator('.project-logo')).toHaveAttribute('alt', 'Logo Projet Alpha');
  const demo = page.locator('.project-demo-image');
  await expect(demo).toHaveAttribute('fetchpriority', 'high');
  await expect(demo).toHaveAttribute('loading', 'eager');
});

test('logo et démo côte à côte sur toute la hauteur, l’un au-dessus de l’autre en pleine largeur sur mobile', async ({ page, isMobile }) => {
  await page.goto('/projets/alpha/');
  const box = async (s: string) => (await page.locator(s).boundingBox())!;
  const [logoBox, demoBox, logo, demo] = await Promise.all(
    ['.project-logo-box', '.project-demo-box', '.project-logo', '.project-demo-image'].map(box),
  );
  // Chaque image remplit sa box, marge intérieure mise à part
  for (const [b, img] of [[logoBox, logo], [demoBox, demo]]) {
    expect(b.width - img.width).toBeLessThanOrEqual(33);
    expect(b.height - img.height).toBeLessThanOrEqual(33);
  }
  if (isMobile) {
    expect(logoBox.y + logoBox.height).toBeLessThanOrEqual(demoBox.y);
  } else {
    // Même ligne, même hauteur d'image, logo à gauche
    expect(Math.abs(logoBox.y - demoBox.y)).toBeLessThan(1);
    expect(Math.abs(logo.height - demo.height)).toBeLessThan(2);
    expect(logoBox.x + logoBox.width).toBeLessThan(demoBox.x);
  }
});

test('sans logo ni démo, la page affiche l’image principale', async ({ page }) => {
  await page.goto('/en/projets/alpha/');
  await expect(page.locator('.project-showcase')).toHaveCount(0);
  await expect(page.locator('.project-cover')).toHaveAttribute('fetchpriority', 'high');
});

test('la galerie aligne images horizontale et verticale à la même hauteur', async ({ page }) => {
  await page.goto('/projets/alpha/');
  const images = page.locator('.project-gallery img');
  await images.last().scrollIntoViewIfNeeded();
  await expect(images.last()).toHaveJSProperty('complete', true);
  const [a, b] = await images.evaluateAll((els) => els.map((el) => el.getBoundingClientRect()));
  // Même ligne, même hauteur (à l'arrondi près)
  expect(Math.abs(a.top - b.top)).toBeLessThan(1);
  expect(Math.abs(a.height - b.height)).toBeLessThan(2);
});

test('la galerie de 4 images de même ratio : une ligne sur desktop, deux sur mobile', async ({ page }, testInfo) => {
  await page.goto('/projets/alpha/');
  // Simule 4 images carrées à partir de la première
  await page.locator('.project-gallery .image-grid').evaluate((grid: HTMLElement) => {
    const model = grid.firstElementChild as HTMLElement;
    grid.replaceChildren(...[0, 1, 2, 3].map(() => {
      const item = model.cloneNode(true) as HTMLElement;
      item.style.setProperty('--ratio', '1');
      item.querySelector('img')!.style.aspectRatio = '1';
      return item;
    }));
    grid.style.setProperty('--per-row', '4');
    grid.style.setProperty('--per-row-small', '2');
    grid.style.setProperty('--ratio-avg', '1');
  });
  const rects = await page.locator('.project-gallery img').evaluateAll((els) => els.map((el) => el.getBoundingClientRect()));
  const rows = new Set(rects.map((r) => Math.round(r.top))).size;
  expect(rows).toBe(testInfo.project.name === 'mobile' ? 2 : 1);
  for (const r of rects) expect(Math.abs(r.height - rects[0].height)).toBeLessThan(1);
});

test('le lien de retour mène à la liste des projets de l’accueil', async ({ page }) => {
  await page.goto('/projets/alpha/');
  await page.getByRole('link', { name: 'Tous les projets' }).click();
  await expect(page).toHaveURL(/\/#projets$/);
  await expect(page.locator('#projets')).toBeInViewport();
});

test('le sélecteur de langue mène à la même page projet dans l’autre langue', async ({ page }) => {
  await page.goto('/projets/alpha/');
  await page.locator('[data-language-select] summary').click();
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/projets\/alpha\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Project Alpha');
});

test('un projet sans traduction renvoie vers l’accueil de l’autre langue', async ({ page }) => {
  await page.goto('/projets/projet-beta/');
  await expect(page.locator('[data-language-select] a[hreflang="en"]')).toHaveAttribute('href', '/en/');
  // hreflang : seulement les langues qui ont cette page
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveCount(0);
});

test('un projet minimal (sans site, image ni article) a une page propre', async ({ page }) => {
  await page.goto('/projets/projet-beta/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Projet Beta');
  await expect(page.locator('.project-ctas')).toHaveCount(0);
  await expect(page.locator('.project-article')).toHaveCount(0);
  await expect(page.locator('.project-cover')).toHaveCount(0);
  await expect(page.locator('.project-gallery')).toHaveCount(0);
  // Projet terminé : pas de pastille « en cours »
  await expect(page.locator('.project-head .status-badge')).toHaveCount(0);
  // URL vide dans Strapi : pas d'intitulé « Site web » dans la fiche
  await expect(page.locator('.project-facts dt')).toHaveText(['Année']);

});

test('SEO d’une page projet : canonical, hreflang, Open Graph et JSON-LD', async ({ page }) => {
  await page.goto('/projets/alpha/');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://mathi3u.com/projets/alpha/');
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute('href', 'https://mathi3u.com/en/projets/alpha/');
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /alpha\.png$/);
  const jsonLd = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}');
  expect(jsonLd).toMatchObject({ '@type': 'CreativeWork', name: 'Projet Alpha', author: { name: 'Camille Martin' } });
});

test('un slug inconnu renvoie la page 404', async ({ page }) => {
  const reponse = await page.goto('/projets/inconnu/');
  expect(reponse?.status()).toBe(404);
});

test('le sitemap liste les pages projet avec leurs langues', async ({ request }) => {
  const xml = await (await request.get('/sitemap.xml')).text();
  for (const url of ['/projets/alpha/', '/en/projets/alpha/', '/projets/projet-beta/']) {
    expect(xml).toContain(`<loc>https://mathi3u.com${url}</loc>`);
  }
  expect(xml).not.toContain('/en/projets/projet-beta/');
});
