import { expect, test, type Page } from '@playwright/test';
import {
  ATTACK_G,
  PALETTE_G,
  advanceTutorial,
  center,
  courtPoint,
  doTutorialTask,
  drawPath,
  mouseDrag,
} from './helpers';

/** Appareil vierge : le tutoriel de premier lancement n'est pas encore vu. */
test.use({ storageState: { cookies: [], origins: [] } });

const bubble = (page: Page) => page.locator('[data-tour-step]');

/** L'élément est-il entièrement dans une zone éclairée du tutoriel (donc pas assombri) ? */
async function isLit(page: Page, selector: string): Promise<boolean> {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel)!.getBoundingClientRect();
    return [...document.querySelectorAll('[data-tutorial-lit]')].some((ring) => {
      const r = ring.getBoundingClientRect();
      return (
        r.left <= el.left + 1 &&
        r.top <= el.top + 1 &&
        r.right >= el.right - 1 &&
        r.bottom >= el.bottom - 1
      );
    });
  }, selector);
}

const nextButton = (page: Page) =>
  page.getByRole('button', { name: /^(Suivant|Commencer|Terminer)$/ });
const status = (page: Page) => page.locator('[data-task-status]');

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
}, info) => {
  const touch = info.project.name === 'tablette';
  await page.goto('/');
  await advanceTutorial(page, 'save', touch);
  await expect(bubble(page)).toContainText('Cliquer ici pour enregistrer vos systèmes');
  await page.waitForTimeout(400);
  // Le bouton Enregistrer est dans le cadre éclairé, la bibliothèque non.
  expect(await isLit(page, '[data-tour="save"]')).toBe(true);
  expect(await isLit(page, '[data-tour="library"]')).toBe(false);
  // Le voile est léger : la page reste lisible.
  const alpha = await page.evaluate(() => {
    const dim = getComputedStyle(document.querySelector('[data-tutorial] > div')!).backgroundColor;
    return Number(dim.match(/rgba?\([^)]*?,\s*([\d.]+)\)/)?.[1] ?? 1);
  });
  expect(alpha).toBeGreaterThan(0.2);
  expect(alpha).toBeLessThan(0.7);
  await page.screenshot({ path: 'test-results/tutorial-save.png' });

  await nextButton(page).click();
  await nextButton(page).click();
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
  await expect(bubble(page)).toHaveAttribute('data-tour-step', 'place');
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

test('la bulle reste dans l’écran à chaque étape, et on arrive au bout en faisant les gestes', async ({
  page,
}, info) => {
  const touch = info.project.name === 'tablette';
  await page.goto('/');
  const viewport = page.viewportSize()!;
  for (let i = 0; i < 9; i++) {
    const id = (await bubble(page).getAttribute('data-tour-step'))!;
    await page.waitForTimeout(150);
    const box = await bubble(page).boundingBox();
    expect(box, id).not.toBeNull();
    expect(box!.x, id).toBeGreaterThanOrEqual(0);
    expect(box!.y, id).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width, id).toBeLessThanOrEqual(viewport.width);
    expect(box!.y + box!.height, id).toBeLessThanOrEqual(viewport.height);
    await doTutorialTask(page, id, touch);
    await nextButton(page).click();
  }
  await expect(bubble(page)).toHaveCount(0);
  // L'ardoise du coach est revenue : vide.
  await expect(page.locator('svg[role="img"] [data-player-id]')).toHaveCount(0);
});

test('le tutoriel montre « Exemple Tuto », puis rend l’ardoise du coach intacte', async ({
  page,
}, info) => {
  const touch = info.project.name === 'tablette';
  await page.goto('/');
  await page.getByRole('button', { name: 'Passer' }).click();
  await mouseDrag(
    page,
    await center(page, 'section[aria-label="Joueurs"] button:text-is("G")'),
    await courtPoint(page, 0.5, 0.7),
  );
  await expect(page.locator('[data-dirty]')).toBeVisible();

  await page.locator('header').getByRole('button', { name: 'Tutoriel' }).click();
  // Une ardoise d'entraînement vide d'abord, puis « Exemple Tuto » pour les étapes.
  await expect(page.locator('svg[role="img"] [data-player-id]')).toHaveCount(0);
  await advanceTutorial(page, 'steps', touch);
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
}, info) => {
  const touch = info.project.name === 'tablette';
  await page.goto('/');
  await advanceTutorial(page, 'playback', touch);
  await page.waitForTimeout(400);
  // La lecture se lance d'un geste : « Suivant » attend.
  await expect(nextButton(page)).toBeDisabled();
  await expect(status(page)).toHaveAttribute('data-task-status', 'waiting');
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
  await expect(nextButton(page)).toBeEnabled();
  await expect(status(page)).toHaveAttribute('data-task-status', 'done');
  await expect(page.locator('[data-playback-note]')).toContainText('Le meneur dribble');
  await expect(page.locator('[data-playback-note]')).toContainText('Le pivot pose un écran', {
    timeout: 10000,
  });
  await page.screenshot({ path: 'test-results/tutorial-playback-running.png' });

  // Passer à l'étape suivante arrête la lecture.
  await nextButton(page).click();
  await expect(page.locator('[data-playback-ball]')).toHaveCount(0);
  await expect(page.locator('[data-playback-note]')).toHaveCount(0);
});

