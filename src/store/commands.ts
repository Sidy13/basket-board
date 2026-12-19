// Commandes d'interface qui enchaînent stores et confirmations. Les règles restent dans le domaine.
import { countClampedOnHalf, linkedActions } from '../domain/play';
import { holderAtStart, possessionIssues } from '../domain/possession';
import { lastPosition } from '../domain/positions';
import { defaultStep, hasBallActionAt, maxStep, resolveStep } from '../domain/steps';
import { selectionStep, toggleSelection } from '../domain/selection';
import {
  clampStepView,
  isActionVisible,
  isViewStepBusy,
  positionAtStart,
  type StepView,
} from '../domain/stepView';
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

/** Vue par étape réellement affichée sur le plateau. */
export const currentStepView = (play: Play = usePlayStore.getState().play): StepView =>
  clampStepView(play, useUiStore.getState().stepView);

/** Point d'où part le prochain tracé du joueur, tel qu'on le voit à l'écran. */
export function drawingAnchor(play: Play, playerId: string): Point | null {
  const view = currentStepView(play);
  return typeof view === 'number'
    ? positionAtStart(play, playerId, view)
    : lastPosition(play, playerId);
}

/** En vue d'une étape déjà prise par ce joueur (ou par une passe), on le dit avant le geste. */
export function viewStepBusy(type: ActionType, playerId: string): number | null {
  const { play } = usePlayStore.getState();
  const view = currentStepView(play);
  return typeof view === 'number' && isViewStepBusy(play, type, playerId, view) ? view : null;
}

/**
 * Étape d'une nouvelle action (CLAUDE.md 8.2) : l'étape affichée si une seule est montrée,
 * sinon le défaut selon le mode, puis la première étape libre.
 */
function stepFor(play: Play, playerId: string, type: ActionType) {
  const view = currentStepView(play);
  if (typeof view === 'number') return { desired: view, step: view };
  const desired = defaultStep(play, useUiStore.getState().stepMode);
  return { desired, step: resolveStep(play, playerId, desired, type) };
}

/**
 * Le joueur peut-il passer ou tirer à l'étape que recevrait la nouvelle action (règles 8 et 45) ?
 * Sert à refuser le geste dès l'appui sur le joueur.
 */
