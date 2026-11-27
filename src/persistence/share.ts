// Lien de partage (M7, règles 36 et 37) : l'ardoise entière voyage dans l'adresse, sans serveur.
// Format du fragment : #play=<z|j>.<données en base64url>
//   z : JSON canonique compressé (deflate-raw, CompressionStream)
//   j : JSON canonique brut (navigateur sans CompressionStream)
// Le fragment (#) n'est jamais envoyé au serveur qui héberge l'application.
import { fromJSON, toJSON, type SerializationError } from '../domain/serialization';
import type { Play } from '../domain/types';

export const SHARE_PARAM = 'play';

export type ShareError = SerializationError | 'INVALID_LINK';
export type ShareResult = { ok: true; value: Play } | { ok: false; error: ShareError };

/** Au-delà, certaines messageries tronquent les liens : on prévient le coach. */
export const LONG_LINK = 8000;

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return null;
  try {
    const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(binary, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

const canCompress = () =>
  typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

/** Encode l'ardoise pour le fragment d'adresse (sans le « # »). */
export async function encodeShare(play: Play, compress = canCompress()): Promise<string> {
  const bytes = new TextEncoder().encode(toJSON(play));
  if (!compress) return `${SHARE_PARAM}=j.${toBase64Url(bytes)}`;
  return `${SHARE_PARAM}=z.${toBase64Url(await pipe(bytes, new CompressionStream('deflate-raw')))}`;
}

/** Valeur du paramètre de partage dans un fragment (« #play=... »), null s'il n'y en a pas. */
export function sharePayload(hash: string): string | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  return params.get(SHARE_PARAM);
}

/** Relit une ardoise partagée : mêmes validations que l'import JSON (fromJSON). */
export async function decodeShare(payload: string): Promise<ShareResult> {
  const [kind, data, ...rest] = payload.split('.');
  if (rest.length > 0 || data === undefined || (kind !== 'z' && kind !== 'j')) {
    return { ok: false, error: 'INVALID_LINK' };
  }
  let bytes = fromBase64Url(data);
  if (!bytes) return { ok: false, error: 'INVALID_LINK' };
  if (kind === 'z') {
    if (!canCompress()) return { ok: false, error: 'INVALID_LINK' };
    try {
      bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
    } catch {
      return { ok: false, error: 'INVALID_LINK' };
    }
  }
  let json: string;
  try {
    json = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return { ok: false, error: 'INVALID_LINK' };
  }
  return fromJSON(json);
}

/** Adresse complète à partager, à partir de l'adresse courante de l'application. */
export function shareUrl(base: string, fragment: string): string {
  const url = new URL(base);
  url.hash = fragment;
  return url.href;
}
