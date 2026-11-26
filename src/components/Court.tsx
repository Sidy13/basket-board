import { memo } from 'react';
import type { CourtType } from '../domain/types';
import { COURT_SIZE } from '../rendering/coords';
import { FIBA, freeThrowDashedArc, halfCourtPaths, HALF_TRANSFORMS } from '../rendering/court/fiba';
import styles from './Court.module.css';

const HALF_PATHS = halfCourtPaths();
const FT_DASHED = freeThrowDashedArc();

function HalfCourt({ transform }: { transform: string }) {
  const cx = FIBA.width / 2;
  return (
    <g transform={transform || undefined}>
      {HALF_PATHS.map((d) => (
        <path key={d} d={d} className={styles.line} />
      ))}
      <path d={FT_DASHED} className={`${styles.line} ${styles.dashed}`} />
      <circle cx={cx} cy={FIBA.basketFromBaseline} r={FIBA.rimRadius} className={styles.rim} />
    </g>
  );
}

/** Terrain FIBA en mètres. Purement décoratif : aucun événement. */
function CourtComponent({ type }: { type: CourtType }) {
  const { w, h } = COURT_SIZE[type];
  return (
    <g className={styles.court} aria-hidden="true">
      <rect x={0} y={0} width={w} height={h} className={styles.floor} />
      {HALF_TRANSFORMS[type].map((tr) => (
        <HalfCourt key={tr || 'half'} transform={tr} />
      ))}
      <rect x={0} y={0} width={w} height={h} className={styles.boundary} />
      {type === 'full' && <line x1={w / 2} y1={0} x2={w / 2} y2={h} className={styles.line} />}
    </g>
  );
}

export const Court = memo(CourtComponent);
