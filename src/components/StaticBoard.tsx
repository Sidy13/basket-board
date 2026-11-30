import { useMemo } from 'react';
import { stepSnapshot } from '../domain/printPages';
import type { Play } from '../domain/types';
import { actionShape } from '../rendering/actionShapes';
import { viewBox } from '../rendering/coords';
import type { TokenStyle } from '../rendering/tokenText';
import { ActionPath } from './ActionPath';
import { Court } from './Court';
import { PlayerToken } from './PlayerToken';
import { StepBadge } from './StepBadge';

const noop = () => undefined;

/**
 * Ardoise figée (impression, PDF) : même rendu que le plateau, mêmes composants, sans
 * interaction ni sélection. Elle montre une étape (joueurs à leur place du début de l'étape,
 * ses seules courbes), ou le placement de départ d'un système sans action (step null).
 */
export function StaticBoard({
  play,
  step,
  tokenStyle,
}: {
  play: Play;
  step: number | null;
  tokenStyle: TokenStyle;
}) {
  const type = play.court.type;
  const { players, holderId, actions } = useMemo(
    () =>
      step === null
        ? { players: play.players, holderId: play.initialBallHolderId, actions: [] }
        : stepSnapshot(play, step),
    [play, step],
  );
  // Les formes se calculent sur l'ardoise entière : une passe relie les positions d'arrivée.
  const shapes = useMemo(
    () =>
      actions.flatMap((action) => {
        const shape = actionShape(play, action, type);
        return shape ? [{ action, shape }] : [];
      }),
    [play, actions, type],
  );
  const teamOf = new Map(play.players.map((p) => [p.id, p.teamId]));

  return (
    <svg
      viewBox={viewBox(type)}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={play.title}
    >
      <Court type={type} />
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
          hideBar={false}
          onSelect={noop}
        />
      ))}
      {players.map((p) => (
        <PlayerToken
          key={p.id}
          player={p}
          courtType={type}
          selected={false}
          tokenStyle={tokenStyle}
          ball={p.id === holderId ? 'initial' : null}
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
          onSelect={noop}
        />
      ))}
    </svg>
  );
}
