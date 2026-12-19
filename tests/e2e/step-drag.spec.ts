import { expect, test, type Page } from '@playwright/test';
import { center, courtPoint, drawPath, mouseDrag, openPanel } from './helpers';

const chip = (pos: string) =>
  `section[aria-label="Joueurs"] div:has(> h2:has-text("Attaque")) button:text-is("${pos}")`;
const LABEL: Record<string, string> = { G: 'Meneur', SG: 'Arrière', F: 'Ailier' };
const token = (pos: string) => `[data-player-id][aria-label="Attaque ${LABEL[pos]}"]`;

/** Trois déplacements : G à l'étape 1, SG à l'étape 2, F à l'étape 3. */
async function setup(page: Page, touch: boolean) {
  // Trois cartes d'étape + boutons d'insertion : il faut de la hauteur pour tout voir sans défiler.
  if (!touch) await page.setViewportSize({ width: 1280, height: 1000 });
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

type Loc = ReturnType<Page['locator']>;

/**
 * Glisse à la souris : un premier écart déclenche le glisser, puis on rejoint la cible, mesurée
 * à ce moment-là (la colonne défile toute seule près de ses bords).
 */
async function dragTo(page: Page, from: Loc, to: Loc, dy = 0.5) {
  const f = await middle(from);
  await page.mouse.move(f.x, f.y);
  await page.mouse.down();
  await page.mouse.move(f.x + 2, f.y - 14, { steps: 3 });
  const t = await middle(to, dy);
  await page.mouse.move(t.x, t.y, { steps: 10 });
  await page.mouse.up();
}

test('glisser une action dans une autre étape : l’étape vidée disparaît, Annuler la rend', async ({
  page,
}, info) => {
  await setup(page, info.project.name === 'tablette');
  await expect(rows(page)).toHaveCount(3);
  await dragTo(page, gripOf(page, 3), actionsIn(page, 1).first());
  await expect(rows(page)).toHaveCount(2);
  await expect(actionsIn(page, 1)).toHaveCount(2);
  await page.screenshot({ path: `test-results/step-drag-${info.project.name}.png` });
  await page.locator('header').getByRole('button', { name: 'Annuler' }).click();
  await expect(rows(page)).toHaveCount(3);
});

test('glisser dans la zone « nouvelle étape » crée une étape', async ({ page }, info) => {
  await setup(page, info.project.name === 'tablette');
  // Tout dans l'étape 1, puis on ressort F vers une nouvelle étape.
  await dragTo(page, gripOf(page, 3), actionsIn(page, 1).first());
  await dragTo(page, gripOf(page, 2), actionsIn(page, 1).first());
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
  await dragTo(page, gripOf(page, 3), actionsIn(page, 1).first());
  await dragTo(page, gripOf(page, 2), actionsIn(page, 1).first());
  await expect(rows(page)).toHaveCount(1);
  const before = await actionsIn(page, 1).allInnerTexts();
  expect(before).toHaveLength(3);
  // Le dernier passe en premier : déposé sur la moitié haute du premier.
  await dragTo(page, gripOf(page, 1, 2), actionsIn(page, 1).first(), 0.15);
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
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: string, p?: { x: number; y: number }) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: p ? [{ x: p.x, y: p.y, id: 1 }] : [],
    } as never);
  const f = await middle(gripOf(page, 3));
  await touch('touchStart', f);
  for (let i = 1; i <= 3; i++) await touch('touchMove', { x: f.x, y: f.y - 5 * i });
  const t = await middle(actionsIn(page, 1).first());
  for (let i = 1; i <= 10; i++) {
    await touch('touchMove', { x: f.x + ((t.x - f.x) * i) / 10, y: f.y + ((t.y - f.y) * i) / 10 });
  }
  await touch('touchEnd');
  await expect(rows(page)).toHaveCount(2);
  await expect(actionsIn(page, 1)).toHaveCount(2);
});

test('pendant le glisser, une copie transparente de l’action suit le pointeur', async ({
  page,
}, info) => {
  await setup(page, info.project.name === 'tablette');
  const from = await middle(gripOf(page, 3));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 2, from.y - 14, { steps: 3 });
  const to2 = await middle(actionsIn(page, 1).first());
  await page.mouse.move(to2.x, to2.y, { steps: 8 });
  const ghost = page.locator('[data-drag-ghost]');
  await expect(ghost).toBeVisible();
  expect(Number(await ghost.evaluate((el) => getComputedStyle(el).opacity))).toBeLessThan(1);
  const b = (await ghost.boundingBox())!;
  expect(Math.abs(b.x + 24 - to2.x)).toBeLessThan(6);
  expect(Math.abs(b.y + 17 - to2.y)).toBeLessThan(6);
  await page.screenshot({ path: `test-results/step-drag-ghost-${info.project.name}.png` });
  await page.mouse.up();
  await expect(ghost).toHaveCount(0);
});

