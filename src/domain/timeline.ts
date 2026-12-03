// Lecture animée : timeline dérivée du Play (CLAUDE.md 8.7, règles 15 à 24).
// buildTimeline la calcule une fois, sample(timeline, play, t) en lit les positions sans effet de bord.
import { cumulativeLengths, pointAtLength } from './arcLength';
import { basketPoint, normalizedToMeters } from './court';
import { holderAt, possessionIssues, type PossessionIssue } from './possession';
import { isMovingAction, shotEndpoints } from './positions';
import { stepGroups } from './steps';
import type { Play, Point } from './types';

export interface PlaybackOptions {
  /** Vitesse de base, en mètres par seconde (longueurs mesurées en mètres). */
  baseSpeed: number;
  /** Durée mini d'une phase A, en s. */
  minPhaseA: number;
  /** Durée maxi d'une phase A, en s. */
  maxPhaseA: number;
  /** Durée d'une passe, en s. */
  passDuration: number;
  /** Durée du vol d'un tir jusqu'au panier, en s. */
  shotDuration: number;
  /** Temps mort entre deux étapes, en s. */
  pauseBetweenSteps: number;
  /** Après un écran : durée minimale entre la fin des courbes et l'étape suivante, en s. */
  screenHold: number;
  /** Léger ease-in-out (smoothstep) sur chaque courbe. */
  easing: boolean;
}

export const DEFAULT_PLAYBACK_OPTIONS: PlaybackOptions = {
  baseSpeed: 5,
  minPhaseA: 0.8,
  maxPhaseA: 3,
  passDuration: 0.5,
  shotDuration: 0.7,
  pauseBetweenSteps: 0.25,
  screenHold: 0.9,
  easing: false,
};

export interface PlayerSegment {
  step: number;
  actionId: string;
  /** Secondes depuis le début de la lecture. */
  tStart: number;
  tEnd: number;
  /** Courbe en coordonnées normalisées. */
  path: Point[];
  /** Longueurs d'arc cumulées, en mètres. cumLengths[0] = 0. */
  cumLengths: number[];
}

export interface BallSegment {
  /** carried : portée ; flight : passe ; shot : tir en vol ; loose : au panier après un tir. */
  kind: 'carried' | 'flight' | 'shot' | 'loose';
  holderId?: string;
  fromId?: string;
  toId?: string;
  /** Panier visé (tir) ou point où la balle reste (après un tir), coordonnées normalisées. */
  to?: Point;
  tStart: number;
  tEnd: number;
}

export interface StepBounds {
  step: number;
  tStart: number;
  /** Fin de la phase A (déplacements, dribbles, écrans), début de la passe éventuelle. */
  phaseAEnd: number;
  tEnd: number;
}

