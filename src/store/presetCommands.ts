// Installation d'un playbook prêt à l'emploi (CLAUDE.md 8.12, règles 38 et 39).
import { buildPresetPlays, findPreset, presetPlaybookId } from '../content/presets';
import { addPlays, createPlaybook } from '../domain/playbook';
import { StorageQuotaError } from '../persistence/localStorage';
import { reportStorageError } from './libraryCommands';
import { library, playbookStore, useLibraryStore } from './libraryStore';
import { useUiStore } from './uiStore';

/**
 * Ajoute à la bibliothèque les systèmes manquants du preset, puis crée son playbook et l'ouvre.
 * Règle 38 : un système déjà présent (donc éventuellement modifié) n'est jamais réécrit.
 * Règle 39 : rien n'est fait si le playbook existe déjà.
 */
export function installPreset(slug: string): void {
  const ui = useUiStore.getState();
  const preset = findPreset(slug);
  if (!preset) return;
  const playbookId = presetPlaybookId(preset);
  if (playbookStore.get(playbookId)) {
    ui.notify('preset.installed', undefined, 'info');
    return;
  }
  const now = new Date().toISOString();
  try {
    const plays = buildPresetPlays(preset, now);
    const present = new Set(library.list().map((i) => i.id));
    for (const play of plays) if (!present.has(play.id)) library.save(play);
    const created = createPlaybook(playbookId, preset.title, now);
    if (!created.ok) throw new Error(created.error);
    const filled = addPlays(
      created.value,
      plays.map((p) => p.id),
      new Set(plays.map((p) => p.id)),
      now,
    );
    if (!filled.ok) throw new Error(filled.error);
    playbookStore.save(filled.value);
  } catch (e) {
    if (e instanceof StorageQuotaError) reportStorageError(e);
    else ui.notify('preset.error');
    useLibraryStore.getState().refresh();
    return;
  }
  const lib = useLibraryStore.getState();
  lib.refresh();
  lib.editPlaybook(playbookId);
  ui.notify('preset.done', { title: preset.title, count: preset.specs.length }, 'info');
}
