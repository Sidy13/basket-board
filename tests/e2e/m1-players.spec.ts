import { expect, test } from '@playwright/test';
import { center, courtPoint, mouseDrag, touchDrag } from './helpers';

const POSITIONS = ['G', 'SG', 'F', 'PF', 'C'];
const chip = (team: 'Attaque' | 'Défense', pos: string) =>
  `section[aria-label="Joueurs"] div:has(> h2:has-text("${team}")) button:text-is("${pos}")`;
const tokens = '[data-player-id]';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('critère M1 : 5 + 5 joueurs avec les bonnes initiales, sans poste en double', async ({
  page,
}, info) => {
  const touch = info.project.name === 'tablette';
  for (const [team, y] of [
    ['Attaque', 0.55],
    ['Défense', 0.35],
  ] as const) {
    for (const [i, pos] of POSITIONS.entries()) {
      const from = await center(page, chip(team, pos));
      const to = await courtPoint(page, 0.12 + i * 0.19, y);
      if (touch) await touchDrag(page, from, to);
      else await mouseDrag(page, from, to);
    }
  }

  await expect(page.locator(tokens)).toHaveCount(10);
  const labels = await page.locator(`${tokens} text`).allTextContents();
  expect(labels.sort()).toEqual([...POSITIONS, ...POSITIONS].sort());

  // Tous les postes sont pris : la palette ne permet plus d'en ajouter.
  for (const pos of POSITIONS) {
    await expect(page.locator(chip('Attaque', pos))).toBeDisabled();
    await expect(page.locator(chip('Défense', pos))).toBeDisabled();
  }
  await page.screenshot({ path: `test-results/m1-${info.project.name}.png` });
});

test('poser au tap, déplacer, changer de poste, supprimer', async ({ page }, info) => {
  const touch = info.project.name === 'tablette';
  // Tap sur un poste puis tap sur le terrain.
  if (touch) await page.locator(chip('Attaque', 'G')).tap();
  else await page.locator(chip('Attaque', 'G')).click();
  const target = await courtPoint(page, 0.5, 0.8);
  if (touch) await page.touchscreen.tap(target.x, target.y);
  else await page.mouse.click(target.x, target.y);
  await expect(page.locator(tokens)).toHaveCount(1);

  // Déplacement du jeton.
  const token = page.locator(tokens).first();
  const before = await token.boundingBox();
  const dest = await courtPoint(page, 0.2, 0.3);
  const from = await center(page, tokens);
  if (touch) await touchDrag(page, from, dest);
  else await mouseDrag(page, from, dest);
  const after = await token.boundingBox();
  expect(Math.abs(after!.x - before!.x)).toBeGreaterThan(50);
  expect(Math.abs(after!.x + after!.width / 2 - dest.x)).toBeLessThan(4);

  // Sélection puis changement de poste.
  const c = await center(page, tokens);
  if (touch) await page.touchscreen.tap(c.x, c.y);
  else await page.mouse.click(c.x, c.y);
  await page.getByRole('button', { name: 'C', exact: true }).last().click();
  await expect(page.locator(`${tokens} text`)).toHaveText('C');
  await expect(page.locator(chip('Attaque', 'G'))).toBeEnabled();
  await expect(page.locator(chip('Attaque', 'C'))).toBeDisabled();

  await page.getByRole('button', { name: 'Supprimer' }).click();
  await expect(page.locator(tokens)).toHaveCount(0);
});

test('bascule demi-terrain / terrain complet', async ({ page }) => {
  const from = await center(page, chip('Attaque', 'G'));
  await mouseDrag(page, from, await courtPoint(page, 0.5, 0.1));
  await page.getByRole('radio', { name: 'Terrain complet' }).click();
  await expect(page.locator('svg[role="img"]')).toHaveAttribute('viewBox', '-1 -1 30 17');
  await expect(page.locator(tokens)).toHaveCount(1);
  await page.screenshot({ path: 'test-results/m1-full.png' });
  await page.getByRole('radio', { name: 'Demi-terrain' }).click();
  await expect(page.locator('svg[role="img"]')).toHaveAttribute('viewBox', '-1 -1 17 16');
});