test('« Placez » : le G se pose à peu près au bon endroit, sinon on n’avance pas', async ({
  page,
}, info) => {
  await page.goto('/');
  await nextButton(page).click();
  await expect(bubble(page)).toHaveAttribute('data-tour-step', 'place');
  await expect(page.locator('[data-guide="place"] circle')).toBeVisible();
  await expect(nextButton(page)).toBeDisabled();
  await expect(status(page)).toHaveAttribute('data-task-status', 'waiting');
  await page.screenshot({ path: `test-results/tutorial-place-${info.project.name}.png` });

  // Le reste de la page est figé, la palette et le terrain répondent.
  const lib = await center(page, '[data-tour="library"]');
  await page.mouse.click(lib.x, lib.y);
  await expect(page.getByRole('dialog', { name: 'Bibliothèque' })).toHaveCount(0);

  // Trop loin du cercle : on le dit, « Suivant » reste grisé.
  await mouseDrag(page, await center(page, PALETTE_G), await courtPoint(page, 0.9, 0.95));
  await expect(page.locator(ATTACK_G)).toHaveCount(1);
  await expect(status(page)).toHaveAttribute('data-task-status', 'off');
  await expect(bubble(page)).toContainText('Presque');
  await expect(nextButton(page)).toBeDisabled();

  // On le rapproche du cercle, sans viser à la perfection : c'est bon.
  await mouseDrag(page, await center(page, ATTACK_G), await courtPoint(page, 0.58, 0.78));
  await expect(status(page)).toHaveAttribute('data-task-status', 'done');
  await expect(nextButton(page)).toBeEnabled();
  await nextButton(page).click();
  await expect(bubble(page)).toHaveAttribute('data-tour-step', 'draw');
});

test('« Dessinez » : un déplacement vers la flèche, sinon on n’avance pas', async ({
  page,
}, info) => {
  const touch = info.project.name === 'tablette';
  await page.goto('/');
  await advanceTutorial(page, 'draw', touch);
  await expect(page.locator('[data-guide="draw"] line')).toBeVisible();
  await expect(nextButton(page)).toBeDisabled();
  await expect(status(page)).toHaveAttribute('data-task-status', 'waiting');
  await page.screenshot({ path: `test-results/tutorial-draw-${info.project.name}.png` });

  // Le dessin se fait avec l'outil Déplacement, depuis le G : l'outil est à choisir.
  await page.getByRole('radio', { name: 'Déplacement', exact: true }).click();
  // Dans la mauvaise direction : « presque », mais « Suivant » reste grisé.
  await drawPath(page, [await center(page, ATTACK_G), await courtPoint(page, 0.3, 0.95)], touch);
  await expect(page.locator('[data-action-type="move"]')).toHaveCount(1);
  await expect(status(page)).toHaveAttribute('data-task-status', 'off');
  await expect(nextButton(page)).toBeDisabled();

  // Vers la flèche, à peu près : c'est bon, et le tracé reçoit le numéro 1.
  await drawPath(page, [await center(page, ATTACK_G), await courtPoint(page, 0.66, 0.55)], touch);
  await expect(status(page)).toHaveAttribute('data-task-status', 'done');
  await expect(nextButton(page)).toBeEnabled();
  await page.screenshot({ path: `test-results/tutorial-draw-done-${info.project.name}.png` });
  await nextButton(page).click();
  await expect(bubble(page)).toHaveAttribute('data-tour-step', 'same-step');

  // En revenant en arrière, l'ardoise d'entraînement est celle de tout à l'heure.
  await page.getByRole('button', { name: 'Précédent' }).click();
  await expect(page.locator('[data-action-type="move"]')).toHaveCount(2);
});

test('« Vos étapes » : il faut toucher « Voir » pour n’afficher qu’une étape', async ({
  page,
}, info) => {
  const touch = info.project.name === 'tablette';
  await page.goto('/');
  await advanceTutorial(page, 'steps', touch);
  // « Exemple Tuto » est de retour, avec ses quatre étapes.
  await expect(page.locator('[data-system-title]')).toHaveText('Exemple Tuto');
  await expect(nextButton(page)).toBeDisabled();
  await expect(status(page)).toHaveAttribute('data-task-status', 'waiting');
  await page.screenshot({ path: `test-results/tutorial-steps-${info.project.name}.png` });

  await page.getByRole('button', { name: 'Étape 2 seule' }).click();
  // Seule l'étape 2 est affichée : une action (l'écran du pivot).
  await expect(page.locator('[data-action-id]')).toHaveCount(1);
  await expect(page.locator('[data-action-type="screen"]')).toHaveCount(1);
  await expect(status(page)).toHaveAttribute('data-task-status', 'done');
  await expect(nextButton(page)).toBeEnabled();
  await nextButton(page).click();
  await expect(bubble(page)).toHaveAttribute('data-tour-step', 'playback');
});