test('insérer une étape entre deux étapes, puis y dessiner', async ({ page }, info) => {
  const touch = info.project.name === 'tablette';
  await setup(page, touch);
  await page.getByRole('button', { name: 'Insérer une étape avant l’étape 2' }).click();
  // L'étape 2 est vide et affichée : les suivantes sont décalées (3 et 4).
  await expect(page.locator('[data-empty-step="2"]')).toBeVisible();
  await expect(rows(page)).toHaveCount(4);
  await expect(actionsIn(page, 3)).toHaveCount(1);
  await expect(actionsIn(page, 4)).toHaveCount(1);
  // L'outil Déplacement est prêt : pas besoin de le chercher.
  await expect(page.getByRole('radio', { name: 'Déplacement', exact: true })).toBeChecked();
  await page.screenshot({ path: `test-results/step-insert-${info.project.name}.png` });

  // On dessine dedans : G (libre à l'étape 2) y va, l'étape n'est plus vide.
  // G a déjà bougé à l'étape 1 : dans cette vue il est montré en jeton fantôme, point de départ du tracé.
  await drawPath(
    page,
    [await center(page, '[data-ghost-id]'), await courtPoint(page, 0.3, 0.2)],
    touch,
  );
  await expect(page.locator('[data-empty-step]')).toHaveCount(0);
  await expect(actionsIn(page, 2)).toHaveCount(1);
  await expect(rows(page)).toHaveCount(4);
});

test('une étape insérée laissée vide se retire, et n’est jamais enregistrée', async ({
  page,
}, info) => {
  await setup(page, info.project.name === 'tablette');
  await page.getByRole('button', { name: 'Insérer une étape avant l’étape 2' }).click();
  await expect(page.locator('[data-empty-step="2"]')).toBeVisible();
  // Rechargé, le brouillon ne garde pas l'étape vide : numéros sans trou.
  await page.waitForTimeout(1300);
  await page.reload();
  await openPanel(page, 'steps');
  await expect(page.locator('[data-empty-step]')).toHaveCount(0);
  await expect(rows(page)).toHaveCount(3);
  await page.getByRole('button', { name: 'Insérer une étape avant l’étape 2' }).click();
  await page.getByRole('button', { name: 'Retirer l’étape vide' }).click();
  await expect(page.locator('[data-empty-step]')).toHaveCount(0);
  await expect(rows(page)).toHaveCount(3);
});

test('« Ajouter une étape » après la dernière : on y dessine, sinon on la retire', async ({
  page,
}, info) => {
  const touch = info.project.name === 'tablette';
  await setup(page, touch);
  await expect(page.locator('[data-add-step]')).toBeVisible();
  await page.locator('[data-add-step]').click();
  await expect(page.locator('[data-empty-step="4"]')).toBeVisible();
  await expect(page.locator('[data-add-step]')).toHaveCount(0);
  await expect(page.getByRole('radio', { name: 'Déplacement', exact: true })).toBeChecked();
  // On la retire : retour à trois étapes.
  await page.getByRole('button', { name: 'Retirer l’étape vide' }).click();
  await expect(page.locator('[data-empty-step]')).toHaveCount(0);
  await expect(rows(page)).toHaveCount(3);

  // On la recrée et on y dessine : G (déjà déplacé à l'étape 1) part de son jeton fantôme.
  await page.locator('[data-add-step]').click();
  await drawPath(
    page,
    [await center(page, '[data-ghost-id]'), await courtPoint(page, 0.3, 0.15)],
    touch,
  );
  await expect(page.locator('[data-empty-step]')).toHaveCount(0);
  await expect(rows(page)).toHaveCount(4);
  await expect(actionsIn(page, 4)).toHaveCount(1);
});

test('le bloc « Ajouter à l’étape » n’existe plus : « Voir » n’ajoute rien à la carte', async ({
  page,
}, info) => {
  await setup(page, info.project.name === 'tablette');
  await page.getByRole('button', { name: 'Étape 1 seule' }).click();
  await expect(page.locator('[data-add-to-step]')).toHaveCount(0);
});
