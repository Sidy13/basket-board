// Numéros d'étape : attribution (CLAUDE.md 8.2) et normalisation (règle 13).
import { isBallAction, isPathAction, type Action, type ActionType, type Play } from './types';

export type StepMode = 'next' | 'same';

export function maxStep(play: Play): number {
  return play.actions.reduce((m, a) => Math.max(m, a.step), 0);
}

/** Étape de la dernière action créée (les actions sont ajoutées en fin de liste). */
export function lastActionStep(play: Play): number | null {
  const last = play.actions[play.actions.length - 1];
  return last ? last.step : null;
}

/** Étape proposée pour une nouvelle action : maxStep + 1, ou celle de la précédente en mode "même étape". */
export function defaultStep(play: Play, mode: StepMode): number {
  const last = lastActionStep(play);
  if (mode === 'same' && last !== null) return last;
  return maxStep(play) + 1;
}

/** Règle 5 (et décision 6) : le joueur a-t-il déjà une action avec courbe à cette étape ? */
export function hasPathActionAt(
  play: Play,
  playerId: string,
  step: number,
  exceptActionId?: string,
): boolean {
  return play.actions.some(
    (a) => a.id !== exceptActionId && a.playerId === playerId && a.step === step && isPathAction(a),
  );
}

/** Règle 17 : y a-t-il déjà une passe ou un tir à cette étape ? */
export function hasBallActionAt(play: Play, step: number, exceptActionId?: string): boolean {
  return play.actions.some((a) => a.id !== exceptActionId && a.step === step && isBallAction(a));
}

/** L'étape est-elle déjà prise pour ce type d'action (règles 5 et 17) ? */
export function isStepTaken(
  play: Play,
  type: ActionType,
  playerId: string,
  step: number,
  exceptActionId?: string,
): boolean {
  return type === 'pass' || type === 'shot'
    ? hasBallActionAt(play, step, exceptActionId)
    : hasPathActionAt(play, playerId, step, exceptActionId);
}

/** Première étape >= desired libre pour cette action ("proposer l'étape suivante", 8.2). */
export function resolveStep(
  play: Play,
  playerId: string,
  desired: number,
  type: ActionType = 'move',
): number {
  let step = Math.max(1, Math.floor(desired));
  while (isStepTaken(play, type, playerId, step)) step++;
  return step;
}

/**
 * Règle 13 : renumérote en 1, 2, 3... sans changer l'ordre relatif ni les étapes partagées.
 * Règle 46 : la note d'une étape la suit dans la renumérotation, et disparaît avec elle.
 */
export function normalizeSteps(play: Play): Play {
  const distinct = [...new Set(play.actions.map((a) => a.step))].sort((a, b) => a - b);
  const mapping = new Map(distinct.map((s, i) => [s, i + 1]));
  const notes = play.stepNotes?.flatMap((n) => {
    const step = mapping.get(n.step);
    return step === undefined ? [] : [{ step, text: n.text }];
  });
  const sameNotes =
    (notes?.length ?? 0) === (play.stepNotes?.length ?? 0) &&
    (notes ?? []).every((n, i) => n.step === play.stepNotes?.[i]?.step);
  if (distinct.every((s, i) => s === i + 1) && sameNotes) return play;
  const { stepNotes, ...rest } = play;
  void stepNotes;
  return {
    ...rest,
    actions: play.actions.map((a) => ({ ...a, step: mapping.get(a.step) ?? a.step })),
    ...(notes && notes.length > 0 ? { stepNotes: notes } : {}),
  };
}

/** Note d'une étape, ou null. */
export function stepNote(play: Play, step: number): string | null {
  return play.stepNotes?.find((n) => n.step === step)?.text ?? null;
}

export interface StepGroup {
  step: number;
  actions: Action[];
}

export function stepGroups(play: Play): StepGroup[] {
  const groups = new Map<number, Action[]>();
  for (const a of play.actions) groups.set(a.step, [...(groups.get(a.step) ?? []), a]);
  return [...groups.entries()]
    .sort(([a], [b]) => a - b)
    .map(([step, actions]) => ({ step, actions }));
}
