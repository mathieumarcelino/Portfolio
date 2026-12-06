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
  // Nom tapé à la machine : un seul texte, lu d'un bloc
  const h1 = page.getByRole('heading', { level: 1 });
  await expect(h1).toHaveText('Camille Martin');
  await expect(h1).toHaveAccessibleName('Camille Martin');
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

test('une carte en cours affiche la pastille à la place de l’année', async ({ page }) => {
  await page.goto('/');
  const alpha = page.locator('.project-item').filter({ hasText: 'Projet Alpha' });
  await expect(alpha.locator('.status-badge')).toHaveText('En cours');
  await expect(alpha.locator('.project-year')).toHaveCount(0);
  const beta = page.locator('.project-item').filter({ hasText: 'Projet Beta' });
  await expect(beta.locator('.status-badge')).toHaveCount(0);
  await expect(beta.locator('.project-year')).toHaveText('2021');
});

test('une carte n’a qu’un lien, vers la page du projet (site et GitHub sont sur cette page)', async ({ page }) => {
  await page.goto('/');
  for (const [name, href] of [
    ['Projet Alpha', '/projets/alpha/'],
    ['Projet Beta', '/projets/projet-beta/'],
  ]) {
    const carte = page.locator('.project-item').filter({ hasText: name });
    await expect(carte.locator('a')).toHaveCount(1);
    await expect(carte.locator('a.project-card-link')).toHaveAttribute('href', href);
  }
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

test('box Compétences : un onglet par domaine, dans l’ordre, le premier ouvert', async ({ page }) => {
  await page.goto('/');
  const box = page.locator('section.skills');
  await expect(box.getByRole('heading', { level: 2 })).toHaveText('Compétences');
  // Domaine vide masqué ; onglets nommés par la box
  const tabs = box.getByRole('tablist', { name: 'Compétences' }).getByRole('tab');
  await expect(tabs).toHaveText(['Front-end', 'Back-end', 'Outils']);
  await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
  // Seul le domaine choisi est affiché, nommé par son onglet
  const panel = box.getByRole('tabpanel', { name: 'Front-end' });
  await expect(box.getByRole('tabpanel')).toHaveCount(1);
  await expect(panel.getByRole('listitem')).toHaveText(['React', 'TypeScript']);
  // Logo SVG au-dessus du nom ; sans logo, un disque de couleur
  const react = panel.getByRole('listitem').filter({ hasText: 'React' });
  await expect(react.locator('img.skill-logo')).toHaveAttribute('src', /\/uploads\/acme\.svg$/);
  await expect(react.locator('img.skill-logo')).toHaveAttribute('alt', '');
  const logo = (await react.locator('.skill-logo').boundingBox())!;
  const name = (await react.locator('.skill-name').boundingBox())!;
  expect(logo.y + logo.height).toBeLessThanOrEqual(name.y);
  await expect(panel.getByRole('listitem').filter({ hasText: 'TypeScript' }).locator('.skill-logo--default')).toHaveCount(1);
});

test('box Compétences : changement de domaine au clic et au clavier', async ({ page }) => {
  await page.goto('/');
  const box = page.locator('section.skills');
  const tabs = box.getByRole('tab');
  await tabs.nth(2).click();
  await expect(tabs.nth(2)).toHaveAttribute('aria-selected', 'true');
  await expect(tabs.first()).toHaveAttribute('aria-selected', 'false');
  const outils = box.getByRole('tabpanel', { name: 'Outils' });
  await expect(outils.getByRole('listitem')).toHaveText(['Docker', 'Git']);
  // La couleur invalide de « Git » n'est jamais insérée telle quelle
  await expect(outils.getByRole('listitem').filter({ hasText: 'Git' })).toHaveAttribute('style', '--tech:var(--color-border)');

  // Flèches (en boucle), Début et Fin ; un seul onglet dans l'ordre de tabulation
  await tabs.nth(2).focus();
  await page.keyboard.press('ArrowDown');
  await expect(tabs.first()).toBeFocused();
  await expect(box.getByRole('tabpanel', { name: 'Front-end' })).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(tabs.nth(2)).toBeFocused();
  await page.keyboard.press('Home');
  await expect(tabs.first()).toBeFocused();
  await page.keyboard.press('End');
  await expect(tabs.nth(2)).toBeFocused();
  await expect(box.locator('[role="tab"][tabindex="0"]')).toHaveCount(1);
  // Tab mène au panneau du domaine choisi
  await page.keyboard.press('Tab');
  await expect(box.getByRole('tabpanel', { name: 'Outils' })).toBeFocused();
});

test('contact : écrire, et télécharger le CV seulement si son adresse est renseignée', async ({ page }) => {
  await page.goto('/');
  const contact = page.locator('.profile-contact');
  await expect(contact.getByRole('link', { name: /Me contacter/ })).toHaveAttribute('href', 'mailto:camille@example.com');
  const cv = contact.getByRole('link', { name: /Télécharger mon CV/ });
  await expect(cv).toHaveAttribute('href', 'https://cv.example.com/');
  await expect(cv).toHaveAttribute('target', '_blank');
  await expect(cv).toContainText('cv.example.com');
  // Pas d'adresse de CV en anglais : une seule action
  await page.goto('/en/');
  await expect(page.locator('.profile-contact').getByRole('link')).toHaveCount(1);
});

test('titre de section non traduit dans Strapi : masqué, et les éléments passent en h2', async ({ page }) => {
  // Français : titres traduits, éléments en h3
  await page.goto('/');
  await expect(page.locator('.cont-title h2')).toHaveText(['Projets', 'Expériences', 'Formations', 'Compétences']);
  await expect(page.getByRole('heading', { level: 3, name: 'Projet Alpha' })).toBeVisible();
  // Anglais (données partiellement traduites) : aucun titre affiché, pas la clé brute
  await page.goto('/en/');
  await expect(page.locator('.cont-title')).toHaveCount(0);
  await expect(page.getByText('Projects', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 2, name: 'Project Alpha' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 3 })).toHaveCount(0);
});

test('Expériences et Formations compactes : plus de liste de réalisations', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.timeline-row li')).toHaveCount(0);
});

