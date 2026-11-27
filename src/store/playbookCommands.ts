// Enchaînements d'interface des playbooks (règles 32 à 35).
import {
  addPlays,
  createPlaybook,
  movePlay,
  removePlay,
  renamePlaybook,
  type Playbook,
  type PlaybookResult,
} from '../domain/playbook';
import { t } from '../i18n';
import { openDialog } from './dialogStore';
import { askTitle, reportStorageError } from './libraryCommands';
import { library, playbookStore, useLibraryStore } from './libraryStore';
import { newId } from './playStore';
import { useUiStore } from './uiStore';

const nowIso = () => new Date().toISOString();

function persist(pb: Playbook): boolean {
  try {
    playbookStore.save(pb);
  } catch (e) {
    reportStorageError(e);
    return false;
  }
  useLibraryStore.getState().refresh();
  return true;
}

function update(id: string, change: (pb: Playbook) => PlaybookResult | Playbook): void {
  const pb = playbookStore.get(id);
  if (!pb) {
    useUiStore.getState().notify('playbook.notFound');
    useLibraryStore.getState().refresh();
    return;
  }
  const r = change(pb);
  const result: PlaybookResult = 'ok' in r ? r : { ok: true, value: r };
  if (!result.ok) {
    useUiStore.getState().notify(`playbook.error.${result.error}`);
    return;
  }
  if (result.value !== pb) persist(result.value);
}

export async function newPlaybook(): Promise<void> {
  const title = await askTitle(t('playbook.newTitle'), '');
  if (title === null) return;
  const r = createPlaybook(newId(), title, nowIso());
  if (!r.ok) return;
  if (persist(r.value)) useLibraryStore.getState().editPlaybook(r.value.id);
}

export async function renamePlaybookCmd(id: string): Promise<void> {
  const pb = playbookStore.get(id);
  if (!pb) return;
  const title = await askTitle(t('playbook.renameTitle'), pb.title);
  if (title === null) return;
  update(id, (p) => renamePlaybook(p, title, nowIso()));
}

/** Règle 34 : supprimer un playbook ne supprime aucun système. */
export async function deletePlaybookCmd(id: string): Promise<void> {
  const pb = playbookStore.get(id);
  if (!pb) return;
  const r = await openDialog({
    title: t('playbook.deleteTitle'),
    message: t('playbook.deleteMessage', { title: pb.title }),
    choices: [
      { id: 'delete', label: t('library.delete'), tone: 'danger' },
      { id: 'cancel', label: t('dialog.cancel') },
    ],
  });
  if (r.choice !== 'delete') return;
  playbookStore.remove(id);
  const lib = useLibraryStore.getState();
  if (lib.editingPlaybookId === id) lib.editPlaybook(null);
  lib.refresh();
}

export function addToPlaybook(id: string, playIds: string[]): void {
  const known = new Set(library.list().flatMap((i) => (i.summary ? [i.id] : [])));
  update(id, (pb) => addPlays(pb, playIds, known, nowIso()));
}

export function removeFromPlaybook(id: string, playId: string): void {
  update(id, (pb) => removePlay(pb, playId, nowIso()));
}

export function movePlaybookItem(id: string, from: number, to: number): void {
  update(id, (pb) => movePlay(pb, from, to, nowIso()));
}
