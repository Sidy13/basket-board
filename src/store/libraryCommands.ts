// Enchaînements d'interface de la bibliothèque (CLAUDE.md 8.10, règles 25 à 31) :
// enregistrer, ouvrir, revoir, dupliquer, renommer, supprimer, importer / exporter, brouillon auto.
import { createEmptyPlay } from '../domain/play';
import { prunePlays } from '../domain/playbook';
import type { Play } from '../domain/types';
import { t } from '../i18n';
import { usePlaybackStore } from '../playback/playbackStore';
import { loadDraft, loadPrefs, saveDraft, savePrefs } from '../persistence/draft';
import { exportJson, exportPng } from '../persistence/exporters';
import { parseImportFile } from '../persistence/importFile';
import { copyAs, normalizeTitle, renamed } from '../persistence/library';
import { StorageQuotaError } from '../persistence/localStorage';
import { requestPersistentStorage } from '../pwa/register';
import { boardSvg } from '../rendering/boardHandle';
import { openDialog } from './dialogStore';
import { isDirty, library, playbookStore, storage, useLibraryStore } from './libraryStore';
import { newId, usePlayStore } from './playStore';
import { useTutorialStore } from './tutorialStore';
import { useUiStore } from './uiStore';

const nowIso = () => new Date().toISOString();
const notify = (...args: Parameters<ReturnType<typeof useUiStore.getState>['notify']>) =>
  useUiStore.getState().notify(...args);

export function reportStorageError(e: unknown): void {
  notify(e instanceof StorageQuotaError ? 'library.quota' : 'library.storageError');
}

/** Titre obligatoire (règles 28 et 32) : redemande tant qu'il est vide, null si le coach annule. */
export async function askTitle(title: string, initial: string): Promise<string | null> {
  let value = initial;
  let message: string | undefined;
  for (;;) {
    const r = await openDialog({
      title,
      ...(message ? { message } : {}),
      input: { label: t('library.titleLabel'), value },
      choices: [
        { id: 'ok', label: t('library.confirmSave'), tone: 'primary' },
        { id: 'cancel', label: t('dialog.cancel') },
      ],
    });
    if (r.choice !== 'ok') return null;
    const trimmed = r.text.trim();
    if (trimmed) return trimmed;
    value = r.text;
    message = t('library.titleRequired');
  }
}

/** Écrit le système, puis l'ardoise courante devient ce système enregistré. */
function persist(play: Play, current: boolean): boolean {
  try {
    library.save(play);
  } catch (e) {
    reportStorageError(e);
    return false;
  }
  requestPersistentStorage();
  const lib = useLibraryStore.getState();
  if (current) {
    usePlayStore.getState().setMeta({
      id: play.id,
      title: play.title,
      createdAt: play.createdAt,
      updatedAt: play.updatedAt,
    });
    lib.markOpen(play.id, play);
  }
  lib.refresh();
  const twins = useLibraryStore
    .getState()
    .items.filter(
      (i) => i.summary && normalizeTitle(i.summary.title) === normalizeTitle(play.title),
    );
  if (twins.length > 1) notify('library.titleDuplicate', { title: play.title }, 'info');
  else notify('library.saved', { title: play.title }, 'info');
  return true;
}

/** "Enregistrer sous" : nouvel id (règle 25). */
export async function saveAs(): Promise<boolean> {
  const play = usePlayStore.getState().play;
  const title = await askTitle(t('library.saveAsTitle'), play.title);
  if (title === null) return false;
  return persist(copyAs(play, newId(), title, nowIso()), true);
}

/** "Enregistrer" : met à jour le système ouvert (même id, règle 25), sinon "Enregistrer sous". */
export async function saveCurrent(): Promise<boolean> {
  const play = usePlayStore.getState().play;
  const { openId } = useLibraryStore.getState();
  if (openId && openId === play.id && library.get(openId).ok) {
    return persist({ ...play, updatedAt: nowIso() }, true);
  }
  return saveAs();
}

