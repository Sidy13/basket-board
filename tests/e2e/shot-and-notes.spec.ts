import { expect, test, type Page } from '@playwright/test';
import { center, courtPoint, mouseDrag, openPanel } from './helpers';

type Team = 'Attaque' | 'Défense';
const chip = (team: Team, pos: string) =>
  `section[aria-label="Joueurs"] div:has(> h2:has-text("${team}")) button:text-is("${pos}")`;
const LABEL: Record<string, string> = { G: 'Meneur', SG: 'Arrière' };
const token = (pos: string) => `[data-player-id][aria-label="Attaque ${LABEL[pos]}"]`;

async function tap(page: Page, selector: string, touch: boolean) {
  const c = await center(page, selector);
  if (touch) await page.touchscreen.tap(c.x, c.y);
  else await page.mouse.click(c.x, c.y);
}

/** G (porteur) et SG en attaque. */
async function setup(page: Page, touch: boolean) {
  await page.goto('/');
  for (const [pos, x, y] of [
    ['G', 0.5, 0.8],
    ['SG', 0.15, 0.55],
  ] as const) {
    await mouseDrag(page, await center(page, chip('Attaque', pos)), await courtPoint(page, x, y));
  }
  await tap(page, token('G'), touch);
  await page.getByRole('button', { name: 'Donner la balle' }).click();
  await expect(page.locator(`${token('G')} [data-ball="initial"]`)).toHaveCount(1);
}

const tool = (page: Page, name: string) => page.getByRole('radio', { name, exact: true }).click();

test('un tir : flèche épaisse non remplie vers le panier, puis la balle y finit', async ({
  page,
}, info) => {
  const touch = info.project.name === 'tablette';
  await setup(page, touch);

  await tool(page, 'Tir');
  // Un joueur sans la balle ne tire pas.
  await tap(page, token('SG'), touch);
  await expect(page.getByRole('alert')).toContainText('porteur de balle');
  await expect(page.locator('[data-action-type="shot"]')).toHaveCount(0);

  // Le porteur tire d'un simple toucher.
  await tap(page, token('G'), touch);
  const shot = page.locator('[data-action-type="shot"]');
  await expect(shot).toHaveCount(1);
  const line = shot.locator('path').first();
  // Flèche creuse (aucun remplissage) et épaisse, contrairement à celle d'un déplacement.
  expect(await line.evaluate((el) => getComputedStyle(el).fill)).toBe('none');
  const box = await line.evaluate((el) => {
    const b = (el as SVGPathElement).getBBox();
    return { width: b.width, height: b.height };
  });
  expect(box.width).toBeGreaterThan(0.8);
  expect(box.height).toBeGreaterThan(3);
  await expect(shot.locator('polygon')).toHaveCount(0);
  await page.screenshot({ path: `test-results/shot-${info.project.name}.png` });

  // L'étape liste le tir, et la balle d'origine n'est plus estompée chez un porteur final.
  await openPanel(page, 'steps');
  await expect(page.getByRole('button', { name: /Tir/ })).toBeVisible();

  // Lecture : à la fin, le ballon est au panier (en haut du demi-terrain).
  await page.getByRole('button', { name: 'Lecture', exact: true }).click();
  await page.getByRole('button', { name: 'Rejouer' }).waitFor({ timeout: 15000 });
  const ball = await page.locator('[data-playback-ball]').boundingBox();
  const basket = await courtPoint(page, 0.5, 1.575 / 14);
  // Centrée sur l'arceau : plus de décalage « à la main » une fois au panier.
  expect(Math.abs(ball!.x + ball!.width / 2 - basket.x)).toBeLessThan(3);
  expect(Math.abs(ball!.y + ball!.height / 2 - basket.y)).toBeLessThan(3);
});

test('une seule passe ou un seul tir par étape', async ({ page }, info) => {
  const touch = info.project.name === 'tablette';
  await setup(page, touch);
  await tool(page, 'Tir');
  await tap(page, token('G'), touch);
  await expect(page.locator('[data-action-type="shot"]')).toHaveCount(1);
  // Après le tir, plus personne n'a la balle : une passe est refusée.
  await tool(page, 'Passe');
  await tap(page, token('G'), touch);
  await expect(page.getByRole('alert')).toContainText('Personne');
  await expect(page.locator('[data-action-type="pass"]')).toHaveCount(0);
});

