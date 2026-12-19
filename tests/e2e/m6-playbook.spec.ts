/// <reference types="node" />
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { addAction, addPlayer, createEmptyPlay, setBallHolder } from '../../src/domain/play';
import { toJSON } from '../../src/domain/serialization';
import type { Play, Result } from '../../src/domain/types';
import { center, courtPoint, drawPath, mouseDrag } from './helpers';

const unwrap = (r: Result<Play>) => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};

/** Système n : G (porteur) dribble puis passe à SG. */
function system(n: number): Play {
  const day = String(10 + n).padStart(2, '0');
  let play: Play = {
    ...createEmptyPlay(`sys-${n}`, `2026-11-${day}T10:00:00.000Z`),
    title: `Système ${String(n).padStart(2, '0')}`,
  };
  play = unwrap(
    addPlayer(play, {
      id: 'g',
      teamId: 'offense',
      position: 'G',
      start: { x: 0.3 + n * 0.03, y: 0.8 },
    }),
  );
  play = unwrap(
    addPlayer(play, { id: 'sg', teamId: 'offense', position: 'SG', start: { x: 0.15, y: 0.5 } }),
  );
  play = unwrap(setBallHolder(play, 'g'));
  play = unwrap(
    addAction(play, {
      id: 'm',
      type: 'move',
      playerId: 'g',
      step: 1,
      path: [play.players[0]!.start, { x: 0.5, y: 0.45 }],
    }),
  );
  return unwrap(
    addAction(play, { id: 'p', type: 'pass', playerId: 'g', toPlayerId: 'sg', step: 2 }),
  );
}

/** Bibliothèque de `count` systèmes écrite dans le stockage local (l'index se reconstruit seul). */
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

async function openPlaybooks(page: Page) {
  await page.locator('header').getByRole('button', { name: 'Bibliothèque', exact: true }).click();
  await library(page).getByRole('tab', { name: 'Playbooks' }).click();
}

async function createPlaybook(page: Page, title: string) {
  await library(page)
    .getByRole('button', { name: /Nouveau playbook/ })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Nouveau playbook' });
  await dialog.getByRole('textbox').fill(title);
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(library(page).locator('[data-playbook-title]')).toHaveText(title);
}

const contents = (page: Page) =>
  library(page).getByRole('list', { name: 'Systèmes du playbook (ordre des pages)' });

const printed = (page: Page) =>
  page.evaluate(() => (window as unknown as { printed: number }).printed);

/** Remplace window.print (la fenêtre d'impression ne s'ouvre pas en test) et compte les appels. */
async function stubPrint(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { printed: number };
    w.printed = 0;
    window.print = () => {
      w.printed++;
    };
  });
}

test('critère M6 : un playbook de 10 ardoises s’exporte en un seul PDF', async ({ page }, info) => {
  await seed(page, 10);
  await openPlaybooks(page);
  await expect(library(page).getByText('Aucun playbook')).toBeVisible();
  await createPlaybook(page, 'Attaque placée U15');

  for (let n = 1; n <= 10; n++) {
    const title = `Système ${String(n).padStart(2, '0')}`;
    await library(page)
      .getByRole('button', { name: `Ajouter « ${title} »` })
      .click();
  }
  await expect(contents(page).getByRole('listitem')).toHaveCount(10);
  await expect(
    library(page).getByText('Tous les systèmes de la bibliothèque sont déjà'),
  ).toBeVisible();

  // L'ordre des pages se règle avec les flèches (règle 35).
  await library(page).getByRole('button', { name: 'Monter « Système 10 »' }).click();
  await expect(contents(page).getByRole('listitem').nth(8)).toContainText('Système 10');
  await expect(contents(page).getByRole('listitem').nth(9)).toContainText('Système 09');

  await stubPrint(page);
  await library(page).getByRole('button', { name: 'Exporter PDF' }).click();
  await expect.poll(() => printed(page)).toBe(1);
  await expect(page.locator('[data-print-root]')).toBeAttached();
  // Couverture + une page par étape (2 par système), dans l'ordre du playbook.
  const pages = page.locator('[data-print-page]');
  await expect(pages).toHaveCount(21);
  for (const i of [17, 18]) await expect(pages.nth(i).locator('h2')).toHaveText('Système 10');
  // Chaque page ne décrit et ne dessine que son étape.
  const first = pages.nth(1);
  const second = pages.nth(2);
  await expect(first).toHaveAttribute('data-print-step', '1');
  await expect(first.locator('.print-step')).toHaveText('Étape 1 / 2');
  await expect(first.locator('ol[aria-label="Étapes"]')).toContainText('G : dribble');
  await expect(first.locator('ol[aria-label="Étapes"]')).not.toContainText('Passe');
  await expect(first.locator('[data-action-id]')).toHaveCount(1);
  await expect(second.locator('.print-step')).toHaveText('Étape 2 / 2');
  await expect(second.locator('ol[aria-label="Étapes"]')).toContainText('Passe G → SG');
  await expect(second.locator('[data-action-type]')).toHaveCount(1);
  await expect(second.locator('[data-action-type="pass"]')).toHaveCount(1);
  // Étape 2 : le meneur est dessiné plein là où son dribble l'a mené, sans fantôme.
  const meneur = (n: number) =>
    pages.nth(n).locator('[data-player-id="g"]').getAttribute('transform');
  expect(await meneur(2)).not.toBe(await meneur(1));
  await expect(second.locator('[data-ghost-id]')).toHaveCount(0);
  expect(await page.title()).toBe('Attaque placée U15');

  // Le PDF réellement produit par le moteur d'impression : 21 pages.
  const pdf = await page.pdf({ format: 'A4', preferCSSPageSize: true });
  const pageCount = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
  expect(pageCount).toBe(21);
  if (info.project.name === 'desktop') {
    const { writeFile } = await import('node:fs/promises');
    await writeFile('test-results/m6-playbook.pdf', pdf);
  }

  // Après l'impression, le document imprimable disparaît et le titre revient.
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(page.locator('[data-print-root]')).toHaveCount(0);
  expect(await page.title()).not.toBe('Attaque placée U15');
});

