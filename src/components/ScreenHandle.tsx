import { useRef, useState, type PointerEvent } from 'react';
import type { Point } from '../domain/types';
import { clientToMeters } from '../rendering/coords';
import { barAngleToward, barDirection } from '../rendering/markers';
import { t } from '../i18n';
import styles from './ScreenHandle.module.css';

/** Distance du centre de l'écran à la poignée, en mètres (tient dans la marge du terrain). */
const REACH = 0.95;

interface Props {
  /** Courbe de l'écran, en mètres. */
  path: Point[];
  angle: number;
  /** Angle en cours de réglage (null : geste terminé ou annulé). */
  onPreview: (angle: number | null) => void;
  onCommit: (angle: number) => void;
}

/** Poignée de l'écran sélectionné : on la tire pour tourner la barre (règle 41). */
export function ScreenHandle({ path, angle, onPreview, onCommit }: Props) {
  const drag = useRef<{ pointerId: number; angle: number } | null>(null);
  /** Pendant le geste, la poignée reste du côté du doigt (la barre est symétrique). */
  const [finger, setFinger] = useState<Point | null>(null);
  const tip = path[path.length - 1];
  const axis = barDirection(path, angle);
  if (!tip || !axis) return null;
  const side = finger && (finger.x - tip.x) * axis.x + (finger.y - tip.y) * axis.y < 0 ? -1 : 1;
  const at = { x: tip.x + axis.x * side * REACH, y: tip.y + axis.y * side * REACH };

  const end = (e: PointerEvent<SVGGElement>, commit: boolean) => {
    const current = drag.current;
    if (!current || current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    drag.current = null;
    setFinger(null);
    onPreview(null);
    if (commit) onCommit(current.angle);
  };

  return (
    <g
      className={styles.handle}
      role="button"
      aria-label={t('screen.handle')}
      data-screen-handle=""
      onPointerDown={(e) => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { pointerId: e.pointerId, angle };
      }}
      onPointerMove={(e) => {
        const current = drag.current;
        const svg = e.currentTarget.ownerSVGElement;
        if (!current || current.pointerId !== e.pointerId || !svg) return;
        e.stopPropagation();
        const point = clientToMeters(svg, e.clientX, e.clientY);
        if (!point) return;
        current.angle = barAngleToward(path, point);
        setFinger(point);
        onPreview(current.angle);
      }}
      onPointerUp={(e) => end(e, true)}
      onPointerCancel={(e) => end(e, false)}
    >
      <line className={styles.stem} x1={tip.x} y1={tip.y} x2={at.x} y2={at.y} />
      <g transform={`translate(${at.x} ${at.y})`} data-screen-knob="">
        <circle r={0.55} className={styles.hit} />
        <circle r={0.3} className={styles.knob} />
        <path className={styles.arrow} d="M -0.13 0.02 A 0.13 0.13 0 1 0 -0.02 -0.13" />
        <path className={styles.arrowHead} d="M -0.1 -0.13 L 0.04 -0.22 L 0.03 -0.04 Z" />
      </g>
    </g>
  );
}
