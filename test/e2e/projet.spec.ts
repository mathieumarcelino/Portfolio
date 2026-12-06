// Pages projet : contenu, liens, langues, SEO et cas limites.
import { expect, test } from '@playwright/test';

test('la page d’un projet affiche l’article, la fiche et ses liens', async ({ page }) => {
  await page.goto('/projets/alpha/');
  await expect(page).toHaveTitle('Projet Alpha | Camille Martin');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Projet Alpha');
  await expect(page.locator('.project-lead')).toHaveText('Application de démonstration.');
  // Case « inProgress » cochée : pastille traduite à côté du titre
  // Case « inProgress » cochée : la pastille remplace l'année
  await expect(page.locator('.project-meta .status-badge')).toHaveText('En cours de développement');
  await expect(page.locator('.project-year')).toHaveCount(0);

  const fiche = page.getByRole('complementary', { name: 'Fiche projet' });
  await expect(fiche.getByRole('link', { name: /Voir le site/ })).toHaveAttribute('href', 'https://alpha.example.com');
  await expect(fiche.getByRole('link', { name: /Code Front/ })).toHaveAttribute('href', 'https://github.com/example/alpha');
  // Technos en tuiles, sans intitulé
  await expect(fiche.locator('.project-techs').getByRole('listitem')).toHaveText(['Go', 'TypeScript']);
  // Logo SVG de Go ; TypeScript sans logo : un disque de sa couleur
  await expect(fiche.locator('.project-tech').first().locator('img')).toHaveAttribute('src', /\/uploads\/acme\.svg$/);
  await expect(fiche.locator('.project-tech').last().locator('.project-tech-disc')).toHaveCount(1);
  // Liens en lignes d'action : adresse du site sans protocole, domaine seul pour GitHub
  await expect(fiche.locator('.project-action-sub')).toHaveText(['alpha.example.com', 'github.com', 'github.com']);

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

  // Logo et démo renseignés : le logo dans l'identité, la démo en grand à
  // la place de l'image principale
  await expect(page.locator('.project-head .project-logo')).toHaveAttribute('alt', 'Logo Projet Alpha');
  const demo = page.locator('.project-cover');
  await expect(demo).toHaveCount(1);
  await expect(demo).toHaveAttribute('src', /alpha-mobile/);
  await expect(demo).toHaveAttribute('fetchpriority', 'high');
  await expect(demo).toHaveAttribute('loading', 'eager');
});

test('identité et liens à gauche, visibles au défilement ; une seule colonne sur mobile', async ({ page, isMobile }) => {
  await page.goto('/projets/alpha/');
  const box = async (s: string) => (await page.locator(s).boundingBox())!;
  const side = await box('.project-side');
  const main = await box('.project-main');
  if (isMobile) {
    expect(side.y + side.height).toBeLessThanOrEqual(main.y);
  } else {
    expect(side.x + side.width).toBeLessThan(main.x);
    // La colonne reste à l'écran quand on lit l'article
    await page.locator('.project-gallery').scrollIntoViewIfNeeded();
    await expect(page.locator('.project-head')).toBeInViewport();
  }
});

test('sans logo ni démo, la page affiche l’image principale', async ({ page }) => {
  await page.goto('/en/projets/alpha/');
  await expect(page.locator('.project-logo')).toHaveCount(0);
  await expect(page.locator('.project-cover')).toHaveAttribute('fetchpriority', 'high');
});

test('galerie : la première image en grand, les suivantes à côté', async ({ page }) => {
  await page.goto('/projets/alpha/');
  const images = page.locator('.project-gallery img');
  await expect(images.first()).toHaveAttribute('alt', 'Projet Alpha (1/2)');
  await images.last().scrollIntoViewIfNeeded();
  await expect(images.last()).toHaveJSProperty('complete', true);
  const [big, small] = await images.evaluateAll((els) => els.map((el) => el.getBoundingClientRect()));
  expect(big.width).toBeGreaterThan(small.width * 2.5);
  expect(Math.abs(big.width - big.height)).toBeLessThan(2);
  expect(big.right).toBeLessThanOrEqual(small.left);
  expect(Math.abs(big.top - small.top)).toBeLessThan(1);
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
  await expect(page.locator('.project-links')).toHaveCount(0);
  await expect(page.locator('.project-article')).toHaveCount(0);
  await expect(page.locator('.project-cover')).toHaveCount(0);
  await expect(page.locator('.project-gallery')).toHaveCount(0);
  // Projet terminé : l'année (nommée pour les lecteurs d'écran), pas de pastille
  await expect(page.locator('.project-head .status-badge')).toHaveCount(0);
  await expect(page.locator('.project-year')).toHaveText('Année : 2021');
  // Sans techno : pas de box de technos
  await expect(page.locator('.project-techs-box')).toHaveCount(0);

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
