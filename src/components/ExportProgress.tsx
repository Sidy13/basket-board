import { useExportStore } from '../store/exportStore';
import { t } from '../i18n';
import styles from './Dialog.module.css';

/** Fenêtre de progression de l'export vidéo (enregistré en temps réel), avec annulation. */
export function ExportProgress() {
  const progress = useExportStore((s) => s.progress);
  const cancel = useExportStore((s) => s.cancel);
  if (progress === null) return null;
  const percent = Math.round(progress * 100);
  return (
    <div className={styles.backdrop}>
      <div className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="export-title">
        <h2 id="export-title" className={styles.title}>
          {t('video.recording', { percent })}
        </h2>
        <progress
          className={styles.progress}
          max={100}
          value={percent}
          aria-labelledby="export-title"
        />
        <p className={styles.message}>{t('video.hint')}</p>
        <div className={styles.choices}>
          <button type="button" className={styles.choice} onClick={cancel}>
            {t('dialog.cancel')}
          </button>
        </div>
      </div>
    </div>
  );
}
