import { expect, test, type Page } from '@playwright/test';
import { center, courtPoint, mouseDrag } from './helpers';

/**
 * CLAUDE.md 10 : les boutons sont compacts à l'écran mais gardent une zone touchable de 44 px.
 * On touche chaque bouton à 21 px de son centre : c'est lui qui doit répondre.
 */
async function missedTargets(page: Page, scope: string) {
  return page.evaluate((selector) => {
    const missed: string[] = [];
    for (const button of document.querySelectorAll(`${selector} button`)) {
      button.scrollIntoView({ block: 'center' });
      const box = button.getBoundingClientRect();
      if (box.width === 0) continue;
      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;
      const dx = Math.max(0, Math.min(21, box.width / 2 - 1));
      const dxOut = box.width < 44 ? 21 : dx;
      const probes: [number, number][] = [
        [cx, cy - 21],
        [cx, cy + 21],
        [cx - dxOut, cy],
        [cx + dxOut, cy],
      ];
      for (const [x, y] of probes) {
        // Hors de l'écran : bord haut de la page, rien à toucher au-delà.
        if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
        const hit = document.elementFromPoint(x, y)?.closest('button');
        if (hit !== button) {
          const name = button.getAttribute('aria-label') ?? button.textContent;
          missed.push(`${name} (${Math.round(x - cx)}, ${Math.round(y - cy)})`);
        }
      }
    }
    return missed;
  }, scope);
}

const chip = (pos: string) => `section[aria-label="Joueurs"] button:text-is("${pos}")`;

for (const [name, viewport] of [
  ['paysage', { width: 1024, height: 768 }],
  ['portrait', { width: 768, height: 1024 }],
] as const) {
  test(`boutons compacts : cibles de 44 px en ${name}`, async ({ page }, info) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await mouseDrag(page, await center(page, chip('G')), await courtPoint(page, 0.5, 0.7));
    await page.screenshot({ path: `test-results/header-${name}-${info.project.name}.png` });
    expect(await missedTargets(page, 'header')).toEqual([]);

    // Aucune zone tactile ne dépasse de l'écran (sinon la page glisse de côté sur tablette).
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);

    // Les boutons de l'en-tête sont compacts.
    const heights = await page
      .locator('header button')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
    expect(Math.max(...heights)).toBeLessThanOrEqual(32);

    expect(await missedTargets(page, '[role="toolbar"]')).toEqual([]);
    expect(await missedTargets(page, '[role="radiogroup"][aria-labelledby]')).toEqual([]);

    const library = page.getByRole('dialog', { name: 'Bibliothèque' });
    await page.locator('header').getByRole('button', { name: 'Enregistrer' }).click();
    const save = page.getByRole('dialog', { name: 'Enregistrer le système' });
    expect(await missedTargets(page, '[role="dialog"]')).toEqual([]);
    await save.getByRole('textbox').fill('Horns');
    await save.getByRole('button', { name: 'Enregistrer' }).click();
    await page.locator('header').getByRole('button', { name: 'Bibliothèque' }).click();
    await expect(library.locator('[data-system-id]')).toHaveCount(1);
    await page.screenshot({ path: `test-results/library-${name}-${info.project.name}.png` });
    expect(await missedTargets(page, '[role="dialog"]')).toEqual([]);

    await library.getByRole('tab', { name: 'Playbooks' }).click();
    await library.getByRole('button', { name: 'Nouveau playbook' }).click();
    const create = page.getByRole('dialog', { name: /playbook/i }).last();
    await create.getByRole('textbox').fill('U15');
    await create.locator('button[type="submit"]').click();
    await library.getByRole('button', { name: 'Ajouter « Horns »' }).click();
    await page.screenshot({ path: `test-results/playbook-${name}-${info.project.name}.png` });
    expect(await missedTargets(page, '[role="dialog"]')).toEqual([]);
  });
}

test('barre de lecture : cibles de 44 px pendant la lecture', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('/');
  await mouseDrag(page, await center(page, chip('G')), await courtPoint(page, 0.5, 0.8));
  await page.getByRole('radio', { name: 'Déplacement', exact: true }).click();
  await mouseDrag(page, await center(page, '[data-player-id]'), await courtPoint(page, 0.7, 0.4));
  // Colonne des étapes (à droite) : en-têtes et actions.
  expect(await missedTargets(page, 'section[aria-label="Étapes"]')).toEqual([]);
  // Mise en place : la barre « Afficher » par étape.
  await page.screenshot({ path: 'test-results/step-bar-portrait.png' });
  expect(await missedTargets(page, '[role="toolbar"]')).toEqual([]);
  await page.getByRole('button', { name: 'Lecture', exact: true }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.screenshot({ path: 'test-results/playback-compact.png' });
  expect(await missedTargets(page, '[role="toolbar"]')).toEqual([]);
});
