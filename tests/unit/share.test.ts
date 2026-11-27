import { describe, expect, it } from 'vitest';
import { addAction, addPlayer, setBallHolder } from '../../src/domain/play';
import { toJSON } from '../../src/domain/serialization';
import type { Play, Point, Result } from '../../src/domain/types';
import {
  decodeShare,
  encodeShare,
  SHARE_PARAM,
  sharePayload,
  shareUrl,
} from '../../src/persistence/share';
import { emptyPlay, player } from './fixtures';

const unwrap = (r: Result<Play>): Play => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const P = (x: number, y: number): Point => ({ x, y });

/** Ardoise réaliste : courbes de 40 points, passe, écran, accents dans le titre. */
function system(): Play {
  let play: Play = { ...emptyPlay(), id: 'play-1', title: 'Sortie de touche « Élan »' };
  play = unwrap(addPlayer(play, { ...player('g', 'offense', 'G', P(0.5, 0.85)), label: 'Léo' }));
  play = unwrap(addPlayer(play, player('sg', 'offense', 'SG', P(0.1, 0.55))));
  play = unwrap(addPlayer(play, player('c', 'offense', 'C', P(0.5, 0.4))));
  play = unwrap(addPlayer(play, player('dg', 'defense', 'G', P(0.2, 0.45))));
  play = unwrap(setBallHolder(play, 'g'));
  const curve = (from: Point, dx: number) =>
    Array.from({ length: 40 }, (_, i) =>
      P(
        Math.round((from.x + (dx * i) / 39) * 1e4) / 1e4,
        Math.round((from.y - 0.003 * i + 0.02 * Math.sin(i / 5)) * 1e4) / 1e4,
      ),
    );
  play = unwrap(
    addAction(play, {
      id: 'a1',
      type: 'move',
      playerId: 'g',
      step: 1,
      path: curve(P(0.5, 0.85), 0.1),
    }),
  );
  play = unwrap(
    addAction(play, {
      id: 'a2',
      type: 'screen',
      playerId: 'c',
      step: 2,
      path: [P(0.5, 0.4), P(0.22, 0.44)],
      targetPlayerId: 'dg',
    }),
  );
  play = unwrap(
    addAction(play, { id: 'a3', type: 'pass', playerId: 'g', toPlayerId: 'sg', step: 3 }),
  );
  return play;
}

describe('Lien de partage (règles 36 et 37)', () => {
  it("l'ardoise partagée se relit à l'identique, compressée ou non", async () => {
    const play = system();
    for (const compress of [true, false]) {
      const fragment = await encodeShare(play, compress);
      const payload = sharePayload(`#${fragment}`);
      expect(payload).not.toBeNull();
      expect(await decodeShare(payload!)).toEqual({ ok: true, value: play });
    }
  });

  it('la compression raccourcit nettement le lien', async () => {
    const play = system();
    const compressed = await encodeShare(play, true);
    expect(compressed.startsWith(`${SHARE_PARAM}=z.`)).toBe(true);
    expect(compressed.length).toBeLessThan(toJSON(play).length / 2);
  });

  it('le fragment ne contient que des caractères sûrs pour une adresse', async () => {
    const fragment = await encodeShare(system());
    expect(fragment).toMatch(/^play=[zj]\.[A-Za-z0-9_-]+$/);
    const url = shareUrl('https://ardoise.example/app/?x=1#ancien', fragment);
    expect(url).toBe(`https://ardoise.example/app/?x=1#${fragment}`);
    expect(sharePayload(new URL(url).hash)).toBe(fragment.slice(SHARE_PARAM.length + 1));
  });

  it("un fragment sans ardoise n'est pas un lien de partage", () => {
    expect(sharePayload('')).toBeNull();
    expect(sharePayload('#')).toBeNull();
    expect(sharePayload('#autre=1')).toBeNull();
  });

  it('un lien abîmé est refusé avec une erreur claire, sans planter', async () => {
    const fragment = await encodeShare(system());
    const payload = sharePayload(`#${fragment}`)!;
    expect(await decodeShare("n'importe quoi")).toEqual({ ok: false, error: 'INVALID_LINK' });
    expect(await decodeShare('x.abc')).toEqual({ ok: false, error: 'INVALID_LINK' });
    expect(await decodeShare('z.@@@')).toEqual({ ok: false, error: 'INVALID_LINK' });
    // Lien tronqué par une messagerie : la décompression échoue.
    expect(await decodeShare(payload.slice(0, payload.length / 2))).toEqual({
      ok: false,
      error: 'INVALID_LINK',
    });
  });

  it("passe par les mêmes validations que l'import JSON (version, invariants)", async () => {
    const future = { ...system(), schemaVersion: 9 } as unknown as Play;
    const bytes = new TextEncoder().encode(JSON.stringify(future));
    const raw = btoa(String.fromCharCode(...bytes))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    expect(await decodeShare(`j.${raw}`)).toEqual({ ok: false, error: 'UNKNOWN_VERSION' });
    const notJson = btoa('{oups').replace(/=+$/, '');
    expect(await decodeShare(`j.${notJson}`)).toEqual({ ok: false, error: 'INVALID_JSON' });
  });
});
