import { useMemo, useRef, type KeyboardEvent } from 'react';
import { duplicateTitles, matchesQuery, normalizeTitle } from '../persistence/library';
import { library, useLibraryStore } from '../store/libraryStore';
import {
  deleteSystem,
  duplicateSystem,
  exportCurrentJson,
  exportCurrentPng,
  importJsonFile,
  newBoard,
  openSystem,
  renameSystem,
  saveAs,
} from '../store/libraryCommands';
import { t } from '../i18n';
import { PlayThumbnail } from './PlayThumbnail';
import styles from './LibraryPanel.module.css';

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

/**
 * Bibliothèque de systèmes (CLAUDE.md 3.1) : rechercher, ouvrir, revoir, dupliquer, renommer,
 * supprimer ; nouvelle ardoise, enregistrer sous, import / export.
 */
function LibraryDrawer() {
  const items = useLibraryStore((s) => s.items);
  const query = useLibraryStore((s) => s.query);
  const openId = useLibraryStore((s) => s.openId);
  const setQuery = useLibraryStore((s) => s.setQuery);
  const setPanelOpen = useLibraryStore((s) => s.setPanelOpen);
  const fileInput = useRef<HTMLInputElement>(null);

  // Chaque système est relu pour sa miniature : une entrée illisible est isolée (règle 31).
  const loaded = useMemo(() => new Map(items.map((i) => [i.id, library.get(i.id)])), [items]);
  const twins = useMemo(() => duplicateTitles(items), [items]);
  const visible = items.filter(
    (i) => !query.trim() || (i.summary !== null && matchesQuery(i.summary.title, query)),
  );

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
            className={styles.close}
            aria-label={t('library.close')}
            onClick={close}
          >
            ✕
          </button>
        </header>
        <div className={styles.tools}>
          <button type="button" className={styles.tool} onClick={() => void newBoard()}>
            {t('library.new')}
          </button>
          <button type="button" className={styles.tool} onClick={() => void saveAs()}>
            {t('library.saveAs')}
          </button>
          <button type="button" className={styles.tool} onClick={() => fileInput.current?.click()}>
            {t('library.importJson')}
          </button>
          <button type="button" className={styles.tool} onClick={exportCurrentJson}>
            {t('library.exportJson')}
          </button>
          <button type="button" className={styles.tool} onClick={() => void exportCurrentPng()}>
            {t('library.exportPng')}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            hidden
            aria-label={t('library.importJson')}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void importJsonFile(file);
            }}
          />
        </div>
        <input
          className={styles.search}
          type="search"
          value={query}
          placeholder={t('library.search')}
          aria-label={t('library.search')}
          onChange={(e) => setQuery(e.target.value)}
        />
        {items.length === 0 && <p className={styles.empty}>{t('library.empty')}</p>}
        {items.length > 0 && visible.length === 0 && (
          <p className={styles.empty}>{t('library.noResult', { query })}</p>
        )}
        <ul className={styles.list}>
          {visible.map((item) => {
            const result = loaded.get(item.id);
            const play = result?.ok ? result.value : null;
            const error =
              item.error ??
              (result && !result.ok && result.error !== 'NOT_FOUND' ? result.error : null);
            const title = item.summary?.title ?? item.id;
            if (!play || error) {
              return (
                <li
                  key={item.id}
                  className={`${styles.item} ${styles.broken}`}
                  data-system-id={item.id}
                >
                  <div className={styles.info}>
                    <strong className={styles.name}>{title}</strong>
                    <span className={styles.warning}>
                      {t('library.unreadableItem', {
                        reason: t(`library.reason.${error ?? 'INVALID_PLAY'}`),
                      })}
                    </span>
                  </div>
                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={`${styles.action} ${styles.danger}`}
                      onClick={() => void deleteSystem(item.id, title)}
                    >
                      {t('library.delete')}
                    </button>
                  </div>
                </li>
              );
            }
            return (
              <li
                key={item.id}
                className={`${styles.item} ${item.id === openId ? styles.current : ''}`}
                data-system-id={item.id}
                aria-label={title}
              >
                <div className={styles.thumb}>
                  <PlayThumbnail play={play} label={t('library.thumbnail', { title })} />
                </div>
                <div className={styles.info}>
                  <strong className={styles.name}>{title}</strong>
                  <span className={styles.date}>
                    {t('library.updated', { date: dateFormat.format(new Date(play.updatedAt)) })}
                  </span>
                  <span className={styles.badges}>
                    {item.id === openId && (
                      <span className={styles.badge}>{t('library.badgeOpen')}</span>
                    )}
                    {twins.has(normalizeTitle(title)) && (
                      <span className={`${styles.badge} ${styles.twin}`}>
                        {t('library.badgeDuplicate')}
                      </span>
                    )}
                  </span>
                </div>
                <div className={styles.actions}>
                  <button
                    type="button"
                    className={`${styles.action} ${styles.primary}`}
                    onClick={() => void openSystem(item.id)}
                  >
                    {t('library.open')}
                  </button>
                  <button
                    type="button"
                    className={styles.action}
                    onClick={() => void openSystem(item.id, true)}
                  >
                    ▶ {t('library.review')}
                  </button>
                  <button
                    type="button"
                    className={styles.action}
                    onClick={() => duplicateSystem(item.id)}
                  >
                    {t('library.duplicate')}
                  </button>
                  <button
                    type="button"
                    className={styles.action}
                    onClick={() => void renameSystem(item.id)}
                  >
                    {t('library.rename')}
                  </button>
                  <button
                    type="button"
                    className={`${styles.action} ${styles.danger}`}
                    onClick={() => void deleteSystem(item.id, title)}
                  >
                    {t('library.delete')}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

export function LibraryPanel() {
  const open = useLibraryStore((s) => s.panelOpen);
  return open ? <LibraryDrawer /> : null;
}
