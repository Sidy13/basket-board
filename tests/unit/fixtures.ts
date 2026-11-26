import { createEmptyPlay } from '../../src/domain/play';
import type { Play, Player, Position, TeamId } from '../../src/domain/types';

export const NOW = '2026-11-26T12:00:00.000Z';

export function emptyPlay(court: 'half' | 'full' = 'half'): Play {
  return createEmptyPlay('play-1', NOW, court);
}

export function player(
  id: string,
  teamId: TeamId,
  position: Position,
  start = { x: 0.5, y: 0.5 },
): Player {
  return { id, teamId, position, start };
}
