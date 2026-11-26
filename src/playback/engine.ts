// Boucle d'animation (CLAUDE.md 9, "Lecture animée") : horloge maison sur le timestamp de
// requestAnimationFrame, dt plafonné, vitesse réglable. Le rendu d'une frame passe par un
// "renderer" enregistré par le plateau, qui modifie directement le SVG (aucun re-rendu React).

/** Plafond de dt (s) : évite un saut quand l'onglet revient au premier plan. */
export const MAX_DT = 0.05;

export interface FrameScheduler {
  request: (cb: (timestamp: number) => void) => number;
  cancel: (id: number) => void;
}

const animationFrames: FrameScheduler = {
  request: (cb) => requestAnimationFrame(cb),
  cancel: (id) => cancelAnimationFrame(id),
};

export interface EngineCallbacks {
  onFrame: (t: number) => void;
  onEnded: () => void;
}

export interface Engine {
  /** Démarre (ou redémarre) la lecture à `from`, jusqu'à `duration`. */
  start: (from: number, duration: number, speed: number) => void;
  /** Arrête la boucle et renvoie le temps courant. */
  stop: () => number;
  setSpeed: (speed: number) => void;
  isRunning: () => boolean;
}

export function createEngine(callbacks: EngineCallbacks, scheduler = animationFrames): Engine {
  let id: number | null = null;
  let last: number | null = null;
  let t = 0;
  let duration = 0;
  let speed = 1;

  const loop = (timestamp: number) => {
    const dt = last === null ? 0 : Math.min(MAX_DT, Math.max(0, (timestamp - last) / 1000));
    last = timestamp;
    t = Math.min(duration, t + dt * speed);
    callbacks.onFrame(t);
    if (t >= duration) {
      id = null;
      last = null;
      callbacks.onEnded();
      return;
    }
    id = scheduler.request(loop);
  };

  const stop = () => {
    if (id !== null) scheduler.cancel(id);
    id = null;
    last = null;
    return t;
  };

  return {
    start: (from, total, s) => {
      stop();
      t = from;
      duration = total;
      speed = s;
      id = scheduler.request(loop);
    },
    stop,
    setSpeed: (s) => {
      speed = s;
    },
    isRunning: () => id !== null,
  };
}

// --- Rendu des frames ----------------------------------------------------------------

type FrameRenderer = (t: number) => void;
let renderer: FrameRenderer | null = null;

/** Le plateau enregistre ici la fonction qui place jetons et balle à l'instant t. */
export function registerFrameRenderer(r: FrameRenderer | null, initialT?: number): void {
  renderer = r;
  if (r && initialT !== undefined) r(initialT);
}

export function renderFrame(t: number): void {
  renderer?.(t);
}