test('notes par étape : écrire, modifier, annuler, retrouver après rechargement', async ({
  page,
}, info) => {
  const touch = info.project.name === 'tablette';
  await setup(page, touch);
  await tool(page, 'Tir');
  await tap(page, token('G'), touch);
  await openPanel(page, 'steps');

  await page.getByRole('button', { name: 'Ajouter une note' }).click();
  const field = page.getByRole('textbox', { name: 'Note de l’étape 1' });
  await field.fill('Le 2 attend le tir pour prendre le rebond.');
  // Échap annule la saisie.
  await field.press('Escape');
  await expect(page.getByRole('button', { name: 'Ajouter une note' })).toBeVisible();

  await page.getByRole('button', { name: 'Ajouter une note' }).click();
  await page
    .getByRole('textbox', { name: 'Note de l’étape 1' })
    .fill('Le 2 attend le tir pour prendre le rebond.');
  await page.getByRole('textbox', { name: 'Note de l’étape 1' }).press('Control+Enter');
  const saved = page.locator('[data-step-note="1"]');
  await expect(saved).toHaveText('Le 2 attend le tir pour prendre le rebond.');
  await expect(page.locator('[data-dirty]')).toBeVisible();

  // Modifier, puis vider efface la note.
  await saved.click();
  await page.getByRole('textbox', { name: 'Note de l’étape 1' }).fill('');
  await page.getByRole('textbox', { name: 'Note de l’étape 1' }).press('Control+Enter');
  await expect(page.locator('[data-step-note]')).toHaveCount(0);
  await page.locator('header').getByRole('button', { name: 'Annuler' }).click();
  await expect(saved).toHaveText('Le 2 attend le tir pour prendre le rebond.');

  // La note survit au rechargement (brouillon) et passe dans l'export JSON.
  await page.waitForTimeout(1300);
  await page.reload();
  await openPanel(page, 'steps');
  await expect(page.locator('[data-step-note="1"]')).toHaveText(
    'Le 2 attend le tir pour prendre le rebond.',
  );
  const draft = await page.evaluate(() => localStorage.getItem('basket-board:draft'));
  expect(draft).toContain(
    '"stepNotes":[{"step":1,"text":"Le 2 attend le tir pour prendre le rebond."}]',
  );
});

test('la note d’une étape est sur la page PDF de cette étape', async ({ page }, info) => {
  const touch = info.project.name === 'tablette';
  await setup(page, touch);
  await tool(page, 'Tir');
  await tap(page, token('G'), touch);
  await openPanel(page, 'steps');
  await page.getByRole('button', { name: 'Ajouter une note' }).click();
  await page.getByRole('textbox', { name: 'Note de l’étape 1' }).fill('Tir en rythme.');
  await page.getByRole('textbox', { name: 'Note de l’étape 1' }).press('Control+Enter');

  await page.evaluate(() => {
    window.print = () => undefined;
  });
  await page.locator('header').getByRole('button', { name: 'Bibliothèque', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Bibliothèque' })
    .getByRole('button', { name: 'Exporter PDF' })
    .click();
  const sheet = page.locator('[data-print-step="1"]');
  await expect(sheet).toContainText('Note de l’étape');
  await expect(sheet.locator('.print-notes')).toHaveText('Tir en rythme.');
  await expect(sheet).toContainText('G : tir');
});

test('la note de l’étape s’affiche pendant la lecture, étape par étape', async ({ page }, info) => {
  const touch = info.project.name === 'tablette';
  await setup(page, touch);
  await tool(page, 'Passe');
  await page.mouse.move(0, 0);
  const drag = async () => {
    const a = await center(page, token('G'));
    const b = await center(page, token('SG'));
    await mouseDrag(page, a, b);
  };
  await drag();
  await tool(page, 'Tir');
  await tap(page, token('SG'), touch);
  await openPanel(page, 'steps');
  for (const [step, text] of [
    [1, 'Passe à l’aile.'],
    [2, 'Tir en rythme.'],
  ] as const) {
    await page.getByRole('button', { name: 'Ajouter une note' }).first().click();
    const field = page.getByRole('textbox', { name: `Note de l’étape ${step}` });
    await field.fill(text);
    await field.press('Control+Enter');
  }
  await page.getByRole('button', { name: 'Lecture', exact: true }).click();
  const note = page.locator('[data-playback-note]');
  await expect(note).toContainText('Passe à l’aile.');
  await expect(note).toContainText('Tir en rythme.', { timeout: 10000 });
  // Hors lecture, le bandeau disparaît.
  await page.getByRole('button', { name: 'Quitter la lecture' }).click();
  await expect(note).toHaveCount(0);
});
