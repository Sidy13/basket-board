/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { center, courtPoint, drawPath, mouseDrag } from './helpers';

const chip = (team: string, pos: string) =>
  `section[aria-label="Joueurs"] div:has(> h2:has-text("${team}")) button:text-is("${pos}")`;
const LABEL: Record<string, string> = { G: 'Meneur', SG: 'Arrière', F: 'Ailier', C: 'Pivot' };
const token = (pos: string) => `[data-player-id][aria-label="Attaque ${LABEL[pos]}"]`;

const toolbar = (page: Page) => page.locator('header');
const libraryDialog = (page: Page) => page.getByRole('dialog', { name: 'Bibliothèque' });

/** Contenu visible de l'ardoise : jetons, courbes et pastilles. */
async function snapshot(page: Page) {
  return page.evaluate(() => ({
    tokens: [...document.querySelectorAll('[data-player-id]')]
      .map((el) => `${el.getAttribute('aria-label')}@${el.getAttribute('transform')}`)
      .sort(),
    actions: [...document.querySelectorAll('[data-action-id]')]
      .map(
        (el) =>
          `${el.getAttribute('data-action-type')}:${el.querySelector('path:last-of-type')?.getAttribute('d')}`,
      )
      .sort(),
    badges: [...document.querySelectorAll('[data-step-badge] text')]
      .map((e) => e.textContent)
      .sort(),
  }));
}

/** Pose des attaquants, donne la balle au premier, trace un déplacement par joueur. */
async function drawSystem(page: Page, spots: [string, number, number][], touch: boolean) {
  for (const [pos, x, y] of spots) {
    await mouseDrag(page, await center(page, chip('Attaque', pos)), await courtPoint(page, x, y));
  }
  const first = spots[0]![0];
  const c = await center(page, token(first));
  if (touch) await page.touchscreen.tap(c.x, c.y);
  else await page.mouse.click(c.x, c.y);
  await page.getByRole('button', { name: 'Donner la balle' }).click();
  await page.getByRole('radio', { name: 'Déplacement', exact: true }).click();
  for (const [pos, x, y] of spots) {
    await drawPath(
      page,
      [await center(page, token(pos)), await courtPoint(page, x + 0.1, y - 0.2)],
      touch,
    );
  }
  await page.getByRole('radio', { name: 'Sélection', exact: true }).click();
}

