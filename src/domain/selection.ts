// Sélection de plusieurs actions, toutes de la même étape (CLAUDE.md 9, « Sélection multiple »).
import type { Play } from './types';

export function selectionStep(play: Play, ids: readonly string[]): number | null {
  return play.actions.find((a) => ids.includes(a.id))?.step ?? null;
}

/**
 * Ajoute ou retire une action de la sélection. Une action d'une autre étape commence une
 * nouvelle sélection.
 */
export function toggleSelection(play: Play, ids: readonly string[], actionId: string): string[] {
  const action = play.actions.find((a) => a.id === actionId);
  if (!action) return [...ids];
  if (ids.includes(actionId)) return ids.filter((id) => id !== actionId);
  const step = selectionStep(play, ids);
  return step === action.step ? [...ids, actionId] : [actionId];
}
