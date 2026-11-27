import { memo, useRef, useState, type PointerEvent } from 'react';
import type { CourtType, Player, Point } from '../domain/types';
import { clampPoint } from '../domain/rules';
import { clientToNormalized } from '../rendering/boardHandle';
import { TOKEN_HIT_RADIUS, TOKEN_RADIUS, toMeters } from '../rendering/coords';
import { crossPath } from '../rendering/markers';
import { tokenText, type TokenStyle } from '../rendering/tokenText';
import { t } from '../i18n';
import { Ball } from './Ball';
import styles from './PlayerToken.module.css';

interface Props {
  player: Player;
  courtType: CourtType;
  selected: boolean;
  tokenStyle: TokenStyle;
  /** Ballon affiché : porteur initial, ou porteur final (estompé). */
  ball: 'initial' | 'final' | null;
  /** Outil actif autre que Sélection : l'appui est confié à l'outil au lieu d'un glisser. */
  drawing: boolean;
  onSelect: (id: string) => void;
  onMove: (id: string, to: Point) => void;
  onToolStart: (e: PointerEvent<SVGElement>, playerId: string) => void;
}

const DRAG_THRESHOLD_PX = 4;

function PlayerTokenComponent({
  player,
  courtType,
  selected,
  tokenStyle,
  ball,
  drawing,
  onSelect,
  onMove,
  onToolStart,
}: Props) {
  // Position d'aperçu pendant le glisser : locale, pour ne pas toucher le store à chaque pointermove.
  const [dragPos, setDragPos] = useState<Point | null>(null);
  const origin = useRef<{ x: number; y: number; id: number } | null>(null);

  const onPointerDown = (e: PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    if (drawing) {
      onToolStart(e, player.id);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    origin.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };

  const onPointerMove = (e: PointerEvent<SVGGElement>) => {
    const o = origin.current;
    if (!o || o.id !== e.pointerId) return;
    if (!dragPos && Math.hypot(e.clientX - o.x, e.clientY - o.y) < DRAG_THRESHOLD_PX) return;
    const n = clientToNormalized(e.clientX, e.clientY);
    if (n) setDragPos(clampPoint(n));
  };

  const finish = (e: PointerEvent<SVGGElement>, commit: boolean) => {
    if (origin.current?.id !== e.pointerId) return;
    origin.current = null;
    if (commit) {
      if (dragPos) onMove(player.id, dragPos);
      else onSelect(player.id);
    }
    setDragPos(null);
  };

  const m = toMeters(dragPos ?? player.start, courtType);
  const teamClass = player.teamId === 'offense' ? styles.offense : styles.defense;

  return (
    <g
      className={`${styles.token} ${teamClass} ${selected ? styles.selected : ''} ${dragPos ? styles.dragging : ''} ${drawing ? styles.drawing : ''}`}
      transform={`translate(${m.x} ${m.y})`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => finish(e, true)}
      onPointerCancel={(e) => finish(e, false)}
      role="button"
      aria-label={`${t(`team.${player.teamId}`)} ${t(`position.${player.position}`)}`}
      aria-pressed={selected}
      data-player-id={player.id}
    >
      <circle r={TOKEN_HIT_RADIUS} className={styles.hit} />
      {selected && <circle r={TOKEN_RADIUS + 0.22} className={styles.ring} />}
      {tokenStyle === 'crosses' ? (
        <path d={crossPath()} className={styles.cross} data-token-style="cross" />
      ) : (
        <>
          <circle r={TOKEN_RADIUS} className={styles.body} />
          <text className={styles.label} dy="0.02">
            {tokenText(player.position, tokenStyle)}
          </text>
        </>
      )}
      {ball && <Ball faded={ball === 'final'} />}
    </g>
  );
}

export const PlayerToken = memo(PlayerTokenComponent);
