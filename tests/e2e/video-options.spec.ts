/// <reference types="node" />
import { expect, test, type Page } from '@playwright/test';

/**
 * Dessine une image de la vidéo avec les vrais modules de l'application (serveur de dev) et
 * renvoie sa taille, sa légende, l'image et le nombre de pixels « courbes » du terrain.
 */
async function frame(page: Page, showCurves: boolean, court: 'half' | 'full', allTypes = false) {
  return page.evaluate(
    async ([curves, type, all]) => {
      const load = (path: string) => import(/* @vite-ignore */ path);
      const video = await load('/src/rendering/canvasFrame.ts');
      const { buildTimeline } = await load('/src/domain/timeline.ts');
      const P = (x: number, y: number) => ({ x, y });
      const player = (id: string, position: string, start: object) => ({
        id,
        teamId: 'offense',
        position,
        start,
      });
      const play = {
        schemaVersion: 1,
        id: 'v',
        title: 'Horns',
        court: { type, standard: 'FIBA' },
        players: [
          player('g', 'G', P(0.4, 0.8)),
          player('sg', 'SG', P(0.15, 0.55)),
          player('c', 'C', P(0.7, 0.4)),
        ],
        initialBallHolderId: 'g',
        actions: [
          { id: 'a', type: 'dribble', playerId: 'g', step: 1, path: [P(0.4, 0.8), P(0.6, 0.65)] },
          { id: 'b', type: 'screen', playerId: 'c', step: 1, path: [P(0.7, 0.4), P(0.3, 0.5)] },
          { id: 'c', type: 'pass', playerId: 'g', toPlayerId: 'sg', step: 2 },
          ...(all
            ? [
                {
                  id: 'd',
                  type: 'move',
                  playerId: 'sg',
                  step: 3,
                  path: [P(0.15, 0.55), P(0.2, 0.3)],
                },
              ]
            : []),
        ],
        createdAt: '2026-11-27T00:00:00.000Z',
        updatedAt: '2026-11-27T00:00:00.000Z',
      };
      const scene = video.createScene(play, buildTimeline(play), {
        tokenStyle: 'labels',
        showCurves: curves,
        colors: video.readColors(),
        legendLabel: (t: string) =>
          ({ move: 'Déplacement', dribble: 'Dribble', pass: 'Passe', screen: 'Écran' })[t],
        stepLabel: (s: number, n: number) => `Étape ${s} / ${n}`,
      });
      const canvas = document.createElement('canvas');
      Object.assign(canvas, video.canvasSize(play, curves));
      const ctx = canvas.getContext('2d')!;
      video.drawFrame(ctx, scene, 0);
      // Pixels de la couleur des courbes de l'attaque (#1e3a8a), hors contour des jetons.
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let ink = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === 30 && data[i + 1] === 58 && data[i + 2] === 138) ink++;
      }
      // Pixels sombres dans les 3 colonnes de chaque bord du bandeau : la légende y déborderait.
      let clipped = 0;
      if (curves) {
        const band = ctx.getImageData(0, canvas.height - 43, canvas.width, 43);
        for (let y = 0; y < band.height; y++) {
          for (const x of [0, 1, 2, canvas.width - 3, canvas.width - 2, canvas.width - 1]) {
            if (band.data[(y * band.width + x) * 4]! < 120) clipped++;
          }
        }
      }
      return {
        clipped,
        width: canvas.width,
        height: canvas.height,
        legend: scene.legend.map((l: { label: string }) => l.label) as string[],
        ink,
        png: canvas.toDataURL('image/png').split(',')[1]!,
      };
    },
    [showCurves, court, allTypes] as const,
  );
}

