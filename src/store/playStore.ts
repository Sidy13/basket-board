// État de l'ardoise et commandes. Chaque commande passe par le domaine, qui valide les invariants,
// puis est empilée dans l'historique (undo / redo).
import { create } from 'zustand';
import {
  addAction,
  addPlayer,
  changePosition,
  clearBoard,
  createEmptyPlay,
  movePlayer,
  removeAction,
  removeActions,
  removePlayer,
  setActionStep,
  setActionsStep,
  moveAction,
  insertStep,
  removeEmptySteps,
  setBallHolder,
  setCourtType,
  setScreenBarAngle,
  setStepNote,
  setScreenTarget,
} from '../domain/play';
import type {
  Action,
  CourtType,
  DomainError,
  Play,
  Point,
  Position,
  Result,
  TeamId,
} from '../domain/types';
import { createHistory, mapAll, push, redo, undo, type History } from './history';

export type CommandResult = { ok: true } | { ok: false; error: DomainError };

interface PlayState {
  history: History<Play>;
  /** Raccourci vers history.present. */
  play: Play;
  addPlayer: (teamId: TeamId, position: Position, at: Point) => CommandResult;
  movePlayer: (playerId: string, to: Point) => CommandResult;
  changePosition: (playerId: string, position: Position) => CommandResult;
  removePlayer: (playerId: string) => CommandResult;
  addAction: (action: Action) => CommandResult;
  removeAction: (actionId: string) => CommandResult;
  setActionStep: (actionId: string, step: number) => CommandResult;
  /** Plusieurs actions à la fois : une seule entrée dans l'historique (annulable d'un coup). */
  removeActions: (actionIds: string[]) => CommandResult;
  setActionsStep: (actionIds: string[], step: number) => CommandResult;
  /** Insère une étape vide au numéro donné (règle 48). */
  insertStep: (step: number) => CommandResult;
  /** Retire les étapes vides en attente. */
  removeEmptySteps: () => void;
  /** Glisser-déposer : étape et position dans l'étape (règle 47). */
  moveAction: (actionId: string, step: number, index: number) => CommandResult;
  setBallHolder: (playerId: string | null) => CommandResult;
  setScreenTarget: (actionId: string, targetId: string | null) => CommandResult;
  setScreenBarAngle: (actionId: string, degrees: number) => CommandResult;
  /** Note écrite d'une étape ; un texte vide l'efface (règle 46). */
  setStepNote: (step: number, text: string) => CommandResult;
  setCourtType: (type: CourtType) => void;
  clear: () => void;
  /** Charge une ardoise (système ouvert, brouillon, import) : l'historique repart de zéro. */
  load: (play: Play) => void;
  /** Identité et titre du système (après un enregistrement) : appliqués à tout l'historique. */
  setMeta: (meta: Pick<Play, 'id' | 'title' | 'createdAt' | 'updatedAt'>) => void;
  undo: () => void;
  redo: () => void;
}

export const newId = () => crypto.randomUUID();
const nowIso = () => new Date().toISOString();

export const usePlayStore = create<PlayState>((set, get) => {
  const commit = (next: Play) =>
    set((s) => {
      const history = push(s.history, next);
      return { history, play: history.present };
    });

  /** Applique un résultat du domaine : écrit seulement si l'invariant est respecté. */
  const apply = (result: Result<Play>): CommandResult => {
    if (!result.ok) return result;
    commit(result.value);
    return { ok: true };
  };

  const initial = createEmptyPlay(newId(), nowIso());

  return {
    history: createHistory(initial),
    play: initial,
    addPlayer: (teamId, position, at) =>
      apply(addPlayer(get().play, { id: newId(), teamId, position, start: at })),
    movePlayer: (playerId, to) => apply(movePlayer(get().play, playerId, to)),
    changePosition: (playerId, position) => apply(changePosition(get().play, playerId, position)),
    removePlayer: (playerId) => apply(removePlayer(get().play, playerId)),
    addAction: (action) => apply(addAction(get().play, action)),
    removeAction: (actionId) => apply(removeAction(get().play, actionId)),
    setActionStep: (actionId, step) => apply(setActionStep(get().play, actionId, step)),
    removeActions: (ids) => apply(removeActions(get().play, ids)),
    setActionsStep: (ids, step) => apply(setActionsStep(get().play, ids, step)),
    insertStep: (step) => apply(insertStep(get().play, step)),
    removeEmptySteps: () => commit(removeEmptySteps(get().play)),
    moveAction: (id, step, index) => apply(moveAction(get().play, id, step, index)),
    setBallHolder: (playerId) => apply(setBallHolder(get().play, playerId)),
    setScreenTarget: (actionId, targetId) => apply(setScreenTarget(get().play, actionId, targetId)),
    setScreenBarAngle: (actionId, degrees) =>
      apply(setScreenBarAngle(get().play, actionId, degrees)),
    setStepNote: (step, text) => apply(setStepNote(get().play, step, text)),
    setCourtType: (type) => commit(setCourtType(get().play, type)),
    clear: () => commit(clearBoard(get().play)),
    load: (play) => set({ history: createHistory(play), play }),
    setMeta: (meta) =>
      set((s) => {
        const history = mapAll(s.history, (p) => ({ ...p, ...meta }));
        return { history, play: history.present };
      }),
    undo: () =>
      set((s) => {
        const history = undo(s.history);
        return { history, play: history.present };
      }),
    redo: () =>
      set((s) => {
        const history = redo(s.history);
        return { history, play: history.present };
      }),
  };
});
