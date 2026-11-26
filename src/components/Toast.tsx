import { useUiStore } from '../store/uiStore';
import { t } from '../i18n';
import styles from './Toast.module.css';

export function Toast() {
  const message = useUiStore((s) => s.message);
  const dismiss = useUiStore((s) => s.dismiss);
  if (!message) return null;
  return (
    <div
      className={`${styles.toast} ${message.kind === 'info' ? styles.info : ''}`}
      role={message.kind === 'error' ? 'alert' : 'status'}
      onClick={dismiss}
    >
      {t(message.key, message.params)}
    </div>
  );
}
