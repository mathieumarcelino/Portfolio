// Chaque élément interactif visible doit recevoir le clic sur toute sa
// surface (aucun élément transparent par-dessus). Ce test aurait détecté
// la marge négative qui rendait le bouton de thème cliquable à 44 % seulement.
import { expect, test, type Page } from '@playwright/test';

/** Pour chaque élément interactif visible : % de sa surface qui reçoit le clic (grille 9×9). */
async function couvertureDesClics(page: Page) {
  return page.evaluate(() => {
    const resultats: string[] = [];
    const elements = document.querySelectorAll<HTMLElement>('a[href], button, summary');
    for (const el of elements) {
      const r = el.getBoundingClientRect();
      const visible =
        r.width > 1 &&
        r.height > 1 &&
        el.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true }) &&
        !el.closest('.sr-only') &&
        !el.classList.contains('skip-link');
      if (!visible) continue;

      // elementFromPoint ne voit que la zone affichée : on centre l'élément
      el.scrollIntoView({ block: 'center' });
      let atteints = 0;
      let total = 0;
      // Une boîte par ligne : un lien sur deux lignes ne couvre pas tout
      // son rectangle englobant
      for (const box of el.getClientRects()) {
        if (box.width < 1 || box.height < 1) continue;
        for (let i = 1; i < 10; i++) {
          for (let j = 1; j < 10; j++) {
            const cible = document.elementFromPoint(box.left + (box.width * i) / 10, box.top + (box.height * j) / 10);
            if (!cible) continue;
            total++;
            // Lien étiré d'une carte projet : toute la carte compte, sauf les autres liens
            const carte = el.classList.contains('project-card-link') && cible.closest('.project-item') === el.closest('.project-item');
            if (cible === el || el.contains(cible) || (carte && !cible.closest('a:not(.project-card-link)'))) atteints++;
          }
        }
      }
      if (atteints < total) {
        const nom = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40) || el.getAttribute('href');
        resultats.push(`<${el.tagName.toLowerCase()}> « ${nom} » : ${Math.round((100 * atteints) / total)} % cliquable`);
      }
    }
    return resultats;
  });
}

test('tous les éléments interactifs sont cliquables sur toute leur surface', async ({ page }) => {
  await page.goto('/');
  expect(await couvertureDesClics(page)).toEqual([]);
});

test('page projet : tous les éléments interactifs sont cliquables sur toute leur surface', async ({ page }) => {
  await page.goto('/projets/alpha/');
  expect(await couvertureDesClics(page)).toEqual([]);
});

test('les options du menu de langue ouvert sont cliquables', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-language-select] summary').click();
  await expect(page.locator('[data-language-select]')).toHaveAttribute('open', '');
  expect(await couvertureDesClics(page)).toEqual([]);
});
