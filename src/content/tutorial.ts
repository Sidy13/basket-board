// Étapes du tutoriel de premier lancement. Chaque étape désigne un élément de l'écran par son
// attribut data-tour (absent : message centré), et peut demander d'ouvrir un panneau (tablette).
import type { MessageKey } from '../i18n';
import type { SidePanel } from '../store/uiStore';

export interface TourStep {
  id: string;
  /** Valeur de l'attribut data-tour de l'élément mis en valeur. */
  target?: string;
  /** Panneau latéral à ouvrir pour que l'élément soit visible (tablette). */
  panel?: SidePanel;
  /** data-tour d'un second élément éclairé avec le premier (le cadre les englobe tous deux). */
  also?: string;
  /** data-tour d'une zone qui reste utilisable pendant l'étape (le reste de la page est figé). */
  interactive?: string;
  /** Bulle posée dans l'élément (coin bas gauche) plutôt qu'à côté : élément trop grand. */
  dock?: boolean;
  title: MessageKey;
  text: MessageKey;
}

export const TOUR_STEPS: readonly TourStep[] = [
  { id: 'welcome', title: 'tour.welcome.title', text: 'tour.welcome.text' },
  {
    id: 'palette',
    target: 'palette',
    panel: 'players',
    title: 'tour.palette.title',
    text: 'tour.palette.text',
  },
  { id: 'tools', target: 'tools', title: 'tour.tools.title', text: 'tour.tools.text' },
  {
    id: 'same-step',
    target: 'same-step',
    title: 'tour.sameStep.title',
    text: 'tour.sameStep.text',
  },
  {
    id: 'steps',
    target: 'steps',
    panel: 'steps',
    title: 'tour.steps.title',
    text: 'tour.steps.text',
  },
  {
    id: 'playback',
    target: 'board',
    also: 'steps-col',
    panel: 'steps',
    interactive: 'playback',
    dock: true,
    title: 'tour.playback.title',
    text: 'tour.playback.text',
  },
  { id: 'save', target: 'save', title: 'tour.save.title', text: 'tour.save.text' },
  { id: 'library', target: 'library', title: 'tour.library.title', text: 'tour.library.text' },
  { id: 'help', target: 'help', title: 'tour.help.title', text: 'tour.help.text' },
];
