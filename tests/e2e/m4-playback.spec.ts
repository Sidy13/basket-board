import { expect, test, type Page } from '@playwright/test';
import { center, courtPoint, drawPath, mouseDrag, touchDrag, openPanel } from './helpers';

type Team = 'Attaque' | 'Défense';
const chip = (team: Team, pos: string) =>
  `section[aria-label="Joueurs"] div:has(> h2:has-text("${team}")) button:text-is("${pos}")`;
const LABEL: Record<string, string> = { G: 'Meneur', SG: 'Arrière', C: 'Pivot' };
const token = (pos: string) => `[data-player-id][aria-label="Attaque ${LABEL[pos]}"]`;

type Pt = { x: number; y: number };

async function tap(page: Page, selector: string, touch: boolean) {
  const c = await center(page, selector);
  if (touch) await page.touchscreen.tap(c.x, c.y);
  else await page.mouse.click(c.x, c.y);
}

/** Position (en mètres du SVG) lue dans l'attribut transform d'un élément. */
async function translateOf(page: Page, selector: string): Promise<Pt> {
  const value = await page.locator(selector).first().getAttribute('transform');
  const m = /translate\(([-\d.e]+)[ ,]+([-\d.e]+)\)/.exec(value ?? '');
  if (!m) throw new Error(`Pas de translate sur ${selector} : ${value}`);
  return { x: Number(m[1]), y: Number(m[2]) };
}

const near = (a: Pt, b: Pt, tol = 0.02) =>
  expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(tol);

async function playerId(page: Page, pos: string) {
  return (await page.locator(token(pos)).getAttribute('data-player-id'))!;
}

/** Ardoise de 4 étapes : dribble G ; SG et C bougent ensemble ; passe G -> SG ; dribble SG. */
async function buildFourSteps(page: Page, touch: boolean) {
  await page.goto('/');
  for (const [pos, x, y] of [
    ['G', 0.5, 0.85],
    ['SG', 0.12, 0.55],
    ['C', 0.5, 0.4],
  ] as const) {
    await mouseDrag(page, await center(page, chip('Attaque', pos)), await courtPoint(page, x, y));
  }
  await tap(page, token('G'), touch);
  await page.getByRole('button', { name: 'Donner la balle' }).click();

  const tool = (name: string) => page.getByRole('radio', { name, exact: true }).click();
  const draw = async (from: string, ...to: [number, number][]) => {
    const pts = [await center(page, from)];
    for (const [x, y] of to) pts.push(await courtPoint(page, x, y));
    await drawPath(page, pts, touch);
  };

  // Le porteur se déplace : c'est un dribble (pas d'outil dédié).
  await tool('Déplacement');
  await draw(token('G'), [0.6, 0.72], [0.7, 0.6]);
  await draw(token('SG'), [0.15, 0.38], [0.2, 0.2]);
  await page.getByRole('button', { name: 'Même étape' }).click();
  await draw(token('C'), [0.45, 0.3], [0.35, 0.25]);
  await page.getByRole('button', { name: 'Même étape' }).click();

  const ghost = async (pos: string) => `[data-ghost-id="${await playerId(page, pos)}"]`;
  await tool('Passe');
  const drag = touch ? touchDrag : mouseDrag;
  await drag(page, await center(page, await ghost('G')), await center(page, await ghost('SG')));
  await tool('Déplacement');
  await draw(await ghost('SG'), [0.3, 0.15], [0.4, 0.15]);
  await expect(page.locator('[data-action-type="dribble"]')).toHaveCount(2);

  expect((await page.locator('[data-step-badge] text').allTextContents()).sort()).toEqual([
    '1',
    '2',
    '2',
    '3',
    '4',
  ]);
  await expect(page.getByRole('heading', { name: 'À corriger' })).toHaveCount(0);
}

