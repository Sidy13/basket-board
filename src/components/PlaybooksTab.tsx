import { useMemo, useRef } from 'react';
import { PRESET_PLAYBOOKS, presetPlaybookId } from '../content/presets';
import type { Playbook } from '../domain/playbook';
import { exportPlaybookPdf } from '../store/exportCommands';
import { library, useLibraryStore } from '../store/libraryStore';
import {
  addToPlaybook,
  deletePlaybookCmd,
  exportPlaybookJson,
  importPlaybookFiles,
  movePlaybookItem,
  newPlaybook,
  removeFromPlaybook,
  renamePlaybookCmd,
} from '../store/playbookCommands';
import { openSystem } from '../store/libraryCommands';
import { installPreset } from '../store/presetCommands';
import { t } from '../i18n';
import { Icon } from './Icon';
import { PlayThumbnail } from './PlayThumbnail';
import styles from './LibraryPanel.module.css';

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

/** Formats d'export d'un playbook : JSON (le playbook et ses systèmes) ou PDF (à imprimer). */
function ExportChips({ playbook }: { playbook: Playbook }) {
  const empty = playbook.playIds.length === 0;
  return (
    <>
      <span className={styles.groupLabel} aria-hidden="true">
        {t('library.exportGroup')}
      </span>
      <div className={styles.chips} role="group" aria-label={t('library.exportGroup')}>
        <button
          type="button"
          className={`tap ${styles.chip}`}
          disabled={empty}
          aria-label={t('playbook.exportPlaybookJson')}
          onClick={() => exportPlaybookJson(playbook.id)}
        >
          {t('library.formatJson')}
        </button>
        <button
          type="button"
          className={`tap ${styles.chip}`}
          disabled={empty}
          aria-label={t('library.exportPdf')}
          onClick={() => void exportPlaybookPdf(playbook.id)}
        >
          {t('library.formatPdf')}
        </button>
      </div>
    </>
  );
}

