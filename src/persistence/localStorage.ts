// Accès bas niveau au stockage clé / valeur (CLAUDE.md 9). Toutes les clés sont préfixées.
// L'adaptateur est injectable : localStorage aujourd'hui, IndexedDB ou serveur demain (décision 15).

export const PREFIX = 'basket-board:';
export const INDEX_KEY = `${PREFIX}index`;
export const DRAFT_KEY = `${PREFIX}draft`;
export const PREFS_KEY = `${PREFIX}prefs`;
export const TUTORIAL_KEY = `${PREFIX}tutorial`;
export const PLAY_PREFIX = `${PREFIX}play:`;
export const playKey = (id: string) => `${PLAY_PREFIX}${id}`;

export interface KeyValueStorage {
  getItem: (key: string) => string | null;
  /** Lève StorageQuotaError si l'espace est plein. */
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
  keys: () => string[];
}

/** L'espace de stockage du navigateur est plein (QuotaExceededError). */
export class StorageQuotaError extends Error {
  constructor() {
    super('QUOTA');
    this.name = 'StorageQuotaError';
  }
}

function isQuotaError(e: unknown): boolean {
  return (
    e instanceof DOMException &&
    (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22)
  );
}

export function browserStorage(ls: Storage = window.localStorage): KeyValueStorage {
  return {
    getItem: (key) => ls.getItem(key),
    setItem: (key, value) => {
      try {
        ls.setItem(key, value);
      } catch (e) {
        if (isQuotaError(e)) throw new StorageQuotaError();
        throw e;
      }
    },
    removeItem: (key) => ls.removeItem(key),
    keys: () => {
      const keys: string[] = [];
      for (let i = 0; i < ls.length; i++) {
        const k = ls.key(i);
        if (k !== null) keys.push(k);
      }
      return keys;
    },
  };
}

/** Stockage en mémoire (tests), avec une limite de taille optionnelle pour simuler le quota. */
export function memoryStorage(maxChars = Number.POSITIVE_INFINITY): KeyValueStorage & {
  data: Map<string, string>;
} {
  const data = new Map<string, string>();
  const size = () => [...data.entries()].reduce((n, [k, v]) => n + k.length + v.length, 0);
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      const previous = data.get(key);
      const next =
        size() - (previous ? key.length + previous.length : 0) + key.length + value.length;
      if (next > maxChars) throw new StorageQuotaError();
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
    keys: () => [...data.keys()],
  };
}
