import { expect, test, type Page } from '@playwright/test';
import { center, courtPoint, drawPath, mouseDrag, openPanel } from './helpers';

const chip = (pos: string) => `section[aria-label="Joueurs"] button:text-is("${pos}")`;
const token = (label: string) => `[data-player-id][aria-label="Attaque ${label}"]`;
const curves = (page: Page) => page.locator('[data-action-id]');
const badges = (page: Page) => page.locator('[data-step-badge] text');
const view = (page: Page, name: string) =>
  page.getByRole('radiogroup', { name: 'Afficher' }).getByRole('radio', { name, exact: true });
const tool = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });

/** Étape 1 : le meneur (porteur) avance. Étape 2 : le pivot se déplace. */
async function setUp(page: Page, touch: boolean) {
  await page.goto('/');
  await mouseDrag(page, await center(page, chip('G')), await courtPoint(page, 0.5, 0.85));
  await mouseDrag(page, await center(page, chip('C')), await courtPoint(page, 0.2, 0.5));
  const g = await center(page, token('Meneur'));
  if (touch) await page.touchscreen.tap(g.x, g.y);
  else await page.mouse.click(g.x, g.y);
  await page.getByRole('button', { name: 'Donner la balle' }).click();
  await tool(page, 'Déplacement').click();
  await drawPath(page, [g, await courtPoint(page, 0.75, 0.65)], touch);
  await drawPath(
    page,
    [await center(page, token('Pivot')), await courtPoint(page, 0.35, 0.25)],
    touch,
  );
  await expect(curves(page)).toHaveCount(2);
}

