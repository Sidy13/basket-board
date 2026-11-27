// Progression d'un export long (vidéo), avec annulation.
import { create } from 'zustand';

interface ExportState {
  /** Avancement 0..1, ou null si aucun export en cours. */
  progress: number | null;
  controller: AbortController | null;
  cancel: () => void;
}

export const useExportStore = create<ExportState>((set, get) => ({
  progress: null,
  controller: null,
  cancel: () => {
    get().controller?.abort();
    set({ progress: null, controller: null });
  },
}));
