import { memo, type PointerEvent } from 'react';
import type { Player, Point } from '../domain/types';
import { TOKEN_HIT_RADIUS, TOKEN_RADIUS } from '../rendering/coords';
import { crossPath } from '../rendering/markers';
import { tokenText, type TokenStyle } from '../rendering/tokenText';
import { Ball } from './Ball';
import styles from './GhostToken.module.css';
import tokenStyles from './PlayerToken.module.css';

interface Props {
  player: Player;
  /** Dernière position du joueur, en mètres. */
  at: Point;
  interactive: boolean;
  tokenStyle: TokenStyle;
  /** Balle : pleine si le joueur l'a à l'étape affichée, estompée si c'est en fin d'ardoise. */
  ball: 'initial' | 'final' | null;
  /** En vue d'une étape : le jeton tient lieu de joueur, dessiné plein comme au départ. */
  solid?: boolean;
  selected?: boolean;
  onSelect?: (playerId: string) => void;
  onToolStart: (e: PointerEvent<SVGElement>, playerId: string) => void;
}

/**
 * Joueur affiché ailleurs qu'à sa position de départ : fantôme en pointillés (fin de parcours,
 * poignée du tracé suivant) ou, en vue d'une étape, jeton plein à sa position du moment.
 */
function GhostTokenComponent(props: Props) {
  const { player, at, interactive, tokenStyle, ball, solid, selected, onSelect } = props;
  const { onToolStart } = props;
  const look = solid ? tokenStyles : styles;
  const base = solid
    ? `${styles.solid} ${tokenStyles[player.teamId]}`
    : `${styles.ghost} ${styles[player.teamId]}`;
  const cursor = interactive ? styles.interactive : onSelect ? styles.selectable : '';
  return (
    <g
      className={`${base} ${cursor}`}
      transform={`translate(${at.x} ${at.y})`}
      onPointerDown={
        interactive || onSelect
          ? (e) => {
              e.stopPropagation();
              if (interactive) onToolStart(e, player.id);
              else onSelect?.(player.id);
            }
          : undefined
      }
      data-ghost-id={player.id}
    >
      <circle r={TOKEN_HIT_RADIUS} className={styles.hit} />
      {selected && <circle r={TOKEN_RADIUS + 0.22} className={tokenStyles.ring} />}
      {tokenStyle === 'crosses' ? (
        <path d={crossPath()} className={look.cross} />
      ) : (
        <>
          <circle r={TOKEN_RADIUS} className={look.body} />
          <text className={look.label} dy="0.02">
            {tokenText(player.position, tokenStyle)}
          </text>
        </>
      )}
      {ball && <Ball faded={ball === 'final'} />}
    </g>
  );
}

export const GhostToken = memo(GhostTokenComponent);
