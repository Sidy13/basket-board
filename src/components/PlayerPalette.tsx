import { useRef, useState, type PointerEvent } from 'react';
import { availablePositions } from '../domain/rules';
import { POSITIONS, TEAM_IDS, type Position, type TeamId } from '../domain/types';
import { clientToNormalized } from '../rendering/boardHandle';
import { isInsideCourt } from '../rendering/coords';
import { crossPath } from '../rendering/markers';
import { placeFromPalette } from '../store/commands';
import { usePlayStore } from '../store/playStore';
import { useUiStore, type PaletteItem } from '../store/uiStore';
import { positionNumber, TOKEN_STYLES, type TokenStyle } from '../rendering/tokenText';
import { t } from '../i18n';
import styles from './PlayerPalette.module.css';

const DRAG_THRESHOLD_PX = 6;

interface Drag extends PaletteItem {
  pointerId: number;
  startX: number;
  startY: number;
}

/**
 * Contenu d'un poste de la palette, dans le même style que les joueurs sur le terrain :
 * initiales, numéro ou croix. En numéros et en croix, le poste reste écrit en petit
 * (il faut savoir quel poste on pose, règle 1).
 */
function ChipFace({ position, tokenStyle }: { position: Position; tokenStyle: TokenStyle }) {
  if (tokenStyle === 'labels') return <>{position}</>;
  if (tokenStyle === 'numbers') {
    return (
      <>
        <span className={styles.number} aria-hidden="true">
          {positionNumber(position)}
        </span>
        <span className={styles.caption}>{position}</span>
      </>
    );
  }
  return (
    <>
      <svg className={styles.crossIcon} viewBox="-1 -1 2 2" aria-hidden="true">
        <path d={crossPath(0.62)} />
      </svg>
      <span className={styles.caption}>{position}</span>
    </>
  );
}

export function PlayerPalette() {
  const play = usePlayStore((s) => s.play);
  const armed = useUiStore((s) => s.armed);
  const arm = useUiStore((s) => s.arm);
  const tokenStyle = useUiStore((s) => s.tokenStyle);
  const setTokenStyle = useUiStore((s) => s.setTokenStyle);
  const faceClass =
    tokenStyle === 'crosses' ? styles.crossChip : tokenStyle === 'numbers' ? styles.stacked : '';
  const drag = useRef<Drag | null>(null);
  const [ghost, setGhost] = useState<(PaletteItem & { x: number; y: number }) | null>(null);

  const onDown = (e: PointerEvent<HTMLButtonElement>, teamId: TeamId, position: Position) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      teamId,
      position,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
    };
  };

  const onMove = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const far = Math.hypot(e.clientX - d.startX, e.clientY - d.startY) >= DRAG_THRESHOLD_PX;
    if (ghost || far)
      setGhost({ teamId: d.teamId, position: d.position, x: e.clientX, y: e.clientY });
  };

  const onUp = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    drag.current = null;
    if (ghost) {
      // Glisser-déposer : on pose si le doigt est relâché sur le terrain, sinon on annule.
      const p = clientToNormalized(e.clientX, e.clientY);
      if (p && isInsideCourt(p)) placeFromPalette(d, p);
      setGhost(null);
    } else {
      // Simple tap : on "arme" le poste, le prochain tap sur le terrain le pose.
      const same = armed?.teamId === d.teamId && armed.position === d.position;
      arm(same ? null : { teamId: d.teamId, position: d.position });
    }
  };

  const onCancel = () => {
    drag.current = null;
    setGhost(null);
  };

  return (
    <section className={styles.palette} aria-label={t('palette.title')} data-tour="palette">
      <div className={styles.styleRow}>
        <span className={styles.styleLabel} id="token-style-label">
          {t('tokenStyle.label')}
        </span>
        <div className={styles.segmented} role="radiogroup" aria-labelledby="token-style-label">
          {TOKEN_STYLES.map((style) => (
            <button
              key={style}
              type="button"
              role="radio"
              aria-checked={tokenStyle === style}
              className={`tap ${styles.segment}`}
              onClick={() => setTokenStyle(style)}
            >
              {t(`tokenStyle.${style}`)}
            </button>
          ))}
        </div>
      </div>
      {TEAM_IDS.map((teamId) => {
        const free = new Set(availablePositions(play, teamId));
        return (
          <div key={teamId} className={styles.team}>
            <h2 className={styles.teamName}>
              <span className={`${styles.swatch} ${styles[teamId]}`} />
              {t(`team.${teamId}`)}
              {free.size === 0 && (
                <span className={styles.complete}>{t('palette.teamComplete')}</span>
              )}
            </h2>
            <div className={styles.chips}>
              {POSITIONS.map((position) => {
                const isArmed = armed?.teamId === teamId && armed.position === position;
                return (
                  <button
                    key={position}
                    type="button"
                    className={`${styles.chip} ${styles[teamId]} ${faceClass} ${isArmed ? styles.armed : ''}`}
                    disabled={!free.has(position)}
                    aria-pressed={isArmed}
                    title={t(`position.${position}`)}
                    onPointerDown={(e) => onDown(e, teamId, position)}
                    onPointerMove={onMove}
                    onPointerUp={onUp}
                    onPointerCancel={onCancel}
                  >
                    <ChipFace position={position} tokenStyle={tokenStyle} />
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      <p className={styles.hint}>{t('palette.hint')}</p>
      {ghost && (
        <div
          className={`${styles.ghost} ${styles[ghost.teamId]} ${faceClass}`}
          style={{ left: ghost.x, top: ghost.y }}
          aria-hidden="true"
        >
          <ChipFace position={ghost.position} tokenStyle={tokenStyle} />
        </div>
      )}
    </section>
  );
}
