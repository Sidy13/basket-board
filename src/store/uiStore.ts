// État d'interface : outil, sélection, poste "armé" depuis la palette, messages.
import { create } from 'zustand';
import type { StepMode } from '../domain/steps';
import type { Position, TeamId } from '../domain/types';
import type { MessageKey } from '../i18n';

export interface PaletteItem {
  teamId: TeamId;
  position: Position;
}

/** Pas d'outil Dribble : un déplacement du porteur devient un dribble (règle 7, décision 19). */
export type Tool = 'select' | 'move' | 'pass' | 'screen';
export type PathTool = 'move' | 'screen';

export const isPathTool = (tool: Tool): tool is PathTool => tool === 'move' || tool === 'screen';

/**
 * Affichage des joueurs sur le terrain : initiales du poste (par défaut), ou simples croix
 * colorées (bleu attaque, rouge défense). Réglage d'affichage, absent du modèle de données.
 */
export type TokenStyle = 'labels' | 'crosses';

export interface Message {
  key: MessageKey;
  params?: Record<string, string | number>;
  kind: 'error' | 'info';
}

interface UiState {
  tool: Tool;
  stepMode: StepMode;
  tokenStyle: TokenStyle;
  selectedPlayerId: string | null;
  selectedActionId: string | null;
  /** Poste touché dans la palette, en attente d'un tap sur le terrain. */
  armed: PaletteItem | null;
  /** Émetteur d'une passe en attente du tap sur le receveur. */
  passFrom: string | null;
  message: Message | null;
  setTool: (tool: Tool) => void;
  setStepMode: (mode: StepMode) => void;
  setTokenStyle: (style: TokenStyle) => void;
  select: (playerId: string | null) => void;
  selectAction: (actionId: string | null) => void;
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
  selectedPlayerId: null,
  selectedActionId: null,
  armed: null,
  passFrom: null,
  message: null,
  setTool: (tool) => set({ tool, armed: null, passFrom: null }),
  setStepMode: (stepMode) => set({ stepMode }),
  setTokenStyle: (tokenStyle) => set({ tokenStyle }),
  select: (id) => set({ selectedPlayerId: id, selectedActionId: null, armed: null }),
  selectAction: (id) => set({ selectedActionId: id, selectedPlayerId: null, armed: null }),
  arm: (item) =>
    set({ armed: item, selectedPlayerId: null, selectedActionId: null, passFrom: null }),
  setPassFrom: (passFrom) => set({ passFrom }),
  notify: (key, params, kind = 'error') => {
    clearTimeout(messageTimer);
    set({ message: { key, params, kind } });
    messageTimer = setTimeout(() => set({ message: null }), 3500);
  },
  dismiss: () => set({ message: null }),
}));
