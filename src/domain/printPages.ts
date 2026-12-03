// Pages du PDF : une par étape de chaque système, dans l'ordre du playbook (règle 35).
import { holderAtStart } from './possession';
import { positionAtStart } from './stepView';
import { stepGroups, stepNote } from './steps';
import type { Action, Play, Player } from './types';

export interface PrintPage {
  play: Play;
  /** Numéro de l'étape montrée, ou null pour un système sans action (placement seul). */
  step: number | null;
  stepCount: number;
  /** Rang du système dans le document, à partir de 0. */
  systemIndex: number;
}

export function printPages(plays: readonly Play[]): PrintPage[] {
  return plays.flatMap((play, systemIndex): PrintPage[] => {
    const steps = stepGroups(play).map((g) => g.step);
    const base = { play, stepCount: steps.length, systemIndex };
    return steps.length === 0
      ? [{ ...base, step: null }]
      : steps.map((step) => ({ ...base, step }));
  });
}

export interface StepSnapshot {
  /** Joueurs placés là où ils sont au début de l'étape. */
  players: Player[];
  holderId: string | null;
  actions: Action[];
  /** Note écrite de l'étape (règle 46), ou null. */
  note: string | null;
}

/** Situation d'une étape, comme la vue « une étape » du plateau. */
export function stepSnapshot(play: Play, step: number): StepSnapshot {
  return {
    players: play.players.map((p) => ({
      ...p,
      start: positionAtStart(play, p.id, step) ?? p.start,
    })),
    holderId: holderAtStart(play, step),
    actions: play.actions.filter((a) => a.step === step),
    note: stepNote(play, step),
  };
}