test('vidéo avec les courbes et leur légende en bas, ou sans', async ({ page }, info) => {
  await page.goto('/');
  for (const court of ['half', 'full'] as const) {
    const withCurves = await frame(page, true, court);
    const without = await frame(page, false, court);
    // Seuls les tracés présents sont légendés (aucun déplacement sans balle ici).
    expect(withCurves.legend).toEqual(['Dribble', 'Passe', 'Écran']);
    expect(without.legend).toEqual([]);
    expect(withCurves.height).toBeGreaterThan(without.height);
    expect(withCurves.width).toBe(without.width);
    // Dimensions paires, exigées par les encodeurs.
    expect([withCurves.height % 2, without.height % 2]).toEqual([0, 0]);
    expect(withCurves.ink).toBeGreaterThan(without.ink * 1.5);
    for (const [name, f] of [
      ['avec', withCurves],
      ['sans', without],
    ] as const) {
      await info.attach(`video-${court}-${name}`, {
        body: Buffer.from(f.png, 'base64'),
        contentType: 'image/png',
      });
      const { writeFile, mkdir } = await import('node:fs/promises');
      await mkdir('test-results/video', { recursive: true });
      await writeFile(
        `test-results/video/${court}-${name}-${info.project.name}.png`,
        Buffer.from(f.png, 'base64'),
      );
    }
  }
});

test('les quatre tracés tiennent dans la légende, même sur le demi-terrain', async ({
  page,
}, info) => {
  await page.goto('/');
  const f = await frame(page, true, 'half', true);
  expect(f.legend).toEqual(['Déplacement', 'Dribble', 'Passe', 'Écran']);
  expect(f.clipped).toBe(0);
  const { writeFile, mkdir } = await import('node:fs/promises');
  await mkdir('test-results/video', { recursive: true });
  await writeFile(
    `test-results/video/quatre-${info.project.name}.png`,
    Buffer.from(f.png, 'base64'),
  );
});

test('la vidéo ne montre que les courbes de l’étape en cours, comme la lecture', async ({
  page,
}) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const load = (path: string) => import(/* @vite-ignore */ path);
    const video = await load('/src/rendering/canvasFrame.ts');
    const { buildTimeline } = await load('/src/domain/timeline.ts');
    const P = (x: number, y: number) => ({ x, y });
    // Trois déplacements bien séparés, un par étape.
    const lanes = [0.2, 0.5, 0.8];
    const play = {
      schemaVersion: 1,
      id: 'v',
      title: '',
      court: { type: 'half', standard: 'FIBA' },
      players: ['G', 'SG', 'F'].map((position, i) => ({
        id: position,
        teamId: 'offense',
        position,
        start: P(lanes[i]!, 0.9),
      })),
      initialBallHolderId: null,
      actions: ['G', 'SG', 'F'].map((id, i) => ({
        id: `a${id}`,
        type: 'move',
        playerId: id,
        step: i + 1,
        path: [P(lanes[i]!, 0.9), P(lanes[i]!, 0.2)],
      })),
      createdAt: '2026-11-30T00:00:00.000Z',
      updatedAt: '2026-11-30T00:00:00.000Z',
    };
    const timeline = buildTimeline(play);
    const scene = video.createScene(play, timeline, {
      tokenStyle: 'labels',
      showCurves: true,
      colors: video.readColors(),
      legendLabel: () => 'x',
      stepLabel: () => '',
    });
    const canvas = document.createElement('canvas');
    Object.assign(canvas, video.canvasSize(play, true));
    const ctx = canvas.getContext('2d')!;
    // Pour chaque étape (pendant puis après) : quelles voies contiennent l'encre d'une courbe ?
    return timeline.stepBounds.flatMap((s: { tStart: number; phaseAEnd: number; tEnd: number }) =>
      [(s.tStart + s.phaseAEnd) / 2, s.tEnd].map((t) => {
        video.drawFrame(ctx, scene, t);
        return lanes
          .map((x) => {
            // Bande autour de la voie, à mi-courbe, sous la légende (échelle : 48 px par mètre).
            const px = Math.round((x * 15 + 1) * 48);
            const py = Math.round((0.4 * 14 + 1) * 48);
            const data = ctx.getImageData(px - 6, py - 6, 12, 12).data;
            for (let i = 0; i < data.length; i += 4) {
              if (data[i] === 30 && data[i + 1] === 58 && data[i + 2] === 138) return 1;
            }
            return 0;
          })
          .join('');
      }),
    );
  });
  expect(result).toEqual(['100', '100', '010', '010', '001', '001']);
});
