import { beforeEach, describe, expect, it } from 'vitest';
import { TOUR_STEPS } from '../../src/content/tutorial';
import { buildTutorialExample, TUTORIAL_EXAMPLE_TITLE } from '../../src/content/tutorialExample';
import { PRESET_PLAYBOOKS } from '../../src/content/presets';
import { possessionIssues } from '../../src/domain/possession';
import { validatePlay } from '../../src/domain/rules';
import { buildTimeline } from '../../src/domain/timeline';
import { isFirstLaunch, isTutorialDone, markTutorialDone } from '../../src/persistence/tutorial';
import { INDEX_KEY, memoryStorage } from '../../src/persistence/localStorage';
import { storage, useLibraryStore } from '../../src/store/libraryStore';
import { usePlayStore } from '../../src/store/playStore';
import {
  closeTutorial,
  initTutorial,
  markTaskDone,
  nextTutorialStep,
  prevTutorialStep,
  startTutorial,
} from '../../src/store/tutorialCommands';
import { useTutorialStore } from '../../src/store/tutorialStore';
import { useUiStore } from '../../src/store/uiStore';
import { TUTORIAL_KEY } from '../../src/persistence/localStorage';
import { addPlayer } from '../../src/domain/play';
import { emptyPlay, player } from './fixtures';

describe('Premier lancement', () => {
  it('un appareil vierge (même avec l’index vide de la bibliothèque) est un premier lancement', () => {
    const s = memoryStorage();
    expect(isFirstLaunch(s)).toBe(true);
    s.setItem(INDEX_KEY, '[]');
    expect(isFirstLaunch(s)).toBe(true);
  });

  it('un appareil qui a déjà servi, ou où le tutoriel est vu, ne l’est plus', () => {
    const used = memoryStorage();
    used.setItem('basket-board:draft', '{}');
    expect(isFirstLaunch(used)).toBe(false);
    const seen = memoryStorage();
    expect(isTutorialDone(seen)).toBe(false);
    markTutorialDone(seen);
    expect(isTutorialDone(seen)).toBe(true);
    expect(isFirstLaunch(seen)).toBe(false);
  });
});

describe('« Exemple Tuto »', () => {
  const play = buildTutorialExample('2026-12-02T10:00:00.000Z');

  it('respecte les règles métier, sa possession est cohérente et il se lit en entier', () => {
    expect(play.title).toBe(TUTORIAL_EXAMPLE_TITLE);
    expect(validatePlay(play)).toEqual([]);
    expect(possessionIssues(play)).toEqual([]);
    const tl = buildTimeline(play);
    expect(tl.issue).toBeNull();
    expect(tl.stepBounds).toHaveLength(4);
  });

  it('montre un dribble, un écran, une passe, un tir, des notes d’étape et deux actions simultanées', () => {
    expect(new Set(play.actions.map((a) => a.type))).toEqual(
      new Set(['dribble', 'move', 'screen', 'pass', 'shot']),
    );
    expect(play.actions.filter((a) => a.step === 1)).toHaveLength(2);
    expect(play.stepNotes?.map((n) => n.step)).toEqual([1, 2, 3, 4]);
  });

  it('n’est pas un playbook prêt à l’emploi et ne ressemble à aucun système de la bibliothèque', () => {
    expect(play.id).toBe('tutorial-example');
    expect(PRESET_PLAYBOOKS.flatMap((p) => p.specs.map((s) => s.title))).not.toContain(play.title);
  });
});

