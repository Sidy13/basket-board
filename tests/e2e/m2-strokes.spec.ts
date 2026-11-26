import { expect, test, type Page } from '@playwright/test';
import { center, courtPoint, drawPath, mouseDrag } from './helpers';

const chip = (pos: string) =>
  `section[aria-label="Joueurs"] div:has(> h2:has-text("Attaque")) button:text-is("${pos}")`;
const token = (pos: string) => `[data-player-id]:has(text:text-is("${pos}"))`;
const badges = '[data-step-badge] text';

async function badgeValues(page: Page) {
  return (await page.locator(badges).allTextContents()).sort();
}

async function setup(page: Page) {
  await page.goto('/');
  const spots: [string, number, number][] = [
    ['G', 0.5, 0.85],
    ['SG', 0.12, 0.6],
    ['F', 0.88, 0.6],
  ];
  for (const [pos, x, y] of spots) {
    await mouseDrag(page, await center(page, chip(pos)), await courtPoint(page, x, y));
  }
  await expect(page.locator('[data-player-id]')).toHaveCount(3);
  await page.getByRole('radio', { name: 'Déplacement' }).click();
}

async function drawFrom(page: Page, from: string, ...to: [number, number][]) {
  const start = await center(page, from);
  const pts = [start];
  for (const [x, y] of to) pts.push(await courtPoint(page, x, y));
  return pts;
}

test('critère M2 : deux courbes partagent le numéro 2, une troisième est numérotée 3', async ({
  page,
}, info) => {
  const touch = info.project.name === 'tablette';
  await setup(page);

  await drawPath(page, await drawFrom(page, token('G'), [0.45, 0.7], [0.5, 0.55]), touch);
  await expect(page.locator(badges)).toHaveText(['1']);

  await drawPath(page, await drawFrom(page, token('SG'), [0.2, 0.4], [0.15, 0.15]), touch);
  await page.getByRole('button', { name: 'Même étape' }).click();
  await drawPath(page, await drawFrom(page, token('F'), [0.8, 0.4], [0.85, 0.15]), touch);
  await page.getByRole('button', { name: 'Même étape' }).click();
  // Le tracé suivant de G part de la fin de sa première courbe (jeton fantôme).
  await drawPath(page, await drawFrom(page, '[data-ghost-id]', [0.6, 0.4], [0.5, 0.25]), touch);

  expect(await badgeValues(page)).toEqual(['1', '2', '2', '3']);
  await expect(page.locator('section[aria-label="Étapes"] li')).toHaveCount(3);

  // La 2e courbe de G démarre exactement là où finit la 1re.
  const paths = await page
    .locator('[data-action-id] path:last-child')
    .evaluateAll((els) => els.map((el) => el.getAttribute('d') ?? ''));
  const first = paths[0]!.split(' ');
  const end = first.slice(-2).join(' ');
  expect(paths[3]!.startsWith(`M ${end}`)).toBe(true);

  await page.screenshot({ path: `test-results/m2-${info.project.name}.png` });

  // Annuler / rétablir.
  await page.getByRole('button', { name: 'Annuler' }).click();
  expect(await badgeValues(page)).toEqual(['1', '2', '2']);
  await page.keyboard.press('ControlOrMeta+Shift+Z');
  expect(await badgeValues(page)).toEqual(['1', '2', '2', '3']);
  await page.keyboard.press('ControlOrMeta+Z');
  await page.getByRole('button', { name: 'Rétablir' }).click();
  expect(await badgeValues(page)).toEqual(['1', '2', '2', '3']);
});

test("ajuster le numéro d'une action, la supprimer, normaliser", async ({ page }, info) => {
  const touch = info.project.name === 'tablette';
  await setup(page);
  await drawPath(page, await drawFrom(page, token('G'), [0.45, 0.7], [0.5, 0.55]), touch);
  await drawPath(page, await drawFrom(page, token('SG'), [0.2, 0.4], [0.15, 0.15]), touch);
  await drawPath(page, await drawFrom(page, token('F'), [0.8, 0.4], [0.85, 0.15]), touch);
  expect(await badgeValues(page)).toEqual(['1', '2', '3']);

  // Le dernier tracé est sélectionné : on le passe à l'étape 2 (simultané avec SG).
  const panel = page.locator('section[aria-label="Déplacement"]');
  await panel.getByRole('button', { name: '2', exact: true }).click();
  expect(await badgeValues(page)).toEqual(['1', '2', '2']);

  // Supprimer l'action de G (étape 1) : les étapes sont renumérotées sans trou.
  await page.locator('[data-step-badge]').first().click();
  await panel.getByRole('button', { name: "Supprimer l'action" }).click();
  expect(await badgeValues(page)).toEqual(['1', '1']);

  // Un tap court sur un joueur avec l'outil Déplacement le sélectionne sans créer de tracé.
  const g = await center(page, token('G'));
  if (touch) await page.touchscreen.tap(g.x, g.y);
  else await page.mouse.click(g.x, g.y);
  await expect(page.locator('[data-action-id]')).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Supprimer', exact: true })).toBeVisible();
});
