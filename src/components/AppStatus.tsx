import { install } from '../pwa/register';
import { usePwaStore } from '../pwa/pwaStore';
import { t } from '../i18n';
import styles from './Toolbar.module.css';

/** Barre d'outils : témoin « Hors ligne » et bouton « Installer » (M7). */
export function AppStatus() {
  const online = usePwaStore((s) => s.online);
  const installable = usePwaStore((s) => s.installPrompt !== null || s.iosHint);
  return (
    <>
      {!online && (
        <span className={styles.offline} role="status" title={t('pwa.offlineHint')}>
          {t('pwa.offline')}
        </span>
      )}
      {installable && (
        <button
          type="button"
          className={`tap ${styles.secondary}`}
          title={t('pwa.installHint')}
          onClick={() => void install()}
        >
          {t('pwa.install')}
        </button>
      )}
    </>
  );
}
