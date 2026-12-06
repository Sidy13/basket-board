// Enchaînements du tutoriel : lancement (premier lancement ou bouton « ? »), étapes, fermeture.
import { TOUR_STEPS } from '../content/tutorial';
import { buildTutorialExample } from '../content/tutorialExample';
import { drawStatus, placeStatus } from '../content/tutorialTasks';
import { createEmptyPlay } from '../domain/play';
import { usePlaybackStore } from '../playback/playbackStore';
import { isFirstLaunch, markTutorialDone } from '../persistence/tutorial';
import { sharePayload } from '../persistence/share';
import { useLibraryStore, storage } from './libraryStore';
import { usePlayStore } from './playStore';
import { useTutorialStore } from './tutorialStore';
import { useUiStore } from './uiStore';

const nowIso = () => new Date().toISOString();
const emptyPractice = () => createEmptyPlay('tutorial-practice', nowIso(), 'half');

/** Affiche l'ardoise d'entraînement ou « Exemple Tuto », en gardant ce que le coach a fait. */
function showBoard(kind: 'practice' | 'example'): void {
  const state = useTutorialStore.getState();
  if (state.board === kind) return;
  if (state.board === 'practice') {
    useTutorialStore.setState({ practice: usePlayStore.getState().play });
  }
  const next =
    kind === 'example' ? buildTutorialExample(nowIso()) : (state.practice ?? emptyPractice());
  usePlayStore.getState().load(next);
  useLibraryStore.setState({ openId: null, baseline: null });
  useTutorialStore.setState({ board: kind });
}

function showStep(index: number): void {
  // Une lecture lancée pendant une étape ne continue pas sous les suivantes.
  usePlaybackStore.getState().stop();
  const step = TOUR_STEPS[index];
  const ui = useUiStore.getState();
  if (step) showBoard(step.board);
  if (step?.panel) ui.setPanel(step.panel, true);
  // Chaque étape repart d'un plateau propre ; seule « Dessinez » laisse le coach choisir son outil.
  ui.setStepView('all');
  ui.select(null);
  if (step?.id !== 'draw') ui.setTool('select');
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
  // L'ardoise du coach est mise de côté : le tutoriel la remplace par une ardoise d'entraînement.
  const lib = useLibraryStore.getState();
  const { history } = usePlayStore.getState();
  useTutorialStore.setState({
    active: true,
    panelsBefore: { ...ui.panels },
    boardBefore: { history, openId: lib.openId, baseline: lib.baseline },
    board: null,
    practice: emptyPractice(),
    done: {},
  });
  showStep(0);
}

/**
 * L'étape en cours demande-t-elle un geste qui n'est pas encore fait ? Placer et dessiner se
 * jugent sur l'ardoise d'entraînement telle qu'elle est ; les autres gestes (voir une étape,
 * lancer la lecture) sont des événements, retenus une fois faits (`markTaskDone`).
 */
export function isStepBlocked(index = useTutorialStore.getState().index): boolean {
  const task = TOUR_STEPS[index]?.task;
  if (!task) return false;
  const { play } = usePlayStore.getState();
  if (task === 'place') return placeStatus(play) !== 'done';
  if (task === 'draw') return drawStatus(play) !== 'done';
  return !useTutorialStore.getState().done[task];
}

/** Note qu'un geste est réussi (il le reste : revenir en arrière ne le redemande pas). */
export function markTaskDone(task: string): void {
  if (useTutorialStore.getState().done[task]) return;
  useTutorialStore.setState((s) => ({ done: { ...s.done, [task]: true } }));
}

/** Étape suivante, ou fin. Refusée tant que le geste demandé n'est pas fait. */
export function nextTutorialStep(): void {
  const { index } = useTutorialStore.getState();
  if (isStepBlocked(index)) return;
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
  const ui = useUiStore.getState();
  if (boardBefore) {
    usePlayStore.setState({ history: boardBefore.history, play: boardBefore.history.present });
    useLibraryStore.setState({ openId: boardBefore.openId, baseline: boardBefore.baseline });
  }
  ui.setStepView('all');
  ui.select(null);
  ui.setTool('select');
  if (panelsBefore) {
    ui.setPanel('players', panelsBefore.players);
    ui.setPanel('steps', panelsBefore.steps);
  }
  useTutorialStore.setState({
    active: false,
    index: 0,
    panelsBefore: null,
    boardBefore: null,
    board: null,
    practice: null,
    done: {},
  });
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
