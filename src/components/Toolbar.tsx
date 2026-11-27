import { useMemo } from 'react';
import type { CourtType } from '../domain/types';
import { clearAll, switchCourt, undoRedo } from '../store/commands';
import { usePlaybackStore } from '../playback/playbackStore';
import { isDirty, useLibraryStore } from '../store/libraryStore';
import { saveCurrent } from '../store/libraryCommands';
import { usePlayStore } from '../store/playStore';
import { useUiStore, type Tool } from '../store/uiStore';
import { t } from '../i18n';
import { AppStatus } from './AppStatus';
import styles from './Toolbar.module.css';

const COURTS: CourtType[] = ['half', 'full'];
const TOOLS: Tool[] = ['select', 'move', 'pass', 'screen'];

export function Toolbar() {
  const courtType = usePlayStore((s) => s.play.court.type);
  const canUndo = usePlayStore((s) => s.history.past.length > 0);
  const canRedo = usePlayStore((s) => s.history.future.length > 0);
  const tool = useUiStore((s) => s.tool);
  const setTool = useUiStore((s) => s.setTool);
  const stepMode = useUiStore((s) => s.stepMode);
  const setStepMode = useUiStore((s) => s.setStepMode);
  /** Règle 23 : édition désactivée pendant la lecture. */
  const locked = usePlaybackStore((s) => s.status !== 'idle');
  const play = usePlayStore((s) => s.play);
  const baseline = useLibraryStore((s) => s.baseline);
  const title = play.title;
  /** Règle 29 : modifications non enregistrées. */
  const dirty = useMemo(() => isDirty(play, baseline), [play, baseline]);
  const openLibrary = () => {
    const lib = useLibraryStore.getState();
    lib.refresh();
    lib.setPanelOpen(true);
  };

  return (
    <header className={styles.toolbar}>
      <h1 className={styles.title}>{t('app.title')}</h1>
      <AppStatus />
      <div className={styles.system}>
        <span className={styles.systemName} data-system-title="">
          {title || t('library.untitled')}
        </span>
        {dirty && (
          <span
            className={styles.dirty}
            role="img"
            aria-label={t('library.unsavedMark')}
            title={t('library.unsavedMark')}
            data-dirty=""
          >
            ●
          </span>
        )}
        <button
          type="button"
          className={styles.button}
          disabled={locked}
          title={`${t('library.save')} (Ctrl+S)`}
          onClick={() => void saveCurrent()}
        >
          {t('library.save')}
        </button>
        <button type="button" className={styles.button} onClick={openLibrary}>
          {t('library.title')}
        </button>
      </div>
      <div className={styles.segmented} role="radiogroup" aria-label={t('toolbar.tools')}>
        {TOOLS.map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={tool === id}
            className={styles.segment}
            disabled={locked}
            onClick={() => setTool(id)}
          >
            {t(`tool.${id}`)}
          </button>
        ))}
      </div>
      <button
        type="button"
        className={styles.button}
        aria-pressed={stepMode === 'same'}
        disabled={locked}
        title={t('stepMode.sameHint')}
        onClick={() => setStepMode(stepMode === 'same' ? 'next' : 'same')}
      >
        {t('stepMode.same')}
      </button>
      <div className={styles.group}>
        <button
          type="button"
          className={styles.icon}
          disabled={locked || !canUndo}
          aria-label={t('toolbar.undo')}
          title={`${t('toolbar.undo')} (Ctrl+Z)`}
          onClick={() => undoRedo('undo')}
        >
          ↶
        </button>
        <button
          type="button"
          className={styles.icon}
          disabled={locked || !canRedo}
          aria-label={t('toolbar.redo')}
          title={`${t('toolbar.redo')} (Ctrl+Shift+Z)`}
          onClick={() => undoRedo('redo')}
        >
          ↷
        </button>
      </div>
      <span className={styles.spacer} />
      <div className={styles.segmented} role="radiogroup" aria-label={t('court.label')}>
        {COURTS.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={courtType === c}
            className={styles.segment}
            disabled={locked}
            onClick={() => switchCourt(c)}
          >
            {t(`court.${c}`)}
          </button>
        ))}
      </div>
      <button type="button" className={styles.button} disabled={locked} onClick={clearAll}>
        {t('toolbar.clear')}
      </button>
    </header>
  );
}
