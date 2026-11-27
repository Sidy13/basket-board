// Brouillon courant (CLAUDE.md 9) : sauvegardé automatiquement pour survivre à un rechargement,
// avec l'id du système ouvert et l'état "enregistré" pour retrouver les modifications non enregistrées.
// Préférences d'affichage : même stockage, clé séparée.
import { fromObject } from '../domain/serialization';
import type { Play } from '../domain/types';
import { DRAFT_KEY, PREFS_KEY, type KeyValueStorage } from './localStorage';
import { isTokenStyle, type TokenStyle } from '../rendering/tokenText';

export interface Draft {
  play: Play;
  /** Système de la bibliothèque ouvert dans l'ardoise, s'il y en a un. */
  openId: string | null;
  /** contentKey de la dernière version enregistrée (null si jamais enregistrée). */
  baseline: string | null;
}

export function saveDraft(storage: KeyValueStorage, draft: Draft): void {
  storage.setItem(DRAFT_KEY, JSON.stringify(draft));
}

/** Brouillon relu et validé, ou null s'il est absent ou illisible (on repart d'une ardoise vide). */
export function loadDraft(storage: KeyValueStorage): Draft | null {
  const raw = storage.getItem(DRAFT_KEY);
  if (raw === null) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const play = fromObject(parsed.play);
    if (!play.ok) return null;
    const openId = typeof parsed.openId === 'string' ? parsed.openId : null;
    const baseline = typeof parsed.baseline === 'string' ? parsed.baseline : null;
    return { play: play.value, openId, baseline };
  } catch {
    return null;
  }
}

export interface Prefs {
  tokenStyle: TokenStyle;
}

export function savePrefs(storage: KeyValueStorage, prefs: Prefs): void {
  storage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

export function loadPrefs(storage: KeyValueStorage): Partial<Prefs> {
  try {
    const parsed = JSON.parse(storage.getItem(PREFS_KEY) ?? '{}') as Record<string, unknown>;
    return isTokenStyle(parsed.tokenStyle) ? { tokenStyle: parsed.tokenStyle } : {};
  } catch {
    return {};
  }
}
