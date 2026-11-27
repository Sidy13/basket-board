import { describe, expect, it } from 'vitest';
import type { Action, Play } from '../../src/domain/types';
import { legendSample, legendTypes, SAMPLE_LENGTH } from '../../src/rendering/videoLegend';
import { emptyPlay } from './fixtures';

const play = (...types: Action['type'][]): Play => ({
  ...emptyPlay(),
  actions: types.map((type, i) =>
    type === 'pass'
      ? { id: `a${i}`, type, playerId: 'g', toPlayerId: 'sg', step: i + 1 }
      : { id: `a${i}`, type, playerId: 'g', path: [], step: i + 1 },
  ),
});

describe('Légende de la vidéo', () => {
  it('ne cite que les tracés présents dans le système, toujours dans le même ordre', () => {
    expect(legendTypes(play('screen', 'pass', 'screen', 'dribble'))).toEqual([
      'dribble',
      'pass',
      'screen',
    ]);
    expect(legendTypes(play('move', 'move'))).toEqual(['move']);
    expect(legendTypes(play())).toEqual([]);
  });

  it('reprend les conventions graphiques : flèche, zigzag du dribble, barre de l’écran', () => {
    expect(legendSample('move')).toMatchObject({ bar: null });
    expect(legendSample('move').head).not.toBeNull();
    // Le dribble oscille : bien plus de points que le trait droit.
    const points = (d: string) => d.split('L').length;
    expect(points(legendSample('dribble').line)).toBeGreaterThan(
      points(legendSample('pass').line) * 2,
    );
    const screen = legendSample('screen');
    expect(screen.head).toBeNull();
    expect(screen.bar?.map((p) => p.x)).toEqual([SAMPLE_LENGTH, SAMPLE_LENGTH]);
  });
});
