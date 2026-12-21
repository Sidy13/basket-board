import { usePlaybackStore, SPEEDS, type Speed } from '../playback/playbackStore';
import { usePlayStore } from '../store/playStore';
import { t, type MessageKey } from '../i18n';
import { StepViewBar } from './StepViewBar';
import styles from './PlaybackControls.module.css';
import { Icon } from './Icon';

const SPEED_LABEL: Record<Speed, MessageKey> = {
  0.5: 'playback.speedHalf',
  1: 'playback.speedNormal',
  2: 'playback.speedDouble',
};

/** Lecture, pause, retour au début, étape +/-, curseur, vitesse (CLAUDE.md 8.8 et 8.9). */
export function PlaybackControls() {
  const status = usePlaybackStore((s) => s.status);
  const time = usePlaybackStore((s) => s.t);
  const duration = usePlaybackStore((s) => s.duration);
  const speed = usePlaybackStore((s) => s.speed);
  const cursor = usePlaybackStore((s) => s.cursor);
  const total = usePlaybackStore((s) => s.timeline?.stepBounds.length ?? 0);
  const showPaths = usePlaybackStore((s) => s.showPaths);
  const manual = usePlaybackStore((s) => s.manual);
  const pb = usePlaybackStore.getState();
  const hasActions = usePlayStore((s) => s.play.actions.length > 0);
  const active = status !== 'idle';

  const mainLabel =
    status === 'playing'
      ? t('playback.pause')
      : status === 'ended'
        ? t('playback.replay')
        : status === 'paused'
          ? manual
            ? t('playback.manualNext')
            : t('playback.resume')
          : t('playback.play');
  const mainIcon = status === 'playing' ? 'pause' : status === 'ended' ? 'replay' : 'play';

  return (
    <div
      className={`${styles.bar} ${active ? styles.active : ''}`}
      role="toolbar"
      aria-label={t('playback.controls')}
      data-tour="playback"
    >
      {active && (
        <>
          <button
            type="button"
            className={`tap ${styles.icon}`}
            aria-label={t('playback.rewind')}
            title={t('playback.rewind')}
            onClick={() => pb.seek(0)}
          >
            <Icon name="rewind" />
          </button>
          <button
            type="button"
            className={`tap ${styles.icon}`}
            aria-label={t('playback.prev')}
            title={t('playback.prev')}
            onClick={pb.prevStep}
          >
            <Icon name="prev" />
          </button>
        </>
      )}
      <button
        type="button"
        className={`tap ${styles.main}`}
        disabled={!active && !hasActions}
        aria-label={mainLabel}
        onClick={pb.toggle}
      >
        <Icon name={mainIcon} />
        {!active && <span>{mainLabel}</span>}
      </button>
      {active && (
        <>
          <button
            type="button"
            className={`tap ${styles.icon}`}
            aria-label={t('playback.next')}
            title={t('playback.next')}
            onClick={pb.nextStep}
          >
            <Icon name="next" />
          </button>
          <input
            className={styles.slider}
            type="range"
            min={0}
            max={duration}
            step={0.01}
            value={Math.min(time, duration)}
            aria-label={t('playback.progress')}
            onChange={(e) => pb.seek(Number(e.target.value))}
          />
          <span className={styles.step} aria-live="polite">
            {cursor ? t('playback.stepOf', { step: cursor.step, total }) : ''}
          </span>
        </>
      )}
      <div className={styles.segmented} role="radiogroup" aria-label={t('playback.speed')}>
        {SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={speed === s}
            className={`tap ${styles.segment}`}
            onClick={() => pb.setSpeed(s)}
          >
            {t(SPEED_LABEL[s])}
          </button>
        ))}
      </div>
      {!active && <StepViewBar />}
      {active && (
        <>
          <button
            type="button"
            className={`tap ${styles.toggle}`}
            aria-pressed={showPaths}
            onClick={() => pb.setShowPaths(!showPaths)}
          >
            {t('playback.paths')}
          </button>
          <span className={styles.spacer} />
          <span className={styles.badge}>{t('playback.readOnly')}</span>
          <button type="button" className={`tap ${styles.stop}`} onClick={pb.stop}>
            <Icon name="close" />
            {t('playback.stop')}
          </button>
        </>
      )}
    </div>
  );
}
