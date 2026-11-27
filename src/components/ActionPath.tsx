import { memo, type PointerEvent } from 'react';
import type { ActionType, TeamId } from '../domain/types';
import type { ActionShape } from '../rendering/actionShapes';
import styles from './ActionPath.module.css';

/** Pendant la lecture : étape déjà jouée, en cours, ou à venir. */
export type PlayState = 'past' | 'current' | 'future';

interface Props {
  actionId: string;
  type: ActionType;
  shape: ActionShape;
  teamId: TeamId;
  selected: boolean;
  /** Action incohérente (règle 24) : affichée en couleur d'alerte. */
  invalid: boolean;
  /** Faux pendant le dessin : le tracé ne doit pas voler le doigt aux jetons fantômes. */
  interactive: boolean;
  playState: PlayState | null;
  /** Règle 22 : la barre d'écran n'apparaît qu'à la fin de la courbe du poseur. */
  hideBar: boolean;
  /** additive : Maj / Ctrl / Cmd, pour ajouter à la sélection. */
  onSelect: (actionId: string, additive: boolean) => void;
}

/**
 * Rend une action selon les conventions des playbooks : déplacement (trait plein + flèche),
 * dribble (ondulé + flèche), passe (pointillé + flèche), écran (trait terminé par une barre).
 */
function ActionPathComponent({
  actionId,
  type,
  shape,
  teamId,
  selected,
  invalid,
  interactive,
  playState,
  hideBar,
  onSelect,
}: Props) {
  const onPointerDown = (e: PointerEvent<SVGPathElement>) => {
    e.stopPropagation();
    onSelect(actionId, e.shiftKey || e.ctrlKey || e.metaKey);
  };

  return (
    <g
      className={`${styles.action} ${styles[teamId]} ${styles[type]} ${invalid ? styles.invalid : ''} ${selected ? styles.selected : ''} ${playState ? styles[playState] : ''}`}
      data-action-id={actionId}
      data-action-type={type}
    >
      {shape.link && (
        <line
          className={styles.link}
          x1={shape.link[0].x}
          y1={shape.link[0].y}
          x2={shape.link[1].x}
          y2={shape.link[1].y}
        />
      )}
      <path d={shape.line} className={styles.line} />
      {shape.head && <polygon points={shape.head} className={styles.head} />}
      {shape.bar && !hideBar && (
        <line
          className={styles.bar}
          data-screen-bar=""
          x1={shape.bar[0].x}
          y1={shape.bar[0].y}
          x2={shape.bar[1].x}
          y2={shape.bar[1].y}
        />
      )}
      <path
        d={shape.hit}
        className={`${styles.hit} ${interactive ? '' : styles.inert}`}
        onPointerDown={interactive ? onPointerDown : undefined}
      />
    </g>
  );
}

export const ActionPath = memo(ActionPathComponent);
