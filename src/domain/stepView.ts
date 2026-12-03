// Vue d'édition par étape (CLAUDE.md 9, « Vue par étape ») : quelles courbes montrer pendant
// qu'on met le système en place. Réglage d'affichage : le Play n'est jamais modifié, et la
// lecture comme les exports l'ignorent.
import { positionAt } from './positions';
import { holderAtStart } from './possession';
import { hasBallActionAt, hasPathActionAt, maxStep } from './steps';
import type { Action, ActionType, Play, Point } from './types';

/** Toutes les courbes, aucune, ou une seule étape (jusqu'à la prochaine, encore vide). */
export type StepView = 'all' | 'none' | number;

/** Vue réellement applicable : sans action on montre tout, au-delà de la dernière on borne. */
export function clampStepView(play: Play, view: StepView): StepView {
  if (play.actions.length === 0) return 'all';
  if (typeof view !== 'number') return view;
  return Math.min(Math.max(1, view), maxStep(play) + 1);
}

export function isActionVisible(action: Action, view: StepView): boolean {
  return view === 'all' || action.step === view;
}

/** Position du joueur au début de l'étape affichée : départ de ses courbes de cette étape. */
export function positionAtStart(play: Play, playerId: string, step: number): Point | null {
  return positionAt(play, playerId, step - 1);
}

/** Joueurs qui ont déjà bougé quand l'étape commence. */
export function movedBefore(play: Play, step: number): { playerId: string; at: Point }[] {
  return play.players.flatMap((p) => {
    const at = positionAtStart(play, p.id, step);
    return at && (at.x !== p.start.x || at.y !== p.start.y) ? [{ playerId: p.id, at }] : [];
  });
}

/** Porteur de la balle au début de l'étape affichée. */
export const holderInView = (play: Play, step: number): string | null => holderAtStart(play, step);

/**
 * Peut-on ajouter cette action à l'étape affichée (règles 5 et 17) ? En vue d'une étape, on
 * refuse au lieu de décaler : la courbe partirait d'un autre endroit que celui dessiné.
 */
export function isViewStepBusy(
  play: Play,
  type: ActionType,
  playerId: string,
  step: number,
): boolean {
  return type === 'pass' || type === 'shot'
    ? hasBallActionAt(play, step)
    : hasPathActionAt(play, playerId, step);
}
