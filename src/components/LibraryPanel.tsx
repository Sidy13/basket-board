import type { KeyboardEvent } from 'react';
import { useLibraryStore, type LibraryTab } from '../store/libraryStore';
import { t } from '../i18n';
import { PlaybooksTab } from './PlaybooksTab';
import { SystemsTab } from './SystemsTab';
import styles from './LibraryPanel.module.css';
import { Icon } from './Icon';

const TABS: LibraryTab[] = ['systems', 'playbooks'];
const TAB_LABEL = { systems: 'library.tabSystems', playbooks: 'library.tabPlaybooks' } as const;

/** Bibliothèque (CLAUDE.md 3.1 et M6) : onglets Systèmes et Playbooks. */
function LibraryDrawer() {
  const items = useLibraryStore((s) => s.items);
  const tab = useLibraryStore((s) => s.tab);
  const setTab = useLibraryStore((s) => s.setTab);
  const setPanelOpen = useLibraryStore((s) => s.setPanelOpen);

  const close = () => setPanelOpen(false);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    }
  };

  return (
    <div className={styles.backdrop} onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <section
        className={styles.drawer}
        role="dialog"
        aria-modal="true"
        aria-label={t('library.title')}
        onKeyDown={onKeyDown}
      >
        <header className={styles.header}>
          <h2 className={styles.title}>{t('library.title')}</h2>
          <span className={styles.count}>{t('library.count', { count: items.length })}</span>
          <button
            type="button"
            className={`tap ${styles.close}`}
            aria-label={t('library.close')}
            onClick={close}
          >
            <Icon name="close" />
          </button>
        </header>
        <div className={styles.tabs} role="tablist" aria-label={t('library.tabs')}>
          {TABS.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`tap ${styles.tab}`}
              onClick={() => setTab(id)}
            >
              {t(TAB_LABEL[id])}
            </button>
          ))}
        </div>
        {tab === 'systems' ? <SystemsTab /> : <PlaybooksTab />}
      </section>
    </div>
  );
}

export function LibraryPanel() {
  const open = useLibraryStore((s) => s.panelOpen);
  return open ? <LibraryDrawer /> : null;
}
