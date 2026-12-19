// JSON <-> Play, avec version de schéma et migrations (CLAUDE.md 9, "Persistance").
// fromJSON n'accepte qu'une ardoise structurellement valide ; une incohérence de possession
// (règles 7, 8, 17) reste acceptée car elle est signalée à l'écran, pas bloquante.
import { validatePlay } from './rules';
import { isBarAngle } from './screenAngle';
import { normalizeSteps } from './steps';
import {
  POSITIONS,
  TEAM_IDS,
  type Action,
  type CourtType,
  type Play,
  type Player,
  type Point,
  type StepNote,
} from './types';

export const SCHEMA_VERSION = 1;

export type SerializationError = 'INVALID_JSON' | 'UNKNOWN_VERSION' | 'INVALID_PLAY';
export type ParseResult = { ok: true; value: Play } | { ok: false; error: SerializationError };

type Raw = Record<string, unknown>;

/** Migrations : MIGRATIONS[n] transforme un objet de version n en version n + 1. */
const MIGRATIONS: Record<number, (raw: Raw) => Raw> = {};

const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string';

function parsePoint(v: unknown): Point | null {
  if (!isRecord(v) || typeof v.x !== 'number' || typeof v.y !== 'number') return null;
  return { x: v.x, y: v.y };
}

function parsePath(v: unknown): Point[] | null {
  if (!Array.isArray(v)) return null;
  const points = v.map(parsePoint);
  return points.every((p): p is Point => p !== null) ? points : null;
}

function parsePlayer(v: unknown): Player | null {
  if (!isRecord(v) || !isString(v.id)) return null;
  const teamId = TEAM_IDS.find((t) => t === v.teamId);
  const position = POSITIONS.find((p) => p === v.position);
  const start = parsePoint(v.start);
  if (!teamId || !position || !start) return null;
  if (v.label !== undefined && !isString(v.label)) return null;
  return { id: v.id, teamId, position, start, ...(isString(v.label) ? { label: v.label } : {}) };
}

function parseAction(v: unknown): Action | null {
  if (!isRecord(v) || !isString(v.id) || !isString(v.playerId) || typeof v.step !== 'number') {
    return null;
  }
  const base = { id: v.id, playerId: v.playerId, step: v.step };
  switch (v.type) {
    case 'move':
    case 'dribble': {
      const path = parsePath(v.path);
      return path ? { ...base, type: v.type, path } : null;
    }
    case 'pass':
      return isString(v.toPlayerId) ? { ...base, type: 'pass', toPlayerId: v.toPlayerId } : null;
    case 'shot':
      return { ...base, type: 'shot' };
    case 'screen': {
      const path = parsePath(v.path);
      if (!path || (v.targetPlayerId !== undefined && !isString(v.targetPlayerId))) return null;
      if (v.barAngle !== undefined && !isBarAngle(v.barAngle)) return null;
      return {
        ...base,
        type: 'screen',
        path,
        ...(isString(v.targetPlayerId) ? { targetPlayerId: v.targetPlayerId } : {}),
        // 0 est le réglage par défaut : on ne l'écrit pas (forme canonique).
        ...(isBarAngle(v.barAngle) && v.barAngle !== 0 ? { barAngle: v.barAngle } : {}),
      };
    }
    default:
      return null;
  }
}

/** Notes d'étape : entiers >= 1 uniques et textes non vides ; sinon l'ardoise est invalide. */
function parseStepNotes(v: unknown): StepNote[] | null {
  if (!Array.isArray(v)) return null;
  const notes: StepNote[] = [];
  for (const item of v) {
    if (!isRecord(item) || typeof item.step !== 'number' || !isString(item.text)) return null;
    if (!Number.isInteger(item.step) || item.step < 1 || !item.text.trim()) return null;
    notes.push({ step: item.step, text: item.text });
  }
  return new Set(notes.map((n) => n.step)).size === notes.length ? notes : null;
}

