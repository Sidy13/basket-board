// Lecture d'un fichier JSON importé : un système, ou un playbook (règles 36 et 42).
import {
  isPlaybookFile,
  playbookBundleFromObject,
  type BundleError,
  type PlaybookBundle,
} from '../domain/playbook';
import { fromObject, type SerializationError } from '../domain/serialization';
import type { Play } from '../domain/types';

export type ImportError = SerializationError | BundleError;

export type ImportedFile =
  | { ok: true; kind: 'play'; play: Play }
  | { ok: true; kind: 'playbook'; bundle: PlaybookBundle }
  | { ok: false; error: ImportError };

/** Décode le texte d'un fichier : le champ `format` distingue un playbook d'un système. */
export function parseImportFile(text: string): ImportedFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'INVALID_JSON' };
  }
  if (isPlaybookFile(raw)) {
    const r = playbookBundleFromObject(raw);
    return r.ok ? { ok: true, kind: 'playbook', bundle: r.value } : r;
  }
  const r = fromObject(raw);
  return r.ok ? { ok: true, kind: 'play', play: r.value } : r;
}
