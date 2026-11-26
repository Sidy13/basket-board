import { fr, type MessageKey } from './fr';

export type { MessageKey };

/** Traduit une clé, avec remplacement des paramètres {nom}. */
export function t(key: MessageKey, params?: Record<string, string | number>): string {
  let text: string = fr[key];
  if (params) {
    for (const [k, v] of Object.entries(params)) text = text.replaceAll(`{${k}}`, String(v));
  }
  return text;
}
