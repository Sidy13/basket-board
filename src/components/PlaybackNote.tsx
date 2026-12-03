import { stepNote } from '../domain/steps';
import { usePlaybackStore } from '../playback/playbackStore';
import { usePlayStore } from '../store/playStore';
import { useTutorialStore } from '../store/tutorialStore';
import { t } from '../i18n';
import styles from './PlaybackNote.module.css';

/**
 * Pendant la lecture, la note de l'étape en cours s'affiche en bas du terrain, comme un
 * sous-titre : on la lit au moment où l'étape se joue (règle 46).
 */
export function PlaybackNote() {
  const status = usePlaybackStore((s) => s.status);
  const step = usePlaybackStore((s) => s.cursor?.step ?? null);
  /** Le tutoriel pose sa bulle en bas à gauche du terrain : la note se met à droite. */
  const beside = useTutorialStore((s) => s.active);
  const note = usePlayStore((s) => (step === null ? null : stepNote(s.play, step)));
  if (status === 'idle' || step === null || !note) return null;
  return (
    <div
      className={`${styles.note} ${beside ? styles.beside : ''}`}
      role="status"
      aria-live="polite"
      data-playback-note=""
    >
      <span className={styles.step}>{t('steps.step', { step })}</span>
      <p className={styles.text}>{note}</p>
    </div>
  );
}
