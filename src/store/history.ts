// Historique undo / redo par snapshots immuables (CLAUDE.md 9). Fonctions pures.

export interface History<T> {
  past: T[];
  present: T;
  future: T[];
}

export const HISTORY_LIMIT = 100;

export function createHistory<T>(present: T): History<T> {
  return { past: [], present, future: [] };
}

/** Enregistre un nouvel état. Un état identique (même référence) n'est pas empilé. */
export function push<T>(h: History<T>, next: T, limit = HISTORY_LIMIT): History<T> {
  if (next === h.present) return h;
  const past = [...h.past, h.present];
  return { past: past.slice(Math.max(0, past.length - limit)), present: next, future: [] };
}

export function undo<T>(h: History<T>): History<T> {
  const previous = h.past[h.past.length - 1];
  if (previous === undefined) return h;
  return { past: h.past.slice(0, -1), present: previous, future: [h.present, ...h.future] };
}

export function redo<T>(h: History<T>): History<T> {
  const [next, ...rest] = h.future;
  if (next === undefined) return h;
  return { past: [...h.past, h.present], present: next, future: rest };
}

/** Applique fn à tous les états (passés, présent, futurs), ex : nouveau titre après un enregistrement. */
export function mapAll<T>(h: History<T>, fn: (state: T) => T): History<T> {
  return { past: h.past.map(fn), present: fn(h.present), future: h.future.map(fn) };
}
