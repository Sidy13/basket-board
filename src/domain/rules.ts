// Validation des invariants métier (CLAUDE.md section 4).
import { possessionIssues } from './possession';
import { hasBallActionAt, hasPathActionAt } from './steps';
import {
  isPathAction,
  MAX_PLAYERS_PER_TEAM,
  POSITIONS,
  TEAM_IDS,
  type Action,
  type DomainError,
  type Play,
  type Player,
  type Point,
  type Position,
  type TeamId,
} from './types';

export function teamPlayers(play: Play, teamId: TeamId): Player[] {
  return play.players.filter((p) => p.teamId === teamId);
}

/** Postes encore libres dans une équipe, dans l'ordre 1 à 5 (règle 1). */
export function availablePositions(play: Play, teamId: TeamId): Position[] {
  const used = new Set(teamPlayers(play, teamId).map((p) => p.position));
  return POSITIONS.filter((pos) => !used.has(pos));
}

/** Règle 14 : un point du domaine est fini et dans [0, 1]. */
export function isValidPoint(p: Point): boolean {
  return (
    Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1
  );
}

export function clampPoint(p: Point): Point {
  const c = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.5);
  return { x: c(p.x), y: c(p.y) };
}

/** Peut-on ajouter ce joueur ? Renvoie null si oui, sinon l'erreur (règles 1, 3, 14). */
export function checkAddPlayer(play: Play, player: Player): DomainError | null {
  if (play.players.some((p) => p.id === player.id)) return 'DUPLICATE_ID';
  if (!isValidPoint(player.start)) return 'INVALID_POINT';
  const team = teamPlayers(play, player.teamId);
  if (team.length >= MAX_PLAYERS_PER_TEAM) return 'TEAM_FULL';
  if (team.some((p) => p.position === player.position)) return 'POSITION_TAKEN';
  return null;
}

export function isValidStep(step: number): boolean {
  return Number.isInteger(step) && step >= 1;
}

/** Règle 8 : le receveur est un autre joueur de la même équipe. */
export function isValidReceiver(play: Play, fromId: string, toId: string): boolean {
  const from = play.players.find((p) => p.id === fromId);
  const to = play.players.find((p) => p.id === toId);
  return !!from && !!to && from.id !== to.id && from.teamId === to.teamId;
}

/** Règle 11 : la cible d'un écran, si elle est donnée, est un autre joueur existant. */
export function isValidScreenTarget(play: Play, screenerId: string, targetId: string): boolean {
  return targetId !== screenerId && play.players.some((p) => p.id === targetId);
}

/**
 * Peut-on ajouter cette action ? Règles 4, 5 (et décision 6), 8, 11, 14, 17.
 * La possession (règles 6 à 9) est vérifiée sur l'ardoise résultante, dans play.ts.
 */
export function checkAddAction(play: Play, action: Action): DomainError | null {
  if (play.actions.some((a) => a.id === action.id)) return 'DUPLICATE_ID';
  if (!play.players.some((p) => p.id === action.playerId)) return 'UNKNOWN_PLAYER';
  if (!isValidStep(action.step)) return 'INVALID_STEP';
  if (isPathAction(action)) {
    if (action.path.length < 2 || !action.path.every(isValidPoint)) return 'INVALID_PATH';
    if (hasPathActionAt(play, action.playerId, action.step)) return 'STEP_CONFLICT';
  }
  if (action.type === 'pass') {
    if (!isValidReceiver(play, action.playerId, action.toPlayerId)) return 'INVALID_RECEIVER';
  }
  if ((action.type === 'pass' || action.type === 'shot') && hasBallActionAt(play, action.step)) {
    return 'PASS_CONFLICT';
  }
  if (
    action.type === 'screen' &&
    action.targetPlayerId !== undefined &&
    !isValidScreenTarget(play, action.playerId, action.targetPlayerId)
  ) {
    return 'INVALID_TARGET';
  }
  return null;
}

/** Règle 6 : le porteur initial est un attaquant (ou personne). */
export function checkBallHolder(play: Play, playerId: string | null): DomainError | null {
  if (playerId === null) return null;
  const player = play.players.find((p) => p.id === playerId);
  if (!player) return 'UNKNOWN_PLAYER';
  return player.teamId === 'offense' ? null : 'NOT_OFFENSE';
}

export interface Violation {
  rule: number;
  message: string;
}

const POSSESSION_RULE = { NO_BALL: 7, NOT_BALL_HOLDER: 8, INVALID_RECEIVER: 8, PASS_CONFLICT: 17 };

/** Vérifie l'ensemble des invariants d'une ardoise (règles 1 à 8, 14 et 17). */
export function validatePlay(play: Play): Violation[] {
  const v: Violation[] = [];
  const ids = new Set<string>();
  for (const p of play.players) {
    if (ids.has(p.id)) v.push({ rule: 3, message: `Identifiant de joueur dupliqué : ${p.id}` });
    ids.add(p.id);
    if (!TEAM_IDS.includes(p.teamId)) v.push({ rule: 2, message: `Équipe inconnue : ${p.teamId}` });
    if (!POSITIONS.includes(p.position))
      v.push({ rule: 1, message: `Poste inconnu : ${p.position}` });
    if (!isValidPoint(p.start)) v.push({ rule: 14, message: `Position hors terrain : ${p.id}` });
  }
  for (const teamId of TEAM_IDS) {
    const team = teamPlayers(play, teamId);
    if (team.length > MAX_PLAYERS_PER_TEAM)
      v.push({ rule: 1, message: `Trop de joueurs : ${teamId}` });
    const positions = team.map((p) => p.position);
    if (new Set(positions).size !== positions.length) {
      v.push({ rule: 1, message: `Poste en double dans l'équipe ${teamId}` });
    }
  }
  for (const a of play.actions) {
    if (!isValidStep(a.step)) v.push({ rule: 4, message: `Étape invalide : ${a.id}` });
    if (isPathAction(a) && (a.path.length < 2 || !a.path.every(isValidPoint))) {
      v.push({ rule: 14, message: `Courbe invalide ou hors terrain : ${a.id}` });
    }
    if (isPathAction(a) && hasPathActionAt(play, a.playerId, a.step, a.id)) {
      v.push({ rule: 5, message: `Deux courbes pour le même joueur à l'étape ${a.step}` });
    }
  }
  if (checkBallHolder(play, play.initialBallHolderId)) {
    v.push({ rule: 6, message: 'Le porteur initial doit être un attaquant' });
  }
  for (const issue of possessionIssues(play)) {
    v.push({
      rule: POSSESSION_RULE[issue.error],
      message: `Possession incohérente à l'étape ${issue.step} : ${issue.error}`,
    });
  }
  return v;
}
