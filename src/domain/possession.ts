// Possession de la balle (règles 6 à 9, 17, 24 et 45).
// La chaîne part du porteur initial et applique les passes et les tirs étape par étape. Dans une
// étape, les dribbles (phase A) sont jugés avec le porteur du début de l'étape, puis la passe ou
// le tir (phase B) change le porteur : le receveur d'une passe, personne après un tir. Les incohérences sont listées, jamais ignorées.
import type { DomainError, Play } from './types';

export type PossessionError = Extract<
  DomainError,
  'NO_BALL' | 'NOT_BALL_HOLDER' | 'INVALID_RECEIVER' | 'PASS_CONFLICT'
>;

export interface PossessionIssue {
  actionId: string;
  step: number;
  error: PossessionError;
}

interface Walk {
  holder: string | null;
  issues: PossessionIssue[];
}

function walk(play: Play, untilStep: number): Walk {
  const teamOf = new Map(play.players.map((p) => [p.id, p.teamId]));
  const initial = play.initialBallHolderId;
  let holder = initial && teamOf.get(initial) === 'offense' ? initial : null;
  const issues: PossessionIssue[] = [];
  const steps = [...new Set(play.actions.map((a) => a.step))].sort((a, b) => a - b);

  const holderError = (playerId: string): PossessionError | null => {
    if (holder === null) return 'NO_BALL';
    return playerId === holder ? null : 'NOT_BALL_HOLDER';
  };

  for (const step of steps) {
    if (step > untilStep) break;
    const atStep = play.actions.filter((a) => a.step === step);
    // Phase A : un dribble est réservé au porteur du début de l'étape (règle 7).
    for (const a of atStep) {
      if (a.type !== 'dribble') continue;
      const error = holderError(a.playerId);
      if (error) issues.push({ actionId: a.id, step, error });
    }
    // Phase B : une seule passe ou un seul tir par étape (règle 17), par le porteur (règles 8 et 45).
    let ballActionSeen = false;
    for (const a of atStep) {
      if (a.type !== 'pass' && a.type !== 'shot') continue;
      if (ballActionSeen) {
        issues.push({ actionId: a.id, step, error: 'PASS_CONFLICT' });
        continue;
      }
      ballActionSeen = true;
      if (a.type === 'shot') {
        const error = holderError(a.playerId);
        if (error) issues.push({ actionId: a.id, step, error });
        else holder = null; // le ballon est parti vers le panier
        continue;
      }
      const receiverTeam = teamOf.get(a.toPlayerId);
      const error =
        holderError(a.playerId) ??
        (a.toPlayerId === a.playerId || !receiverTeam || receiverTeam !== teamOf.get(a.playerId)
          ? 'INVALID_RECEIVER'
          : null);
      if (error) issues.push({ actionId: a.id, step, error });
      else holder = a.toPlayerId;
    }
  }
  return { holder, issues };
}

/** Porteur une fois les passes des étapes <= step jouées (étape 0 : porteur initial). */
export function holderAt(play: Play, step: number): string | null {
  return walk(play, step).holder;
}

/** Porteur au début de l'étape, c'est-à-dire pendant sa phase A. */
export function holderAtStart(play: Play, step: number): string | null {
  return holderAt(play, step - 1);
}

/** Porteur une fois toute l'ardoise jouée. */
export function finalHolder(play: Play): string | null {
  return holderAt(play, Number.POSITIVE_INFINITY);
}

/** Toutes les incohérences de possession de l'ardoise (règle 24). */
export function possessionIssues(play: Play): PossessionIssue[] {
  return walk(play, Number.POSITIVE_INFINITY).issues;
}

/**
 * Première incohérence que `after` introduit par rapport à `before`. Sert à refuser un ajout
 * ou une renumérotation qui casserait la possession, sans bloquer une ardoise déjà incohérente.
 */
export function newPossessionIssue(before: Play, after: Play): PossessionIssue | null {
  const key = (i: PossessionIssue) => `${i.actionId}:${i.error}`;
  const known = new Set(possessionIssues(before).map(key));
  return possessionIssues(after).find((i) => !known.has(key(i))) ?? null;
}
