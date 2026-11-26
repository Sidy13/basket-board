import { useStrokeStore } from '../store/strokeStore';
import { toSvgPath } from '../rendering/markers';
import styles from './StrokePreview.module.css';

/** Aperçu du tracé en cours : seul composant redessiné à chaque pointermove. */
export function StrokePreview() {
  const points = useStrokeStore((s) => s.points);
  const teamId = useStrokeStore((s) => s.teamId);
  const kind = useStrokeStore((s) => s.kind);
  if (!points || points.length < 2) return null;
  return (
    <path
      d={toSvgPath(points)}
      className={`${styles.preview} ${teamId ? styles[teamId] : ''} ${kind === 'pass' ? styles.pass : ''}`}
    />
  );
}
