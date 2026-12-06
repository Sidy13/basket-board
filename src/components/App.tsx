import { useEffect, useRef } from 'react';
import { usePlaybackStore } from '../playback/playbackStore';
import { deleteSelection, undoRedo } from '../store/commands';
import { useDialogStore } from '../store/dialogStore';
import { usePlayStore } from '../store/playStore';
import { saveCurrent } from '../store/libraryCommands';
import { useLibraryStore } from '../store/libraryStore';
import { useTutorialStore } from '../store/tutorialStore';
import { useUiStore } from '../store/uiStore';
import { Board } from './Board';
import { Dialog } from './Dialog';
import { ExportProgress } from './ExportProgress';
import { LibraryPanel } from './LibraryPanel';
import { PanelTab } from './PanelTab';
import { PlaybackControls } from './PlaybackControls';
import { PlaybackNote } from './PlaybackNote';
import { PlayerPalette } from './PlayerPalette';
import { PrintView } from './PrintView';
import { SelectionPanel } from './SelectionPanel';
import { StepPanel } from './StepPanel';
import { Toast } from './Toast';
import { Toolbar } from './Toolbar';
import { Tutorial } from './Tutorial';
import { COMPACT_LAYOUT, useMediaQuery } from './useMediaQuery';
import styles from './App.module.css';

function useKeyboardShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      // Le tutoriel gère son propre clavier (Échap, flèches) et fige l'ardoise.
      if (useTutorialStore.getState().active) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      // Une boîte de dialogue ou la bibliothèque ouverte gère son propre clavier.
      if (useDialogStore.getState().request || useLibraryStore.getState().panelOpen) return;
      if (mod && key === 's') {
        e.preventDefault();
        if (usePlaybackStore.getState().status === 'idle') void saveCurrent();
        return;
      }
      // Règle 23 : pendant la lecture, aucun raccourci d'édition. Échap quitte la lecture.
      const playback = usePlaybackStore.getState();
      if (playback.status !== 'idle') {
        if (e.key === 'Escape') playback.stop();
        return;
      }
      if (mod && key === 'z') {
        e.preventDefault();
        undoRedo(e.shiftKey ? 'redo' : 'undo');
      } else if (mod && key === 'y') {
        e.preventDefault();
        undoRedo('redo');
      } else if (e.key === 'Escape') {
        const ui = useUiStore.getState();
        ui.setPassFrom(null);
        ui.select(null);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteSelection();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

/** Règle 23 : pendant la lecture, les panneaux d'édition sont inertes (ni clic, ni clavier). */
function useInert<T extends HTMLElement>(inert: boolean) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (ref.current) ref.current.inert = inert;
  }, [inert]);
  return ref;
}

export function App() {
  useKeyboardShortcuts();
  const playing = usePlaybackStore((s) => s.status !== 'idle');
  const sideRef = useInert<HTMLElement>(playing);
  const stepsRef = useInert<HTMLElement>(playing);
  const tabs = useMediaQuery(COMPACT_LAYOUT);
  const panels = useUiStore((s) => s.panels);
  // Sur tablette, la note de l'étape se lit dans la colonne des étapes : elle s'ouvre le temps de la lecture.
  const hasStepNotes = usePlayStore((s) => (s.play.stepNotes?.length ?? 0) > 0);
  const openedByPlayback = useRef(false);
  useEffect(() => {
    const ui = useUiStore.getState();
    if (playing && tabs && hasStepNotes && !ui.panels.steps) {
      ui.setPanel('steps', true);
      openedByPlayback.current = true;
    } else if (!playing && openedByPlayback.current) {
      openedByPlayback.current = false;
      ui.setPanel('steps', false);
    }
  }, [playing, tabs, hasStepNotes]);
  return (
    <div className={styles.app}>
      <Toolbar />
      <main className={styles.main}>
        <aside
          ref={sideRef}
          id="panel-players"
          className={`${styles.side} ${playing ? styles.locked : ''}`}
          hidden={tabs && !panels.players}
        >
          <PlayerPalette />
          <hr className={styles.sep} />
          <SelectionPanel />
        </aside>
        <div className={styles.boardCol} data-tour="board">
          <div className={styles.boardWrap} data-tour="court">
            <Board />
            {tabs && <PanelTab panel="players" />}
            {tabs && <PanelTab panel="steps" />}
          </div>
          <PlaybackControls />
        </div>
        <div className={styles.stepsCol} data-tour="steps-col" hidden={tabs && !panels.steps}>
          <PlaybackNote />
          <aside
            ref={stepsRef}
            id="panel-steps"
            data-tour="steps"
            className={`${styles.steps} ${playing ? styles.locked : ''}`}
            hidden={tabs && !panels.steps}
          >
            <StepPanel />
          </aside>
        </div>
      </main>
      <LibraryPanel />
      <Dialog />
      <ExportProgress />
      <Toast />
      <Tutorial />
      <PrintView />
    </div>
  );
}