test('critère M4 : une ardoise de 4 étapes se rejoue fidèlement', async ({ page }, info) => {
  const touch = info.project.name === 'tablette';
  await buildFourSteps(page, touch);
  const ids = {
    G: await playerId(page, 'G'),
    SG: await playerId(page, 'SG'),
    C: await playerId(page, 'C'),
  };
  const tokenAt = (pos: 'G' | 'SG' | 'C') => translateOf(page, `[data-player-id="${ids[pos]}"]`);
  const ghostAt = (pos: 'G' | 'SG' | 'C') => translateOf(page, `[data-ghost-id="${ids[pos]}"]`);
  const starts = { G: await tokenAt('G'), SG: await tokenAt('SG'), C: await tokenAt('C') };
  const ends = { G: await ghostAt('G'), SG: await ghostAt('SG'), C: await ghostAt('C') };
  // Fin de la courbe de SG à l'étape 2 = début de son dribble de l'étape 4.
  const sgDribble = page.locator('[data-action-type="dribble"]').nth(1);
  const sgAfterStep2 = await sgDribble.evaluate((g) => {
    const d = g.querySelector('path:last-of-type')!.getAttribute('d')!;
    const [, x, y] = /M ([-\d.]+) ([-\d.]+)/.exec(d)!;
    return { x: Number(x), y: Number(y) };
  });

  await page.getByRole('button', { name: 'Lecture' }).click();
  const controls = page.getByRole('toolbar', { name: 'Lecture animée' });

  // Règle 23 : édition désactivée pendant la lecture.
  await expect(page.getByRole('radio', { name: 'Déplacement' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Annuler' })).toBeDisabled();
  // Les deux colonnes (joueurs à gauche, étapes à droite) sont inertes.
  expect(
    await page.locator('aside').evaluateAll((els) => els.map((el) => (el as HTMLElement).inert)),
  ).toEqual([true, true]);

  // Vitesse 2x puis attente de la fin : positions finales = dernières positions dessinées.
  await controls.getByRole('radio', { name: '2×' }).click();
  await expect(controls.getByRole('button', { name: 'Rejouer' })).toBeVisible({ timeout: 15000 });
  near(await tokenAt('G'), ends.G);
  near(await tokenAt('SG'), ends.SG);
  near(await tokenAt('C'), ends.C);
  // La balle a changé de porteur : elle finit sur SG.
  near(await translateOf(page, '[data-playback-ball]'), ends.SG);

  // Étape 3 (la passe) : SG et C sont arrivés ensemble au bout de l'étape 2, la balle est encore chez G.
  await controls.getByRole('button', { name: 'Retour au début' }).click();
  await controls.getByRole('button', { name: 'Étape suivante' }).click();
  await controls.getByRole('button', { name: 'Étape suivante' }).click();
  await expect(controls.getByText('Étape 3 / 4')).toBeVisible();
  near(await tokenAt('SG'), sgAfterStep2);
  near(await tokenAt('C'), ends.C);
  near(await tokenAt('G'), ends.G);
  near(await translateOf(page, '[data-playback-ball]'), ends.G);

  // Au milieu de l'étape 1, G est exactement sur la courbe de son dribble (ni au départ, ni à l'arrivée).
  await controls.getByRole('slider', { name: 'Progression' }).fill('0.4');
  const mid = await tokenAt('G');
  const onCurve = await page
    .locator('[data-action-type="dribble"]')
    .first()
    .evaluate((g, p) => {
      const hit = g.querySelector('path:last-of-type') as SVGGeometryElement;
      return hit.isPointInStroke(new DOMPoint(p.x, p.y));
    }, mid);
  expect(onCurve).toBe(true);
  expect(Math.hypot(mid.x - starts.G.x, mid.y - starts.G.y)).toBeGreaterThan(0.5);
  expect(Math.hypot(mid.x - ends.G.x, mid.y - ends.G.y)).toBeGreaterThan(0.5);
  await page.screenshot({ path: `test-results/m4-${info.project.name}.png` });

  // Quitter la lecture restaure les positions initiales et l'édition.
  await controls.getByRole('button', { name: 'Quitter la lecture' }).click();
  near(await tokenAt('G'), starts.G, 1e-6);
  near(await tokenAt('SG'), starts.SG, 1e-6);
  await expect(page.getByRole('radio', { name: 'Déplacement' })).toBeEnabled();
  await expect(page.locator('[data-playback-ball]')).toHaveCount(0);
});

test('pause, reprise et lecture interrompue par une incohérence', async ({ page }, info) => {
  const touch = info.project.name === 'tablette';
  await buildFourSteps(page, touch);
  const controls = page.getByRole('toolbar', { name: 'Lecture animée' });

  await page.getByRole('button', { name: 'Lecture' }).click();
  await controls.getByRole('button', { name: 'Pause' }).click();
  const paused = await controls.getByRole('slider', { name: 'Progression' }).inputValue();
  await page.waitForTimeout(300);
  expect(await controls.getByRole('slider', { name: 'Progression' }).inputValue()).toBe(paused);
  await controls.getByRole('button', { name: 'Reprendre' }).click();
  await expect(controls.getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(controls.getByRole('button', { name: 'Lecture' })).toBeVisible();

  // Étape 5 : SG passe à C. Puis on supprime la passe de l'étape 3 : SG n'a plus jamais la balle,
  // sa passe (devenue étape 4) est incohérente et la lecture s'arrête juste avant.
  await page.getByRole('radio', { name: 'Passe', exact: true }).click();
  const ghostOf = async (pos: string) => `[data-ghost-id="${await playerId(page, pos)}"]`;
  const drag = touch ? touchDrag : mouseDrag;
  await drag(page, await center(page, await ghostOf('SG')), await center(page, await ghostOf('C')));
  await expect(page.locator('[data-action-type="pass"]')).toHaveCount(2);
  await openPanel(page, 'steps');
  await page.locator('section[aria-label="Étapes"] li').nth(2).locator('div button').click();
  await page.getByRole('button', { name: "Supprimer l'action" }).click();
  await expect(page.getByRole('heading', { name: 'À corriger' })).toBeVisible();
  await page.getByRole('button', { name: 'Lecture' }).click();
  await controls.getByRole('radio', { name: '2×' }).click();
  await expect(page.getByText("Lecture interrompue avant l'étape 4")).toBeVisible({
    timeout: 15000,
  });
  await expect(controls.getByRole('button', { name: 'Lecture' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Déplacement' })).toBeEnabled();
});

test('pendant la lecture, seules les courbes de l’étape en cours sont affichées', async ({
  page,
}, info) => {
  await buildFourSteps(page, info.project.name === 'tablette');
  const curves = page.locator('[data-action-id]');
  const badges = page.locator('[data-step-badge] text');
  const controls = page.getByRole('toolbar', { name: 'Lecture animée' });
  await expect(curves).toHaveCount(5);

  await page.getByRole('button', { name: 'Lecture', exact: true }).click();
  await controls.getByRole('button', { name: 'Pause' }).click();
  await controls.getByRole('button', { name: 'Retour au début' }).click();
  await expect(badges).toHaveText(['1']);
  for (const expected of [['2', '2'], ['3'], ['4']]) {
    await controls.getByRole('button', { name: 'Étape suivante' }).click();
    await expect(badges).toHaveText(expected);
    await expect(curves).toHaveCount(expected.length);
  }
  await controls.getByRole('button', { name: 'Étape précédente' }).click();
  await expect(badges).toHaveText(['3']);

  // « Courbes » masque tout ; quitter la lecture réaffiche le système complet.
  await controls.getByRole('button', { name: 'Courbes' }).click();
  await expect(curves).toHaveCount(0);
  await controls.getByRole('button', { name: 'Quitter la lecture' }).click();
  await expect(curves).toHaveCount(5);
});

test('mouvement réduit : lecture manuelle, étape par étape', async ({ page }, info) => {
  const touch = info.project.name === 'tablette';
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await buildFourSteps(page, touch);
  const controls = page.getByRole('toolbar', { name: 'Lecture animée' });
  const gId = await playerId(page, 'G');
  const gEnd = await translateOf(page, `[data-ghost-id="${gId}"]`);
  const gStart = await translateOf(page, `[data-player-id="${gId}"]`);

  await page.getByRole('button', { name: 'Lecture' }).click();
  // Pas d'animation automatique : on reste au début.
  await page.waitForTimeout(300);
  near(await translateOf(page, `[data-player-id="${gId}"]`), gStart, 1e-6);

  const advance = controls.getByRole('button', { name: 'Avancer d’une étape' });
  await advance.click();
  await expect(controls.getByText('Étape 1 / 4')).toBeVisible();
  near(await translateOf(page, `[data-player-id="${gId}"]`), gEnd);
  for (let i = 0; i < 3; i++) await advance.click();
  await expect(controls.getByRole('button', { name: 'Rejouer' })).toBeVisible();
});
