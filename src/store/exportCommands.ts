// Exports de M6 : PDF (impression du navigateur, décision 21) et vidéo de la lecture (décision 22).
import { buildTimeline } from '../domain/timeline';
import type { Play } from '../domain/types';
import { t } from '../i18n';
import { download, videoFileName } from '../persistence/exporters';
import {
  recordVideo,
  VideoAbortedError,
  videoExtension,
  pickVideoType,
} from '../persistence/video';
import { canvasSize, createScene, drawFrame, readColors } from '../rendering/canvasFrame';
import { openDialog } from './dialogStore';
import { useExportStore } from './exportStore';
import { library, playbookStore } from './libraryStore';
import { usePlayStore } from './playStore';
import { usePrintStore, type PrintJob } from './printStore';
import { useUiStore } from './uiStore';

const notify = (...args: Parameters<ReturnType<typeof useUiStore.getState>['notify']>) =>
  useUiStore.getState().notify(...args);

const nextFrames = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

/**
 * Affiche le document imprimable puis ouvre l'impression du navigateur, où le coach choisit
 * « Enregistrer en PDF ». Le titre du document devient le nom de fichier proposé.
 */
async function print(job: PrintJob): Promise<void> {
  usePrintStore.setState({ job });
  await nextFrames();
  const previous = document.title;
  document.title = job.title;
  const done = () => {
    document.title = previous;
    usePrintStore.setState({ job: null });
  };
  window.addEventListener('afterprint', done, { once: true });
  window.print();
}

/** Critère M6 : un playbook s'exporte en un seul PDF (couverture + une page par système). */
export async function exportPlaybookPdf(id: string): Promise<void> {
  const pb = playbookStore.get(id);
  if (!pb) return;
  const plays: Play[] = [];
  let skipped = 0;
  for (const playId of pb.playIds) {
    const r = library.get(playId);
    if (r.ok) plays.push(r.value);
    else skipped++;
  }
  if (plays.length === 0) {
    notify('print.empty');
    return;
  }
  if (skipped > 0) notify('print.skipped', { count: skipped });
  await print({ title: pb.title, plays, cover: true });
}

export async function exportCurrentPdf(): Promise<void> {
  useUiStore.getState().select(null);
  const play = usePlayStore.getState().play;
  await print({ title: play.title || t('library.untitled'), plays: [play], cover: false });
}

/** Enregistre la lecture de l'ardoise courante en vidéo, en temps réel, avec progression. */
export async function exportCurrentVideo(): Promise<void> {
  if (useExportStore.getState().progress !== null) return;
  const play = usePlayStore.getState().play;
  const type = pickVideoType();
  if (!type) {
    notify('video.unsupported');
    return;
  }
  const timeline = buildTimeline(play);
  if (timeline.issue) {
    notify('video.issue');
    return;
  }
  if (timeline.stepBounds.length === 0) {
    notify('video.empty');
    return;
  }

  const hasStepNotes = (play.stepNotes?.length ?? 0) > 0;
  const choice = await openDialog({
    title: t('video.optionsTitle'),
    message: t('video.optionsMessage'),
    // Les notes d'étape ne se proposent que si le système en a (règle 46).
    ...(hasStepNotes
      ? { checks: [{ id: 'notes', label: t('video.withNotes'), checked: true }] }
      : {}),
    choices: [
      { id: 'with', label: t('video.withCurves'), tone: 'primary' },
      { id: 'without', label: t('video.withoutCurves') },
      { id: 'cancel', label: t('dialog.cancel') },
    ],
  });
  if (choice.choice !== 'with' && choice.choice !== 'without') return;
  const showCurves = choice.choice === 'with';
  const showNotes = hasStepNotes && choice.checks.notes === true;
  // Un second export a pu démarrer pendant que la boîte était ouverte.
  if (useExportStore.getState().progress !== null) return;

  const { width, height } = canvasSize(play, { showCurves, showNotes });
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  // Hors écran mais attaché au document : certains navigateurs ne capturent pas un canvas détaché.
  canvas.style.cssText = 'position:fixed;left:-10000px;top:0;pointer-events:none';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    notify('video.error');
    return;
  }
  const scene = createScene(play, timeline, {
    tokenStyle: useUiStore.getState().tokenStyle,
    showCurves,
    showNotes,
    colors: readColors(),
    legendLabel: (type) => t(`action.${type}`),
    stepLabel: (step, total) => t('video.stepOf', { step, total }),
    noteLabel: (step) => t('steps.step', { step }),
  });
  const controller = new AbortController();
  useExportStore.setState({ progress: 0, controller });
  try {
    const { blob } = await recordVideo({
      canvas,
      duration: timeline.duration,
      render: (time) => drawFrame(ctx, scene, time),
      onProgress: (progress) => useExportStore.setState({ progress }),
      signal: controller.signal,
    });
    download(blob, videoFileName(play.title, videoExtension(type), showCurves));
    notify('video.done', undefined, 'info');
  } catch (e) {
    if (!(e instanceof VideoAbortedError)) notify('video.error');
  } finally {
    canvas.remove();
    useExportStore.setState({ progress: null, controller: null });
  }
}