async function saveWithTitle(page: Page, title: string) {
  await toolbar(page).getByRole('button', { name: 'Enregistrer', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Enregistrer le système' });
  await dialog.getByRole('textbox').fill(title);
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText(`« ${title} » enregistré`)).toBeVisible();
  await expect(toolbar(page).locator('[data-system-title]')).toHaveText(title);
  await expect(toolbar(page).locator('[data-dirty]')).toHaveCount(0);
}

async function openLibrary(page: Page) {
  await toolbar(page).getByRole('button', { name: 'Bibliothèque' }).click();
  await expect(libraryDialog(page)).toBeVisible();
}

const item = (page: Page, title: string) =>
  libraryDialog(page)
    .getByRole('listitem')
    .filter({ has: page.getByText(title, { exact: true }) });

test('critère M5 : trois systèmes survivent à un rechargement, se rouvrent et se rejouent à l’identique', async ({
  page,
}, info) => {
  const touch = info.project.name === 'tablette';
  await page.goto('/');
  const systems: [string, [string, number, number][]][] = [
    [
      'Horns',
      [
        ['G', 0.5, 0.85],
        ['C', 0.3, 0.45],
      ],
    ],
    [
      'Flex',
      [
        ['SG', 0.15, 0.6],
        ['F', 0.85, 0.6],
      ],
    ],
    ['Élan', [['G', 0.4, 0.8]]],
  ];
  const saved: Record<string, Awaited<ReturnType<typeof snapshot>>> = {};
  for (const [i, [title, spots]] of systems.entries()) {
    if (i > 0) {
      await openLibrary(page);
      await libraryDialog(page).getByRole('button', { name: 'Nouvelle ardoise' }).click();
      await expect(page.locator('[data-player-id]')).toHaveCount(0);
    }
    await drawSystem(page, spots, touch);
    await expect(toolbar(page).locator('[data-dirty]')).toHaveCount(1);
    await saveWithTitle(page, title);
    saved[title] = await snapshot(page);
  }

  await page.reload();
  // Le brouillon est restauré : dernier système ouvert, sans modification en attente.
  await expect(toolbar(page).locator('[data-system-title]')).toHaveText('Élan');
  await expect(toolbar(page).locator('[data-dirty]')).toHaveCount(0);
  expect(await snapshot(page)).toEqual(saved['Élan']);

  await openLibrary(page);
  await expect(libraryDialog(page).getByRole('listitem')).toHaveCount(3);
  await page.screenshot({ path: `test-results/m5-library-${info.project.name}.png` });
  // Tri par date de modification décroissante.
  await expect(libraryDialog(page).locator('[data-system-id] strong')).toHaveText([
    'Élan',
    'Flex',
    'Horns',
  ]);
  // Recherche insensible à la casse et aux accents.
  await libraryDialog(page).getByRole('searchbox').fill('ELAN');
  await expect(libraryDialog(page).getByRole('listitem')).toHaveCount(1);
  await libraryDialog(page).getByRole('searchbox').fill('');

  for (const [title] of systems) {
    if (!(await libraryDialog(page).isVisible())) await openLibrary(page);
    await item(page, title).getByRole('button', { name: 'Ouvrir' }).click();
    await expect(libraryDialog(page)).toHaveCount(0);
    await expect(toolbar(page).locator('[data-system-title]')).toHaveText(title);
    expect(await snapshot(page)).toEqual(saved[title]);
  }

  // "Revoir" : lecture seule et lecture animée, jusqu'au bout.
  await openLibrary(page);
  await item(page, 'Horns')
    .getByRole('button', { name: /Revoir/ })
    .click();
  const controls = page.getByRole('toolbar', { name: 'Lecture animée' });
  await expect(controls.getByRole('button', { name: 'Quitter la lecture' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Déplacement' })).toBeDisabled();
  await controls.getByRole('radio', { name: '2×' }).click();
  await expect(controls.getByRole('button', { name: 'Rejouer' })).toBeVisible({ timeout: 15000 });
  await controls.getByRole('button', { name: 'Quitter la lecture' }).click();
  // Revoir n'a rien modifié (règle 30).
  await expect(toolbar(page).locator('[data-dirty]')).toHaveCount(0);
  expect(await snapshot(page)).toEqual(saved['Horns']);
});

test('modifications non enregistrées : annuler, abandonner ou enregistrer avant d’ouvrir un autre système', async ({
  page,
}, info) => {
  const touch = info.project.name === 'tablette';
  await page.goto('/');
  await drawSystem(page, [['G', 0.5, 0.85]], touch);
  await saveWithTitle(page, 'Horns');
  const horns = await snapshot(page);
  await openLibrary(page);
  await libraryDialog(page).getByRole('button', { name: 'Nouvelle ardoise' }).click();
  await drawSystem(page, [['C', 0.5, 0.4]], touch);
  await saveWithTitle(page, 'Flex');

  // On modifie Flex sans enregistrer.
  await mouseDrag(page, await center(page, token('C')), await courtPoint(page, 0.7, 0.3));
  await expect(toolbar(page).locator('[data-dirty]')).toHaveCount(1);
  const modified = await snapshot(page);

  await openLibrary(page);
  await item(page, 'Horns').getByRole('button', { name: 'Ouvrir' }).click();
  const confirm = page.getByRole('dialog', { name: 'Modifications non enregistrées' });
  await confirm.getByRole('button', { name: 'Annuler' }).click();
  expect(await snapshot(page)).toEqual(modified);

  await item(page, 'Horns').getByRole('button', { name: 'Ouvrir' }).click();
  await confirm.getByRole('button', { name: 'Abandonner' }).click();
  expect(await snapshot(page)).toEqual(horns);

  // Flex n'a pas été modifié dans la bibliothèque.
  await openLibrary(page);
  await item(page, 'Flex').getByRole('button', { name: 'Ouvrir' }).click();
  expect(await snapshot(page)).not.toEqual(modified);

  // Enregistrer depuis la confirmation met à jour la même entrée (pas de doublon).
  await mouseDrag(page, await center(page, token('C')), await courtPoint(page, 0.7, 0.3));
  await openLibrary(page);
  await item(page, 'Horns').getByRole('button', { name: 'Ouvrir' }).click();
  await confirm.getByRole('button', { name: 'Enregistrer' }).click();
  await openLibrary(page);
  await expect(libraryDialog(page).getByRole('listitem')).toHaveCount(2);
  await item(page, 'Flex').getByRole('button', { name: 'Ouvrir' }).click();
  expect(await snapshot(page)).toEqual(modified);
});

test('export JSON puis réimport identique, export PNG', async ({ page }, info) => {
  const touch = info.project.name === 'tablette';
  await page.goto('/');
  await drawSystem(
    page,
    [
      ['G', 0.5, 0.85],
      ['SG', 0.15, 0.6],
    ],
    touch,
  );
  await saveWithTitle(page, 'Sortie de touche');
  const before = await snapshot(page);

  await openLibrary(page);
  const [jsonDownload] = await Promise.all([
    page.waitForEvent('download'),
    libraryDialog(page).getByRole('button', { name: 'Exporter JSON' }).click(),
  ]);
  expect(jsonDownload.suggestedFilename()).toBe('sortie-de-touche.json');
  const jsonPath = await jsonDownload.path();
  const exported = await readFile(jsonPath, 'utf8');
  expect(JSON.parse(exported)).toMatchObject({ schemaVersion: 1, title: 'Sortie de touche' });

  const [pngDownload] = await Promise.all([
    page.waitForEvent('download'),
    libraryDialog(page).getByRole('button', { name: 'Exporter PNG' }).click(),
  ]);
  expect(pngDownload.suggestedFilename()).toBe('sortie-de-touche.png');
  await pngDownload.saveAs(`test-results/m5-export-${info.project.name}.png`);
  const png = await readFile(await pngDownload.path());
  expect(png.subarray(1, 4).toString()).toBe('PNG');
  expect(png.length).toBeGreaterThan(5000);

  // Nouvelle ardoise, puis import du fichier : contenu identique.
  await libraryDialog(page).getByRole('button', { name: 'Nouvelle ardoise' }).click();
  await expect(page.locator('[data-player-id]')).toHaveCount(0);
  await openLibrary(page);
  await libraryDialog(page).locator('input[type="file"]').setInputFiles(jsonPath);
  await expect(page.getByText('« Sortie de touche » importé')).toBeVisible();
  expect(await snapshot(page)).toEqual(before);

  await openLibrary(page);
  const [again] = await Promise.all([
    page.waitForEvent('download'),
    libraryDialog(page).getByRole('button', { name: 'Exporter JSON' }).click(),
  ]);
  expect(await readFile(await again.path(), 'utf8')).toBe(exported);

  // Un fichier invalide est refusé avec un message clair.
  await libraryDialog(page)
    .locator('input[type="file"]')
    .setInputFiles({
      name: 'faux.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{oups'),
    });
  await expect(page.getByText('Fichier illisible')).toBeVisible();
});

test('dupliquer, renommer, supprimer, titres en double et entrée illisible', async ({
  page,
}, info) => {
  const touch = info.project.name === 'tablette';
  await page.goto('/');
  await drawSystem(page, [['G', 0.5, 0.85]], touch);
  await saveWithTitle(page, 'Horns');
  await openLibrary(page);

  await item(page, 'Horns').getByRole('button', { name: 'Dupliquer' }).click();
  await expect(item(page, 'Horns (copie)')).toHaveCount(1);
  await expect(item(page, 'Horns').getByText('Ouvert')).toBeVisible();

  // Renommer la copie avec le même titre : autorisé mais signalé (règle 28).
  await item(page, 'Horns (copie)').getByRole('button', { name: 'Renommer' }).click();
  const rename = page.getByRole('dialog', { name: 'Renommer le système' });
  await rename.getByRole('textbox').fill('   ');
  await rename.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(rename.getByText('Le titre est obligatoire.')).toBeVisible();
  await rename.getByRole('textbox').fill('Horns');
  await rename.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(libraryDialog(page).getByText('Titre en double')).toHaveCount(2);

  // Une entrée corrompue est isolée et peut être supprimée (règle 31).
  await page.evaluate(() => localStorage.setItem('basket-board:play:casse', '{pas du json'));
  await page.reload();
  await openLibrary(page);
  await expect(libraryDialog(page).getByText('Système illisible : fichier corrompu')).toBeVisible();
  await expect(libraryDialog(page).getByRole('listitem')).toHaveCount(3);
  const broken = libraryDialog(page).locator('[data-system-id="casse"]');
  await broken.getByRole('button', { name: 'Supprimer' }).click();
  await page
    .getByRole('dialog', { name: 'Supprimer le système' })
    .getByRole('button', { name: 'Supprimer' })
    .click();
  await expect(libraryDialog(page).getByRole('listitem')).toHaveCount(2);

  // Supprimer le système ouvert : l'ardoise reste, redevient un brouillon non enregistré.
  const open = libraryDialog(page)
    .getByRole('listitem')
    .filter({ has: page.getByText('Ouvert') });
  await open.getByRole('button', { name: 'Supprimer' }).click();
  await page
    .getByRole('dialog', { name: 'Supprimer le système' })
    .getByRole('button', { name: 'Supprimer' })
    .click();
  await expect(libraryDialog(page).getByRole('listitem')).toHaveCount(1);
  await libraryDialog(page).getByRole('button', { name: 'Fermer la bibliothèque' }).click();
  await expect(toolbar(page).locator('[data-dirty]')).toHaveCount(1);
  await expect(page.locator('[data-player-id]')).toHaveCount(1);
});
