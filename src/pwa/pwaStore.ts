// État de l'application installable (M7) : réseau, invitation à installer, aide iPad.
import { create } from 'zustand';

/** Événement Chrome / Edge / Android (absent des types du DOM). */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PwaState {
  online: boolean;
  /** Invitation à installer gardée pour le bouton « Installer » (Chrome, Edge, Android). */
  installPrompt: BeforeInstallPromptEvent | null;
  /** Safari iPad / iPhone hors écran d'accueil : pas d'invitation, on explique le geste. */
  iosHint: boolean;
}

export const usePwaStore = create<PwaState>(() => ({
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  installPrompt: null,
  iosHint: false,
}));
