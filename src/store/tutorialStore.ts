// Tutoriel de premier lancement : actif ou non, étape affichée, panneaux à rétablir à la fermeture.
import { create } from 'zustand';
import type { Play } from '../domain/types';
import type { History } from './history';
import type { SidePanel } from './uiStore';

interface TutorialState {
  active: boolean;
  index: number;
  /** Panneaux latéraux avant le tutoriel (il en ouvre pour les montrer, tablette). */
  panelsBefore: Record<SidePanel, boolean> | null;
  /** Ardoise du coach mise de côté pendant que « Exemple Tuto » est affiché (rétablie à la fermeture). */
  boardBefore: { history: History<Play>; openId: string | null; baseline: string | null } | null;
}

export const useTutorialStore = create<TutorialState>(() => ({
  active: false,
  index: 0,
  panelsBefore: null,
  boardBefore: null,
}));
