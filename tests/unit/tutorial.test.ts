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

describe('Tutoriel : étapes et ardoise du coach', () => {
  beforeEach(() => {
    closeTutorial();
    for (const k of storage.keys()) storage.removeItem(k);
    usePlayStore.getState().load(emptyPlay());
    useLibraryStore.setState({ openId: null, baseline: null });
  });

  it('affiche « Exemple Tuto » puis rétablit l’ardoise du coach, historique compris', () => {
    const r = addPlayer(usePlayStore.getState().play, player('g', 'offense', 'G'));
    if (!r.ok) throw new Error(r.error);
    usePlayStore.setState((s) => ({
      history: { past: [...s.history.past, s.history.present], present: r.value, future: [] },
      play: r.value,
    }));
    const before = usePlayStore.getState().history;

    startTutorial();
    expect(usePlayStore.getState().play.title).toBe(TUTORIAL_EXAMPLE_TITLE);
    expect(useTutorialStore.getState().active).toBe(true);

    closeTutorial();
    expect(usePlayStore.getState().history).toBe(before);
    expect(usePlayStore.getState().play).toBe(before.present);
    expect(useTutorialStore.getState().active).toBe(false);
  });

  it('avance, recule, et se ferme à la dernière étape en retenant qu’il est vu', () => {
    startTutorial();
    expect(useTutorialStore.getState().index).toBe(0);
    prevTutorialStep();
    expect(useTutorialStore.getState().index).toBe(0);
    nextTutorialStep();
    expect(useTutorialStore.getState().index).toBe(1);
    for (let i = 1; i < TOUR_STEPS.length; i++) nextTutorialStep();
    expect(useTutorialStore.getState().active).toBe(false);
    expect(storage.getItem(TUTORIAL_KEY)).toBe('done');
  });

  it('ouvre le panneau de l’étape, puis rétablit les panneaux à la fermeture', () => {
    useUiStore.getState().setPanel('steps', false);
    startTutorial();
    const stepsIndex = TOUR_STEPS.findIndex((s) => s.panel === 'steps');
    for (let i = 0; i < stepsIndex; i++) nextTutorialStep();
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
