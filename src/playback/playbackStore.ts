// État de lecture (CLAUDE.md 8.8 et 8.9) : idle (édition) / playing / paused / ended.
// La boucle d'animation ne passe pas par React : seuls les changements d'état, d'étape ou de
// phase, et un temps rafraîchi à fréquence réduite (curseur) sont publiés.
import { create } from 'zustand';
import {
  buildTimeline,
  cursorAt,
  DEFAULT_PLAYBACK_OPTIONS,
  type Cursor,
  type Timeline,
} from '../domain/timeline';
import type { Play } from '../domain/types';
import { usePlayStore } from '../store/playStore';
import { useUiStore } from '../store/uiStore';
import { t as translate } from '../i18n';
import { createEngine, renderFrame } from './engine';

export type PlaybackStatus = 'idle' | 'playing' | 'paused' | 'ended';
export const SPEEDS = [0.5, 1, 2] as const;
export type Speed = (typeof SPEEDS)[number];

/** Intervalle (s de lecture) entre deux publications du temps pour le curseur. */
const PUBLISH_EVERY = 0.08;
/** Au-delà de ce temps dans une étape, "étape précédente" revient au début de l'étape en cours. */
const PREV_STEP_GRACE = 0.3;

interface PlaybackState {
  status: PlaybackStatus;
  /** Temps courant (rafraîchi à fréquence réduite pendant la lecture). */
  t: number;
  duration: number;
  speed: Speed;
  cursor: Cursor | null;
  /** Courbes affichées pendant la lecture (décision 13). */
  showPaths: boolean;
  /** prefers-reduced-motion : lecture manuelle, étape par étape. */
  manual: boolean;
  timeline: Timeline | null;
  /** Ardoise lue (la lecture ne la modifie jamais, règle 15). */
  play: Play | null;
  start: () => void;
  toggle: () => void;
  pause: () => void;
  stop: () => void;
  seek: (t: number) => void;
  prevStep: () => void;
  nextStep: () => void;
  setSpeed: (speed: Speed) => void;
  setShowPaths: (show: boolean) => void;
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const sameCursor = (a: Cursor | null, b: Cursor | null) =>
  a?.index === b?.index && a?.phase === b?.phase;

export const usePlaybackStore = create<PlaybackState>((set, get) => {
  let published = 0;

  /** Place les jetons à l'instant t et publie ce qui intéresse l'interface. */
  const show = (time: number, force = false) => {
    renderFrame(time);
    const { timeline, cursor } = get();
    if (!timeline) return;
    const next = cursorAt(timeline, time);
    const patch: Partial<PlaybackState> = {};
    if (!sameCursor(cursor, next)) patch.cursor = next;
    if (force || Math.abs(time - published) >= PUBLISH_EVERY) {
      patch.t = time;
      published = time;
    }
    if (Object.keys(patch).length > 0) set(patch);
  };

  /** Règle 24 : la timeline s'arrête avant une incohérence, la lecture s'interrompt avec un message. */
  const interrupt = (timeline: Timeline) => {
    const issue = timeline.issue;
    if (!issue) return;
    useUiStore.getState().notify('playback.interrupted', {
      step: issue.step,
      reason: translate(`error.${issue.error}`),
    });
  };

  const reachEnd = () => {
    const { timeline, duration } = get();
    show(duration, true);
    if (timeline?.issue) {
      interrupt(timeline);
      get().stop();
      return;
    }
    set({ status: 'ended' });
  };

  const engine = createEngine({ onFrame: (time) => show(time), onEnded: reachEnd });

  const seekTo = (time: number) => {
    const { duration, status, speed } = get();
    const target = Math.min(duration, Math.max(0, time));
    if (status === 'playing' && target < duration) {
      engine.start(target, duration, speed);
      show(target, true);
      return;
    }
    engine.stop();
    show(target, true);
    if (target >= duration) reachEnd();
    else if (status === 'ended') set({ status: 'paused' });
  };

  /** Lecture manuelle (mouvement réduit) : saute à la fin de l'étape en cours ou de la suivante. */
  const advance = () => {
    const { timeline, t } = get();
    if (!timeline) return;
    const target = timeline.stepBounds.find((b) => b.tEnd > t + 1e-6);
    seekTo(target ? target.tEnd : timeline.duration);
  };

  return {
    status: 'idle',
    t: 0,
    duration: 0,
    speed: 1,
    cursor: null,
    showPaths: true,
    manual: false,
    timeline: null,
    play: null,

    start: () => {
      if (get().status !== 'idle') return;
      const play = usePlayStore.getState().play;
      const timeline = buildTimeline(play, DEFAULT_PLAYBACK_OPTIONS);
      if (timeline.stepBounds.length === 0) {
        if (timeline.issue) interrupt(timeline);
        else useUiStore.getState().notify('playback.empty', undefined, 'info');
        return;
      }
      const ui = useUiStore.getState();
      ui.select(null);
      ui.setPassFrom(null);
      const manual = prefersReducedMotion();
      published = 0;
      set({
        status: manual ? 'paused' : 'playing',
        manual,
        timeline,
        play,
        t: 0,
        duration: timeline.duration,
        cursor: cursorAt(timeline, 0),
      });
      if (!manual) engine.start(0, timeline.duration, get().speed);
    },

    toggle: () => {
      const { status, manual, t, duration, speed } = get();
      if (status === 'idle') get().start();
      else if (status === 'playing') get().pause();
      else if (status === 'ended') {
        if (manual) {
          seekTo(0);
          set({ status: 'paused' });
          return;
        }
        set({ status: 'playing' });
        show(0, true);
        engine.start(0, duration, speed);
      } else if (manual) advance();
      else {
        set({ status: 'playing' });
        engine.start(t, duration, speed);
      }
    },

    pause: () => {
      if (get().status !== 'playing') return;
      const time = engine.stop();
      set({ status: 'paused' });
      show(time, true);
    },

    stop: () => {
      engine.stop();
      set({ status: 'idle', timeline: null, play: null, t: 0, duration: 0, cursor: null });
    },

    seek: seekTo,

    prevStep: () => {
      const { timeline, t, cursor } = get();
      if (!timeline || !cursor) return;
      const current = timeline.stepBounds[cursor.index];
      const index =
        current && t - current.tStart > PREV_STEP_GRACE
          ? cursor.index
          : Math.max(0, cursor.index - 1);
      seekTo(timeline.stepBounds[index]?.tStart ?? 0);
    },

    nextStep: () => {
      const { timeline, cursor, duration } = get();
      if (!timeline || !cursor) return;
      const next = timeline.stepBounds[cursor.index + 1];
      seekTo(next ? next.tStart : duration);
    },

    setSpeed: (speed) => {
      engine.setSpeed(speed);
      set({ speed });
    },

    setShowPaths: (showPaths) => set({ showPaths }),
  };
});

/** Vrai dès que la lecture est lancée : l'édition est désactivée (règle 23). */
export const isPlaybackActive = (s: { status: PlaybackStatus }) => s.status !== 'idle';
