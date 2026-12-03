import { stepNote } from '../domain/steps';
import { usePlaybackStore } from '../playback/playbackStore';
import { usePlayStore } from '../store/playStore';
import { t } from '../i18n';
import styles from './PlaybackNote.module.css';

/**
 * Pendant la lecture, la note de l'étape en cours s'affiche en haut de la colonne des étapes,
 * sur le côté du terrain : on la lit au moment où l'étape se joue (règle 46).
 */
export function PlaybackNote() {
  const status = usePlaybackStore((s) => s.status);
  const step = usePlaybackStore((s) => s.cursor?.step ?? null);
  const note = usePlayStore((s) => (step === null ? null : stepNote(s.play, step)));
  if (status === 'idle' || step === null || !note) return null;
  return (
    <div className={styles.note} role="status" aria-live="polite" data-playback-note="">
      <span className={styles.step}>{t('steps.step', { step })}</span>
      <p className={styles.text}>{note}</p>
    </div>
  );
}
