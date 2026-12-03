// Position d'un joueur à une étape donnée (règle 10).
import { basketPoint } from './court';
import {
  isPathAction,
  type Action,
  type PassAction,
  type ShotAction,
  type PathAction,
  type Play,
  type Point,
} from './types';

/**
 * Actions qui changent la position d'un joueur au sens de la règle 10 : déplacement, dribble
 * et écran (décision 17 : le poseur reste à l'emplacement de son écran).
 */
export function isMovingAction(a: Action): a is PathAction {
  return isPathAction(a);
}

/**
 * Règle 10 : point final de la dernière action avec courbe d'une étape <= step,
 * sinon la position initiale. Renvoie null si le joueur n'existe pas.
 */
export function positionAt(play: Play, playerId: string, step: number): Point | null {
  const player = play.players.find((p) => p.id === playerId);
  if (!player) return null;
  let best: { step: number; point: Point } | null = null;
  for (const a of play.actions) {
    if (a.playerId !== playerId || !isMovingAction(a) || a.step > step) continue;
    const end = a.path[a.path.length - 1];
    if (end && (!best || a.step > best.step)) best = { step: a.step, point: end };
  }
  return best ? best.point : player.start;
}

/** Position du joueur une fois toutes ses actions jouées. */
export function lastPosition(play: Play, playerId: string): Point | null {
  return positionAt(play, playerId, Number.POSITIVE_INFINITY);
}

/**
 * Règle 9 : une passe relie les positions d'arrivée de l'émetteur et du receveur à l'étape
 * de la passe (les déplacements de l'étape sont joués avant la passe).
 */
export function passEndpoints(play: Play, pass: PassAction): { from: Point; to: Point } | null {
  const from = positionAt(play, pass.playerId, pass.step);
  const to = positionAt(play, pass.toPlayerId, pass.step);
  return from && to ? { from, to } : null;
}

/**
 * Règle 45 : un tir part de la position d'arrivée du tireur à l'étape du tir (phase B) et va
 * vers le panier visé, le plus proche sur le terrain complet.
 */
export function shotEndpoints(play: Play, shot: ShotAction): { from: Point; to: Point } | null {
  const from = positionAt(play, shot.playerId, shot.step);
  return from ? { from, to: basketPoint(play.court.type, from) } : null;
}
