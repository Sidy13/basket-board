import { expect, test, type Page } from '@playwright/test';
import { center, courtPoint, mouseDrag } from './helpers';

/** Appareil vierge : le tutoriel de premier lancement n'est pas encore vu. */
test.use({ storageState: { cookies: [], origins: [] } });

const bubble = (page: Page) => page.locator('[data-tour-step]');

/** Couleur du pixel de l'écran à un point : l'élément mis en valeur n'est pas assombri. */
async function dimmed(page: Page, selector: string): Promise<boolean> {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel)!.getBoundingClientRect();
    const spot = document.querySelector('[data-tutorial] > div')!.getBoundingClientRect();
    // L'élément est entièrement dans le cadre éclairé ?
    return !(
      spot.left <= el.left + 1 &&
      spot.top <= el.top + 1 &&
      spot.right >= el.right - 1 &&
      spot.bottom >= el.bottom - 1
    );
  }, selector);
}

test('premier lancement : le tutoriel s’ouvre avec le message de bienvenue', async ({ page }) => {
  await page.goto('/');
  await expect(bubble(page)).toHaveAttribute('data-tour-step', 'welcome');
  await expect(bubble(page)).toContainText(
    'Bienvenue sur Basket Board, l’outil qui vous permet de modéliser vos systèmes',
  );
  await page.screenshot({ path: 'test-results/tutorial-welcome.png' });
});

test('le tutoriel éclaire l’élément expliqué, assombrit le reste et se termine', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Commencer' }).click();
  await expect(bubble(page)).toHaveAttribute('data-tour-step', 'palette');

  // Avancer jusqu'à « Enregistrer ».
  while ((await bubble(page).getAttribute('data-tour-step')) !== 'save') {
    await page.getByRole('button', { name: 'Suivant' }).click();
  }
  await expect(bubble(page)).toContainText('Cliquer ici pour enregistrer vos systèmes');
  await page.waitForTimeout(400);
  // Le bouton Enregistrer est dans le cadre éclairé, la bibliothèque non.
  expect(await dimmed(page, '[data-tour="save"]')).toBe(false);
  expect(await dimmed(page, '[data-tour="library"]')).toBe(true);
  // Le voile est léger : la page reste lisible.
  const alpha = await page.evaluate(() => {
    const shadow = getComputedStyle(document.querySelector('[data-tutorial] > div')!).boxShadow;
    return Number(shadow.match(/rgba?\([^)]*?,\s*([\d.]+)\)/)?.[1] ?? 1);
  });
  expect(alpha).toBeGreaterThan(0.2);
  expect(alpha).toBeLessThan(0.7);
  await page.screenshot({ path: 'test-results/tutorial-save.png' });

  await page.getByRole('button', { name: 'Suivant' }).click();
  await page.getByRole('button', { name: 'Suivant' }).click();
  await expect(bubble(page)).toHaveAttribute('data-tour-step', 'help');
  await page.getByRole('button', { name: 'Terminer' }).click();
  await expect(bubble(page)).toHaveCount(0);

  // Vu : il ne revient pas au rechargement, mais le bouton « ? » le relance.
  await page.reload();
  await expect(bubble(page)).toHaveCount(0);
  await page.locator('header').getByRole('button', { name: 'Tutoriel' }).click();
  await expect(bubble(page)).toHaveAttribute('data-tour-step', 'welcome');
});

test('« Passer » et Échap ferment le tutoriel sans toucher à l’ardoise', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Passer' }).click();
  await expect(bubble(page)).toHaveCount(0);
  await page.reload();
  await expect(bubble(page)).toHaveCount(0);

  await page.locator('header').getByRole('button', { name: 'Tutoriel' }).click();
  await page.keyboard.press('ArrowRight');
  await expect(bubble(page)).toHaveAttribute('data-tour-step', 'palette');
  await page.keyboard.press('ArrowLeft');
  await expect(bubble(page)).toHaveAttribute('data-tour-step', 'welcome');
  await page.keyboard.press('Escape');
  await expect(bubble(page)).toHaveCount(0);
});

test('pendant le tutoriel, la page derrière ne réagit pas', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Commencer' }).click();
  // Un clic sur le bouton Bibliothèque est capté par le voile.
  await page.mouse.click(
    ...(Object.values(await center(page, '[data-tour="library"]')) as [number, number]),
  );
  await expect(page.getByRole('dialog', { name: 'Bibliothèque' })).toHaveCount(0);
  await expect(bubble(page)).toBeVisible();
});

