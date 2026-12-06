/// <reference types="node" />
import { readFile, writeFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import {
  addAction,
  addPlayer,
  createEmptyPlay,
  setBallHolder,
  setStepNote,
} from '../../src/domain/play';
import { toJSON } from '../../src/domain/serialization';
import type { Play, Result } from '../../src/domain/types';

const unwrap = (r: Result<Play>) => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};

function system(n: number): Play {
  let play: Play = {
    ...createEmptyPlay(`sys-${n}`, `2026-11-1${n}T10:00:00.000Z`),
    title: `Système ${n}`,
  };
  play = unwrap(
    addPlayer(play, { id: 'g', teamId: 'offense', position: 'G', start: { x: 0.4, y: 0.8 } }),
  );
  play = unwrap(setBallHolder(play, 'g'));
  return unwrap(
    addAction(play, {
      id: 'm',
      type: 'move',
      playerId: 'g',
      step: 1,
      path: [play.players[0]!.start, { x: 0.5, y: 0.3 + n * 0.1 }],
    }),
  );
}

async function seed(page: Page, count: number) {
  const entries = Array.from({ length: count }, (_, i) => {
    const play = system(i + 1);
    return [`basket-board:play:${play.id}`, toJSON(play)] as const;
  });
  await page.goto('/');
  await page.evaluate((list) => {
    for (const [k, v] of list) localStorage.setItem(k, v);
  }, entries);
  await page.reload();
}

const library = (page: Page) => page.getByRole('dialog', { name: 'Bibliothèque' });

async function openLibrary(page: Page, tab: 'Systèmes' | 'Playbooks') {
  await page.locator('header').getByRole('button', { name: 'Bibliothèque', exact: true }).click();
  await library(page).getByRole('tab', { name: tab }).click();
}

async function createPlaybookWith(page: Page, title: string, count: number) {
  await library(page)
    .getByRole('button', { name: /Nouveau playbook/ })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Nouveau playbook' });
  await dialog.getByRole('textbox').fill(title);
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  for (let n = 1; n <= count; n++) {
    await library(page)
      .getByRole('button', { name: `Ajouter « Système ${n} »` })
      .click();
  }
  await library(page).getByRole('button', { name: 'Retour aux playbooks' }).click();
}

const contents = (page: Page) =>
  library(page).getByRole('list', { name: 'Systèmes du playbook (ordre des pages)' });

test('la bibliothèque explique à quoi servent les JSON, dans les deux onglets', async ({
  page,
}) => {
  await page.goto('/');
  await openLibrary(page, 'Systèmes');
  const help = library(page).locator('details', { hasText: 'À quoi servent les fichiers JSON ?' });
  await expect(help).toBeVisible();
  await help.locator('summary').click();
  await expect(help).toContainText('sauvegarde complète d’un système');
  await expect(help).toContainText('Importer JSON');

  await library(page).getByRole('tab', { name: 'Playbooks' }).click();
  const pbHelp = library(page).locator('details', {
    hasText: 'Exporter et importer des playbooks',
  });
  await pbHelp.locator('summary').click();
  await expect(pbHelp).toContainText('plusieurs fichiers de systèmes');
});

test('un playbook s’exporte en JSON puis se réimporte, systèmes et ordre compris', async ({
  page,
}, info) => {
  await seed(page, 3);
  await openLibrary(page, 'Playbooks');
  await createPlaybookWith(page, 'Attaque U15', 3);

  // Export JSON : le fichier contient le titre et les trois systèmes dans l'ordre.
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    library(page)
      .locator('[data-playbook-id]')
      .getByRole('button', { name: 'Exporter le playbook en JSON' })
      .click(),
  ]);
  expect(download.suggestedFilename()).toBe('attaque-u15.json');
  const file = info.outputPath('attaque-u15.json');
  await download.saveAs(file);
  const bundle = JSON.parse(await readFile(file, 'utf8'));
  expect(bundle).toMatchObject({
    format: 'basket-board-playbook',
    schemaVersion: 1,
    title: 'Attaque U15',
  });
  expect(bundle.plays.map((p: Play) => p.title)).toEqual(['Système 1', 'Système 2', 'Système 3']);

  // Sur un autre appareil (stockage vide), l'import recrée le playbook et ses systèmes.
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('basket-board:tutorial', 'done');
  });
  await page.reload();
  await openLibrary(page, 'Playbooks');
  await library(page).locator('input[type="file"]').setInputFiles(file);
  await expect(library(page).locator('[data-playbook-title]')).toHaveText('Attaque U15');
  await expect(contents(page).getByRole('listitem')).toHaveCount(3);
  await expect(contents(page).getByRole('listitem').first()).toContainText('Système 1');
  await expect(contents(page).getByRole('listitem').last()).toContainText('Système 3');

  // Règle 43 : réimporter le même fichier ne duplique aucun système.
  await library(page).getByRole('button', { name: 'Retour aux playbooks' }).click();
  await library(page).locator('input[type="file"]').setInputFiles(file);
  await expect(contents(page).getByRole('listitem')).toHaveCount(3);
  await library(page).getByRole('button', { name: 'Retour aux playbooks' }).click();
  await expect(library(page).locator('[data-playbook-id]')).toHaveCount(2);
  await library(page).getByRole('tab', { name: 'Systèmes' }).click();
  await expect(library(page).locator('[data-system-id]')).toHaveCount(3);
});

