// Boîtes de dialogue modales (choix à plusieurs boutons, saisie d'un titre). Remplacent
// window.confirm quand il faut plus de deux réponses (règle 29 : enregistrer / abandonner / annuler).
import { create } from 'zustand';

export interface DialogChoice {
  id: string;
  label: string;
  tone?: 'primary' | 'danger' | 'neutral';
}

export interface DialogRequest {
  title: string;
  message?: string;
  /** Champ texte (ex : titre du système), prérempli ; en lecture seule pour un lien à copier. */
  input?: { label: string; value: string; readOnly?: boolean };
  choices: DialogChoice[];
}

/** choice = null si la boîte est fermée (Échap, clic à côté). */
export interface DialogResult {
  choice: string | null;
  text: string;
}

interface DialogState {
  request: DialogRequest | null;
  /** Incrémenté à chaque ouverture (remonte le formulaire avec ses valeurs initiales). */
  seq: number;
  resolve: ((r: DialogResult) => void) | null;
  close: (result: DialogResult) => void;
}

export const useDialogStore = create<DialogState>((set, get) => ({
  request: null,
  seq: 0,
  resolve: null,
  close: (result) => {
    const { resolve } = get();
    set({ request: null, resolve: null });
    resolve?.(result);
  },
}));

export function openDialog(request: DialogRequest): Promise<DialogResult> {
  // Une seule boîte à la fois : la précédente est annulée.
  useDialogStore.getState().resolve?.({ choice: null, text: '' });
  return new Promise((resolve) =>
    useDialogStore.setState((s) => ({ request, resolve, seq: s.seq + 1 })),
  );
}
