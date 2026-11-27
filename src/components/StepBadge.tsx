import { memo, type PointerEvent } from 'react';
import type { Point } from '../domain/types';
import { BADGE_RADIUS } from '../rendering/markers';
import { t } from '../i18n';
import styles from './StepBadge.module.css';

interface Props {
  actionId: string;
  step: number;
  at: Point;
  selected: boolean;
  /** Action incohérente (règle 24). */
  invalid: boolean;
  /** Pendant la lecture : pastille d'une étape jouée ou à venir. */
  dim: boolean;
  /** additive : Maj / Ctrl / Cmd, pour ajouter à la sélection. */
  onSelect: (actionId: string, additive: boolean) => void;
}

function StepBadgeComponent({ actionId, step, at, selected, invalid, dim, onSelect }: Props) {
  const onPointerDown = (e: PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    onSelect(actionId, e.shiftKey || e.ctrlKey || e.metaKey);
  };
  return (
    <g
      className={`${styles.badge} ${selected ? styles.selected : ''} ${invalid ? styles.invalid : ''} ${dim ? styles.dim : ''}`}
      transform={`translate(${at.x} ${at.y})`}
      onPointerDown={onPointerDown}
      role="button"
      aria-label={t('action.badge', { step })}
      data-step-badge={actionId}
      data-invalid={invalid || undefined}
    >
      <circle r={BADGE_RADIUS + 0.25} className={styles.hit} />
      <circle r={BADGE_RADIUS} className={styles.disc} />
      <text className={styles.label} dy="0.02">
        {step}
      </text>
    </g>
  );
}

export const StepBadge = memo(StepBadgeComponent);