test('afficher une seule étape, aucune courbe, puis toutes', async ({ page }, info) => {
  await setUp(page, info.project.name === 'tablette');
  const gStart = await center(page, token('Meneur'));

  await view(page, 'Étape 2 seule').click();
  await expect(curves(page)).toHaveCount(1);
  await expect(badges(page)).toHaveText(['2']);
  // Le meneur a déjà bougé à l'étape 1 : il n'apparaît qu'à sa position du début de l'étape 2.
  await expect(page.locator(token('Meneur'))).toHaveCount(0);
  await expect(page.locator('[data-ghost-id]')).toHaveCount(1);
  await expect(page.locator(token('Pivot'))).toHaveCount(1);
  // Il est plein, avec exactement le même rendu qu'un joueur au départ (pas de pointillés).
  const look = (selector: string) =>
    page
      .locator(`${selector} circle`)
      .nth(1)
      .evaluate((el) => {
        const s = getComputedStyle(el);
        return [s.fill, s.stroke, s.strokeWidth, s.strokeDasharray, s.opacity];
      });
  expect(await look('[data-ghost-id]')).toEqual(await look(token('Pivot')));
  await expect(page.getByRole('button', { name: 'Même étape' })).toBeDisabled();
  await page.screenshot({ path: `test-results/step-view-${info.project.name}.png` });

  await view(page, 'Aucune courbe').click();
  await expect(curves(page)).toHaveCount(0);
  await expect(badges(page)).toHaveCount(0);
  await expect(page.locator('[data-ghost-id]')).toHaveCount(0);
  // Les joueurs sont à leur placement de départ.
  expect(await center(page, token('Meneur'))).toEqual(gStart);
  await expect(tool(page, 'Sélection')).toHaveAttribute('aria-checked', 'true');

  // Reprendre un outil de dessin réaffiche les courbes.
  await tool(page, 'Écran').click();
  await expect(view(page, 'Toutes')).toHaveAttribute('aria-checked', 'true');
  await expect(curves(page)).toHaveCount(2);

  // La lecture ignore la vue choisie : elle montre l'étape qu'elle joue, ici la première.
  await view(page, 'Étape 2 seule').click();
  await page.getByRole('button', { name: 'Lecture', exact: true }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Retour au début' }).click();
  await expect(badges(page)).toHaveText(['1']);
  await expect(page.locator('[data-player-id]')).toHaveCount(2);
  await page.getByRole('button', { name: 'Quitter la lecture' }).click();
  await expect(curves(page)).toHaveCount(1);
});

test('dessiner dans l’étape affichée, ou préparer la suivante avec « + »', async ({
  page,
}, info) => {
  const touch = info.project.name === 'tablette';
  await setUp(page, touch);

  // « + » : étape 3 vide, chaque joueur là où il se trouve après les étapes 1 et 2.
  await view(page, 'Nouvelle étape (3)').click();
  await expect(curves(page)).toHaveCount(0);
  await expect(page.locator('[data-ghost-id]')).toHaveCount(2);
  await tool(page, 'Déplacement').click();
  const ghosts = page.locator('[data-ghost-id]');
  const boxOf = async (i: number) => {
    const b = (await ghosts.nth(i).boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  await drawPath(page, [await boxOf(0), await courtPoint(page, 0.9, 0.3)], touch);
  await expect(badges(page)).toHaveText(['3']);
  await expect(view(page, 'Étape 3 seule')).toHaveAttribute('aria-checked', 'true');

  // Revenir sur l'étape 1 : le pivot n'y a rien, son tracé rejoint l'étape 1.
  await view(page, 'Étape 1 seule').click();
  await expect(badges(page)).toHaveText(['1']);
  await drawPath(
    page,
    [await center(page, token('Pivot')), await courtPoint(page, 0.1, 0.3)],
    touch,
  );
  await expect(badges(page)).toHaveText(['1', '1']);

  // Le meneur a déjà une courbe à l'étape 1 : refusé avec un message, rien n'est décalé.
  await drawPath(
    page,
    [await center(page, token('Meneur')), await courtPoint(page, 0.3, 0.8)],
    touch,
  );
  await expect(page.getByText("a déjà une courbe à l'étape 1")).toBeVisible();
  await view(page, 'Toutes').click();
  await expect(curves(page)).toHaveCount(4);
});

test('la liste des étapes isole aussi une étape ; changer le numéro suit l’action', async ({
  page,
}, info) => {
  await setUp(page, info.project.name === 'tablette');
  await openPanel(page, 'steps');
  const panel = page.locator('section[aria-label="Étapes"]');
  const one = panel.getByRole('button', { name: 'Étape 1 seule' });
  await one.click();
  await expect(one).toHaveAttribute('aria-pressed', 'true');
  await expect(curves(page)).toHaveCount(1);
  await one.click();
  await expect(curves(page)).toHaveCount(2);

  await one.click();
  await tool(page, 'Sélection').click();
  await page.locator('[data-step-badge]').first().click();
  await page.locator('section[aria-label="Dribble"]').getByRole('button', { name: '2' }).click();
  // Les deux actions partagent maintenant la seule étape restante, qui reste affichée.
  await expect(curves(page)).toHaveCount(2);
  await expect(badges(page)).toHaveText(['1', '1']);
});

test('sélectionner plusieurs actions d’une étape : les déplacer ou les supprimer ensemble', async ({
  page,
}, info) => {
  await setUp(page, info.project.name === 'tablette');
  // Le pivot rejoint l'étape 1 : elle contient deux actions.
  await tool(page, 'Sélection').click();
  await openPanel(page, 'steps');
  const panel = page.locator('section[aria-label="Étapes"]');
  const inList = (row: number) => panel.locator('li').nth(row).locator('div button');
  await inList(1).click();
  await page
    .locator('section[aria-label="Déplacement"]')
    .getByRole('button', { name: '1' })
    .click();
  await expect(badges(page)).toHaveText(['1', '1']);
  // Une troisième action, à l'étape 2.
  await tool(page, 'Écran').click();
  const ghost = (await page.locator('[data-ghost-id]').first().boundingBox())!;
  await drawPath(
    page,
    [
      { x: ghost.x + ghost.width / 2, y: ghost.y + ghost.height / 2 },
      await courtPoint(page, 0.9, 0.35),
    ],
    info.project.name === 'tablette',
  );
  await expect(badges(page)).toHaveText(['1', '1', '2']);
  await tool(page, 'Sélection').click();

  // Au doigt : « Sélection multiple », puis toucher une autre pastille de la même étape.
  const badge = (i: number) => page.locator('[data-step-badge]').nth(i);
  await badge(0).dispatchEvent('pointerdown');
  await page.getByRole('button', { name: 'Sélection multiple' }).click();
  await badge(1).dispatchEvent('pointerdown');
  const many = page.locator('section[aria-label="Actions sélectionnées"]');
  await expect(many.getByRole('heading')).toHaveText('2 actions · étape 1');
  await expect(inList(0).and(page.locator('[aria-pressed="true"]'))).toHaveCount(2);
  await page.screenshot({ path: `test-results/multi-${info.project.name}.png` });

  // Toucher de nouveau retire ; « Toute l'étape » reprend tout.
  await badge(1).dispatchEvent('pointerdown');
  await expect(many).toHaveCount(0);
  await page.getByRole('button', { name: 'Toute l’étape (2)' }).click();
  await expect(many.getByRole('heading')).toHaveText('2 actions · étape 1');

  // Les deux partent ensemble à la fin : elles gardent le même numéro.
  await many.getByRole('button', { name: '3', exact: true }).click();
  await expect(badges(page)).toHaveText(['2', '2', '1']);
  await expect(many.getByRole('heading')).toHaveText('2 actions · étape 2');

  // Une action d'une autre étape recommence la sélection.
  await badge(2).dispatchEvent('pointerdown');
  await expect(many).toHaveCount(0);
  await expect(page.getByText('nouvelle sélection à l’étape 1')).toBeVisible();

  // Suppression groupée (Maj + clic depuis la liste), annulable en une fois.
  await inList(1).first().click();
  await inList(1)
    .nth(1)
    .click({ modifiers: ['Shift'] });
  await many.getByRole('button', { name: 'Supprimer les 2 actions' }).click();
  await expect(curves(page)).toHaveCount(1);
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(curves(page)).toHaveCount(3);
});
