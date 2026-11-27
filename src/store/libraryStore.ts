// Bibliothèque côté interface : liste, recherche, système ouvert, état "modifié" (règle 29).
import { create } from 'zustand';
import { contentKey } from '../domain/serialization';
import type { Play } from '../domain/types';
import type { Playbook } from '../domain/playbook';
import { createLibrary, type Library, type LibraryItem } from '../persistence/library';
import { createPlaybookStore, type PlaybookStore } from '../persistence/playbooks';
import { browserStorage, memoryStorage, type KeyValueStorage } from '../persistence/localStorage';

function defaultStorage(): KeyValueStorage {
  try {
    return browserStorage();
  } catch {
    // Stockage indisponible (navigation privée stricte...) : l'appli reste utilisable sans persistance.
    return memoryStorage();
  }
}

export const storage: KeyValueStorage = defaultStorage();
export const library: Library = createLibrary(storage);
export const playbookStore: PlaybookStore = createPlaybookStore(storage);

export type LibraryTab = 'systems' | 'playbooks';

interface LibraryState {
  items: LibraryItem[];
  playbooks: Playbook[];
  tab: LibraryTab;
  /** Playbook affiché en détail dans l'onglet Playbooks (null : liste des playbooks). */
  editingPlaybookId: string | null;
  query: string;
  panelOpen: boolean;
  /** Système de la bibliothèque actuellement ouvert dans l'ardoise. */
  openId: string | null;
  /** contentKey de la version enregistrée (null : ardoise jamais enregistrée). */
  baseline: string | null;
  refresh: () => void;
  setQuery: (query: string) => void;
  setTab: (tab: LibraryTab) => void;
  editPlaybook: (id: string | null) => void;
  setPanelOpen: (open: boolean) => void;
  /** L'ardoise courante correspond désormais à ce système, tel qu'enregistré. */
  markOpen: (id: string | null, play: Play | null) => void;
}

export const useLibraryStore = create<LibraryState>((set) => ({
  items: [],
  playbooks: [],
  tab: 'systems',
  editingPlaybookId: null,
  query: '',
  panelOpen: false,
  openId: null,
  baseline: null,
  refresh: () => set({ items: library.list(), playbooks: playbookStore.list() }),
  setQuery: (query) => set({ query }),
  setTab: (tab) => set({ tab }),
  editPlaybook: (editingPlaybookId) =>
    set({ editingPlaybookId, ...(editingPlaybookId ? { tab: 'playbooks' as const } : {}) }),
  setPanelOpen: (panelOpen) => set({ panelOpen }),
  markOpen: (openId, play) => set({ openId, baseline: play ? contentKey(play) : null }),
}));

/** Règle 29 : l'ardoise a-t-elle des modifications non enregistrées ? */
export function isDirty(play: Play, baseline: string | null): boolean {
  if (baseline === null) return play.players.length > 0 || play.actions.length > 0;
  return contentKey(play) !== baseline;
}