test('plusieurs fichiers de systèmes JSON forment un nouveau playbook', async ({ page }, info) => {
  await page.goto('/');
  const files = await Promise.all(
    [1, 2].map(async (n) => {
      const path = info.outputPath(`systeme-${n}.json`);
      await writeFile(path, toJSON(system(n)));
      return path;
    }),
  );
  await openLibrary(page, 'Playbooks');
  await library(page).locator('input[type="file"]').setInputFiles(files);
  const dialog = page.getByRole('dialog', { name: 'Titre du playbook importé' });
  await dialog.getByRole('textbox').fill('Mes systèmes');
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(library(page).locator('[data-playbook-title]')).toHaveText('Mes systèmes');
  await expect(contents(page).getByRole('listitem')).toHaveCount(2);
  await library(page).getByRole('tab', { name: 'Systèmes' }).click();
  await expect(library(page).locator('[data-system-id]')).toHaveCount(2);
});

test('un fichier invalide n’importe rien, et un playbook refuse l’import de systèmes', async ({
  page,
}, info) => {
  await seed(page, 1);
  await openLibrary(page, 'Playbooks');
  await library(page)
    .locator('input[type="file"]')
    .setInputFiles({
      name: 'casse.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{pas du json'),
    });
  await expect(page.getByRole('alert').filter({ hasText: '« casse.json »' })).toBeVisible();
  await expect(library(page).locator('[data-playbook-id]')).toHaveCount(0);

  // Un fichier de playbook donné à « Importer JSON » des systèmes est expliqué, pas avalé.
  const path = info.outputPath('pb.json');
  const { playbookBundleToJSON } = await import('../../src/domain/playbook');
  await writeFile(path, playbookBundleToJSON('X', [system(2)]));
  await library(page).getByRole('tab', { name: 'Systèmes' }).click();
  await library(page).locator('input[type="file"]').setInputFiles(path);
  await expect(page.getByRole('alert').filter({ hasText: 'onglet Playbooks' })).toBeVisible();
  await expect(library(page).locator('[data-system-id]')).toHaveCount(1);
});

test('le PDF d’un playbook montre la note de chaque étape, sans déborder', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'desktop');
  // Deux systèmes de deux étapes (déplacement puis tir) : notes courtes, et une note très longue.
  const noted = (n: number, notes: [string, string]): Play => {
    let play = unwrap(addAction(system(n), { id: 'z', type: 'shot', playerId: 'g', step: 2 }));
    play = unwrap(setStepNote(play, 1, notes[0]));
    return unwrap(setStepNote(play, 2, notes[1]));
  };
  const long = 'Lecture de la défense, puis attaque du panier sans hésiter. '.repeat(16).trim();
  const plays = [
    {
      ...noted(1, ['Le meneur monte la balle.', 'Tir en rythme.']),
      notes: 'Explication générale.',
    },
    noted(2, [long, 'Rebond offensif.']),
  ];
  await page.goto('/');
  await page.evaluate((list) => {
    for (const p of list) localStorage.setItem(`basket-board:play:${p.id}`, JSON.stringify(p));
  }, plays);
  await page.reload();
  await openLibrary(page, 'Playbooks');
  await createPlaybookWith(page, 'Notes U15', 2);
  await page.evaluate(() => {
    window.print = () => undefined;
  });
  await library(page)
    .locator('[data-playbook-id]')
    .getByRole('button', { name: 'Exporter PDF' })
    .click();

  const pages = page.locator('[data-print-page]');
  // Couverture + 2 étapes par système.
  await expect(pages).toHaveCount(5);
  const note = (i: number) => pages.nth(i).locator('.print-notes');
  await expect(pages.nth(1)).toContainText('Note de l’étape');
  await expect(note(1).first()).toHaveText('Le meneur monte la balle.');
  await expect(pages.nth(2).locator('.print-notes').first()).toHaveText('Tir en rythme.');
  await expect(pages.nth(3).locator('.print-notes').first()).toHaveText(long);
  await expect(pages.nth(4).locator('.print-notes').first()).toHaveText('Rebond offensif.');
  // L'explication générale reste sur la première page de son système, avec la note de l'étape.
  await expect(pages.nth(1)).toContainText('Explication générale.');
  await expect(pages.nth(2)).not.toContainText('Explication générale.');

  // Autant de feuilles que de pages prévues : même la note très longue ne déborde pas.
  const pdf = await page.pdf({ format: 'A4', preferCSSPageSize: true });
  const produced = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
  expect(produced).toBe(5);
  const { writeFile } = await import('node:fs/promises');
  await writeFile('test-results/playbook-notes.pdf', pdf);
});
