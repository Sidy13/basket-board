// Playbook (CLAUDE.md 3.2 et M6, règles 32 à 35) : liste ordonnée de systèmes, avec un titre.
// Il ne contient que des id : les systèmes restent dans la bibliothèque, inchangés.

export const PLAYBOOK_SCHEMA_VERSION = 1;

export interface Playbook {
  schemaVersion: 1;
  id: string;
  title: string;
  /** Systèmes dans l'ordre des pages (règle 35), chacun au plus une fois (règle 32). */
  playIds: string[];
  createdAt: string;
  updatedAt: string;
}

export type PlaybookError = 'TITLE_REQUIRED' | 'UNKNOWN_PLAY' | 'INVALID_INDEX';
export type PlaybookResult = { ok: true; value: Playbook } | { ok: false; error: PlaybookError };

const ok = (value: Playbook): PlaybookResult => ({ ok: true, value });
const fail = (error: PlaybookError): PlaybookResult => ({ ok: false, error });

export function createPlaybook(id: string, title: string, nowIso: string): PlaybookResult {
  const trimmed = title.trim();
  if (!trimmed) return fail('TITLE_REQUIRED');
  return ok({
    schemaVersion: PLAYBOOK_SCHEMA_VERSION,
    id,
    title: trimmed,
    playIds: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  });
}

export function renamePlaybook(pb: Playbook, title: string, nowIso: string): PlaybookResult {
  const trimmed = title.trim();
  if (!trimmed) return fail('TITLE_REQUIRED');
  return ok({ ...pb, title: trimmed, updatedAt: nowIso });
}

/** Ajoute des systèmes à la fin, sans doublon (règle 32). Les id inconnus sont refusés. */
export function addPlays(
  pb: Playbook,
  ids: string[],
  knownIds: ReadonlySet<string>,
  nowIso: string,
): PlaybookResult {
  if (ids.some((id) => !knownIds.has(id))) return fail('UNKNOWN_PLAY');
  const present = new Set(pb.playIds);
  const added = ids.filter((id) => {
    if (present.has(id)) return false;
    present.add(id);
    return true;
  });
  if (added.length === 0) return ok(pb);
  return ok({ ...pb, playIds: [...pb.playIds, ...added], updatedAt: nowIso });
}

/** Retire un système du playbook (il reste dans la bibliothèque, règle 34). */
export function removePlay(pb: Playbook, playId: string, nowIso: string): Playbook {
  if (!pb.playIds.includes(playId)) return pb;
  return { ...pb, playIds: pb.playIds.filter((id) => id !== playId), updatedAt: nowIso };
}

/** Déplace un système dans l'ordre des pages (règle 35). */
export function movePlay(pb: Playbook, from: number, to: number, nowIso: string): PlaybookResult {
  const n = pb.playIds.length;
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    to < 0 ||
    from >= n ||
    to >= n
  ) {
    return fail('INVALID_INDEX');
  }
  if (from === to) return ok(pb);
  const playIds = [...pb.playIds];
  const [moved] = playIds.splice(from, 1);
  playIds.splice(to, 0, moved!);
  return ok({ ...pb, playIds, updatedAt: nowIso });
}

/**
 * Règle 33 : un système supprimé de la bibliothèque disparaît des playbooks.
 * Renvoie le même objet si rien ne change (pas d'écriture inutile).
 */
export function prunePlays(pb: Playbook, existing: ReadonlySet<string>): Playbook {
  const playIds = pb.playIds.filter((id) => existing.has(id));
  return playIds.length === pb.playIds.length ? pb : { ...pb, playIds };
}

// --- Sérialisation -------------------------------------------------------------------

export type PlaybookParseError = 'INVALID_JSON' | 'UNKNOWN_VERSION' | 'INVALID_PLAYBOOK';

export function playbookToJSON(pb: Playbook): string {
  const { schemaVersion, id, title, playIds, createdAt, updatedAt } = pb;
  return JSON.stringify({ schemaVersion, id, title, playIds, createdAt, updatedAt });
}

export function playbookFromJSON(
  json: string,
): { ok: true; value: Playbook } | { ok: false; error: PlaybookParseError } {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, error: 'INVALID_JSON' };
  }
  if (typeof raw !== 'object' || raw === null) return { ok: false, error: 'INVALID_PLAYBOOK' };
  const r = raw as Record<string, unknown>;
  if (r.schemaVersion !== PLAYBOOK_SCHEMA_VERSION) return { ok: false, error: 'UNKNOWN_VERSION' };
  const strings = [r.id, r.title, r.createdAt, r.updatedAt];
  if (!strings.every((s) => typeof s === 'string') || !String(r.title).trim()) {
    return { ok: false, error: 'INVALID_PLAYBOOK' };
  }
  if (!Array.isArray(r.playIds) || !r.playIds.every((id) => typeof id === 'string')) {
    return { ok: false, error: 'INVALID_PLAYBOOK' };
  }
  const playIds = r.playIds as string[];
  if (new Set(playIds).size !== playIds.length) return { ok: false, error: 'INVALID_PLAYBOOK' };
  return {
    ok: true,
    value: {
      schemaVersion: PLAYBOOK_SCHEMA_VERSION,
      id: r.id as string,
      title: r.title as string,
      playIds,
      createdAt: r.createdAt as string,
      updatedAt: r.updatedAt as string,
    },
  };
}
