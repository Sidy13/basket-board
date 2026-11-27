// Playbooks enregistrés : basket-board:playbook:<id>. Peu nombreux : pas d'index, on parcourt les clés.
import { playbookFromJSON, playbookToJSON, type Playbook } from '../domain/playbook';
import { PREFIX, type KeyValueStorage } from './localStorage';

export const PLAYBOOK_PREFIX = `${PREFIX}playbook:`;
export const playbookKey = (id: string) => `${PLAYBOOK_PREFIX}${id}`;

export interface PlaybookStore {
  /** Playbooks lisibles, du plus récemment modifié au plus ancien (les illisibles sont ignorés). */
  list: () => Playbook[];
  get: (id: string) => Playbook | null;
  /** Lève StorageQuotaError si le stockage est plein. */
  save: (pb: Playbook) => void;
  remove: (id: string) => void;
}

export function createPlaybookStore(storage: KeyValueStorage): PlaybookStore {
  const get = (id: string): Playbook | null => {
    const json = storage.getItem(playbookKey(id));
    if (json === null) return null;
    const r = playbookFromJSON(json);
    return r.ok && r.value.id === id ? r.value : null;
  };
  return {
    list: () =>
      storage
        .keys()
        .filter((k) => k.startsWith(PLAYBOOK_PREFIX))
        .flatMap((k) => {
          const pb = get(k.slice(PLAYBOOK_PREFIX.length));
          return pb ? [pb] : [];
        })
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    get,
    save: (pb) => storage.setItem(playbookKey(pb.id), playbookToJSON(pb)),
    remove: (id) => storage.removeItem(playbookKey(id)),
  };
}