/** Règle 29 : avant de quitter une ardoise modifiée, enregistrer / abandonner / annuler. */
export async function confirmLeave(): Promise<boolean> {
  const { baseline } = useLibraryStore.getState();
  if (!isDirty(usePlayStore.getState().play, baseline)) return true;
  const r = await openDialog({
    title: t('library.unsavedTitle'),
    message: t('library.unsavedMessage'),
    choices: [
      { id: 'save', label: t('library.unsavedSave'), tone: 'primary' },
      { id: 'discard', label: t('library.unsavedDiscard'), tone: 'danger' },
      { id: 'cancel', label: t('dialog.cancel') },
    ],
  });
  if (r.choice === 'save') return saveCurrent();
  return r.choice === 'discard';
}

export function loadIntoBoard(play: Play, openId: string | null): void {
  usePlaybackStore.getState().stop();
  usePlayStore.getState().load(play);
  const ui = useUiStore.getState();
  ui.setStepView('all');
  ui.select(null);
  ui.setPassFrom(null);
  if (play.players.length === 0) ui.setPanel('players', true);
  useLibraryStore.getState().markOpen(openId, openId ? play : null);
}

/**
 * Ouvre un système en édition, ou le revoit (règle 30) : lecture seule et lecture animée.
 * Rien n'est réécrit dans la bibliothèque.
 */
export async function openSystem(id: string, review = false): Promise<void> {
  usePlaybackStore.getState().stop();
  if (!(await confirmLeave())) return;
  const r = library.get(id);
  if (!r.ok) {
    notify('library.unreadable');
    useLibraryStore.getState().refresh();
    return;
  }
  loadIntoBoard(r.value, id);
  useLibraryStore.getState().setPanelOpen(false);
  if (review) usePlaybackStore.getState().start();
}

export async function newBoard(): Promise<void> {
  usePlaybackStore.getState().stop();
  if (!(await confirmLeave())) return;
  const court = usePlayStore.getState().play.court.type;
  loadIntoBoard(createEmptyPlay(newId(), nowIso(), court), null);
  useLibraryStore.getState().setPanelOpen(false);
}

export function duplicateSystem(id: string): void {
  const r = library.get(id);
  if (!r.ok) {
    notify('library.unreadable');
    return;
  }
  const title = t('library.copyOf', { title: r.value.title });
  persist(copyAs(r.value, newId(), title, nowIso()), false);
}

export async function renameSystem(id: string): Promise<void> {
  const r = library.get(id);
  if (!r.ok) {
    notify('library.unreadable');
    return;
  }
  const title = await askTitle(t('library.renameTitle'), r.value.title);
  if (title === null || title === r.value.title) return;
  const next = renamed(r.value, title, nowIso());
  try {
    library.save(next);
  } catch (e) {
    reportStorageError(e);
    return;
  }
  const play = usePlayStore.getState().play;
  if (useLibraryStore.getState().openId === id && play.id === id) {
    usePlayStore.getState().setMeta({ ...play, title, updatedAt: next.updatedAt });
  }
  useLibraryStore.getState().refresh();
}

export async function deleteSystem(id: string, title: string): Promise<void> {
  const r = await openDialog({
    title: t('library.deleteTitle'),
    message: t('library.deleteMessage', { title }),
    choices: [
      { id: 'delete', label: t('library.delete'), tone: 'danger' },
      { id: 'cancel', label: t('dialog.cancel') },
    ],
  });
  if (r.choice !== 'delete') return;
  library.remove(id);
  // Règle 33 : le système disparaît aussi des playbooks qui le contenaient.
  const existing = new Set(library.list().map((i) => i.id));
  for (const pb of playbookStore.list()) {
    const pruned = prunePlays(pb, existing);
    if (pruned !== pb) {
      try {
        playbookStore.save(pruned);
      } catch (e) {
        reportStorageError(e);
      }
    }
  }
  const lib = useLibraryStore.getState();
  // Le système ouvert n'existe plus : l'ardoise redevient un brouillon non enregistré.
  if (lib.openId === id) lib.markOpen(null, null);
  lib.refresh();
}

