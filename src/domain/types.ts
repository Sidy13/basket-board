// Types du domaine. Référence : CLAUDE.md section 7.2 (à garder synchronisés).

export type Position = 'G' | 'SG' | 'F' | 'PF' | 'C';
export type TeamId = 'offense' | 'defense';
export type CourtType = 'half' | 'full';

/** Ordre officiel des postes (numéros 1 à 5). */
export const POSITIONS: readonly Position[] = ['G', 'SG', 'F', 'PF', 'C'];
export const TEAM_IDS: readonly TeamId[] = ['offense', 'defense'];
export const MAX_PLAYERS_PER_TEAM = 5;

/** Point en coordonnées normalisées, x et y dans [0, 1]. */
export interface Point {
  x: number;
  y: number;
}

export interface Player {
  id: string;
  teamId: TeamId;
  position: Position;
  start: Point;
  label?: string;
}

export type ActionType = 'move' | 'dribble' | 'pass' | 'shot' | 'screen';

interface BaseAction {
  id: string;
  type: ActionType;
  step: number;
  playerId: string;
}

export interface MoveAction extends BaseAction {
  type: 'move';
  path: Point[];
}

export interface DribbleAction extends BaseAction {
  type: 'dribble';
  path: Point[];
}

export interface PassAction extends BaseAction {
  type: 'pass';
  toPlayerId: string;
}

/** Tir vers le panier le plus proche, après les déplacements de l'étape (règle 45). */
export interface ShotAction extends BaseAction {
  type: 'shot';
}

export interface ScreenAction extends BaseAction {
  type: 'screen';
  path: Point[];
  targetPlayerId?: string;
  /** Barre tournée, en degrés par rapport à la perpendiculaire (règle 41). Absent : 0. */
  barAngle?: number;
}

export type Action = MoveAction | DribbleAction | PassAction | ShotAction | ScreenAction;

/** Actions qui portent une courbe dessinée. */
export type PathAction = MoveAction | DribbleAction | ScreenAction;

export function isPathAction(a: Action): a is PathAction {
  return a.type !== 'pass' && a.type !== 'shot';
}

/** Actions de balle de la phase B : passe ou tir (une seule par étape, règle 17). */
export function isBallAction(a: Action): a is PassAction | ShotAction {
  return a.type === 'pass' || a.type === 'shot';
}

export interface CourtConfig {
  type: CourtType;
  standard: 'FIBA';
}

/** Note écrite d'une étape (règle 46). */
export interface StepNote {
  step: number;
  text: string;
}

export interface Play {
  schemaVersion: 1;
  id: string;
  title: string;
  court: CourtConfig;
  players: Player[];
  initialBallHolderId: string | null;
  actions: Action[];
  /** Explication écrite du système (texte libre, lecture seule dans l'interface). */
  notes?: string;
  /** Notes par étape, triées par étape ; seules les étapes qui existent en ont une (règle 46). */
  stepNotes?: StepNote[];
  createdAt: string;
  updatedAt: string;
}

export type DomainError =
  | 'TEAM_FULL'
  | 'POSITION_TAKEN'
  | 'UNKNOWN_PLAYER'
  | 'DUPLICATE_ID'
  | 'INVALID_POINT'
  | 'UNKNOWN_ACTION'
  | 'INVALID_STEP'
  | 'INVALID_PATH'
  | 'STEP_CONFLICT'
  | 'NO_BALL'
  | 'NOT_BALL_HOLDER'
  | 'INVALID_RECEIVER'
  | 'PASS_CONFLICT'
  | 'NOT_OFFENSE'
  | 'INVALID_TARGET'
  | 'INVALID_ANGLE';

export type Result<T> = { ok: true; value: T } | { ok: false; error: DomainError };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = <T>(error: DomainError): Result<T> => ({ ok: false, error });
