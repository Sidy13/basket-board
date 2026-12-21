import { useMemo } from 'react';
import { clampStepView } from '../domain/stepView';
import type { CourtType } from '../domain/types';
import { clearAll, switchCourt, undoRedo } from '../store/commands';
import { usePlaybackStore } from '../playback/playbackStore';
import { isDirty, useLibraryStore } from '../store/libraryStore';
import { saveCurrent } from '../store/libraryCommands';
import { usePlayStore } from '../store/playStore';
import { useUiStore, type Tool } from '../store/uiStore';
import { startTutorial } from '../store/tutorialCommands';
import { t } from '../i18n';
import { AppStatus } from './AppStatus';
import { Icon } from './Icon';
import { Logo } from './Logo';
import styles from './Toolbar.module.css';

const COURTS: CourtType[] = ['half', 'full'];
const TOOLS: Tool[] = ['select', 'move', 'pass', 'screen', 'shot'];

/**
 * En-tête sur deux lignes. En haut : l'application, les actions (Bibliothèque, Enregistrer)
 * puis le titre du système en cours. En dessous : le dessin. Chaque famille a son propre style :
 * bouton d'action, outil (choix exclusif), interrupteur, réglage du terrain, action discrète.
 */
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
  const stepView = useUiStore((s) => s.stepView);
  /** Une seule étape affichée : les tracés y vont, « Même étape » ne s'applique pas. */
  const isolated = typeof clampStepView(play, stepView) === 'number';
  /** Règle 29 : modifications non enregistrées. */
  const dirty = useMemo(() => isDirty(play, baseline), [play, baseline]);
  const openLibrary = () => {
    const lib = useLibraryStore.getState();
    lib.refresh();
    lib.setPanelOpen(true);
  };

  return (
    <header className={styles.header}>
      <div className={styles.topRow}>
        <h1 className={styles.brand}>
          <span className={styles.logo}>
            <Logo size={30} />
          </span>
          {t('app.title')}
        </h1>
        <AppStatus />
        <button
          type="button"
          className={`tap ${styles.secondary}`}
          data-tour="library"
          onClick={openLibrary}
        >
          <Icon name="library" />
          {t('library.title')}
        </button>
        <button
          type="button"
          className={`tap ${styles.primary}`}
          data-tour="save"
          disabled={locked}
          title={`${t('library.save')} (Ctrl+S)`}
          onClick={() => void saveCurrent()}
        >
          <Icon name="save" />
          {t('library.save')}
        </button>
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
            />
          )}
        </div>
        <button
          type="button"
          className={`tap ${styles.help}`}
          data-tour="help"
          aria-label={t('tour.help')}
          title={t('tour.helpHint')}
          onClick={startTutorial}
        >
          <Icon name="help" size={16} />
        </button>
      </div>

      <div className={styles.toolRow}>
        <div
          className={styles.tools}
          role="radiogroup"
          aria-label={t('toolbar.tools')}
          data-tour="tools"
        >
          {TOOLS.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={tool === id}
              className={`tap ${styles.tool}`}
              disabled={locked}
              onClick={() => setTool(id)}
            >
              <span className={styles.toolIcon}>
                <Icon name={id} size={15} />
              </span>
              {t(`tool.${id}`)}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={`tap ${styles.toggle}`}
          aria-pressed={stepMode === 'same'}
          data-tour="same-step"
          disabled={locked || isolated}
          title={t(isolated ? 'stepMode.isolatedHint' : 'stepMode.sameHint')}
          onClick={() => setStepMode(stepMode === 'same' ? 'next' : 'same')}
        >
          <span className={styles.switch} aria-hidden="true" />
          {t('stepMode.same')}
        </button>
        <div className={styles.history}>
          <button
            type="button"
            className={`tap ${styles.iconButton}`}
            disabled={locked || !canUndo}
            aria-label={t('toolbar.undo')}
            title={`${t('toolbar.undo')} (Ctrl+Z)`}
            onClick={() => undoRedo('undo')}
          >
            <Icon name="undo" size={18} />
          </button>
          <button
            type="button"
            className={`tap ${styles.iconButton}`}
            disabled={locked || !canRedo}
            aria-label={t('toolbar.redo')}
            title={`${t('toolbar.redo')} (Ctrl+Shift+Z)`}
            onClick={() => undoRedo('redo')}
          >
            <Icon name="redo" size={18} />
          </button>
        </div>
        <span className={styles.spacer} />
        <div className={styles.courts} role="radiogroup" aria-label={t('court.label')}>
          {COURTS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={courtType === c}
              className={`tap ${styles.court}`}
              disabled={locked}
              onClick={() => switchCourt(c)}
            >
              {t(`court.${c}`)}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={`tap ${styles.clear}`}
          disabled={locked}
          aria-label={t('toolbar.clear')}
          title={t('toolbar.clear')}
          onClick={clearAll}
        >
          <Icon name="trash" size={15} />
          <span className={styles.clearText}>{t('toolbar.clear')}</span>
        </button>
      </div>
    </header>
  );
}
