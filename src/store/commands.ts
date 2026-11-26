// Commandes d'interface qui enchaînent stores et confirmations. Les règles restent dans le domaine.
import { countClampedOnHalf, linkedActions } from '../domain/play';
import { holderAtStart, possessionIssues } from '../domain/possession';
import { defaultStep, resolveStep } from '../domain/steps';
import type { Action, ActionType, CourtType, DomainError, Play, Point } from '../domain/types';
import { t } from '../i18n';
import { nearestPlayer } from '../rendering/picking';
import { newId, usePlayStore, type CommandResult } from './playStore';
import { useUiStore, type PaletteItem, type PathTool } from './uiStore';

export const report = (r: CommandResult): boolean => {
  if (!r.ok) useUiStore.getState().notify(`error.${r.error}`);
  return r.ok;
};

export function placeFromPalette(item: PaletteItem, at: Point): boolean {
  const ok = report(usePlayStore.getState().addPlayer(item.teamId, item.position, at));
  if (ok) useUiStore.getState().arm(null);
  return ok;
}

/** Étape d'une nouvelle action (CLAUDE.md 8.2) : défaut selon le mode, puis première étape libre. */
function stepFor(play: Play, playerId: string, type: ActionType) {
  const desired = defaultStep(play, useUiStore.getState().stepMode);
  return { desired, step: resolveStep(play, playerId, desired, type) };
}

/**
 * Le joueur peut-il passer à l'étape que recevrait la nouvelle passe (règle 8) ?
 * Sert à refuser le geste dès l'appui sur le joueur.
 */
export function ballActionError(type: 'pass', playerId: string): DomainError | null {
  const { play } = usePlayStore.getState();
  const holder = holderAtStart(play, stepFor(play, playerId, type).step);
  if (holder === null) return 'NO_BALL';
  return holder === playerId ? null : 'NOT_BALL_HOLDER';
}

/** Ajoute l'action, la sélectionne (panneau pour ajuster l'étape) et signale un décalage d'étape. */
function commitAction(action: Action, desired: number): void {
  const ui = useUiStore.getState();
  if (!report(usePlayStore.getState().addAction(action))) return;
  ui.selectAction(action.id);
  if (action.step !== desired) {
    const key = action.type === 'pass' ? 'info.passBumped' : 'info.stepBumped';
    ui.notify(key, { from: desired, to: action.step }, 'info');
  }
}

/**
 * Enregistre un tracé (CLAUDE.md 8.1) : déplacement ou écran. Un déplacement du porteur devient
 * un dribble (règle 7, recalculé par le domaine). Pour un écran, le joueur le plus proche de
 * l'extrémité devient la cible (modifiable ensuite dans le panneau).
 */
export function commitPath(type: PathTool, playerId: string, path: Point[]): void {
  const { play } = usePlayStore.getState();
  const { desired, step } = stepFor(play, playerId, type);
  const id = newId();
  if (type === 'screen') {
    const end = path[path.length - 1];
    const target = end && nearestPlayer(play, end, step, play.court.type, playerId);
    commitAction(
      { id, type, playerId, step, path, ...(target ? { targetPlayerId: target } : {}) },
      desired,
    );
    return;
  }
  const dribble = holderAtStart(play, step) === playerId;
  commitAction({ id, type: dribble ? 'dribble' : 'move', playerId, step, path }, desired);
}

/** Enregistre une passe (CLAUDE.md 8.3). Le domaine vérifie porteur et receveur. */
export function commitPass(fromId: string, toId: string): void {
  const { play } = usePlayStore.getState();
  const { desired, step } = stepFor(play, fromId, 'pass');
  commitAction({ id: newId(), type: 'pass', playerId: fromId, toPlayerId: toId, step }, desired);
}

/**
 * Règle 24 : une suppression ou un changement de porteur peut rendre des passes incohérentes. On ne les supprime pas en cascade, on prévient (et la liste "À corriger" les montre).
 */
function warnIfPossessionBroken(before: Play): void {
  const count =
    possessionIssues(usePlayStore.getState().play).length - possessionIssues(before).length;
  if (count > 0) useUiStore.getState().notify('info.possessionBroken', { count });
}

/** Donne la balle au départ à ce joueur, ou la lui retire (règle 6). */
export function toggleBall(playerId: string): void {
  const { play, setBallHolder } = usePlayStore.getState();
  const next = play.initialBallHolderId === playerId ? null : playerId;
  if (report(setBallHolder(next))) warnIfPossessionBroken(play);
}

export function setScreenTarget(actionId: string, targetId: string | null): void {
  report(usePlayStore.getState().setScreenTarget(actionId, targetId));
}

export function deletePlayer(playerId: string): void {
  const { play, removePlayer } = usePlayStore.getState();
  const count = linkedActions(play, playerId).length;
  if (count > 0 && !window.confirm(t('confirm.removePlayer', { count }))) return;
  if (!report(removePlayer(playerId))) return;
  useUiStore.getState().select(null);
  warnIfPossessionBroken(play);
}

export function deleteAction(actionId: string): void {
  const { play, removeAction } = usePlayStore.getState();
  if (!report(removeAction(actionId))) return;
  useUiStore.getState().selectAction(null);
  warnIfPossessionBroken(play);
}

export function deleteSelection(): void {
  const { selectedActionId, selectedPlayerId } = useUiStore.getState();
  if (selectedActionId) deleteAction(selectedActionId);
  else if (selectedPlayerId) deletePlayer(selectedPlayerId);
}

/** Annuler / rétablir : on vide la sélection si l'élément sélectionné n'existe plus. */
export function undoRedo(direction: 'undo' | 'redo'): void {
  const store = usePlayStore.getState();
  if (direction === 'undo') store.undo();
  else store.redo();
  const { play } = usePlayStore.getState();
  const ui = useUiStore.getState();
  ui.setPassFrom(null);
  if (ui.selectedActionId && !play.actions.some((a) => a.id === ui.selectedActionId)) {
    ui.selectAction(null);
  }
  if (ui.selectedPlayerId && !play.players.some((p) => p.id === ui.selectedPlayerId)) {
    ui.select(null);
  }
}

export function switchCourt(type: CourtType): void {
  const { play, setCourtType } = usePlayStore.getState();
  if (play.court.type === type) return;
  if (type === 'half') {
    const count = countClampedOnHalf(play);
    if (count > 0 && !window.confirm(t('confirm.toHalf', { count }))) return;
  }
  setCourtType(type);
}

export function clearAll(): void {
  const { play, clear } = usePlayStore.getState();
  if (play.players.length === 0 && play.actions.length === 0) return;
  if (!window.confirm(t('confirm.clear'))) return;
  clear();
  useUiStore.getState().select(null);
}
