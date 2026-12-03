// État d'interface : outil, sélection, poste "armé" depuis la palette, messages.
import { create } from 'zustand';
import type { StepMode } from '../domain/steps';
import type { StepView } from '../domain/stepView';
import type { Position, TeamId } from '../domain/types';
import type { MessageKey } from '../i18n';
import type { TokenStyle } from '../rendering/tokenText';

export interface PaletteItem {
  teamId: TeamId;
  position: Position;
}

/** Pas d'outil Dribble : un déplacement du porteur devient un dribble (règle 7, décision 19). */
export type Tool = 'select' | 'move' | 'pass' | 'shot' | 'screen';
export type PathTool = 'move' | 'screen';

export const isPathTool = (tool: Tool): tool is PathTool => tool === 'move' || tool === 'screen';

/** Affichage des joueurs : postes, numéros ou croix (rendering/tokenText.ts). */
export type { TokenStyle };

/** Panneaux latéraux, ouvrables par onglet sur tablette (toujours visibles sur ordinateur). */
export type SidePanel = 'players' | 'steps';

export interface Message {
  key: MessageKey;
  params?: Record<string, string | number>;
  kind: 'error' | 'info';
}

interface UiState {
  tool: Tool;
  stepMode: StepMode;
  tokenStyle: TokenStyle;
  /** Courbes montrées pendant la mise en place (domain/stepView.ts). */
  stepView: StepView;
  selectedPlayerId: string | null;
  /** Actions sélectionnées, toutes de la même étape (domain/selection.ts). */
  selectedActionIds: string[];
  /** Au doigt : chaque action touchée s'ajoute à la sélection ou s'en retire. */
  multiSelect: boolean;
  /** Poste touché dans la palette, en attente d'un tap sur le terrain. */
  armed: PaletteItem | null;
  /** Émetteur d'une passe en attente du tap sur le receveur. */
  passFrom: string | null;
  message: Message | null;
  setTool: (tool: Tool) => void;
  setStepView: (view: StepView) => void;
  panels: Record<SidePanel, boolean>;
  setPanel: (panel: SidePanel, open: boolean) => void;
  setStepMode: (mode: StepMode) => void;
  setTokenStyle: (style: TokenStyle) => void;
  select: (playerId: string | null) => void;
  selectAction: (actionId: string | null) => void;
  selectActions: (actionIds: string[]) => void;
  setMultiSelect: (on: boolean) => void;
  arm: (item: PaletteItem | null) => void;
  setPassFrom: (playerId: string | null) => void;
  notify: (key: MessageKey, params?: Message['params'], kind?: Message['kind']) => void;
  dismiss: () => void;
}

let messageTimer: ReturnType<typeof setTimeout> | undefined;

export const useUiStore = create<UiState>((set) => ({
  tool: 'select',
  stepMode: 'next',
  tokenStyle: 'labels',
  stepView: 'all',
  panels: { players: true, steps: false },
  setPanel: (panel, open) => set((s) => ({ panels: { ...s.panels, [panel]: open } })),
  selectedPlayerId: null,
  selectedActionIds: [],
  multiSelect: false,
  armed: null,
  passFrom: null,
  message: null,
  // Dessiner sans voir les courbes serait trompeur : un outil de dessin les réaffiche.
  setTool: (tool) =>
    set((s) => ({
      tool,
      armed: null,
      passFrom: null,
      stepView: tool !== 'select' && s.stepView === 'none' ? 'all' : s.stepView,
    })),
  setStepView: (stepView) =>
    set((s) => ({
      stepView,
      selectedActionIds: [],
      multiSelect: false,
      passFrom: null,
      tool: stepView === 'none' ? 'select' : s.tool,
    })),
  setStepMode: (stepMode) => set({ stepMode }),
  setTokenStyle: (tokenStyle) => set({ tokenStyle }),
  select: (id) =>
    set({ selectedPlayerId: id, selectedActionIds: [], multiSelect: false, armed: null }),
  selectAction: (id) =>
    set({
      selectedActionIds: id ? [id] : [],
      multiSelect: false,
      selectedPlayerId: null,
      armed: null,
    }),
  selectActions: (ids) =>
    set((s) => ({
      selectedActionIds: ids,
      multiSelect: ids.length > 0 && s.multiSelect,
      selectedPlayerId: null,
      armed: null,
    })),
  setMultiSelect: (multiSelect) => set({ multiSelect }),
  arm: (item) =>
    set({
      armed: item,
      selectedPlayerId: null,
      selectedActionIds: [],
      multiSelect: false,
      passFrom: null,
    }),
  setPassFrom: (passFrom) => set({ passFrom }),
  notify: (key, params, kind = 'error') => {
    clearTimeout(messageTimer);
    set({ message: { key, params, kind } });
    messageTimer = setTimeout(() => set({ message: null }), 3500);
  },
  dismiss: () => set({ message: null }),
}));