describe('Tutoriel : étapes interactives et ardoise du coach', () => {
  const stepIndex = (id: string) => TOUR_STEPS.findIndex((s) => s.id === id);
  const goTo = (id: string) => {
    while (TOUR_STEPS[useTutorialStore.getState().index]!.id !== id) {
      const before = useTutorialStore.getState().index;
      nextTutorialStep();
      if (useTutorialStore.getState().index === before) throw new Error(`bloqué avant ${id}`);
    }
  };
  /** G posé à peu près au bon endroit (mètres du demi-terrain -> normalisé). */
  const placeG = (x = 7.5, y = 9.4) =>
    usePlayStore.getState().addPlayer('offense', 'G', { x: x / 15, y: y / 14 });
  const drawG = (to: { x: number; y: number }) => {
    const g = usePlayStore.getState().play.players.find((p) => p.position === 'G')!;
    return usePlayStore.getState().addAction({
      id: 'draw',
      type: 'move',
      playerId: g.id,
      step: 1,
      path: [g.start, { x: to.x / 15, y: to.y / 14 }],
    });
  };

  beforeEach(() => {
    closeTutorial();
    for (const k of storage.keys()) storage.removeItem(k);
    usePlayStore.getState().load(emptyPlay());
    useLibraryStore.setState({ openId: null, baseline: null });
  });

  it('démarre sur une ardoise d’entraînement vide, puis rétablit celle du coach, historique compris', () => {
    const r = addPlayer(usePlayStore.getState().play, player('g', 'offense', 'G'));
    if (!r.ok) throw new Error(r.error);
    usePlayStore.setState((s) => ({
      history: { past: [...s.history.past, s.history.present], present: r.value, future: [] },
      play: r.value,
    }));
    const before = usePlayStore.getState().history;

    startTutorial();
    expect(useTutorialStore.getState().active).toBe(true);
    expect(usePlayStore.getState().play.players).toEqual([]);
    expect(usePlayStore.getState().play.title).not.toBe(TUTORIAL_EXAMPLE_TITLE);

    closeTutorial();
    expect(usePlayStore.getState().history).toBe(before);
    expect(usePlayStore.getState().play).toBe(before.present);
    expect(useTutorialStore.getState().active).toBe(false);
  });

  it('« Placez » : on n’avance pas tant que le G n’est pas à peu près au bon endroit', () => {
    startTutorial();
    nextTutorialStep(); // bienvenue -> placer
    expect(TOUR_STEPS[useTutorialStore.getState().index]!.id).toBe('place');
    nextTutorialStep();
    expect(TOUR_STEPS[useTutorialStore.getState().index]!.id).toBe('place');
    placeG(2, 2); // beaucoup trop loin
    nextTutorialStep();
    expect(TOUR_STEPS[useTutorialStore.getState().index]!.id).toBe('place');
    usePlayStore.getState().movePlayer(usePlayStore.getState().play.players[0]!.id, {
      x: 8.6 / 15,
      y: 10.5 / 14,
    });
    nextTutorialStep();
    expect(TOUR_STEPS[useTutorialStore.getState().index]!.id).toBe('draw');
  });

  it('« Dessinez » : on n’avance pas tant que le déplacement n’arrive pas vers la cible', () => {
    startTutorial();
    nextTutorialStep();
    placeG();
    nextTutorialStep();
    expect(TOUR_STEPS[useTutorialStore.getState().index]!.id).toBe('draw');
    nextTutorialStep();
    expect(TOUR_STEPS[useTutorialStore.getState().index]!.id).toBe('draw');
    drawG({ x: 7.2, y: 12 }); // dans la mauvaise direction
    nextTutorialStep();
    expect(TOUR_STEPS[useTutorialStore.getState().index]!.id).toBe('draw');
    usePlayStore.getState().removeAction('draw');
    drawG({ x: 10, y: 8 }); // approximatif, mais vers la cible
    nextTutorialStep();
    expect(TOUR_STEPS[useTutorialStore.getState().index]!.id).toBe('same-step');
  });

  it('passe à « Exemple Tuto » pour les étapes, et retrouve l’ardoise d’entraînement en revenant', () => {
    startTutorial();
    nextTutorialStep();
    placeG();
    nextTutorialStep();
    drawG({ x: 10.5, y: 7.5 });
    goTo('steps');
    expect(useTutorialStore.getState().board).toBe('example');
    expect(usePlayStore.getState().play.title).toBe(TUTORIAL_EXAMPLE_TITLE);
    prevTutorialStep(); // same-step : l'entraînement revient
    expect(useTutorialStore.getState().board).toBe('practice');
    expect(usePlayStore.getState().play.players).toHaveLength(1);
    expect(usePlayStore.getState().play.actions).toHaveLength(1);
  });

  it('« Étapes » et « Lecture » demandent leur geste : voir une étape, lancer la lecture', () => {
    startTutorial();
    nextTutorialStep();
    placeG();
    nextTutorialStep();
    drawG({ x: 10.5, y: 7.5 });
    goTo('steps');
    nextTutorialStep();
    expect(TOUR_STEPS[useTutorialStore.getState().index]!.id).toBe('steps');
    useUiStore.getState().setStepView(2);
    markTaskDone('see-step');
    nextTutorialStep();
    expect(TOUR_STEPS[useTutorialStore.getState().index]!.id).toBe('playback');
    // Changer d'étape remet « Toutes les courbes ».
    expect(useUiStore.getState().stepView).toBe('all');
    nextTutorialStep();
    expect(TOUR_STEPS[useTutorialStore.getState().index]!.id).toBe('playback');
    markTaskDone('play');
    nextTutorialStep();
    expect(TOUR_STEPS[useTutorialStore.getState().index]!.id).toBe('save');
  });

  it('se ferme à la dernière étape en retenant qu’il est vu', () => {
    startTutorial();
    nextTutorialStep();
    placeG();
    nextTutorialStep();
    drawG({ x: 10.5, y: 7.5 });
    goTo('steps');
    markTaskDone('see-step');
    markTaskDone('play');
    for (let i = stepIndex('steps'); i < TOUR_STEPS.length; i++) nextTutorialStep();
    expect(useTutorialStore.getState().active).toBe(false);
    expect(storage.getItem(TUTORIAL_KEY)).toBe('done');
  });

  it('ouvre le panneau de l’étape, puis rétablit les panneaux à la fermeture', () => {
    useUiStore.getState().setPanel('steps', false);
    startTutorial();
    nextTutorialStep();
    placeG();
    nextTutorialStep();
    drawG({ x: 10.5, y: 7.5 });
    goTo('steps');
    expect(useUiStore.getState().panels.steps).toBe(true);
    closeTutorial();
    expect(useUiStore.getState().panels.steps).toBe(false);
  });

  it('s’ouvre au premier lancement seulement, et pas sur un lien de partage', () => {
    initTutorial('#play=j.e30');
    expect(useTutorialStore.getState().active).toBe(false);
    initTutorial('');
    expect(useTutorialStore.getState().active).toBe(true);
    closeTutorial();
    initTutorial('');
    expect(useTutorialStore.getState().active).toBe(false);
  });
});