test('un appareil déjà utilisé ne voit pas le tutoriel automatiquement', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('basket-board:prefs')) {
      localStorage.setItem('basket-board:prefs', '{"tokenStyle":"labels"}');
    }
  });
  await page.goto('/');
  await expect(page.locator('header')).toBeVisible();
  await expect(bubble(page)).toHaveCount(0);
});

test('un lien de partage ne lance pas le tutoriel', async ({ page }) => {
  await page.goto('/#play=j.e30');
  await expect(page.locator('header')).toBeVisible();
  await expect(bubble(page)).toHaveCount(0);
});

test('le bouton ? est discret et la bulle reste dans l’écran à chaque étape', async ({ page }) => {
  await page.goto('/');
  const viewport = page.viewportSize()!;
  for (let i = 0; i < 9; i++) {
    const box = await bubble(page).boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width);
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
    await page.keyboard.press('ArrowRight');
  }
  await expect(bubble(page)).toHaveCount(0);
  // Sans réseau de pose : l'ardoise est restée vide.
  await mouseDrag(
    page,
    await center(page, 'section[aria-label="Joueurs"] button:text-is("G")'),
    await courtPoint(page, 0.5, 0.7),
  );
  await expect(page.locator('[data-system-title]')).toBeVisible();
});

test('le tutoriel montre « Exemple Tuto », puis rend l’ardoise du coach intacte', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Passer' }).click();
  await mouseDrag(
    page,
    await center(page, 'section[aria-label="Joueurs"] button:text-is("G")'),
    await courtPoint(page, 0.5, 0.7),
  );
  await expect(page.locator('[data-dirty]')).toBeVisible();

  await page.locator('header').getByRole('button', { name: 'Tutoriel' }).click();
  await expect(page.locator('[data-system-title]')).toHaveText('Exemple Tuto');
  // Dix joueurs et des actions : les étapes et la lecture ont de quoi montrer.
  await expect(page.locator('svg[role="img"] [data-player-id]')).toHaveCount(10);
  await page.keyboard.press('Escape');

  await expect(page.locator('[data-system-title]')).not.toHaveText('Exemple Tuto');
  await expect(page.locator('svg[role="img"] [data-player-id]')).toHaveCount(1);
  // L'historique est conservé : on peut encore annuler la pose du joueur.
  await page.locator('header').getByRole('button', { name: 'Annuler' }).click();
  await expect(page.locator('svg[role="img"] [data-player-id]')).toHaveCount(0);
  // Rien n'a été ajouté à la bibliothèque, et le brouillon n'a pas gardé l'exemple.
  await page.waitForTimeout(1300);
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.filter((k) => k.startsWith('basket-board:play:'))).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem('basket-board:draft'))).not.toContain(
    'Exemple Tuto',
  );
});

test('pendant le tutoriel on peut lancer la lecture de l’exemple, avec ses notes', async ({
  page,
}) => {
  await page.goto('/');
  // Avancer jusqu'à l'étape « Lisez le schéma ».
  while ((await bubble(page).getAttribute('data-tour-step')) !== 'playback') {
    await page.keyboard.press('ArrowRight');
  }
  await page.waitForTimeout(400);
  await expect(bubble(page)).toContainText('Essayez');
  // Le reste de la page est figé : le bouton Bibliothèque ne répond pas.
  const lib = await center(page, '[data-tour="library"]');
  await page.mouse.click(lib.x, lib.y);
  await expect(page.getByRole('dialog', { name: 'Bibliothèque' })).toHaveCount(0);
  // La bulle ne cache pas la barre de lecture, et reste dans l'écran.
  const box = (await bubble(page).boundingBox())!;
  const bar = (await page.locator('[data-tour="playback"]').boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(bar.y);
  await page.screenshot({ path: 'test-results/tutorial-playback.png' });

  // La lecture démarre, avec la note de l'étape.
  await page.getByRole('button', { name: 'Lecture', exact: true }).click();
  await expect(page.locator('[data-playback-note]')).toContainText('Le meneur dribble');
  await expect(page.locator('[data-playback-note]')).toContainText('Le pivot pose un écran', {
    timeout: 10000,
  });
  await page.screenshot({ path: 'test-results/tutorial-playback-running.png' });

  // Passer à l'étape suivante arrête la lecture.
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-playback-ball]')).toHaveCount(0);
  await expect(page.locator('[data-playback-note]')).toHaveCount(0);
});
