import { expect, test, type Page } from '@playwright/test';
import { center, courtPoint, drawPath, mouseDrag, openPanel, touchDrag } from './helpers';

const chip = (pos: string) => `section[aria-label="Joueurs"] button:text-is("${pos}")`;
const tab = (page: Page, panel: 'players' | 'steps') => page.locator(`[data-panel-tab="${panel}"]`);
const players = (page: Page) => page.locator('#panel-players');
const steps = (page: Page) => page.locator('#panel-steps');
const boardWidth = async (page: Page) =>
  (await page.locator('svg[role="img"]').boundingBox())!.width;

test('sur ordinateur : colonnes toujours visibles, étroites, sans onglet', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/');
  await expect(page.locator('[data-panel-tab]')).toHaveCount(0);
  await expect(players(page)).toBeVisible();
  await expect(steps(page)).toBeVisible();
  const left = (await players(page).boundingBox())!;
  expect(left.width).toBeLessThanOrEqual(210);
  // Le terrain garde la plus grande part de l'écran.
  expect(await boardWidth(page)).toBeGreaterThan(page.viewportSize()!.width * 0.6);
  // La colonne des étapes n'a pas de fond propre : on voit celui du terrain.
  expect(await steps(page).evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
    'rgba(0, 0, 0, 0)',
  );
  await page.screenshot({ path: 'test-results/panels-desktop.png' });
});

test('sur tablette : deux onglets, le terrain prend toute la largeur', async ({ page }, info) => {
  test.skip(info.project.name !== 'tablette');
  await page.goto('/');
  // Ardoise vide : les joueurs à placer sont montrés.
  await expect(tab(page, 'players')).toHaveAttribute('aria-expanded', 'true');
  await expect(players(page)).toBeVisible();
  await expect(steps(page)).toBeHidden();
  await mouseDrag(page, await center(page, chip('G')), await courtPoint(page, 0.5, 0.75));
  await page.screenshot({ path: 'test-results/panels-tablet-open.png' });
  const withPlayers = await boardWidth(page);

  await tab(page, 'players').tap();
  await expect(players(page)).toBeHidden();
  expect(await boardWidth(page)).toBeGreaterThan(withPlayers + 180);
  expect(await boardWidth(page)).toBeGreaterThan(1000);
  await page.screenshot({ path: 'test-results/panels-tablet-closed.png' });

  // On dessine au doigt sur le terrain plein écran.
  await page.getByRole('radio', { name: 'Déplacement', exact: true }).click();
  await drawPath(
    page,
    [await center(page, '[data-player-id]'), await courtPoint(page, 0.7, 0.5)],
    true,
  );
  await expect(page.locator('[data-action-id]')).toHaveCount(1);
  // Les panneaux ne s'ouvrent pas tout seuls : le terrain ne bouge pas sous le doigt.
  await expect(players(page)).toBeHidden();
  // L'onglet signale que des réglages attendent (l'action vient d'être sélectionnée).
  await expect(tab(page, 'players')).toHaveText(/Réglages/);
  await expect(tab(page, 'players').locator('[data-panel-dot]')).toHaveCount(1);
  await tab(page, 'players').tap();
  await expect(page.getByRole('button', { name: "Supprimer l'action" })).toBeInViewport();

  await tab(page, 'steps').tap();
  await expect(steps(page)).toBeVisible();
  await expect(steps(page).getByRole('button', { name: 'Étape 1 seule' })).toBeVisible();
  await tab(page, 'steps').tap();
  await expect(steps(page)).toBeHidden();

  // Au rechargement : ardoise non vide, les deux onglets sont fermés.
  await page.waitForTimeout(1300);
  await page.reload();
  await expect(players(page)).toBeHidden();
  await expect(steps(page)).toBeHidden();
  await expect(tab(page, 'players')).toHaveText(/Joueurs/);
  // « Effacer tout » rouvre les joueurs.
  page.once('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'Effacer tout' }).click();
  await expect(players(page)).toBeVisible();
});

test('en portrait : mêmes onglets, cibles de 44 px et aucun débordement', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'tablette');
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('/');
  await openPanel(page, 'players');
  const start = await center(page, chip('C'));
  // Au doigt, de la palette au terrain.
  await touchDrag(page, start, await courtPoint(page, 0.5, 0.7));
  await expect(page.locator('[data-player-id]')).toHaveCount(1);
  await openPanel(page, 'steps');
  await page.screenshot({ path: 'test-results/panels-portrait-both.png' });
  await tab(page, 'steps').tap();
  await tab(page, 'players').tap();
  expect(await boardWidth(page)).toBeGreaterThan(740);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(768);
  for (const panel of ['players', 'steps'] as const) {
    const box = (await tab(page, panel).boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  await page.screenshot({ path: 'test-results/panels-portrait.png' });
});

test('un message ne bloque jamais les boutons ni le terrain', async ({ page }) => {
  await page.goto('/#play=z.YWJjZGVm');
  const toast = page.getByRole('alert');
  await expect(toast).toBeVisible();
  expect(await toast.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
  const box = (await toast.boundingBox())!;
  const bar = (await page.getByRole('toolbar', { name: 'Lecture animée' }).boundingBox())!;
  expect(box.y + box.height).toBeLessThan(bar.y);
});
