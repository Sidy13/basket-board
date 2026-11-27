import { memo, type PointerEvent } from 'react';
import type { Player, Point } from '../domain/types';
import { TOKEN_HIT_RADIUS, TOKEN_RADIUS } from '../rendering/coords';
import { crossPath } from '../rendering/markers';
import { tokenText, type TokenStyle } from '../rendering/tokenText';
import { Ball } from './Ball';
import styles from './GhostToken.module.css';

interface Props {
  player: Player;
  /** Dernière position du joueur, en mètres. */
  at: Point;
  interactive: boolean;
  tokenStyle: TokenStyle;
  /** Le joueur a la balle une fois l'ardoise jouée. */
  hasBall: boolean;
  onToolStart: (e: PointerEvent<SVGElement>, playerId: string) => void;
}

/** Position du joueur après ses déplacements : point de départ du tracé suivant. */
function GhostTokenComponent({ player, at, interactive, tokenStyle, hasBall, onToolStart }: Props) {
  return (
    <g
      className={`${styles.ghost} ${styles[player.teamId]} ${interactive ? styles.interactive : ''}`}
      transform={`translate(${at.x} ${at.y})`}
      onPointerDown={
        interactive
          ? (e) => {
              e.stopPropagation();
              onToolStart(e, player.id);
            }
          : undefined
      }
      data-ghost-id={player.id}
    >
      <circle r={TOKEN_HIT_RADIUS} className={styles.hit} />
      {tokenStyle === 'crosses' ? (
        <path d={crossPath()} className={styles.cross} />
      ) : (
        <>
          <circle r={TOKEN_RADIUS} className={styles.body} />
          <text className={styles.label} dy="0.02">
            {tokenText(player.position, tokenStyle)}
          </text>
        </>
      )}
      {hasBall && <Ball faded />}
    </g>
  );
}

export const GhostToken = memo(GhostTokenComponent);
