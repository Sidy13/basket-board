// Tracé en cours (en mètres). Isolé dans son propre store : seul l'aperçu se redessine
// à chaque pointermove, pas le plateau (CLAUDE.md 10).
import { create } from 'zustand';
import type { Point, TeamId } from '../domain/types';

/** Courbe à main levée, ou ligne droite d'une passe vers le doigt. */
export type StrokeKind = 'path' | 'pass';

interface StrokeState {
  points: Point[] | null;
  teamId: TeamId | null;
  kind: StrokeKind;
  /** Démarre un aperçu (équipe et type fixés pour tout le geste). */
  begin: (points: Point[], teamId: TeamId | null, kind: StrokeKind) => void;
  setPoints: (points: Point[]) => void;
  clear: () => void;
}

export const useStrokeStore = create<StrokeState>((set) => ({
  points: null,
  teamId: null,
  kind: 'path',
  begin: (points, teamId, kind) => set({ points, teamId, kind }),
  setPoints: (points) => set({ points }),
  clear: () => set({ points: null, teamId: null, kind: 'path' }),
}));
