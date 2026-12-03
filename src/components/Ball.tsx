import { TOKEN_RADIUS } from '../rendering/coords';
import { t } from '../i18n';
import styles from './Ball.module.css';

export const BALL_RADIUS = 0.24;
/** Décalage du ballon par rapport au centre du jeton (en haut à droite). */
export const BALL_OFFSET = TOKEN_RADIUS * 0.78;
const OFFSET = BALL_OFFSET;

interface Props {
  /** Porteur à la fin de l'ardoise (affiché estompé), plutôt que porteur initial. */
  faded?: boolean;
}

/** Petit ballon orange accroché à un jeton (coordonnées locales du jeton). */
export function Ball({ faded = false }: Props) {
  return (
    <g
      className={`${styles.ball} ${faded ? styles.faded : ''}`}
      transform={`translate(${OFFSET} ${-OFFSET})`}
      role="img"
      aria-label={t('ball.aria')}
      data-ball={faded ? 'final' : 'initial'}
    >
      <circle r={BALL_RADIUS} className={styles.body} />
      <path
        className={styles.seam}
        d={`M ${-BALL_RADIUS} 0 H ${BALL_RADIUS} M 0 ${-BALL_RADIUS} V ${BALL_RADIUS}`}
      />
    </g>
  );
}
