import { expect, test } from '@playwright/test';
import { center, courtPoint, drawPath, mouseDrag } from './helpers';

const chip = (team: string, pos: string) =>
  `section[aria-label="Joueurs"] div:has(> h2:has-text("${team}")) button:text-is("${pos}")`;

test('affichage des joueurs en croix, puis retour aux postes', async ({ page }, info) => {
  const touch = info.project.name === 'tablette';
  await page.goto('/');
  await mouseDrag(page, await center(page, chip('Attaque', 'G')), await courtPoint(page, 0.5, 0.8));
  await mouseDrag(page, await center(page, chip('Défense', 'G')), await courtPoint(page, 0.5, 0.6));

  const crosses = page.locator('[data-player-id] [data-token-style="cross"]');
  await expect(page.locator('[data-player-id] text')).toHaveText(['G', 'G']);
  await expect(crosses).toHaveCount(0);

  // Le choix d'affichage est au-dessus des joueurs de la palette.
  const palette = page.locator('section[aria-label="Joueurs"]');
  const order = await palette.evaluate((el) => {
    const choice = el.querySelector('[role="radiogroup"]')!;
    const team = el.querySelector('h2')!;
    return choice.compareDocumentPosition(team) & Node.DOCUMENT_POSITION_FOLLOWING;
  });
  expect(order).toBeTruthy();
  await expect(palette.locator('button svg')).toHaveCount(0);

  await page.getByRole('radio', { name: 'Croix' }).click();
  await expect(crosses).toHaveCount(2);
  // La palette passe elle aussi en croix (5 postes par équipe).
  await expect(palette.locator('button svg')).toHaveCount(10);
  await expect(page.locator('[data-player-id] text')).toHaveCount(0);
  // Bleu pour l'attaque, rouge pour la défense.
  const strokes = await crosses.evaluateAll((els) => els.map((el) => getComputedStyle(el).stroke));
  expect(strokes).toEqual(['rgb(29, 78, 216)', 'rgb(220, 38, 38)']);

  // Une croix reste une poignée de tracé.
  await page.getByRole('radio', { name: 'Déplacement' }).click();
  await drawPath(
    page,
    [
      await center(page, '[data-player-id][aria-label="Attaque Meneur"]'),
      await courtPoint(page, 0.7, 0.5),
    ],
    touch,
  );
  await expect(page.locator('[data-action-type="move"]')).toHaveCount(1);
  await page.screenshot({ path: `test-results/croix-${info.project.name}.png` });

  await page.getByRole('radio', { name: 'Postes' }).click();
  await expect(crosses).toHaveCount(0);
  await expect(palette.locator('button svg')).toHaveCount(0);
  await expect(page.locator('[data-player-id] text')).toHaveText(['G', 'G']);
});
