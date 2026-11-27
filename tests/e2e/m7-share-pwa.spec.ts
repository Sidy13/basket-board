/// <reference types="node" />
import { expect, test, type Page } from '@playwright/test';
import { center, courtPoint, drawPath, mouseDrag } from './helpers';

const chip = (team: string, pos: string) =>
  `section[aria-label="Joueurs"] div:has(> h2:has-text("${team}")) button:text-is("${pos}")`;
const toolbar = (page: Page) => page.locator('header');
const libraryDialog = (page: Page) => page.getByRole('dialog', { name: 'Bibliothèque' });
const PREVIEW = 'http://localhost:5200';

/** Contenu de l'ardoise, en mètres (indépendant de la taille de l'écran). */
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
  }));
}

/** Meneur avec la balle qui dribble, pivot qui se déplace, un défenseur. */
async function drawSystem(page: Page, touch: boolean) {
  await mouseDrag(
    page,
    await center(page, chip('Attaque', 'G')),
    await courtPoint(page, 0.5, 0.85),
  );
  await mouseDrag(
    page,
    await center(page, chip('Attaque', 'C')),
    await courtPoint(page, 0.3, 0.45),
  );
  await mouseDrag(page, await center(page, chip('Défense', 'G')), await courtPoint(page, 0.5, 0.7));
  const g = await center(page, '[data-player-id][aria-label="Attaque Meneur"]');
  if (touch) await page.touchscreen.tap(g.x, g.y);
  else await page.mouse.click(g.x, g.y);
  await page.getByRole('button', { name: 'Donner la balle' }).click();
  await page.getByRole('radio', { name: 'Déplacement', exact: true }).click();
  await drawPath(page, [g, await courtPoint(page, 0.7, 0.6)], touch);
  await drawPath(
    page,
    [
      await center(page, '[data-player-id][aria-label="Attaque Pivot"]'),
      await courtPoint(page, 0.45, 0.25),
    ],
    touch,
  );
  await page.getByRole('radio', { name: 'Sélection', exact: true }).click();
}

async function shareLink(page: Page): Promise<string> {
  await toolbar(page).getByRole('button', { name: 'Bibliothèque', exact: true }).click();
  await libraryDialog(page).getByRole('button', { name: 'Partager (lien)' }).click();
  const dialog = page.getByRole('dialog', { name: 'Partager ce système' });
  await expect(dialog).toBeVisible();
  const link = await dialog.getByRole('textbox').inputValue();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  await libraryDialog(page).getByRole('button', { name: 'Fermer la bibliothèque' }).click();
  await expect(libraryDialog(page)).toHaveCount(0);
  return link;
}

