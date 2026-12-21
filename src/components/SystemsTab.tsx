import { useMemo, useRef } from 'react';
import { duplicateTitles, matchesQuery, normalizeTitle } from '../persistence/library';
import { exportCurrentPdf, exportCurrentVideo } from '../store/exportCommands';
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
import { shareCurrent } from '../store/shareCommands';
import { t } from '../i18n';
import { Icon } from './Icon';
import { PlayThumbnail } from './PlayThumbnail';
import styles from './LibraryPanel.module.css';

/** Exports de l'ardoise en cours : libellé court dans le groupe, nom complet pour l'accessibilité. */
const EXPORTS = [
  { label: 'library.formatJson', name: 'library.exportJson', run: () => exportCurrentJson() },
  { label: 'library.formatPng', name: 'library.exportPng', run: () => void exportCurrentPng() },
  { label: 'library.formatPdf', name: 'library.exportPdf', run: () => void exportCurrentPdf() },
  {
    label: 'library.formatVideo',
    name: 'library.exportVideo',
    run: () => void exportCurrentVideo(),
  },
] as const;

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

/**
 * Onglet Systèmes : rechercher, ouvrir, revoir, dupliquer, renommer, supprimer ;
 * nouvelle ardoise, enregistrer sous, import / export de l'ardoise courante.
 */
export function SystemsTab() {
  const items = useLibraryStore((s) => s.items);
  const query = useLibraryStore((s) => s.query);
  const openId = useLibraryStore((s) => s.openId);
  const setQuery = useLibraryStore((s) => s.setQuery);
  const fileInput = useRef<HTMLInputElement>(null);

  // Chaque système est relu pour sa miniature : une entrée illisible est isolée (règle 31).
  const loaded = useMemo(() => new Map(items.map((i) => [i.id, library.get(i.id)])), [items]);
  const twins = useMemo(() => duplicateTitles(items), [items]);
  const visible = items.filter(
    (i) => !query.trim() || (i.summary !== null && matchesQuery(i.summary.title, query)),
  );

  return (
    <>
      <div className={styles.tools}>
        <button type="button" className={`tap ${styles.tool}`} onClick={() => void newBoard()}>
          {t('library.new')}
        </button>
        <button type="button" className={`tap ${styles.tool}`} onClick={() => void saveAs()}>
          {t('library.saveAs')}
        </button>
        <button type="button" className={`tap ${styles.tool}`} onClick={() => void shareCurrent()}>
          {t('share.button')}
        </button>
      </div>
      <div className={styles.tools}>
        <span className={styles.groupLabel} aria-hidden="true">
          {t('library.exportGroup')}
        </span>
        <div className={styles.chips} role="group" aria-label={t('library.exportGroup')}>
          {EXPORTS.map(({ label, name, run }) => (
            <button
              key={name}
              type="button"
              className={`tap ${styles.chip}`}
              aria-label={t(name)}
              onClick={run}
            >
              {t(label)}
            </button>
          ))}
        </div>
        <span className={styles.actionsSpacer} />
        <button
          type="button"
          className={`tap ${styles.tool} ${styles.import}`}
          onClick={() => fileInput.current?.click()}
        >
          <Icon name="upload" size={14} />
          {t('library.importJson')}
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
      <details className={styles.help}>
        <summary>{t('library.jsonHelp.title')}</summary>
        <p>{t('library.jsonHelp.intro')}</p>
        <ul>
          <li>{t('library.jsonHelp.keep')}</li>
          <li>{t('library.jsonHelp.send')}</li>
          <li>{t('library.jsonHelp.restore')}</li>
        </ul>
        <p>{t('library.jsonHelp.note')}</p>
      </details>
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
                    className={`tap ${styles.link} ${styles.dangerLink}`}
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
                  className={`tap ${styles.action} ${styles.primary}`}
                  onClick={() => void openSystem(item.id)}
                >
                  {t('library.open')}
                </button>
                <button
                  type="button"
                  className={`tap ${styles.action}`}
                  onClick={() => void openSystem(item.id, true)}
                >
                  <Icon name="play" size={14} />
                  {t('library.review')}
                </button>
                <span className={styles.actionsSpacer} />
                <button
                  type="button"
                  className={`tap ${styles.link}`}
                  onClick={() => duplicateSystem(item.id)}
                >
                  {t('library.duplicate')}
                </button>
                <button
                  type="button"
                  className={`tap ${styles.link}`}
                  onClick={() => void renameSystem(item.id)}
                >
                  {t('library.rename')}
                </button>
                <button
                  type="button"
                  className={`tap ${styles.link} ${styles.dangerLink}`}
                  onClick={() => void deleteSystem(item.id, title)}
                >
                  {t('library.delete')}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
