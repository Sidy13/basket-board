import { expect, test, type Page } from '@playwright/test';
import { center, courtPoint, drawPath, mouseDrag, touchDrag, openPanel } from './helpers';

const chip = (pos: string) => `section[aria-label="Joueurs"] button:text-is("${pos}")`;
const knob = '[data-screen-knob]';

/** Direction de la barre d'écran dessinée, en degrés dans (-90, 90] (0 = horizontale). */
const barDegrees = (page: Page) =>
  page
    .locator('[data-screen-bar]')
    .first()
    .evaluate((el) => {
      const n = (name: string) => Number(el.getAttribute(name));
      const raw = (Math.atan2(n('y2') - n('y1'), n('x2') - n('x1')) * 180) / Math.PI;
      const turned = ((Math.round(raw) % 180) + 180) % 180;
      return turned > 90 ? turned - 180 : turned;
    });

/** Le pivot monte tout droit et pose un écran (barre horizontale par défaut). */
async function drawScreen(page: Page, touch: boolean) {
  await page.goto('/');
  await mouseDrag(page, await center(page, chip('C')), await courtPoint(page, 0.5, 0.75));
  await page.getByRole('radio', { name: 'Écran', exact: true }).click();
  await drawPath(
    page,
    [await center(page, '[data-player-id]'), await courtPoint(page, 0.5, 0.45)],
    touch,
  );
  await expect(page.locator('[data-screen-bar]')).toHaveCount(1);
}

test('les étapes sont dans une colonne à droite qui montre qu’on peut cliquer', async ({
  page,
}, info) => {
  await drawScreen(page, info.project.name === 'tablette');
  const steps = page.locator('section[aria-label="Étapes"]');
  for (const viewport of [
    { width: 1024, height: 768 },
    { width: 768, height: 1024 },
  ]) {
    await page.setViewportSize(viewport);
    // Sous 1100 px ou au doigt, les panneaux sont des onglets.
    await expect(page.locator('[data-panel-tab]')).toHaveCount(2);
    await openPanel(page, 'players');
    await openPanel(page, 'steps');
    const panel = (await steps.boundingBox())!;
    const board = (await page.locator('svg[role="img"]').boundingBox())!;
    const palette = (await page.locator('section[aria-label="Joueurs"]').boundingBox())!;
    // À droite : au bord droit de l'écran, à droite de la palette et du terrain.
    expect(panel.x + panel.width).toBeGreaterThan(viewport.width - 40);
    expect(panel.x).toBeGreaterThan(palette.x + palette.width - 1);
    // Le panneau pousse le terrain au lieu de le recouvrir.
    expect(panel.x).toBeGreaterThanOrEqual(board.x + board.width);
    expect(palette.x + palette.width).toBeLessThanOrEqual(board.x);
    // La palette tient dans sa colonne, sans défilement horizontal.
    const overflow = await page
      .locator('aside')
      .evaluateAll((els) => els.map((el) => el.scrollWidth - el.clientWidth));
    expect(overflow).toEqual([0, 0]);
    await page.screenshot({
      path: `test-results/steps-right-${viewport.width}-${info.project.name}.png`,
    });
  }
  await expect(steps.getByText('Touche une étape pour la voir seule')).toBeVisible();
  const step = steps.getByRole('button', { name: 'Étape 1 seule' });
  await expect(step).toContainText('Voir');
  await expect(steps.locator('li div button')).toContainText('Écran');
  await step.click();
  await expect(step).toContainText('Tout');
  await expect(step).toHaveAttribute('aria-pressed', 'true');
});

test('tourner la barre d’un écran avec la poignée, puis avec les boutons', async ({
  page,
}, info) => {
  const touch = info.project.name === 'tablette';
  await drawScreen(page, touch);
  expect(await barDegrees(page)).toBe(0);

  // L'écran vient d'être créé : il est sélectionné, sa poignée est affichée.
  const start = await center(page, knob);
  const tip = await courtPoint(page, 0.5, 0.45);
  const reach = Math.hypot(start.x - tip.x, start.y - tip.y);
  // On amène la poignée à 45°, du côté d'où elle part.
  const side = Math.sign(start.x - tip.x);
  const target = {
    x: tip.x + side * reach * Math.cos(Math.PI / 4),
    y: tip.y + side * reach * Math.sin(Math.PI / 4),
  };
  if (touch) await touchDrag(page, start, target);
  else await mouseDrag(page, start, target);
  await expect.poll(() => barDegrees(page)).toBe(45);
  await openPanel(page, 'players');
  await expect(page.getByText('Angle : 45°.')).toBeVisible();
  // La poignée n'a ni déplacé le joueur ni perdu la sélection.
  await expect(page.locator(knob)).toHaveCount(1);
  await expect(page.locator('[data-action-id]')).toHaveCount(1);
  await page.screenshot({ path: `test-results/screen-turned-${info.project.name}.png` });

  // Un geste = une entrée dans l'historique.
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  expect(await barDegrees(page)).toBe(0);
  await page.getByRole('button', { name: 'Rétablir' }).click();
  expect(await barDegrees(page)).toBe(45);

  await page.getByRole('button', { name: 'Tourner la barre vers la droite de 15°' }).click();
  expect(await barDegrees(page)).toBe(60);
  await page.getByRole('button', { name: 'Tourner la barre vers la gauche de 15°' }).click();
  await page.getByRole('button', { name: 'Tourner la barre vers la gauche de 15°' }).click();
  expect(await barDegrees(page)).toBe(30);

  // Gardée après rechargement (brouillon).
  await page.waitForTimeout(1300);
  await page.reload();
  expect(await barDegrees(page)).toBe(30);
  await expect(page.locator(knob)).toHaveCount(0);

  await openPanel(page, 'steps');
  await page.getByRole('radio', { name: 'Sélection', exact: true }).click();
  await page.locator('section[aria-label="Étapes"] li div button').click();
  await openPanel(page, 'players');
  await page.getByRole('button', { name: 'Perpendiculaire' }).click();
  expect(await barDegrees(page)).toBe(0);

  // Pas de poignée pendant la lecture.
  await page.getByRole('button', { name: 'Lecture', exact: true }).click();
  await expect(page.locator(knob)).toHaveCount(0);
});
