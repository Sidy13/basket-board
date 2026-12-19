import { expect, test, type Page } from '@playwright/test';
import { center, courtPoint, drawPath, mouseDrag, touchDrag, openPanel } from './helpers';

type Team = 'Attaque' | 'Défense';
const chip = (team: Team, pos: string) =>
  `section[aria-label="Joueurs"] div:has(> h2:has-text("${team}")) button:text-is("${pos}")`;
const LABEL: Record<string, string> = { G: 'Meneur', SG: 'Arrière', C: 'Pivot' };
const token = (team: Team, pos: string) => `[data-player-id][aria-label="${team} ${LABEL[pos]}"]`;
const badges = '[data-step-badge] text';

async function place(page: Page, team: Team, pos: string, x: number, y: number) {
  await mouseDrag(page, await center(page, chip(team, pos)), await courtPoint(page, x, y));
}

async function tap(page: Page, selector: string, touch: boolean) {
  const c = await center(page, selector);
  if (touch) await page.touchscreen.tap(c.x, c.y);
  else await page.mouse.click(c.x, c.y);
}

/** G (porteur), SG et C en attaque, un meneur adverse près de SG. */
async function setup(page: Page, touch: boolean) {
  await page.goto('/');
  await place(page, 'Attaque', 'G', 0.5, 0.85);
  await place(page, 'Attaque', 'SG', 0.12, 0.55);
  await place(page, 'Attaque', 'C', 0.5, 0.4);
  await place(page, 'Défense', 'G', 0.2, 0.45);
  await expect(page.locator('[data-player-id]')).toHaveCount(4);
  await tap(page, token('Attaque', 'G'), touch);
  await page.getByRole('button', { name: 'Donner la balle' }).click();
  await expect(page.getByRole('button', { name: 'Porteur de balle au départ' })).toBeVisible();
  await expect(page.locator(`${token('Attaque', 'G')} [data-ball="initial"]`)).toHaveCount(1);
}

const tool = (page: Page, name: string) => page.getByRole('radio', { name, exact: true }).click();

test('critère M3 : passe, écran puis dribble, lisibles et cohérents', async ({ page }, info) => {
  const touch = info.project.name === 'tablette';
  await setup(page, touch);

  // Étape 1 : passe de G à SG, en glissant du porteur vers le receveur.
  await tool(page, 'Passe');
  const drag = touch ? touchDrag : mouseDrag;
  await drag(
    page,
    await center(page, token('Attaque', 'G')),
    await center(page, token('Attaque', 'SG')),
  );
  await expect(page.locator('[data-action-type="pass"]')).toHaveCount(1);
  await expect(page.locator(`${token('Attaque', 'SG')} [data-ball="final"]`)).toHaveCount(1);

  // Étape 2 : écran de C sur le défenseur de SG (cible détectée automatiquement).
  await tool(page, 'Écran');
  await drawPath(
    page,
    [
      await center(page, token('Attaque', 'C')),
      await courtPoint(page, 0.35, 0.42),
      await courtPoint(page, 0.24, 0.43),
    ],
    touch,
  );
  await expect(page.locator('[data-action-type="screen"] [data-screen-bar]')).toHaveCount(1);
  const target = page.getByRole('group', { name: "Cible de l'écran" });
  await expect(target.getByRole('button', { pressed: true })).toHaveText('G');
  await expect(target.getByRole('button', { pressed: true })).toHaveAttribute('title', /Défense/);

  // Étape 3 : SG (porteur) se déplace vers le haut de la raquette : c'est un dribble.
  await tool(page, 'Déplacement');
  await drawPath(
    page,
    [
      await center(page, token('Attaque', 'SG')),
      await courtPoint(page, 0.25, 0.35),
      await courtPoint(page, 0.42, 0.25),
    ],
    touch,
  );
  await expect(page.locator('[data-action-type="dribble"]')).toHaveCount(1);

  // Étape 4 : le meneur n'a plus la balle, son déplacement est un trait plein.
  await drawPath(
    page,
    [await center(page, token('Attaque', 'G')), await courtPoint(page, 0.7, 0.7)],
    touch,
  );
  await expect(page.locator('[data-action-type="move"]')).toHaveCount(1);
  await expect(page.locator('[data-action-type="dribble"]')).toHaveCount(1);

  expect((await page.locator(badges).allTextContents()).sort()).toEqual(['1', '2', '3', '4']);
  await expect(page.locator('[data-step-badge][data-invalid]')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'À corriger' })).toHaveCount(0);
  // La balle finit chez SG, à l'arrivée de son dribble.
  await expect(page.locator('[data-ghost-id] [data-ball="final"]')).toHaveCount(1);
  await openPanel(page, 'steps');
  await expect(
    page.locator('section[aria-label="Étapes"] li').nth(1).locator('div button'),
  ).toHaveText('⠿⊥CÉcran›');

  await page.getByRole('radio', { name: 'Sélection' }).click();
  await page.keyboard.press('Escape');
  await page.screenshot({ path: `test-results/m3-${info.project.name}.png` });
});

test('passe en deux touches, receveur adverse refusé', async ({ page }, info) => {
  const touch = info.project.name === 'tablette';
  await setup(page, touch);
  await tool(page, 'Passe');

  // Seul le porteur peut passer.
  await tap(page, token('Attaque', 'SG'), touch);
  await expect(page.getByText('Seul le porteur de balle')).toBeVisible();

  await tap(page, token('Attaque', 'G'), touch);
  await expect(page.getByText('Touche le receveur de la passe.')).toBeVisible();
  await expect(page.locator('[data-pass-from]')).toHaveCount(1);
  await tap(page, token('Défense', 'G'), touch);
  await expect(
    page.getByText('La passe doit aller à un autre joueur de la même équipe.'),
  ).toBeVisible();
  await expect(page.locator('[data-action-type="pass"]')).toHaveCount(0);

  await tap(page, token('Attaque', 'G'), touch);
  await tap(page, token('Attaque', 'C'), touch);
  await expect(page.locator('[data-action-type="pass"]')).toHaveCount(1);
  await expect(page.locator('[data-pass-from]')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Passe' }).getByRole('heading')).toHaveText(
    'Passe · G → C',
  );
});

test('supprimer une passe : le dribble du receveur redevient un déplacement, annuler le rétablit', async ({
  page,
}, info) => {
  const touch = info.project.name === 'tablette';
  await setup(page, touch);
  await tool(page, 'Passe');
  await mouseDrag(
    page,
    await center(page, token('Attaque', 'G')),
    await center(page, token('Attaque', 'SG')),
  );
  await tool(page, 'Déplacement');
  await drawPath(
    page,
    [await center(page, token('Attaque', 'SG')), await courtPoint(page, 0.4, 0.3)],
    touch,
  );
  await expect(page.locator('[data-action-type="dribble"]')).toHaveCount(1);

  await openPanel(page, 'steps');
  await page.locator('section[aria-label="Étapes"] li').first().locator('div button').click();
  await page.getByRole('button', { name: "Supprimer l'action" }).click();
  await expect(page.locator('[data-action-type="dribble"]')).toHaveCount(0);
  await expect(page.locator('[data-action-type="move"]')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'À corriger' })).toHaveCount(0);

  await page.keyboard.press('Control+z');
  await expect(page.locator('[data-action-type="dribble"]')).toHaveCount(1);
  await expect(page.locator('[data-action-type="move"]')).toHaveCount(0);
});