// --- Import / export ------------------------------------------------------------------

export function exportCurrentJson(): void {
  exportJson(usePlayStore.getState().play);
}

/** Importe un fichier JSON comme nouveau brouillon (non enregistré dans la bibliothèque). */
export async function importJsonFile(file: File): Promise<void> {
  const parsed = parseImportFile(await file.text());
  if (!parsed.ok) {
    notify(`library.import.${parsed.error}`);
    return;
  }
  if (parsed.kind === 'playbook') {
    // Un playbook contient plusieurs systèmes : il s'importe depuis l'onglet Playbooks.
    notify('library.import.IS_PLAYBOOK');
    return;
  }
  usePlaybackStore.getState().stop();
  if (!(await confirmLeave())) return;
  loadIntoBoard(parsed.play, null);
  useLibraryStore.getState().setPanelOpen(false);
  notify('library.imported', { title: parsed.play.title || t('library.untitled') }, 'info');
}

export async function exportCurrentPng(): Promise<void> {
  // L'image montre le schéma, pas l'état d'édition : on retire la sélection et on attend le rendu.
  const ui = useUiStore.getState();
  const { stepView } = ui;
  ui.setStepView('all');
  ui.select(null);
  ui.setPassFrom(null);
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const svg = boardSvg();
  if (!svg) return;
  const background = getComputedStyle(document.documentElement).getPropertyValue('--backdrop');
  try {
    await exportPng(svg, usePlayStore.getState().play.title, background.trim() || '#ffffff');
  } catch {
    notify('library.pngError');
  } finally {
    useUiStore.getState().setStepView(stepView);
  }
}

// --- Brouillon automatique ------------------------------------------------------------

const DRAFT_DEBOUNCE_MS = 1000;

/**
 * Restaure le brouillon et les préférences, puis sauvegarde automatiquement le brouillon
 * (debounce ~1 s, et immédiatement quand la page est masquée).
 */
export function initPersistence(): void {
  const draft = loadDraft(storage);
  if (draft) {
    usePlayStore.getState().load(draft.play);
    useLibraryStore.setState({ openId: draft.openId, baseline: draft.baseline });
  }
  // Tablette : l'onglet Joueurs n'est ouvert au démarrage que si l'ardoise est vide.
  useUiStore.getState().setPanel('players', usePlayStore.getState().play.players.length === 0);
  const prefs = loadPrefs(storage);
  if (prefs.tokenStyle) useUiStore.getState().setTokenStyle(prefs.tokenStyle);
  useLibraryStore.getState().refresh();

  let timer: ReturnType<typeof setTimeout> | undefined;
  let quotaWarned = false;
  const flush = () => {
    clearTimeout(timer);
    timer = undefined;
    // « Exemple Tuto » n'est jamais écrit dans le brouillon : l'ardoise du coach est rétablie après.
    if (useTutorialStore.getState().active) return;
    const { openId, baseline } = useLibraryStore.getState();
    try {
      saveDraft(storage, { play: usePlayStore.getState().play, openId, baseline });
    } catch (e) {
      if (!quotaWarned) reportStorageError(e);
      quotaWarned = true;
    }
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(flush, DRAFT_DEBOUNCE_MS);
  };
  usePlayStore.subscribe((s, prev) => {
    if (s.play !== prev.play) schedule();
  });
  useLibraryStore.subscribe((s, prev) => {
    if (s.openId !== prev.openId || s.baseline !== prev.baseline) schedule();
  });
  useUiStore.subscribe((s, prev) => {
    if (s.tokenStyle === prev.tokenStyle) return;
    try {
      savePrefs(storage, { tokenStyle: s.tokenStyle });
    } catch {
      // Préférence d'affichage seulement : on ne dérange pas le coach pour ça.
    }
  });
  const flushIfPending = () => {
    if (timer !== undefined) flush();
  };
  window.addEventListener('pagehide', flushIfPending);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushIfPending();
  });
}
