// Étapes du tutoriel de premier lancement. Chaque étape éclaire des éléments de l'écran (attribut
// data-tour), peut en laisser certains utilisables, et peut demander un geste avant de continuer.
import type { MessageKey } from '../i18n';
import type { SidePanel } from '../store/uiStore';
import type { TourTaskId } from './tutorialTasks';

export interface TourStep {
  id: string;
  title: MessageKey;
  text: MessageKey;
  /** data-tour des éléments éclairés. Le premier sert d'ancre à la bulle (sauf `dock`). */
  lit?: string[];
  /** data-tour des zones qui répondent pendant l'étape : le reste de la page est figé. */
  interactive?: string[];
  /** Panneau latéral à ouvrir pour que l'élément soit visible (tablette). */
  panel?: SidePanel;
  /** Bulle posée dans un grand élément (le terrain) plutôt qu'à côté. */
  dock?: { in: string; corner: 'top-left' | 'bottom-left'; above?: string };
  /** Geste à faire avant de continuer : « Suivant » reste grisé tant qu'il n'est pas fait. */
  task?: TourTaskId;
  /**
   * Ardoise affichée : `practice` (vide au départ, le coach s'y exerce) puis `example`
   * (« Exemple Tuto », pour les étapes et la lecture). Chaque étape la déclare, pour que revenir
   * en arrière remette la bonne.
   */
  board: 'practice' | 'example';
  /** Repère dessiné sur le terrain : où poser le joueur, quel tracé faire. */
  guide?: 'place' | 'draw';
}

export const TOUR_STEPS: readonly TourStep[] = [
  { id: 'welcome', board: 'practice', title: 'tour.welcome.title', text: 'tour.welcome.text' },
  {
    id: 'place',
    board: 'practice',
    title: 'tour.place.title',
    text: 'tour.place.text',
    lit: ['palette', 'court'],
    interactive: ['palette', 'court'],
    panel: 'players',
    dock: { in: 'court', corner: 'top-left' },
    task: 'place',
    guide: 'place',
  },
  {
    id: 'draw',
    board: 'practice',
    title: 'tour.draw.title',
    text: 'tour.draw.text',
    lit: ['tools', 'court'],
    interactive: ['tools', 'court'],
    dock: { in: 'court', corner: 'top-left' },
    task: 'draw',
    guide: 'draw',
  },
  {
    id: 'same-step',
    board: 'practice',
    title: 'tour.sameStep.title',
    text: 'tour.sameStep.text',
    lit: ['same-step'],
  },
  {
    id: 'steps',
    board: 'example',
    title: 'tour.steps.title',
    text: 'tour.steps.text',
    lit: ['steps-col'],
    interactive: ['steps-col'],
    panel: 'steps',
    task: 'see-step',
  },
  {
    id: 'playback',
    board: 'example',
    title: 'tour.playback.title',
    text: 'tour.playback.text',
    lit: ['board', 'steps-col'],
    interactive: ['playback'],
    panel: 'steps',
    dock: { in: 'board', corner: 'bottom-left', above: 'playback' },
    task: 'play',
  },
  { id: 'save', board: 'example', title: 'tour.save.title', text: 'tour.save.text', lit: ['save'] },
  {
    id: 'library',
    board: 'example',
    title: 'tour.library.title',
    text: 'tour.library.text',
    lit: ['library'],
  },
  { id: 'help', board: 'example', title: 'tour.help.title', text: 'tour.help.text', lit: ['help'] },
];
