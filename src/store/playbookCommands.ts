// Enchaînements d'interface des playbooks (règles 32 à 35).
import {
  addPlays,
  createPlaybook,
  planImport,
  type PlaybookBundle,
  playbookBundleToJSON,
  movePlay,
  removePlay,
  renamePlaybook,
  type Playbook,
  type PlaybookResult,
} from '../domain/playbook';
import type { Play } from '../domain/types';
import { t } from '../i18n';
import { download, fileName } from '../persistence/exporters';
import { parseImportFile } from '../persistence/importFile';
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

// --- Fichier playbook : export et import (règles 42 à 44) -----------------------------------

/** Exporte le playbook en un fichier JSON : son titre et tous ses systèmes, dans l'ordre. */
export function exportPlaybookJson(id: string): void {
  const pb = playbookStore.get(id);
  if (!pb) return;
  const plays: Play[] = [];
  let skipped = 0;
  for (const playId of pb.playIds) {
    const r = library.get(playId);
    if (r.ok) plays.push(r.value);
    else skipped++;
  }
  if (plays.length === 0) {
    useUiStore.getState().notify('playbook.exportEmpty');
    return;
  }
  if (skipped > 0) useUiStore.getState().notify('playbook.exportSkipped', { count: skipped });
  download(
    new Blob([playbookBundleToJSON(pb.title, plays)], { type: 'application/json' }),
    fileName(pb.title, 'json'),
  );
}

/** Systèmes déjà dans la bibliothèque, par id (les entrées illisibles sont ignorées). */
function existingPlays(): Map<string, Play> {
  const out = new Map<string, Play>();
  for (const item of library.list()) {
    const r = library.get(item.id);
    if (r.ok) out.set(item.id, r.value);
  }
  return out;
}

/**
 * Importe des fichiers JSON dans l'onglet Playbooks (règles 42 à 44) :
 * - un fichier playbook recrée le playbook et ses systèmes ;
 * - des fichiers de systèmes forment ensemble un nouveau playbook (titre demandé).
 * Tout ou rien : un fichier invalide, ou l'annulation du titre, n'écrit rien.
 */
export async function importPlaybookFiles(files: File[]): Promise<void> {
  const notify = useUiStore.getState().notify;
  const bundles: PlaybookBundle[] = [];
  const loose: Play[] = [];
  for (const file of files) {
    const r = parseImportFile(await file.text());
    if (!r.ok) {
      notify(`playbook.import.${r.error}`, { name: file.name });
      return;
    }
    if (r.kind === 'playbook') bundles.push(r.bundle);
    else if (loose.some((p) => p.id === r.play.id)) {
      notify('playbook.import.DUPLICATE', { name: file.name });
      return;
    } else loose.push(r.play);
  }
  if (bundles.length === 0 && loose.length === 0) return;

  const groups = [...bundles];
  if (loose.length > 0) {
    const title = await askTitle(
      t('playbook.importTitle'),
      loose.length === 1 ? loose[0]!.title : t('playbook.importDefault'),
    );
    if (title === null) return;
    groups.push({ title, plays: loose });
  }

  const known = existingPlays();
  const created: Playbook[] = [];
  for (const group of groups) {
    const plan = planImport(group.plays, known, newId);
    try {
      for (const play of plan.toSave) {
        library.save(play);
        known.set(play.id, play);
      }
    } catch (e) {
      reportStorageError(e);
      useLibraryStore.getState().refresh();
      return;
    }
    const now = nowIso();
    const empty = createPlaybook(newId(), group.title, now);
    if (!empty.ok) continue;
    const filled = addPlays(empty.value, plan.playIds, new Set(known.keys()), now);
    if (filled.ok && persist(filled.value)) created.push(filled.value);
  }
  if (created.length === 0) return;
  const lib = useLibraryStore.getState();
  lib.refresh();
  if (created.length === 1) {
    lib.editPlaybook(created[0]!.id);
    notify('playbook.imported', { title: created[0]!.title, count: created[0]!.playIds.length });
  } else {
    notify('playbook.importedMany', { count: created.length });
  }
}
