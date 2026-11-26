import { memo, useMemo } from 'react';
import type { Play } from '../domain/types';
import { actionShape } from '../rendering/actionShapes';
import { TOKEN_RADIUS, toMeters, viewBox } from '../rendering/coords';
import { Court } from './Court';
import styles from './PlayThumbnail.module.css';

/** Miniature calculée à partir du Play (rien n'est stocké en image), sans interaction. */
function PlayThumbnailComponent({ play, label }: { play: Play; label: string }) {
  const type = play.court.type;
  const teamOf = useMemo(() => new Map(play.players.map((p) => [p.id, p.teamId])), [play]);
  const shapes = useMemo(
    () =>
      play.actions.flatMap((a) => {
        const shape = actionShape(play, a, type);
        return shape ? [{ a, shape }] : [];
      }),
    [play, type],
  );
  return (
    <svg className={styles.thumb} viewBox={viewBox(type)} role="img" aria-label={label}>
      <Court type={type} />
      {shapes.map(({ a, shape }) => (
        <g
          key={a.id}
          className={`${styles.action} ${styles[teamOf.get(a.playerId) ?? 'offense']} ${styles[a.type]}`}
        >
          <path d={shape.line} className={styles.line} />
          {shape.head && <polygon points={shape.head} className={styles.head} />}
          {shape.bar && (
            <line
              x1={shape.bar[0].x}
              y1={shape.bar[0].y}
              x2={shape.bar[1].x}
              y2={shape.bar[1].y}
              className={styles.line}
            />
          )}
        </g>
      ))}
      {play.players.map((p) => {
        const m = toMeters(p.start, type);
        return (
          <circle
            key={p.id}
            cx={m.x}
            cy={m.y}
            r={TOKEN_RADIUS}
            className={styles[`token-${p.teamId}`]}
          />
        );
      })}
    </svg>
  );
}

export const PlayThumbnail = memo(PlayThumbnailComponent);