function parsePlay(raw: Raw): Play | null {
  const court = raw.court;
  if (!isRecord(court) || court.standard !== 'FIBA') return null;
  const courtType: CourtType | null =
    court.type === 'half' || court.type === 'full' ? court.type : null;
  if (!courtType || !isString(raw.id) || !isString(raw.title)) return null;
  if (!isString(raw.createdAt) || !isString(raw.updatedAt)) return null;
  if (raw.initialBallHolderId !== null && !isString(raw.initialBallHolderId)) return null;
  if (!Array.isArray(raw.players) || !Array.isArray(raw.actions)) return null;
  if (raw.notes !== undefined && !isString(raw.notes)) return null;
  const stepNotes = raw.stepNotes === undefined ? [] : parseStepNotes(raw.stepNotes);
  if (!stepNotes) return null;
  const players = raw.players.map(parsePlayer);
  const actions = raw.actions.map(parseAction);
  if (!players.every((p): p is Player => p !== null)) return null;
  if (!actions.every((a): a is Action => a !== null)) return null;
  const ids = new Set(players.map((p) => p.id));
  const refsOk =
    (raw.initialBallHolderId === null || ids.has(raw.initialBallHolderId)) &&
    actions.every(
      (a) =>
        ids.has(a.playerId) &&
        (a.type !== 'pass' || ids.has(a.toPlayerId)) &&
        (a.type !== 'screen' || a.targetPlayerId === undefined || ids.has(a.targetPlayerId)),
    );
  if (!refsOk) return null;
  return {
    schemaVersion: SCHEMA_VERSION,
    id: raw.id,
    title: raw.title,
    court: { type: courtType, standard: 'FIBA' },
    players,
    initialBallHolderId: raw.initialBallHolderId,
    actions,
    ...(isString(raw.notes) && raw.notes ? { notes: raw.notes } : {}),
    // Une note d'une étape qui n'existe pas est ignorée (forme canonique).
    ...(stepNotes.some((n) => actions.some((a) => a.step === n.step))
      ? { stepNotes: stepNotes.filter((n) => actions.some((a) => a.step === n.step)) }
      : {}),
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

/**
 * Forme canonique : mêmes champs, toujours dans le même ordre. Un export puis un réimport
 * redonnent le même texte, et contentKey ne dépend pas de l'ordre de construction des objets.
 */
function canonicalAction(a: Action): Action {
  const base = { id: a.id, type: a.type, playerId: a.playerId, step: a.step };
  switch (a.type) {
    case 'move':
    case 'dribble':
      return { ...base, type: a.type, path: a.path.map(canonicalPoint) };
    case 'pass':
      return { ...base, type: 'pass', toPlayerId: a.toPlayerId };
    case 'shot':
      return { ...base, type: 'shot' };
    case 'screen':
      return {
        ...base,
        type: 'screen',
        path: a.path.map(canonicalPoint),
        ...(a.targetPlayerId !== undefined ? { targetPlayerId: a.targetPlayerId } : {}),
        ...(a.barAngle ? { barAngle: a.barAngle } : {}),
      };
  }
}

const canonicalPoint = (p: Point): Point => ({ x: p.x, y: p.y });
const canonicalStepNote = (n: StepNote): StepNote => ({ step: n.step, text: n.text });

function canonicalPlayer(p: Player): Player {
  return {
    id: p.id,
    teamId: p.teamId,
    position: p.position,
    start: canonicalPoint(p.start),
    ...(p.label !== undefined ? { label: p.label } : {}),
  };
}

export function canonical(raw: Play): Play {
  // Une étape vide en attente (règle 48) n'est jamais écrite : forme sans trou (règle 13).
  const play = normalizeSteps(raw);
  return {
    schemaVersion: SCHEMA_VERSION,
    id: play.id,
    title: play.title,
    court: { type: play.court.type, standard: play.court.standard },
    players: play.players.map(canonicalPlayer),
    initialBallHolderId: play.initialBallHolderId,
    actions: play.actions.map(canonicalAction),
    ...(play.notes ? { notes: play.notes } : {}),
    ...(play.stepNotes?.length
      ? { stepNotes: [...play.stepNotes].sort((a, b) => a.step - b.step).map(canonicalStepNote) }
      : {}),
    createdAt: play.createdAt,
    updatedAt: play.updatedAt,
  };
}

/** Règles bloquantes à la lecture (les incohérences de possession sont seulement signalées). */
const POSSESSION_RULES = new Set([7, 8, 17]);

export function toJSON(play: Play): string {
  return JSON.stringify(canonical(play));
}

/** Lit un objet déjà décodé (brouillon, fichier) : version, migrations, structure, invariants. */
export function fromObject(raw: unknown): ParseResult {
  if (!isRecord(raw)) return { ok: false, error: 'INVALID_PLAY' };
  let version = raw.schemaVersion;
  if (
    typeof version !== 'number' ||
    !Number.isInteger(version) ||
    version < 1 ||
    version > SCHEMA_VERSION
  ) {
    return { ok: false, error: 'UNKNOWN_VERSION' };
  }
  let current = raw;
  while (version < SCHEMA_VERSION) {
    const migrate = MIGRATIONS[version];
    if (!migrate) return { ok: false, error: 'UNKNOWN_VERSION' };
    current = migrate(current);
    version++;
  }
  const play = parsePlay(current);
  if (!play) return { ok: false, error: 'INVALID_PLAY' };
  if (validatePlay(play).some((v) => !POSSESSION_RULES.has(v.rule))) {
    return { ok: false, error: 'INVALID_PLAY' };
  }
  return { ok: true, value: canonical(play) };
}

export function fromJSON(json: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, error: 'INVALID_JSON' };
  }
  return fromObject(raw);
}

/**
 * Contenu tactique de l'ardoise (sans id, titre ni dates) : sert à savoir si l'ardoise a des
 * modifications non enregistrées (règle 29).
 */
export function contentKey(play: Play): string {
  const c = canonical(play);
  // Les notes d'étape s'éditent : elles comptent comme modification (règle 46). Absentes, la
  // clé reste celle d'avant leur existence (les ardoises déjà enregistrées ne deviennent pas « modifiées »).
  const key: unknown[] = [c.court, c.players, c.initialBallHolderId, c.actions];
  if (c.stepNotes) key.push(c.stepNotes);
  return JSON.stringify(key);
}