export function ballActionError(type: 'pass' | 'shot', playerId: string): DomainError | null {
  const { play } = usePlayStore.getState();
  const view = currentStepView(play);
  if (typeof view === 'number' && hasBallActionAt(play, view)) return 'PASS_CONFLICT';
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
    const key =
      action.type === 'pass'
        ? 'info.passBumped'
        : action.type === 'shot'
          ? 'info.shotBumped'
          : 'info.stepBumped';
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

/** Enregistre un tir du joueur vers le panier (règle 45). Le domaine vérifie qu'il a la balle. */
export function commitShot(playerId: string): void {
  const { play } = usePlayStore.getState();
  const { desired, step } = stepFor(play, playerId, 'shot');
  commitAction({ id: newId(), type: 'shot', playerId, step }, desired);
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

/**
 * Tap sur une action. En sélection multiple (ou Maj / Ctrl + clic), elle s'ajoute à la
 * sélection ou s'en retire ; une action d'une autre étape recommence la sélection.
 */
/** « Ajouter une étape » après la dernière : on l'affiche vide, prête à recevoir des actions. */
export function addStepAfterLast(): void {
  const play = usePlayStore.getState().play;
  const ui = useUiStore.getState();
  ui.setStepView(maxStep(play) + 1);
  if (ui.tool === 'select') ui.setTool('move');
  // setTool ne touche pas la vue sauf « aucune » ; on la remet pour être sûr.
  useUiStore.getState().setStepView(maxStep(play) + 1);
}

/** « Insérer une étape » : décale les suivantes et affiche l'étape vide pour y dessiner (règle 48). */
export function insertStepAt(step: number): void {
  if (!report(usePlayStore.getState().insertStep(step))) return;
  const ui = useUiStore.getState();
  ui.setStepView(step);
  if (ui.tool === 'select') ui.setTool('move');
  useUiStore.getState().setStepView(step);
  ui.notify('info.stepInserted', { step }, 'info');
}

/** Glisser-déposer dans la liste des étapes : nouvelle étape et/ou nouvelle place (règle 47). */
export function dropAction(actionId: string, step: number, index: number): void {
  report(usePlayStore.getState().moveAction(actionId, step, index));
}

export function pickAction(actionId: string, additive = false): void {
  const { play } = usePlayStore.getState();
  const ui = useUiStore.getState();
  const current = ui.selectedActionIds;
  if (!(ui.multiSelect || additive) || current.length === 0) {
    ui.selectActions([actionId]);
    return;
  }
  const next = toggleSelection(play, current, actionId);
  const step = selectionStep(play, next);
  if (step !== null && step !== selectionStep(play, current)) {
    ui.notify('info.multiNewStep', { step }, 'info');
  }
  ui.selectActions(next);
}

/** Sélectionne toutes les actions d'une étape, en gardant la sélection multiple active. */
export function selectWholeStep(step: number): void {
  const { play } = usePlayStore.getState();
  const ui = useUiStore.getState();
  ui.setMultiSelect(true);
  ui.selectActions(play.actions.filter((a) => a.step === step).map((a) => a.id));
}

/** Choisit un numéro d'étape ; en vue d'une étape, l'affichage suit les actions déplacées. */
export function changeActionsStep(actionIds: string[], step: number): void {
  if (!report(usePlayStore.getState().setActionsStep(actionIds, step))) return;
  const ui = useUiStore.getState();
  if (typeof ui.stepView !== 'number') return;
  const moved = selectionStep(usePlayStore.getState().play, actionIds);
  if (moved === null) return;
  const { multiSelect } = ui;
  ui.setStepView(moved);
  ui.setMultiSelect(multiSelect);
  ui.selectActions(actionIds);
}

/** Sélection depuis la liste des étapes : si l'action est masquée, on affiche son étape. */
export function focusAction(actionId: string, additive = false): void {
  const { play } = usePlayStore.getState();
  const action = play.actions.find((a) => a.id === actionId);
  const ui = useUiStore.getState();
  if (action && !isActionVisible(action, currentStepView(play))) ui.setStepView(action.step);
  pickAction(actionId, additive);
}

export function setScreenTarget(actionId: string, targetId: string | null): void {
  report(usePlayStore.getState().setScreenTarget(actionId, targetId));
}

/** Tourne la barre d'un écran (règle 41) : une seule entrée dans l'historique. */
export function setScreenBarAngle(actionId: string, degrees: number): void {
  report(usePlayStore.getState().setScreenBarAngle(actionId, degrees));
}

export function deletePlayer(playerId: string): void {
  const { play, removePlayer } = usePlayStore.getState();
  const count = linkedActions(play, playerId).length;
  if (count > 0 && !window.confirm(t('confirm.removePlayer', { count }))) return;
  if (!report(removePlayer(playerId))) return;
  useUiStore.getState().select(null);
  warnIfPossessionBroken(play);
}

export function deleteActions(actionIds: string[]): void {
  const { play, removeActions } = usePlayStore.getState();
  if (!report(removeActions(actionIds))) return;
  useUiStore.getState().selectAction(null);
  warnIfPossessionBroken(play);
}

export function deleteSelection(): void {
  const { selectedActionIds, selectedPlayerId } = useUiStore.getState();
  if (selectedActionIds.length > 0) deleteActions(selectedActionIds);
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
  // La sélection ne garde que des actions existantes, d'une même étape.
  const step = selectionStep(play, ui.selectedActionIds);
  const kept = ui.selectedActionIds.filter((id) =>
    play.actions.some((a) => a.id === id && a.step === step),
  );
  if (kept.length !== ui.selectedActionIds.length) ui.selectActions(kept);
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
  useUiStore.getState().setPanel('players', true);
  useUiStore.getState().setStepView('all');
  useUiStore.getState().select(null);
}