test.describe('sans JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('la box Compétences affiche tous les domaines, chacun avec son titre', async ({ page }) => {
    await page.goto('/');
    const box = page.locator('section.skills');
    await expect(box.getByRole('tablist')).toBeHidden();
    await expect(box.getByRole('heading', { level: 3 })).toHaveText(['Front-end', 'Back-end', 'Outils']);
    await expect(box.getByRole('listitem')).toHaveText(['React', 'TypeScript', 'Symfony', 'Go', 'Docker', 'Git']);
  });
});

test('un détail d’expérience très long revient à la ligne sans rien faire déborder', async ({ page }) => {
  await page.goto('/');
  const detail = page.locator('.timeline-detail').first();
  const before = (await detail.boundingBox())!.height;
  await detail.evaluate((el) => {
    el.lastChild!.textContent = ' Alternance (2019-2023) puis CDI, développement full-stack PHP/Symfony et React. '.repeat(4);
  });
  // Le texte passe sur plusieurs lignes au lieu d'être coupé
  expect((await detail.boundingBox())!.height).toBeGreaterThan(before * 2);
  // Ni la pastille ni la ligne ne débordent, ni la page
  const row = (await page.locator('.timeline-row').first().boundingBox())!;
  const box = (await detail.boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(row.x + row.width);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  // La colonne Expériences / Formations ne passe pas sous la box Compétences
  const col = (await page.locator('.el-2-col').boundingBox())!;
  const skills = (await page.locator('section.skills').boundingBox())!;
  if (skills.x > col.x) expect(col.x + col.width).toBeLessThanOrEqual(skills.x);
});

test('une expérience affiche période, durée et détail seulement s’ils existent', async ({ page }) => {
  await page.goto('/');
  const rows = page.locator('section').filter({ hasText: 'Expériences' }).locator('.timeline-row');
  // Avec détail : durée et pastille
  await expect(rows.nth(0).locator('.timeline-duration')).toHaveCount(1);
  await expect(rows.nth(0).locator('.timeline-detail')).toHaveCount(1);
  // Sans détail : la durée seule
  await expect(rows.nth(1).locator('.timeline-duration')).toHaveText(/4\sans/);
  await expect(rows.nth(1).locator('.timeline-detail')).toHaveCount(0);
});

test('une formation n’affiche pas de durée, et la période seule sans détail', async ({ page }) => {
  await page.goto('/');
  const rows = page.locator('section').filter({ has: page.getByRole('heading', { level: 2, name: 'Formations' }) }).locator('.timeline-row');
  await expect(rows.locator('.timeline-duration')).toHaveCount(0);
  await expect(rows.nth(0).locator('.timeline-detail')).toHaveCount(1);
  await expect(rows.nth(1).locator('.timeline-extra')).toHaveCount(0);
  await expect(rows.nth(1).locator('.timeline-when')).toHaveText('2018 - 2021');
});
