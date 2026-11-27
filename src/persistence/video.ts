// Enregistrement vidéo de la lecture (décision 22) : canvas + MediaRecorder, sans dépendance.
// L'enregistrement se fait en temps réel ; MP4 si le navigateur sait le produire (Safari, iPad),
// sinon WebM (Chrome, Firefox).

const CANDIDATES = [
  'video/mp4;codecs=avc1',
  'video/mp4',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
];

export function pickVideoType(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  return CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type)) ?? null;
}

export const videoExtension = (type: string) => (type.startsWith('video/mp4') ? 'mp4' : 'webm');

/** Temps de pose avant le début et après la fin de la lecture, en secondes. */
export const LEAD_IN = 0.6;
export const HOLD_END = 1.2;

export interface RecordOptions {
  canvas: HTMLCanvasElement;
  /** Durée de la lecture, en secondes. */
  duration: number;
  /** Dessine la lecture à l'instant t. */
  render: (t: number) => void;
  onProgress: (fraction: number) => void;
  signal: AbortSignal;
  fps?: number;
}

export class VideoAbortedError extends Error {
  constructor() {
    super('ABORTED');
    this.name = 'VideoAbortedError';
  }
}

export function recordVideo(opts: RecordOptions): Promise<{ blob: Blob; type: string }> {
  const type = pickVideoType();
  if (!type) return Promise.reject(new Error('UNSUPPORTED'));
  const stream = opts.canvas.captureStream(opts.fps ?? 30);
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 4_000_000 });
  const chunks: Blob[] = [];
  const total = LEAD_IN + opts.duration + HOLD_END;

  return new Promise((resolve, reject) => {
    let raf = 0;
    let aborted = false;
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      if (aborted) reject(new VideoAbortedError());
      else resolve({ blob: new Blob(chunks, { type }), type });
    };
    recorder.onerror = () => reject(new Error('RECORDER'));
    opts.signal.addEventListener('abort', () => {
      aborted = true;
      cancelAnimationFrame(raf);
      if (recorder.state !== 'inactive') recorder.stop();
    });

    opts.render(0);
    recorder.start(250);
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = (now - start) / 1000;
      opts.render(Math.min(opts.duration, Math.max(0, elapsed - LEAD_IN)));
      opts.onProgress(Math.min(1, elapsed / total));
      if (elapsed >= total) {
        recorder.stop();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  });
}
