// Bouton clair / sombre : thème du système par défaut, bascule au clic,
// mémorisation entre les pages, et repli sans JavaScript.
import { expect, test } from '@playwright/test';

test('suit le thème du système tant qu’aucun choix n’est fait', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('[data-theme-toggle]')).toHaveAttribute('aria-pressed', 'true');

  // Le système repasse en clair : le site suit
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('bascule au clic et mémorise le choix sur toutes les pages', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const bouton = page.locator('[data-theme-toggle]');
  await expect(bouton).toBeVisible();
  await expect(bouton).toHaveAttribute('aria-pressed', 'false');

  await bouton.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(bouton).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute('content', '#15161c');

  // Choix conservé au rechargement et sur une autre langue
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.goto('/en/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  // Et le choix l'emporte sur le système
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.locator('[data-theme-toggle]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test.describe('sans JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('le bouton est masqué et le site suit le système', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await expect(page.locator('[data-theme-toggle]')).toBeHidden();
    const fond = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(fond).toBe('rgb(21, 22, 28)');
  });
});