test('playbooks : retirer, supprimer un système ou un playbook sans effet de bord', async ({
  page,
}) => {
  await seed(page, 3);
  await openPlaybooks(page);
  await createPlaybook(page, 'Sorties de touche');
  for (const n of ['01', '02', '03']) {
    await library(page)
      .getByRole('button', { name: `Ajouter « Système ${n} »` })
      .click();
  }
  await library(page).getByRole('button', { name: 'Retirer « Système 02 »' }).click();
  await expect(contents(page).getByRole('listitem')).toHaveCount(2);

  // Règle 33 : supprimer un système de la bibliothèque le retire du playbook.
  await library(page).getByRole('tab', { name: 'Systèmes' }).click();
  await library(page)
    .locator('[data-system-id="sys-1"]')
    .getByRole('button', { name: 'Supprimer' })
    .click();
  await page
    .getByRole('dialog', { name: 'Supprimer le système' })
    .getByRole('button', { name: 'Supprimer' })
    .click();
  await library(page).getByRole('tab', { name: 'Playbooks' }).click();
  await expect(contents(page).getByRole('listitem')).toHaveCount(1);
  await expect(contents(page)).toContainText('Système 03');

  // Règle 34 : supprimer le playbook garde les systèmes.
  await library(page).getByRole('button', { name: 'Supprimer' }).first().click();
  await page
    .getByRole('dialog', { name: 'Supprimer le playbook' })
    .getByRole('button', { name: 'Supprimer' })
    .click();
  await expect(library(page).getByText('Aucun playbook')).toBeVisible();
  await library(page).getByRole('tab', { name: 'Systèmes' }).click();
  await expect(library(page).locator('[data-system-id]')).toHaveCount(2);

  // Le playbook survit à un rechargement.
  await openPlaybooksAfterReload(page);
});

async function openPlaybooksAfterReload(page: Page) {
  await library(page).getByRole('tab', { name: 'Playbooks' }).click();
  await createPlaybook(page, 'Contre-attaque');
  await page.reload();
  await openPlaybooks(page);
  await expect(library(page).locator('[data-playbook-id]')).toHaveCount(1);
  await expect(library(page).locator('[data-playbook-id] strong')).toHaveText('Contre-attaque');
}

