// Enchaînements du tutoriel : lancement (premier lancement ou bouton « ? »), étapes, fermeture.
import { TOUR_STEPS } from '../content/tutorial';
import { buildTutorialExample } from '../content/tutorialExample';
import { usePlaybackStore } from '../playback/playbackStore';
import { isFirstLaunch, markTutorialDone } from '../persistence/tutorial';
import { sharePayload } from '../persistence/share';
import { useLibraryStore, storage } from './libraryStore';
import { usePlayStore } from './playStore';
import { useTutorialStore } from './tutorialStore';
import { useUiStore } from './uiStore';

function showStep(index: number): void {
  // Une lecture lancée pendant l'étape « Lecture » ne continue pas sous les étapes suivantes.
  usePlaybackStore.getState().stop();
  const step = TOUR_STEPS[index];
  if (step?.panel) useUiStore.getState().setPanel(step.panel, true);
  useTutorialStore.setState({ index });
}

/** Ouvre le tutoriel à la première étape (la lecture et la bibliothèque sont d'abord fermées). */
export function startTutorial(): void {
  if (useTutorialStore.getState().active) return;
  usePlaybackStore.getState().stop();
  useLibraryStore.getState().setPanelOpen(false);
  const ui = useUiStore.getState();
  ui.select(null);
  ui.setPassFrom(null);
  // L'ardoise du coach est mise de côté : « Exemple Tuto » la remplace le temps du tutoriel.
  const lib = useLibraryStore.getState();
  const { history } = usePlayStore.getState();
  useTutorialStore.setState({
    active: true,
    panelsBefore: { ...ui.panels },
    boardBefore: { history, openId: lib.openId, baseline: lib.baseline },
  });
  usePlayStore.getState().load(buildTutorialExample(new Date().toISOString()));
  useLibraryStore.setState({ openId: null, baseline: null });
  ui.setStepView('all');
  showStep(0);
}

export function nextTutorialStep(): void {
  const { index } = useTutorialStore.getState();
  if (index >= TOUR_STEPS.length - 1) closeTutorial();
  else showStep(index + 1);
}

export function prevTutorialStep(): void {
  const { index } = useTutorialStore.getState();
  if (index > 0) showStep(index - 1);
}

/** Fin ou « Passer » : l'ardoise du coach revient, le tutoriel est retenu comme vu, les panneaux retrouvent leur état. */
export function closeTutorial(): void {
  const { active, panelsBefore, boardBefore } = useTutorialStore.getState();
  if (!active) return;
  usePlaybackStore.getState().stop();
  if (boardBefore) {
    usePlayStore.setState({ history: boardBefore.history, play: boardBefore.history.present });
    useLibraryStore.setState({ openId: boardBefore.openId, baseline: boardBefore.baseline });
    const ui = useUiStore.getState();
    ui.setStepView('all');
    ui.select(null);
  }
  if (panelsBefore) {
    const ui = useUiStore.getState();
    ui.setPanel('players', panelsBefore.players);
    ui.setPanel('steps', panelsBefore.steps);
  }
  useTutorialStore.setState({ active: false, index: 0, panelsBefore: null, boardBefore: null });
  try {
    markTutorialDone(storage);
  } catch {
    // Stockage plein ou indisponible : le tutoriel pourra revenir au prochain lancement, sans gravité.
  }
}

/**
 * Au démarrage : ouvre le tutoriel sur un appareil encore vierge. Pas quand l'application s'ouvre
 * par un lien de partage (le coach vient voir un système, pas visiter l'application).
 */
export function initTutorial(hash = window.location.hash): void {
  if (!isFirstLaunch(storage) || sharePayload(hash) !== null) return;
  startTutorial();
}
