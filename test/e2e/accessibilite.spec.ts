// Audit axe-core (WCAG 2.0 à 2.2, niveaux A et AA, et bonnes pratiques) sur
// chaque page, en thème clair et sombre, sur ordinateur et mobile.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const PAGES = [
  { nom: 'accueil', url: '/' },
  { nom: 'accueil anglais', url: '/en/' },
  { nom: '404', url: '/page-inconnue' },
  { nom: 'page projet', url: '/projets/alpha/' },
  { nom: 'page projet minimale', url: '/projets/projet-beta/' },
];

for (const theme of ['light', 'dark'] as const) {
  for (const { nom, url } of PAGES) {
    test(`aucune violation d'accessibilité : ${nom}, thème ${theme === 'light' ? 'clair' : 'sombre'}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(url);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      // Audit de l'état final : l'en-tête de l'accueil apparaît en fondu, et
      // un texte encore semi-transparent fausserait le calcul des contrastes.
      // Les animations sans fin (curseur, fond de l'avatar) ne sont pas attendues.
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
            .map((a) => a.finished),
        ),
      );

      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze();

      // Message lisible en cas d'échec : règle, gravité, éléments concernés
      const resume = violations.map((v) => `${v.id} (${v.impact}) : ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
      expect(resume).toEqual([]);
    });
  }
}
