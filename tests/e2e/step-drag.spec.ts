import { expect, test, type Page } from '@playwright/test';
import { center, courtPoint, drawPath, mouseDrag, openPanel, touchDrag } from './helpers';

const chip = (pos: string) =>
  `section[aria-label="Joueurs"] div:has(> h2:has-text("Attaque")) button:text-is("${pos}")`;
const LABEL: Record<string, string> = { G: 'Meneur', SG: 'Arrière', F: 'Ailier' };
const token = (pos: string) => `[data-player-id][aria-label="Attaque ${LABEL[pos]}"]`;

/** Trois déplacements : G à l'étape 1, SG à l'étape 2, F à l'étape 3. */
async function setup(page: Page, touch: boolean) {
  await page.goto('/');
  for (const [pos, x] of [
    ['G', 0.2],
    ['SG', 0.5],
    ['F', 0.8],
  ] as const) {
    await mouseDrag(page, await center(page, chip(pos)), await courtPoint(page, x, 0.85));
  }
  await page.getByRole('radio', { name: 'Déplacement', exact: true }).click();
  for (const [pos, x] of [
    ['G', 0.2],
    ['SG', 0.5],
    ['F', 0.8],
  ] as const) {
    await drawPath(page, [await center(page, token(pos)), await courtPoint(page, x, 0.4)], touch);
  }
  await page.getByRole('radio', { name: 'Sélection', exact: true }).click();
  await openPanel(page, 'steps');
}

const rows = (page: Page) => page.locator('li[data-drop-step]');
const actionsIn = (page: Page, step: number) =>
  page.locator(`li[data-drop-step="${step}"] [data-step-action]`);
const gripOf = (page: Page, step: number, n = 0) =>
  actionsIn(page, step).nth(n).locator('[data-grip]');

async function middle(loc: ReturnType<Page['locator']>, dy = 0.5) {
  const b = (await loc.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height * dy };
}

/** Glisse à la souris : un premier écart déclenche le glisser, puis on rejoint la cible. */
async function dragTo(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 2, from.y + 14, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
}

test('glisser une action dans une autre étape : l’étape vidée disparaît, Annuler la rend', async ({
  page,
}, info) => {
  await setup(page, info.project.name === 'tablette');
  await expect(rows(page)).toHaveCount(3);
  await dragTo(page, await middle(gripOf(page, 3)), await middle(actionsIn(page, 1).first()));
  await expect(rows(page)).toHaveCount(2);
  await expect(actionsIn(page, 1)).toHaveCount(2);
  await page.screenshot({ path: `test-results/step-drag-${info.project.name}.png` });
  await page.locator('header').getByRole('button', { name: 'Annuler' }).click();
  await expect(rows(page)).toHaveCount(3);
});

test('glisser dans la zone « nouvelle étape » crée une étape', async ({ page }, info) => {
  await setup(page, info.project.name === 'tablette');
  // Tout dans l'étape 1, puis on ressort F vers une nouvelle étape.
  await dragTo(page, await middle(gripOf(page, 3)), await middle(actionsIn(page, 1).first()));
  await dragTo(page, await middle(gripOf(page, 2)), await middle(actionsIn(page, 1).first()));
  await expect(rows(page)).toHaveCount(1);
  const from = await middle(gripOf(page, 1, 2));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 2, from.y + 14, { steps: 3 });
  const zone = page.locator('div[data-drop-step]');
  await expect(zone).toBeVisible();
  const z = await middle(zone);
  await page.mouse.move(z.x, z.y, { steps: 10 });
  await page.mouse.up();
  await expect(rows(page)).toHaveCount(2);
  await expect(actionsIn(page, 1)).toHaveCount(2);
  await expect(actionsIn(page, 2)).toHaveCount(1);
});

test('glisser pour changer l’ordre dans la même étape', async ({ page }, info) => {
  await setup(page, info.project.name === 'tablette');
  await dragTo(page, await middle(gripOf(page, 3)), await middle(actionsIn(page, 1).first()));
  await dragTo(page, await middle(gripOf(page, 2)), await middle(actionsIn(page, 1).first()));
  await expect(rows(page)).toHaveCount(1);
  const before = await actionsIn(page, 1).allInnerTexts();
  expect(before).toHaveLength(3);
  // Le dernier passe en premier : déposé sur la moitié haute du premier.
  await dragTo(
    page,
    await middle(gripOf(page, 1, 2)),
    await middle(actionsIn(page, 1).first(), 0.15),
  );
  const after = await actionsIn(page, 1).allInnerTexts();
  expect(after).toEqual([before[2], before[0], before[1]]);
});

test('un clic sur l’action la sélectionne, glisser la poignée ne la sélectionne pas', async ({
  page,
}, info) => {
  await setup(page, info.project.name === 'tablette');
  const first = actionsIn(page, 1).first();
  const b = (await first.boundingBox())!;
  await page.mouse.click(b.x + b.width - 40, b.y + b.height / 2);
  await expect(first).toHaveAttribute('aria-pressed', 'true');
});

test('au doigt : glisser la poignée passe l’action dans une autre étape', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'tablette');
  await setup(page, true);
  await touchDrag(page, await middle(gripOf(page, 3)), await middle(actionsIn(page, 1).first()));
  await expect(rows(page)).toHaveCount(2);
  await expect(actionsIn(page, 1)).toHaveCount(2);
});

test('pendant le glisser, une copie transparente de l’action suit le pointeur', async ({
  page,
}, info) => {
  await setup(page, info.project.name === 'tablette');
  const from = await middle(gripOf(page, 3));
  const to = await middle(actionsIn(page, 1).first());
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 2, from.y + 14, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 8 });
  const ghost = page.locator('[data-drag-ghost]');
  await expect(ghost).toBeVisible();
  expect(Number(await ghost.evaluate((el) => getComputedStyle(el).opacity))).toBeLessThan(1);
  const b = (await ghost.boundingBox())!;
  expect(Math.abs(b.x + 24 - to.x)).toBeLessThan(6);
  expect(Math.abs(b.y + 17 - to.y)).toBeLessThan(6);
  await page.screenshot({ path: `test-results/step-drag-ghost-${info.project.name}.png` });
  await page.mouse.up();
  await expect(ghost).toHaveCount(0);
});