export interface Timeline {
  duration: number;
  stepBounds: StepBounds[];
  players: Record<string, PlayerSegment[]>;
  ball: BallSegment[];
  easing: boolean;
  /**
   * Règle 24 : première incohérence de possession. La timeline s'arrête juste avant son étape,
   * et la lecture s'interrompt là avec un message.
   */
  issue: PossessionIssue | null;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smoothstep = (u: number) => u * u * (3 - 2 * u);

export function buildTimeline(
  play: Play,
  opts: PlaybackOptions = DEFAULT_PLAYBACK_OPTIONS,
): Timeline {
  const issue =
    possessionIssues(play).reduce<PossessionIssue | null>(
      (first, i) => (!first || i.step < first.step ? i : first),
      null,
    ) ?? null;
  const players: Record<string, PlayerSegment[]> = {};
  const ball: BallSegment[] = [];
  const stepBounds: StepBounds[] = [];
  let holder = holderAt(play, 0);
  let carriedStart = 0;
  /** Après un tir : où la balle reste jusqu'à la fin. */
  let looseAt: Point | null = null;
  let t = 0;
  /** Temps mort avant l'étape suivante : allongé après un écran, dont la barre doit se lire. */
  let pause = opts.pauseBetweenSteps;

  for (const group of stepGroups(play)) {
    if (issue && group.step >= issue.step) break;
    if (stepBounds.length > 0) t += pause; // règle 16 : pas de chevauchement
    const tStart = t;

    // Phase A (règles 17 à 19) : toutes les courbes de l'étape, synchronisées.
    const curves = group.actions.filter(isMovingAction).map((a) => {
      const cumLengths = cumulativeLengths(
        a.path.map((p) => normalizedToMeters(p, play.court.type)),
      );
      return { action: a, cumLengths, length: cumLengths[cumLengths.length - 1] ?? 0 };
    });
    const longest = curves.reduce((m, c) => Math.max(m, c.length), 0);
    const durationA =
      curves.length > 0 ? clamp(longest / opts.baseSpeed, opts.minPhaseA, opts.maxPhaseA) : 0;
    const phaseAEnd = tStart + durationA;
    for (const { action, cumLengths } of curves) {
      (players[action.playerId] ??= []).push({
        step: group.step,
        actionId: action.id,
        tStart,
        tEnd: phaseAEnd,
        path: action.path,
        cumLengths,
      });
    }

    // Phase B (règles 17, 21 et 45) : la passe ou le tir de l'étape (un seul), après la phase A.
    let tEnd = phaseAEnd;
    const ballAction = group.actions.find((a) => a.type === 'pass' || a.type === 'shot');
    if (ballAction?.type === 'pass') {
      tEnd = phaseAEnd + opts.passDuration;
      if (holder)
        ball.push({ kind: 'carried', holderId: holder, tStart: carriedStart, tEnd: phaseAEnd });
      ball.push({
        kind: 'flight',
        fromId: ballAction.playerId,
        toId: ballAction.toPlayerId,
        tStart: phaseAEnd,
        tEnd,
      });
      holder = ballAction.toPlayerId;
      carriedStart = tEnd;
    } else if (ballAction?.type === 'shot') {
      tEnd = phaseAEnd + opts.shotDuration;
      const to =
        shotEndpoints(play, ballAction)?.to ?? basketPoint(play.court.type, { x: 0.5, y: 0.5 });
      if (holder)
        ball.push({ kind: 'carried', holderId: holder, tStart: carriedStart, tEnd: phaseAEnd });
      ball.push({ kind: 'shot', fromId: ballAction.playerId, to, tStart: phaseAEnd, tEnd });
      holder = null;
      looseAt = to;
      carriedStart = tEnd;
    }
    pause = group.actions.some((a) => a.type === 'screen')
      ? Math.max(opts.pauseBetweenSteps, opts.screenHold - (tEnd - phaseAEnd))
      : opts.pauseBetweenSteps;
    stepBounds.push({ step: group.step, tStart, phaseAEnd, tEnd });
    t = tEnd;
  }

  if (holder) ball.push({ kind: 'carried', holderId: holder, tStart: carriedStart, tEnd: t });
  else if (looseAt) ball.push({ kind: 'loose', to: looseAt, tStart: carriedStart, tEnd: t });
  return { duration: t, stepBounds, players, ball, easing: opts.easing, issue };
}

/** Position d'un joueur à l'instant t (règles 18 et 20). */
function playerPosition(
  segments: PlayerSegment[],
  start: Point,
  t: number,
  easing: boolean,
): Point {
  let pos = start;
  for (const seg of segments) {
    if (t < seg.tStart) break;
    if (t >= seg.tEnd) {
      pos = seg.path[seg.path.length - 1] ?? pos;
      continue;
    }
    const span = seg.tEnd - seg.tStart;
    const raw = span > 0 ? (t - seg.tStart) / span : 1;
    const u = easing ? smoothstep(raw) : raw;
    const total = seg.cumLengths[seg.cumLengths.length - 1] ?? 0;
    return pointAtLength(seg.path, seg.cumLengths, u * total);
  }
  return pos;
}

export interface Frame {
  players: Record<string, Point>;
  /** Position de la balle, ou null si personne ne l'a. */
  ball: Point | null;
  /** Porteur à cet instant (null pendant une passe ou sans balle). */
  holderId: string | null;
  /**
   * Part du décalage « ballon à la main du joueur » à appliquer : 1 en main ou en passe, 0 une
   * fois au panier (la balle est alors centrée sur l'arceau), décroissante pendant le tir.
   */
  ballOffset: number;
}

/** Positions des joueurs et de la balle à l'instant t. Pure : même t, même résultat. */
export function sample(tl: Timeline, play: Play, t: number): Frame {
  const time = clamp(t, 0, tl.duration);
  const players: Record<string, Point> = {};
  for (const p of play.players) {
    players[p.id] = playerPosition(tl.players[p.id] ?? [], p.start, time, tl.easing);
  }
  // Règle 21 : la balle suit le porteur, ou vole en ligne droite pendant une passe.
  const seg = tl.ball.find((b) => time < b.tEnd) ?? tl.ball[tl.ball.length - 1];
  if (!seg) return { players, ball: null, holderId: null, ballOffset: 1 };
  if (seg.kind === 'carried') {
    const at = seg.holderId ? players[seg.holderId] : undefined;
    return {
      players,
      ball: at ?? null,
      holderId: at ? (seg.holderId ?? null) : null,
      ballOffset: 1,
    };
  }
  // Règle 45 : après un tir la balle est au panier, centrée sur l'arceau.
  if (seg.kind === 'loose') return { players, ball: seg.to ?? null, holderId: null, ballOffset: 0 };
  const from = seg.fromId ? players[seg.fromId] : undefined;
  const to = seg.kind === 'shot' ? seg.to : seg.toId ? players[seg.toId] : undefined;
  if (!from || !to) return { players, ball: null, holderId: null, ballOffset: 1 };
  const span = seg.tEnd - seg.tStart;
  const u = span > 0 ? clamp((time - seg.tStart) / span, 0, 1) : 1;
  return {
    players,
    ball: { x: from.x + (to.x - from.x) * u, y: from.y + (to.y - from.y) * u },
    holderId: null,
    // Le tir quitte la main du tireur et arrive centré sur le panier.
    ballOffset: seg.kind === 'shot' ? 1 - u : 1,
  };
}

export type Phase = 'A' | 'B' | 'done';

export interface Cursor {
  /** Étape en cours (ou la dernière commencée). */
  step: number;
  /** A : courbes en cours ; B : passe en vol ; done : étape terminée (temps mort ou fin). */
  phase: Phase;
  /** Index de l'étape dans stepBounds. */
  index: number;
}

/** Étape et phase à l'instant t (null si la timeline est vide). */
export function cursorAt(tl: Timeline, t: number): Cursor | null {
  let index = -1;
  for (let i = 0; i < tl.stepBounds.length; i++) {
    if (tl.stepBounds[i]!.tStart <= t) index = i;
    else break;
  }
  if (index < 0) index = 0;
  const b = tl.stepBounds[index];
  if (!b) return null;
  const phase: Phase = t < b.phaseAEnd ? 'A' : t < b.tEnd ? 'B' : 'done';
  return { step: b.step, phase, index };
}
