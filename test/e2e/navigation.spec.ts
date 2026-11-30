// Parcours principaux : langues, cartes projet, clavier, 404, SEO.
import { expect, test } from '@playwright/test';

test('le contenu est présent dans le HTML, sans JavaScript côté serveur', async ({ request }) => {
  const html = await (await request.get('/')).text();
  expect(html).toContain('Camille Martin');
  expect(html).toContain('<html lang="fr"');
  expect(html).not.toContain('jeton');
});

test('changement de langue par le menu', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-language-select] summary').click();
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Camille Martin');
});

test('le menu de langue se ferme avec Échap et au clic extérieur', async ({ page }) => {
  await page.goto('/');
  const menu = page.locator('[data-language-select]');
  await menu.locator('summary').click();
  await expect(menu).toHaveAttribute('open', '');
  await page.keyboard.press('Escape');
  await expect(menu).not.toHaveAttribute('open', '');

  await menu.locator('summary').click();
  await page.locator('h1').click();
  await expect(menu).not.toHaveAttribute('open', '');
});

test('un clic n’importe où sur une carte projet ouvre la page du projet', async ({ page }) => {
  await page.goto('/');
  const description = page.locator('.project-item').filter({ hasText: 'Projet Alpha' }).locator('.project-text-cont p.text-4');
  await description.scrollIntoViewIfNeeded();
  const box = (await description.boundingBox())!;
  // Vrai clic souris aux coordonnées de la description : c'est le lien étiré
  // de la carte (par-dessus, volontairement) qui doit le recevoir.
  await page.mouse.click(box.x + 10, box.y + box.height / 2);
  await expect(page).toHaveURL(/\/projets\/alpha\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Projet Alpha');
});

test('le lien du site sur une carte ouvre le site, pas la page du projet', async ({ page, context }) => {
  // Domaine fictif des données de test : on répond localement
  await context.route('https://alpha.example.com/**', (route) => route.fulfill({ body: 'projet' }));
  await page.goto('/');
  const lien = page.locator('.project-item').filter({ hasText: 'Projet Alpha' }).locator('.project-link');
  await lien.scrollIntoViewIfNeeded();
  const box = (await lien.boundingBox())!;
  const [onglet] = await Promise.all([page.waitForEvent('popup'), page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)]);
  expect(onglet.url()).toBe('https://alpha.example.com/');
});

test('les boutons GitHub d’une carte restent indépendants du lien de la carte', async ({ page }) => {
  await page.goto('/');
  const carte = page.locator('.project-item').filter({ hasText: 'Projet Alpha' });
  const lien = carte.getByRole('link', { name: /GitHub Projet Alpha Front/ });
  await expect(lien).toHaveAttribute('href', 'https://github.com/example/alpha');
  await lien.scrollIntoViewIfNeeded();
  // Le bouton est bien au-dessus du lien étiré de la carte
  const auDessus = await lien.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  });
  expect(auDessus).toBe(true);
});

test('une carte sans URL mène à sa page, sans lien vers un site', async ({ page }) => {
  await page.goto('/');
  const carte = page.locator('.project-item').filter({ hasText: 'Projet Beta' });
  await expect(carte.locator('a')).toHaveCount(1);
  await expect(carte.locator('a.project-card-link')).toHaveAttribute('href', '/projets/projet-beta/');
});

test('le lien d’évitement est le premier élément au clavier et mène au contenu', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const lien = page.locator('.skip-link');
  await expect(lien).toBeFocused();
  await expect(lien).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#contenu$/);
});

test('une URL inconnue renvoie la page 404 avec le statut 404', async ({ page }) => {
  const reponse = await page.goto('/page-inconnue');
  expect(reponse?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('404');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
});

test('meta SEO, hreflang et données structurées', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Camille Martin | Portfolio');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    'Portfolio de Camille Martin, développeuse full-stack.',
  );
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute('href', 'https://mathi3u.com/en/');
  await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute('href', 'https://mathi3u.com/');
  const jsonLd = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}');
  expect(jsonLd).toMatchObject({ '@type': 'Person', name: 'Camille Martin', worksFor: { name: 'Acme' } });
});

test('box Compétences : domaines dans l’ordre, pastilles, couleurs sûres', async ({ page }) => {
  await page.goto('/');
  const box = page.locator('section.skills');
  await expect(box.getByRole('heading', { level: 2 })).toHaveText('Compétences');
  await expect(box.getByRole('heading', { level: 3 })).toHaveText(['Front-end', 'Back-end', 'Outils']);
  await expect(box.getByRole('listitem')).toHaveText(['React', 'TypeScript', 'Symfony', 'Go', 'Docker', 'Git']);
  // La couleur invalide de « Git » n'est jamais insérée telle quelle
  await expect(box.getByRole('listitem').filter({ hasText: 'Git' })).toHaveAttribute(
    'style',
    '--tech:var(--color-border)',
  );
  // Expériences et Formations compactes : plus de liste de réalisations
  await expect(page.locator('.timeline-item li')).toHaveCount(0);
});

test('un détail d’expérience très long revient à la ligne sans rien faire déborder', async ({ page }) => {
  await page.goto('/');
  const detail = page.locator('.timeline-subtext').first();
  const before = (await detail.boundingBox())!.height;
  await detail.evaluate((el) => {
    el.lastChild!.textContent = ' Alternance (2019-2023) puis CDI, développement full-stack PHP/Symfony et React. '.repeat(4);
  });
  // Le texte passe sur plusieurs lignes au lieu d'être coupé
  expect((await detail.boundingBox())!.height).toBeGreaterThan(before * 2);
  // Aucun défilement horizontal de la page
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  // La colonne Expériences / Formations ne passe pas sous la box Compétences
  const col = (await page.locator('.el-2-col').boundingBox())!;
  const skills = (await page.locator('section.skills').boundingBox())!;
  if (skills.x > col.x) expect(col.x + col.width).toBeLessThanOrEqual(skills.x);
});

test('sans détail, une expérience n’affiche pas de séparateur en trop', async ({ page }) => {
  await page.goto('/');
  const subtexts = page.locator('section').filter({ hasText: 'Expériences' }).locator('.timeline-subtext');
  // Avec détail : période ● durée ● détail
  await expect(subtexts.nth(0).locator('.text-separator')).toHaveCount(2);
  // Sans détail : période ● durée, rien après
  await expect(subtexts.nth(1).locator('.text-separator')).toHaveCount(1);
  await expect(subtexts.nth(1)).toHaveText(/4\sans,?\s*$/);
});

test('sans détail, une formation n’affiche pas de séparateur', async ({ page }) => {
  await page.goto('/');
  const subtexts = page.locator('section').filter({ has: page.getByRole('heading', { level: 2, name: 'Formations' }) }).locator('.timeline-subtext');
  // Avec détail : période ● détail (pas de durée pour les formations)
  await expect(subtexts.nth(0).locator('.text-separator')).toHaveCount(1);
  // Sans détail : la période seule
  await expect(subtexts.nth(1).locator('.text-separator')).toHaveCount(0);
  await expect(subtexts.nth(1)).toHaveText('2018 - 2021');
});
