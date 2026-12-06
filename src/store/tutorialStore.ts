// Tutoriel de premier lancement : actif ou non, étape affichée, ardoise d'entraînement, gestes faits,
// et ce qu'il faut rétablir à la fermeture (ardoise du coach, panneaux).
import { create } from 'zustand';
import type { Play } from '../domain/types';
import type { History } from './history';
import type { SidePanel } from './uiStore';

interface TutorialState {
  active: boolean;
  index: number;
  /** Panneaux latéraux avant le tutoriel (il en ouvre pour les montrer, tablette). */
  panelsBefore: Record<SidePanel, boolean> | null;
  /** Ardoise du coach mise de côté pendant le tutoriel (rétablie à la fermeture). */
  boardBefore: { history: History<Play>; openId: string | null; baseline: string | null } | null;
  /** Ardoise affichée : celle où le coach s'exerce, ou « Exemple Tuto » (null : pas encore posée). */
  board: 'practice' | 'example' | null;
  /** Ardoise d'entraînement, gardée quand on passe à « Exemple Tuto » (pour revenir en arrière). */
  practice: Play | null;
  /** Gestes réussis (une fois réussis, ils le restent : on peut revenir en arrière sans les refaire). */
  done: Record<string, boolean>;
}

export const useTutorialStore = create<TutorialState>(() => ({
  active: false,
  index: 0,
  panelsBefore: null,
  boardBefore: null,
  board: null,
  practice: null,
  done: {},
}));