/** Détail d'un playbook : ordre des pages (règle 35), retrait, ajout de systèmes, export PDF. */
function PlaybookEditor({ playbook }: { playbook: Playbook }) {
  const items = useLibraryStore((s) => s.items);
  const editPlaybook = useLibraryStore((s) => s.editPlaybook);
  const plays = useMemo(
    () => new Map(items.map((i) => [i.id, library.get(i.id)] as const)),
    [items],
  );
  const titleOf = (id: string) => {
    const r = plays.get(id);
    return r?.ok ? r.value.title || t('library.untitled') : id;
  };
  const inside = new Set(playbook.playIds);
  const addable = items.filter((i) => i.summary && !inside.has(i.id));
  const last = playbook.playIds.length - 1;

  return (
    <>
      <button
        type="button"
        className={`tap ${styles.link} ${styles.back}`}
        onClick={() => editPlaybook(null)}
      >
        <Icon name="back" size={14} />
        {t('playbook.back')}
      </button>
      <h3 className={styles.heading} data-playbook-title="">
        {playbook.title}
      </h3>
      <div className={styles.tools}>
        <ExportChips playbook={playbook} />
        <button
          type="button"
          className={`tap ${styles.tool}`}
          onClick={() => void renamePlaybookCmd(playbook.id)}
        >
          {t('library.rename')}
        </button>
        <button
          type="button"
          className={`tap ${styles.link} ${styles.dangerLink}`}
          onClick={() => void deletePlaybookCmd(playbook.id)}
        >
          {t('library.delete')}
        </button>
      </div>

      <h4 className={styles.subtitle}>{t('playbook.contents')}</h4>
      {playbook.playIds.length === 0 && <p className={styles.empty}>{t('playbook.noPlays')}</p>}
      <ol className={styles.list} aria-label={t('playbook.contents')}>
        {playbook.playIds.map((id, i) => {
          const r = plays.get(id);
          const title = titleOf(id);
          return (
            <li key={id} className={styles.row} data-playbook-play={id}>
              <span className={styles.order}>{i + 1}</span>
              <div className={styles.rowThumb}>
                {r?.ok && (
                  <PlayThumbnail play={r.value} label={t('library.thumbnail', { title })} />
                )}
              </div>
              <span className={`${styles.rowTitle} ${styles.rowTitleWrap}`}>{title}</span>
              <button
                type="button"
                className={`tap ${styles.icon} ${styles.playIcon}`}
                disabled={!r?.ok}
                aria-label={t('playbook.review', { title })}
                onClick={() => void openSystem(id, true)}
              >
                <Icon name="play" />
              </button>
              <button
                type="button"
                className={`tap ${styles.icon}`}
                disabled={i === 0}
                aria-label={t('playbook.moveUp', { title })}
                onClick={() => movePlaybookItem(playbook.id, i, i - 1)}
              >
                <Icon name="up" />
              </button>
              <button
                type="button"
                className={`tap ${styles.icon}`}
                disabled={i === last}
                aria-label={t('playbook.moveDown', { title })}
                onClick={() => movePlaybookItem(playbook.id, i, i + 1)}
              >
                <Icon name="down" />
              </button>
              <button
                type="button"
                className={`tap ${styles.link} ${styles.dangerLink}`}
                aria-label={t('playbook.remove', { title })}
                onClick={() => removeFromPlaybook(playbook.id, id)}
              >
                {t('playbook.removeShort')}
              </button>
            </li>
          );
        })}
      </ol>

      <h4 className={styles.subtitle}>{t('playbook.addTitle')}</h4>
      {addable.length === 0 && <p className={styles.empty}>{t('playbook.allAdded')}</p>}
      <ul className={styles.list} aria-label={t('playbook.addTitle')}>
        {addable.map((item) => {
          const title = item.summary?.title || t('library.untitled');
          return (
            <li key={item.id} className={styles.row}>
              <span className={styles.rowTitle}>{title}</span>
              <button
                type="button"
                className={`tap ${styles.action}`}
                aria-label={t('playbook.addAria', { title })}
                onClick={() => addToPlaybook(playbook.id, [item.id])}
              >
                + {t('playbook.add')}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Onglet Playbooks : liste, création, ou détail du playbook ouvert. */
export function PlaybooksTab() {
  const playbooks = useLibraryStore((s) => s.playbooks);
  const editingId = useLibraryStore((s) => s.editingPlaybookId);
  const editPlaybook = useLibraryStore((s) => s.editPlaybook);
  const editing = playbooks.find((p) => p.id === editingId);
  const fileInput = useRef<HTMLInputElement>(null);
  if (editing) return <PlaybookEditor playbook={editing} />;

  return (
    <>
      <div className={styles.tools}>
        <button
          type="button"
          className={`tap ${styles.tool} ${styles.primary}`}
          onClick={() => void newPlaybook()}
        >
          + {t('playbook.new')}
        </button>
        <span className={styles.actionsSpacer} />
        <button
          type="button"
          className={`tap ${styles.tool} ${styles.import}`}
          onClick={() => fileInput.current?.click()}
        >
          <Icon name="upload" size={14} />
          {t('playbook.importButton')}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          multiple
          hidden
          aria-label={t('playbook.importButton')}
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = '';
            if (files.length > 0) void importPlaybookFiles(files);
          }}
        />
      </div>
      <details className={styles.help}>
        <summary>{t('playbook.jsonHelp.title')}</summary>
        <p>{t('playbook.jsonHelp.export')}</p>
        <p>{t('playbook.jsonHelp.import')}</p>
        <p>{t('playbook.jsonHelp.safe')}</p>
      </details>
      {playbooks.length === 0 && <p className={styles.empty}>{t('playbook.empty')}</p>}
      <ul className={styles.list}>
        {playbooks.map((pb) => (
          <li
            key={pb.id}
            className={`${styles.item} ${styles.plain}`}
            data-playbook-id={pb.id}
            aria-label={pb.title}
          >
            <div className={styles.info}>
              <strong className={styles.name}>{pb.title}</strong>
              <span className={styles.date}>
                {t('playbook.meta', {
                  count: pb.playIds.length,
                  date: dateFormat.format(new Date(pb.updatedAt)),
                })}
              </span>
            </div>
            <div className={styles.actions}>
              <button
                type="button"
                className={`tap ${styles.action} ${styles.primary}`}
                onClick={() => editPlaybook(pb.id)}
              >
                {t('playbook.open')}
              </button>
              <ExportChips playbook={pb} />
              <span className={styles.actionsSpacer} />
              <button
                type="button"
                className={`tap ${styles.link} ${styles.dangerLink}`}
                onClick={() => void deletePlaybookCmd(pb.id)}
              >
                {t('library.delete')}
              </button>
            </div>
          </li>
        ))}
      </ul>

      <h4 className={styles.subtitle}>{t('preset.title')}</h4>
      <ul className={styles.list} aria-label={t('preset.title')}>
        {PRESET_PLAYBOOKS.map((preset) => {
          const installed = playbooks.some((p) => p.id === presetPlaybookId(preset));
          return (
            <li
              key={preset.slug}
              className={`${styles.item} ${styles.plain}`}
              data-preset={preset.slug}
              aria-label={preset.title}
            >
              <div className={styles.info}>
                <strong className={styles.name}>{preset.title}</strong>
                <span className={styles.date}>
                  {t('preset.systems', { count: preset.specs.length })}
                </span>
                <span className={styles.date}>{preset.description}</span>
              </div>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={`tap ${styles.action} ${installed ? '' : styles.primary}`}
                  disabled={installed}
                  onClick={() => installPreset(preset.slug)}
                >
                  {installed ? t('preset.installed') : t('preset.install')}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
