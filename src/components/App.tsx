import { useEffect, useRef } from 'react';
import { usePlaybackStore } from '../playback/playbackStore';
import { deleteSelection, undoRedo } from '../store/commands';
import { useDialogStore } from '../store/dialogStore';
import { saveCurrent } from '../store/libraryCommands';
import { useLibraryStore } from '../store/libraryStore';
import { useUiStore } from '../store/uiStore';
import { Board } from './Board';
import { Dialog } from './Dialog';
import { ExportProgress } from './ExportProgress';
import { LibraryPanel } from './LibraryPanel';
import { PlaybackControls } from './PlaybackControls';
import { PlayerPalette } from './PlayerPalette';
import { PrintView } from './PrintView';
import { SelectionPanel } from './SelectionPanel';
import { StepPanel } from './StepPanel';
import { Toast } from './Toast';
import { Toolbar } from './Toolbar';
import styles from './App.module.css';

function useKeyboardShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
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
  return (
    <div className={styles.app}>
      <Toolbar />
      <main className={styles.main}>
        <aside ref={sideRef} className={`${styles.side} ${playing ? styles.locked : ''}`}>
          <PlayerPalette />
          <hr className={styles.sep} />
          <SelectionPanel />
          <hr className={styles.sep} />
          <StepPanel />
        </aside>
        <div className={styles.boardCol}>
          <div className={styles.boardWrap}>
            <Board />
          </div>
          <PlaybackControls />
        </div>
      </main>
      <LibraryPanel />
      <Dialog />
      <ExportProgress />
      <Toast />
      <PrintView />
    </div>
  );
}
