import type { Page } from '@playwright/test';

/** Coordonnées écran d'un point normalisé du terrain (passe par la matrice réelle du SVG). */
export async function courtPoint(page: Page, nx: number, ny: number) {
  return page.evaluate(
    ([x, y]) => {
      const svg = document.querySelector('svg[role="img"]') as SVGSVGElement;
      const full = svg.viewBox.baseVal.width > 20;
      const [w, h] = full ? [28, 15] : [15, 14];
      const p = new DOMPoint(x * w, y * h).matrixTransform(svg.getScreenCTM()!);
      return { x: p.x, y: p.y };
    },
    [nx, ny] as const,
  );
}

export async function center(page: Page, selector: string) {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`Élément introuvable : ${selector}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

export async function mouseDrag(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 });
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
}

/** Glisser au doigt : vrais événements tactiles via le protocole Chrome DevTools. */
export async function touchDrag(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  const cdp = await page.context().newCDPSession(page);
  const point = (p: { x: number; y: number }) => [{ x: p.x, y: p.y, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(from) });
  for (let i = 1; i <= 8; i++) {
    const p = { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(p) });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

type Pt = { x: number; y: number };

/** Trace une polyligne au doigt (CDP) ou à la souris, en passant par chaque point. */
export async function drawPath(page: Page, points: Pt[], touch: boolean) {
  const steps = 6;
  const seq: Pt[] = [points[0]!];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    for (let s = 1; s <= steps; s++) {
      seq.push({ x: a.x + ((b.x - a.x) * s) / steps, y: a.y + ((b.y - a.y) * s) / steps });
    }
  }
  if (touch) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ ...seq[0]!, id: 1 }],
    });
    for (const p of seq.slice(1)) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ ...p, id: 1 }],
      });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  } else {
    await page.mouse.move(seq[0]!.x, seq[0]!.y);
    await page.mouse.down();
    for (const p of seq.slice(1)) await page.mouse.move(p.x, p.y);
    await page.mouse.up();
  }
}

/**
 * Tablette ou fenêtre étroite : ouvre le panneau s'il est rangé dans son onglet.
 * Sans effet sur ordinateur, où les panneaux sont toujours visibles.
 */
export async function openPanel(page: Page, panel: 'players' | 'steps') {
  const closed = page.locator(`[data-panel-tab="${panel}"][aria-expanded="false"]`);
  if (await closed.count()) await closed.click();
}

/** Joueur G de l'attaque sur le plateau. */
export const ATTACK_G = '[data-player-id][aria-label="Attaque Meneur"]';
/** Poste G de l'attaque dans la palette. */
export const PALETTE_G =
  'section[aria-label="Joueurs"] div:has(> h2:has-text("Attaque")) button:text-is("G")';

/**
 * Fait le geste que demande une étape interactive du tutoriel (placer le G, tracer le déplacement,
 * voir une étape, lancer la lecture). Sans effet sur les autres étapes.
 */
export async function doTutorialTask(page: Page, id: string, touch = false) {
  if (id === 'place') {
    await mouseDrag(
      page,
      await center(page, PALETTE_G),
      await courtPoint(page, 7.5 / 15, 9.4 / 14),
    );
  } else if (id === 'draw') {
    await page.getByRole('radio', { name: 'Déplacement', exact: true }).click();
    await drawPath(
      page,
      [await center(page, ATTACK_G), await courtPoint(page, 11 / 15, 7 / 14)],
      touch,
    );
  } else if (id === 'steps') {
    await page.getByRole('button', { name: 'Étape 2 seule' }).click();
  } else if (id === 'playback') {
    await page.getByRole('button', { name: 'Lecture', exact: true }).click();
  }
}

/** Parcourt le tutoriel, gestes compris, jusqu'à l'étape `until`. */
export async function advanceTutorial(page: Page, until: string, touch = false) {
  const bubble = page.locator('[data-tour-step]');
  for (let i = 0; i < 12; i++) {
    const id = await bubble.getAttribute('data-tour-step');
    if (id === until) return;
    await doTutorialTask(page, id ?? '', touch);
    await page.getByRole('button', { name: /^(Suivant|Commencer|Terminer)$/ }).click();
    await page.waitForFunction(
      (previous) =>
        document.querySelector('[data-tour-step]')?.getAttribute('data-tour-step') !== previous,
      id,
    );
  }
  throw new Error(`Étape « ${until} » introuvable`);
}