test('export PDF de l’ardoise courante et export vidéo de la lecture', async ({ page }, info) => {
  const touch = info.project.name === 'tablette';
  await page.goto('/');
  const chip = (pos: string) =>
    `section[aria-label="Joueurs"] div:has(> h2:has-text("Attaque")) button:text-is("${pos}")`;
  await mouseDrag(page, await center(page, chip('G')), await courtPoint(page, 0.5, 0.85));
  await page.locator('[data-player-id]').first().click();
  await page.getByRole('button', { name: 'Donner la balle' }).click();
  await page.getByRole('radio', { name: 'Déplacement', exact: true }).click();
  await drawPath(
    page,
    [await center(page, '[data-player-id]'), await courtPoint(page, 0.6, 0.5)],
    touch,
  );
  await page.getByRole('radio', { name: 'Sélection', exact: true }).click();

  await page.locator('header').getByRole('button', { name: 'Bibliothèque', exact: true }).click();
  await stubPrint(page);
  await library(page).getByRole('button', { name: 'Exporter PDF' }).click();
  await expect.poll(() => printed(page)).toBe(1);
  // Une seule étape : une seule page.
  await expect(page.locator('[data-print-page]')).toHaveCount(1);
  await expect(page.locator('[data-print-page="cover"]')).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(page.locator('[data-print-root]')).toHaveCount(0);

  // Vidéo : enregistrée en temps réel avec progression, puis téléchargée (bibliothèque encore ouverte).
  const downloadPromise = page.waitForEvent('download', { timeout: 20000 });
  await library(page).getByRole('button', { name: 'Exporter vidéo' }).click();
  await page
    .getByRole('dialog', { name: 'Exporter la vidéo' })
    .getByRole('button', { name: 'Avec les courbes' })
    .click();
  await expect(page.getByRole('dialog', { name: /Enregistrement de la vidéo/ })).toBeVisible();
  const video = await downloadPromise;
  expect(video.suggestedFilename()).toMatch(/^systeme_with_curves\.(webm|mp4)$/);
  const bytes = await readFile(await video.path());
  expect(bytes.length).toBeGreaterThan(2000);
  await expect(page.getByText('Vidéo exportée.')).toBeVisible();
  await expect(page.getByRole('dialog', { name: /Enregistrement de la vidéo/ })).toHaveCount(0);
});

test('export vidéo annulable', async ({ page }) => {
  await seed(page, 1);
  await page.locator('header').getByRole('button', { name: 'Bibliothèque', exact: true }).click();
  await library(page)
    .locator('[data-system-id="sys-1"]')
    .getByRole('button', { name: 'Ouvrir' })
    .click();
  await page.locator('header').getByRole('button', { name: 'Bibliothèque', exact: true }).click();
  let downloaded = false;
  page.on('download', () => {
    downloaded = true;
  });
  // Fermer la boîte des options n'enregistre rien.
  await library(page).getByRole('button', { name: 'Exporter vidéo' }).click();
  const options = page.getByRole('dialog', { name: 'Exporter la vidéo' });
  await options.getByRole('button', { name: 'Annuler' }).click();
  await expect(options).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: /Enregistrement/ })).toHaveCount(0);
  await library(page).getByRole('button', { name: 'Exporter vidéo' }).click();
  await options.getByRole('button', { name: 'Sans les courbes' }).click();
  const progress = page.getByRole('dialog', { name: /Enregistrement de la vidéo/ });
  await expect(progress).toBeVisible();
  await progress.getByRole('button', { name: 'Annuler' }).click();
  await expect(progress).toHaveCount(0);
  await page.waitForTimeout(500);
  expect(downloaded).toBe(false);
});

test('playbooks prêts à l’emploi : une page par étape, les explications ne débordent pas', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'desktop');
  test.setTimeout(120_000);
  await page.goto('/');
  await openPlaybooks(page);
  const presets = await page.locator('[data-preset]').count();
  expect(presets).toBe(5);
  for (let i = 0; i < presets; i++) {
    const preset = page.locator('[data-preset]').nth(i);
    const title = (await preset.getAttribute('aria-label'))!;
    await preset.getByRole('button', { name: 'Ajouter à mes playbooks' }).click();
    await stubPrint(page);
    await library(page).getByRole('button', { name: 'Exporter PDF' }).first().click();
    await expect(page.locator('[data-print-root]')).toBeAttached();
    await expect.poll(() => printed(page)).toBeGreaterThan(0);
    const planned = await page.locator('[data-print-page]').count();
    const pdf = await page.pdf({ format: 'A4', preferCSSPageSize: true });
    const produced = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
    // Autant de feuilles que de pages prévues : aucune ne déborde sur la suivante.
    expect(produced, title).toBe(planned);
    expect(planned).toBeGreaterThan(10);
    const { writeFile } = await import('node:fs/promises');
    if (i === 0) await writeFile('test-results/preset-par-etape.pdf', pdf);
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await expect(page.locator('[data-print-root]')).toHaveCount(0);
    await library(page).getByRole('button', { name: 'Retour aux playbooks' }).click();
  }
});
