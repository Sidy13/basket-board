// Bibliothèque de systèmes (CLAUDE.md 9, règles 25 à 31) au-dessus d'un stockage injectable.
//   basket-board:index      -> PlaySummary[] (lister sans désérialiser chaque système)
//   basket-board:play:<id>  -> Play sérialisé
// L'index est reconstructible à partir des clés play:* s'il est absent ou corrompu.
import { fromJSON, toJSON, type SerializationError } from '../domain/serialization';
import type { Play } from '../domain/types';
import { INDEX_KEY, PLAY_PREFIX, playKey, type KeyValueStorage } from './localStorage';

export interface PlaySummary {
  id: string;
  title: string;
  court: Play['court'];
  createdAt: string;
  updatedAt: string;
}

/** Entrée de la liste. Une entrée illisible garde son id et son erreur (règle 31). */
export interface LibraryItem {
  id: string;
  summary: PlaySummary | null;
  error: SerializationError | null;
}

export type GetResult =
  { ok: true; value: Play } | { ok: false; error: SerializationError | 'NOT_FOUND' };

export function summarize(play: Play): PlaySummary {
  const { id, title, court, createdAt, updatedAt } = play;
  return { id, title, court, createdAt, updatedAt };
}

/** Recherche insensible à la casse et aux accents. */
export function normalizeTitle(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

export function matchesQuery(title: string, query: string): boolean {
  return normalizeTitle(title).includes(normalizeTitle(query));
}

/** Titres portés par plusieurs systèmes (règle 28 : autorisé, mais signalé). */
export function duplicateTitles(items: LibraryItem[]): Set<string> {
  const seen = new Map<string, number>();
  for (const i of items) {
    if (!i.summary) continue;
    const key = normalizeTitle(i.summary.title);
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  return new Set([...seen].filter(([, n]) => n > 1).map(([k]) => k));
}

function isSummary(v: unknown): v is PlaySummary {
  if (typeof v !== 'object' || v === null) return false;
  const s = v as Record<string, unknown>;
  return (
    typeof s.id === 'string' &&
    typeof s.title === 'string' &&
    typeof s.createdAt === 'string' &&
    typeof s.updatedAt === 'string' &&
    typeof s.court === 'object' &&
    s.court !== null
  );
}

const byUpdatedDesc = (a: LibraryItem, b: LibraryItem) =>
  (b.summary?.updatedAt ?? '').localeCompare(a.summary?.updatedAt ?? '');

export interface Library {
  /** Tous les systèmes, du plus récemment modifié au plus ancien. */
  list: () => LibraryItem[];
  get: (id: string) => GetResult;
  /** Crée ou met à jour l'entrée de cet id (règle 25). Lève StorageQuotaError si plein. */
  save: (play: Play) => PlaySummary;
  remove: (id: string) => void;
}

export function createLibrary(storage: KeyValueStorage): Library {
  const readIndex = (): PlaySummary[] | null => {
    const raw = storage.getItem(INDEX_KEY);
    if (raw === null) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.every(isSummary) ? parsed : null;
    } catch {
      return null;
    }
  };

  const writeIndex = (summaries: PlaySummary[]) =>
    storage.setItem(INDEX_KEY, JSON.stringify(summaries));

  const get = (id: string): GetResult => {
    const json = storage.getItem(playKey(id));
    if (json === null) return { ok: false, error: 'NOT_FOUND' };
    const parsed = fromJSON(json);
    if (!parsed.ok) return parsed;
    // L'id de la clé fait foi : une entrée ne peut pas en écraser une autre (règle 27).
    return parsed.value.id === id ? parsed : { ok: false, error: 'INVALID_PLAY' };
  };

  const list = (): LibraryItem[] => {
    const storedIds = storage
      .keys()
      .filter((k) => k.startsWith(PLAY_PREFIX))
      .map((k) => k.slice(PLAY_PREFIX.length));
    const present = new Set(storedIds);
    const index = readIndex();
    const indexed = new Map((index ?? []).filter((s) => present.has(s.id)).map((s) => [s.id, s]));
    const items: LibraryItem[] = [];
    let repaired = index === null || indexed.size !== index.length;
    for (const id of storedIds) {
      const summary = indexed.get(id);
      if (summary) {
        items.push({ id, summary, error: null });
        continue;
      }
      // Absent de l'index : on le reconstruit depuis le système lui-même.
      const r = get(id);
      items.push(
        r.ok
          ? { id, summary: summarize(r.value), error: null }
          : { id, summary: null, error: r.error === 'NOT_FOUND' ? 'INVALID_PLAY' : r.error },
      );
      if (r.ok) repaired = true;
    }
    if (repaired) {
      try {
        writeIndex(items.flatMap((i) => (i.summary ? [i.summary] : [])));
      } catch {
        // L'index n'est qu'un cache : la liste reste utilisable même si on ne peut pas l'écrire.
      }
    }
    return items.sort(byUpdatedDesc);
  };

  const save = (play: Play): PlaySummary => {
    const summary = summarize(play);
    storage.setItem(playKey(play.id), toJSON(play));
    const index = (readIndex() ?? []).filter((s) => s.id !== play.id);
    writeIndex([...index, summary]);
    return summary;
  };

  const remove = (id: string) => {
    storage.removeItem(playKey(id));
    const index = readIndex();
    if (index) writeIndex(index.filter((s) => s.id !== id));
  };

  return { list, get, save, remove };
}

// --- Opérations composées (pures côté appelant : id et date fournis) -----------------

/** "Enregistrer sous" et "Dupliquer" créent un nouvel id (règle 25). */
export function copyAs(play: Play, id: string, title: string, nowIso: string): Play {
  return { ...play, id, title, createdAt: nowIso, updatedAt: nowIso };
}

export function renamed(play: Play, title: string, nowIso: string): Play {
  return { ...play, title, updatedAt: nowIso };
}
