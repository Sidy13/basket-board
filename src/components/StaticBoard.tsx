import { useMemo } from 'react';
import { finalHolder } from '../domain/possession';
import { lastPosition } from '../domain/positions';
import type { Play } from '../domain/types';
import { actionShape } from '../rendering/actionShapes';
import { toMeters, viewBox } from '../rendering/coords';
import type { TokenStyle } from '../rendering/tokenText';
import { ActionPath } from './ActionPath';
import { Court } from './Court';
import { GhostToken } from './GhostToken';
import { PlayerToken } from './PlayerToken';
import { StepBadge } from './StepBadge';

const noop = () => undefined;

/**
 * Ardoise figée (impression, PDF) : même rendu que le plateau, mêmes composants, sans
 * interaction ni sélection.
 */
export function StaticBoard({ play, tokenStyle }: { play: Play; tokenStyle: TokenStyle }) {
  const type = play.court.type;
  const shapes = useMemo(
    () =>
      play.actions.flatMap((action) => {
        const shape = actionShape(play, action, type);
        return shape ? [{ action, shape }] : [];
      }),
    [play, type],
  );
  const ghosts = useMemo(
    () =>
      play.players.flatMap((p) => {
        const last = lastPosition(play, p.id);
        if (!last || (last.x === p.start.x && last.y === p.start.y)) return [];
        return [{ player: p, at: toMeters(last, type) }];
      }),
    [play, type],
  );
  const ghostIds = new Set(ghosts.map((g) => g.player.id));
  const endHolder = finalHolder(play);
  const teamOf = new Map(play.players.map((p) => [p.id, p.teamId]));

  return (
    <svg
      viewBox={viewBox(type)}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={play.title}
    >
      <Court type={type} />
      {ghosts.map(({ player, at }) => (
        <GhostToken
          key={player.id}
          player={player}
          at={at}
          interactive={false}
          tokenStyle={tokenStyle}
          ball={player.id === endHolder ? 'final' : null}
          onToolStart={noop}
        />
      ))}
      {shapes.map(({ action, shape }) => (
        <ActionPath
          key={action.id}
          actionId={action.id}
          type={action.type}
          shape={shape}
          teamId={teamOf.get(action.playerId) ?? 'offense'}
          selected={false}
          invalid={false}
          interactive={false}
          playState={null}
          hideBar={false}
          onSelect={noop}
        />
      ))}
      {play.players.map((p) => (
        <PlayerToken
          key={p.id}
          player={p}
          courtType={type}
          selected={false}
          tokenStyle={tokenStyle}
          ball={
            p.id === play.initialBallHolderId
              ? 'initial'
              : p.id === endHolder && !ghostIds.has(p.id)
                ? 'final'
                : null
          }
          drawing={false}
          onSelect={noop}
          onMove={noop}
          onToolStart={noop}
        />
      ))}
      {shapes.map(({ action, shape }) => (
        <StepBadge
          key={action.id}
          actionId={action.id}
          step={action.step}
          at={shape.badge}
          selected={false}
          invalid={false}
          dim={false}
          onSelect={noop}
        />
      ))}
    </svg>
  );
}