test('critère M7 : un système partagé par lien se rouvre à l’identique sur un autre appareil', async ({
  page,
  browser,
}, info) => {
  const touch = info.project.name === 'tablette';
  await page.goto('/');
  await drawSystem(page, touch);
  await toolbar(page).getByRole('button', { name: 'Enregistrer', exact: true }).click();
  const save = page.getByRole('dialog', { name: 'Enregistrer le système' });
  await save.getByRole('textbox').fill('Corne « Élan »');
  await save.getByRole('button', { name: 'Enregistrer' }).click();
  const sent = await snapshot(page);
  expect(sent.actions).toHaveLength(2);

  const link = await shareLink(page);
  expect(link).toMatch(/#play=[zj]\.[A-Za-z0-9_-]+$/);
  expect(link.length).toBeLessThan(3000);

  // Autre appareil : stockage vide, autre taille d'écran.
  const other = await browser.newContext({ viewport: { width: 900, height: 700 } });
  const receiver = await other.newPage();
  await receiver.goto(link);
  await expect(receiver.getByText('« Corne « Élan » » ouvert depuis un lien')).toBeVisible();
  await expect(toolbar(receiver).locator('[data-system-title]')).toHaveText('Corne « Élan »');
  // Règle 37 : brouillon non enregistré, la bibliothèque du destinataire reste vide.
  await expect(toolbar(receiver).locator('[data-dirty]')).toHaveCount(1);
  expect(await snapshot(receiver)).toEqual(sent);
  expect(new URL(receiver.url()).hash).toBe('');
  await toolbar(receiver).getByRole('button', { name: 'Bibliothèque', exact: true }).click();
  await expect(libraryDialog(receiver).locator('[data-system-id]')).toHaveCount(0);
  await libraryDialog(receiver).getByRole('button', { name: 'Fermer la bibliothèque' }).click();
  await expect(libraryDialog(receiver)).toHaveCount(0);

  // Le système reçu se rejoue (dribble du meneur compris).
  await receiver.getByRole('button', { name: 'Lecture', exact: true }).click();
  await expect(receiver.getByRole('button', { name: 'Rejouer' })).toBeVisible({ timeout: 10_000 });
  await receiver.getByRole('button', { name: 'Quitter la lecture' }).click();

  // Un rechargement ne rouvre pas le lien, le brouillon reçu est conservé.
  await receiver.reload();
  await expect(toolbar(receiver).locator('[data-system-title]')).toHaveText('Corne « Élan »');
  expect(await snapshot(receiver)).toEqual(sent);
  await other.close();
});

test('ouvrir un lien sur une ardoise modifiée demande confirmation (règle 29)', async ({
  page,
}, info) => {
  const touch = info.project.name === 'tablette';
  await page.goto('/');
  await drawSystem(page, touch);
  const link = await shareLink(page);
  const sent = await snapshot(page);

  page.once('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'Effacer tout' }).click();
  await expect(page.locator('[data-player-id]')).toHaveCount(0);
  await mouseDrag(page, await center(page, chip('Attaque', 'F')), await courtPoint(page, 0.8, 0.5));
  await expect(page.locator('[data-player-id]')).toHaveCount(1);

  // Même onglet : seul le fragment change (hashchange).
  await page.goto(link);
  const dialog = page.getByRole('dialog', { name: 'Modifications non enregistrées' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.locator('[data-player-id]')).toHaveCount(1);

  await page.goto(link);
  await page
    .getByRole('dialog', { name: 'Modifications non enregistrées' })
    .getByRole('button', { name: 'Abandonner' })
    .click();
  await expect(page.locator('[data-player-id]')).toHaveCount(3);
  expect(await snapshot(page)).toEqual(sent);
});

test('un lien abîmé est signalé sans toucher à l’ardoise', async ({ page }) => {
  await page.goto('/#play=z.YWJjZGVm');
  await expect(page.getByText('Lien de partage abîmé ou incomplet')).toBeVisible();
  await expect(page.locator('[data-player-id]')).toHaveCount(0);
  expect(new URL(page.url()).hash).toBe('');
});

test.describe('application installable et hors ligne', () => {
  // Service worker et coupure réseau testés sur Chromium bureau (un seul navigateur suffit).
  test.beforeEach(({ browserName }, info) =>
    test.skip(info.project.name !== 'desktop' || browserName !== 'chromium'),
  );

  test('critère M7 : utilisable sans réseau après une première visite', async ({
    page,
    context,
  }) => {
    await page.goto(PREVIEW);
    // Manifeste et icônes déclarés et servis.
    const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href');
    const manifest = await (await page.request.get(new URL(manifestHref!, PREVIEW).href)).json();
    expect(manifest).toMatchObject({
      short_name: 'Basket Board',
      display: 'standalone',
      lang: 'fr',
    });
    for (const icon of manifest.icons as { src: string }[]) {
      expect((await page.request.get(new URL(icon.src, `${PREVIEW}/`).href)).ok()).toBe(true);
    }
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

    await mouseDrag(
      page,
      await center(page, chip('Attaque', 'G')),
      await courtPoint(page, 0.5, 0.8),
    );
    await expect(page.locator('[data-player-id]')).toHaveCount(1);

    await context.setOffline(true);
    // Contrôle du test lui-même : le réseau est bien coupé, même pour le service worker.
    const probe = await page.evaluate(() =>
      fetch(`./absent-${Math.random()}`).then(
        () => 'réseau',
        () => 'coupé',
      ),
    );
    expect(probe).toBe('coupé');

    const response = await page.reload();
    expect(response?.fromServiceWorker()).toBe(true);
    await expect(toolbar(page).getByRole('status')).toHaveText('Hors ligne');
    await expect(page.locator('[data-player-id]')).toHaveCount(1);
    // Un lien de partage s'ouvre aussi sans réseau : tout est dans l'adresse.
    const link = await shareLink(page);
    const fresh = await context.newPage();
    await fresh.goto(link);
    // Même navigateur : le brouillon modifié est partagé, la règle 29 demande confirmation.
    await fresh
      .getByRole('dialog', { name: 'Modifications non enregistrées' })
      .getByRole('button', { name: 'Abandonner' })
      .click();
    await expect(fresh.getByText('ouvert depuis un lien')).toBeVisible();
    await expect(fresh.locator('[data-player-id]')).toHaveCount(1);
    await context.setOffline(false);
    await expect(toolbar(page).getByRole('status')).toHaveCount(0);
  });
});
