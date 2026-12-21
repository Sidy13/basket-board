import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TOUR_STEPS, type TourStep } from '../content/tutorial';
import {
  DRAW_TARGET_M,
  PLACE_TARGET_M,
  drawStatus,
  placeStatus,
  type TaskStatus,
} from '../content/tutorialTasks';
import { usePlaybackStore } from '../playback/playbackStore';
import {
  dockBubble,
  mergeBoxes,
  placeBubble,
  type Box,
  type BubblePlacement,
} from '../rendering/bubble';
import { boardSvg } from '../rendering/boardHandle';
import { toMeters } from '../rendering/coords';
import {
  closeTutorial,
  isStepBlocked,
  markTaskDone,
  nextTutorialStep,
  prevTutorialStep,
} from '../store/tutorialCommands';
import { usePlayStore } from '../store/playStore';
import { useTutorialStore } from '../store/tutorialStore';
import { useUiStore } from '../store/uiStore';
import { t } from '../i18n';
import styles from './Tutorial.module.css';
import { Icon } from './Icon';

/** Marge claire autour d'un élément mis en valeur, et autour d'une zone qui reste utilisable. */
const LIT_PADDING = 6;
const HOLE_PADDING = 4;
const FALLBACK_SIZE = { width: 320, height: 190 };
/** Rayon du cercle repère, en mètres (la zone acceptée est plus large : voir tutorialTasks). */
const RING_M = 1.4;

/** Repère dessiné sur le terrain, en pixels d'écran. */
interface GuideGeometry {
  ring: { x: number; y: number; r: number };
  /** Départ de la flèche (étape « Dessinez ») : le G tel qu'il est posé. */
  from: { x: number; y: number } | null;
}

interface Layout {
  /** Zones éclairées (réunies si elles se touchent) ; vide : tout l'écran est assombri. */
  lit: Box[];
  /** Zones qui répondent aux clics ; vide : toute la page est figée. */
  holes: Box[];
  placement: BubblePlacement;
  guide: GuideGeometry | null;
}

function rectOf(name: string | undefined, scroll = false): Box | null {
  const el = name ? document.querySelector<HTMLElement>(`[data-tour="${name}"]`) : null;
  if (!el) return null;
  if (scroll) el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  const r = el.getBoundingClientRect();
  return r.width === 0 || r.height === 0
    ? null
    : { x: r.x, y: r.y, width: r.width, height: r.height };
}

const grow = (b: Box, pad: number): Box => ({
  x: b.x - pad,
  y: b.y - pad,
  width: b.width + 2 * pad,
  height: b.height + 2 * pad,
});

const r1 = (n: number) => Math.round(n * 10) / 10;

function roundedRect(b: Box, radius = 10): string {
  const { x, y, width: w, height: h } = b;
  const r = Math.min(radius, w / 2, h / 2);
  return [
    `M${r1(x + r)} ${r1(y)}H${r1(x + w - r)}A${r} ${r} 0 0 1 ${r1(x + w)} ${r1(y + r)}`,
    `V${r1(y + h - r)}A${r} ${r} 0 0 1 ${r1(x + w - r)} ${r1(y + h)}H${r1(x + r)}`,
    `A${r} ${r} 0 0 1 ${r1(x)} ${r1(y + h - r)}V${r1(y + r)}A${r} ${r} 0 0 1 ${r1(x + r)} ${r1(y)}Z`,
  ].join('');
}

/** Découpe de la page entière : le plein moins les trous. Sans trou : aucun découpage. */
function clipWithHoles(holes: Box[]): string | undefined {
  if (holes.length === 0) return undefined;
  const page = `M0 0H${window.innerWidth}V${window.innerHeight}H0Z`;
  return `path(evenodd, '${page}${holes.map((h) => roundedRect(h)).join('')}')`;
}

/** Point du terrain (mètres) -> pixels d'écran, avec l'échelle du terrain (pixels par mètre). */
function toScreen(m: { x: number; y: number }): { x: number; y: number; scale: number } | null {
  const svg = boardSvg();
  const ctm = svg?.getScreenCTM();
  if (!svg || !ctm) return null;
  const p = new DOMPoint(m.x, m.y).matrixTransform(ctm);
  return { x: p.x, y: p.y, scale: ctm.a };
}

function guideFor(step: TourStep, play: ReturnType<typeof usePlayStore.getState>['play']) {
  if (!step.guide) return null;
  const target = step.guide === 'place' ? PLACE_TARGET_M : DRAW_TARGET_M;
  const at = toScreen(target);
  if (!at) return null;
  const g = play.players.find((p) => p.teamId === 'offense' && p.position === 'G');
  const start = step.guide === 'draw' && g ? toScreen(toMeters(g.start, play.court.type)) : null;
  return {
    ring: { x: at.x, y: at.y, r: RING_M * at.scale },
    from: start ? { x: start.x, y: start.y } : null,
  };
}

/** Où en est le geste demandé par l'étape (voir content/tutorialTasks.ts). */
function useTaskStatus(task: TourStep['task']): TaskStatus {
  const play = usePlayStore((s) => s.play);
  const stepViewIsOne = useUiStore((s) => typeof s.stepView === 'number');
  const playing = usePlaybackStore((s) => s.status !== 'idle');
  const remembered = useTutorialStore((s) => (task ? !!s.done[task] : false));
  // Les gestes-événements (voir une étape, lancer la lecture) sont retenus une fois faits.
  const happened = task === 'see-step' ? stepViewIsOne : task === 'play' ? playing : false;
  useEffect(() => {
    if (task && happened) markTaskDone(task);
  }, [task, happened]);
  if (!task) return 'done';
  if (task === 'place') return placeStatus(play);
  if (task === 'draw') return drawStatus(play);
  return remembered || happened ? 'done' : 'waiting';
}

function TutorialRun() {
  const index = useTutorialStore((s) => s.index);
  const step = TOUR_STEPS[index]!;
  const last = index === TOUR_STEPS.length - 1;
  const status = useTaskStatus(step.task);
  const blocked = !!step.task && status !== 'done';
  const play = usePlayStore((s) => s.play);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [tick, setTick] = useState(0);

  // Écran redimensionné ou défilé : on remesure.
  useEffect(() => {
    const bump = () => setTick((n) => n + 1);
    window.addEventListener('resize', bump);
    window.addEventListener('scroll', bump, true);
    return () => {
      window.removeEventListener('resize', bump);
      window.removeEventListener('scroll', bump, true);
    };
  }, []);

  // Un panneau qui s'ouvre se met en place une ou deux images plus tard : on remesure alors.
  useEffect(() => {
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => setTick((n) => n + 1));
    });
    return () => cancelAnimationFrame(id);
  }, [index]);

  // La barre de lecture change de taille quand la lecture démarre : on remesure.
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setTick((n) => n + 1));
    const names = [
      ...(step.lit ?? []),
      ...(step.interactive ?? []),
      step.dock?.in,
      step.dock?.above,
      step.guide ? 'court' : undefined,
    ];
    for (const name of names) {
      const el = name ? document.querySelector(`[data-tour="${name}"]`) : null;
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [step]);

  useLayoutEffect(() => {
    const boxes = (names: string[] | undefined, pad: number, scroll = false) =>
      (names ?? []).flatMap((name) => {
        const b = rectOf(name, scroll);
        return b ? [grow(b, pad)] : [];
      });
    const lit = mergeBoxes(boxes(step.lit, LIT_PADDING, true));
    const holes = mergeBoxes(boxes(step.interactive, HOLE_PADDING));
    const bubble = bubbleRef.current;
    const size = bubble
      ? { width: bubble.offsetWidth, height: bubble.offsetHeight }
      : FALLBACK_SIZE;
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    const dock = step.dock ? rectOf(step.dock.in) : null;
    const anchor = (() => {
      const first = step.lit?.[0] ? rectOf(step.lit[0]) : null;
      return first ? grow(first, LIT_PADDING) : null;
    })();
    const placement =
      step.dock && dock
        ? dockBubble(
            dock,
            size,
            viewport,
            step.dock.above ? rectOf(step.dock.above) : null,
            12,
            step.dock.corner,
          )
        : placeBubble(anchor, size, viewport);
    setLayout({ lit, holes, placement, guide: guideFor(step, play) });
  }, [step, tick, status, play]);

  useEffect(() => {
    primaryRef.current?.focus();
  }, [index]);

  // Clavier : Échap passe, flèches naviguent, Tab reste dans la bulle.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeTutorial();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (!isStepBlocked()) nextTutorialStep();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevTutorialStep();
      } else if (e.key === 'Tab') {
        const buttons = [...(bubbleRef.current?.querySelectorAll('button:not(:disabled)') ?? [])];
        if (buttons.length === 0) return;
        const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next = (at + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
        e.preventDefault();
        (buttons[next] as HTMLButtonElement).focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const lit = layout?.lit ?? [];
  const holes = layout?.holes ?? [];
  const placement = layout?.placement;
  const guide = layout?.guide ?? null;

  return (
    <div className={styles.root} data-tutorial="" data-tutorial-step={step.id}>
      {/* Le voile : toute la page, découpée là où elle reste éclairée. Il ne capte rien. */}
      <div className={styles.dim} style={{ clipPath: clipWithHoles(lit) }} />
      {lit.map((b, i) => (
        <div
          key={i}
          className={styles.ring}
          data-tutorial-lit=""
          style={{ left: b.x, top: b.y, width: b.width, height: b.height }}
        />
      ))}
      {guide && step.guide && (
        <svg className={styles.guide} data-guide={step.guide} aria-hidden="true">
          <defs>
            <marker
              id="tour-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto"
            >
              <path d="M0 0L10 5L0 10Z" className={styles.guideHead} />
            </marker>
          </defs>
          {guide.from && (
            <line
              className={styles.guideLine}
              x1={guide.from.x}
              y1={guide.from.y}
              x2={guide.ring.x}
              y2={guide.ring.y}
              markerEnd="url(#tour-arrow)"
            />
          )}
          <circle
            className={styles.guideRing}
            cx={guide.ring.x}
            cy={guide.ring.y}
            r={guide.ring.r}
          />
          <text className={styles.guideLabel} x={guide.ring.x} y={guide.ring.y + guide.ring.r + 18}>
            {t(step.guide === 'place' ? 'tour.guide.place' : 'tour.guide.draw')}
          </text>
        </svg>
      )}
      {/* Le blocage : invisible, il capte les clics partout sauf dans les zones utilisables. */}
      <div className={styles.block} style={{ clipPath: clipWithHoles(holes) }} />
      <div
        ref={bubbleRef}
        className={styles.bubble}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-text"
        data-tour-step={step.id}
        data-side={placement?.side ?? 'center'}
        style={{
          left: placement?.x ?? 0,
          top: placement?.y ?? 0,
          visibility: placement ? 'visible' : 'hidden',
        }}
      >
        {placement && placement.side !== 'center' && (
          <span
            className={styles.arrow}
            style={
              placement.side === 'top' || placement.side === 'bottom'
                ? { left: placement.arrow - 7 }
                : { top: placement.arrow - 7 }
            }
          />
        )}
        <h2 id="tour-title" className={styles.title}>
          {t(step.title)}
        </h2>
        <p id="tour-text" className={styles.text}>
          {t(step.text)}
        </p>
        {step.task && (
          <p
            className={`${styles.task} ${status === 'done' ? styles.ok : ''}`}
            role="status"
            aria-live="polite"
            data-task={step.task}
            data-task-status={status}
          >
            <span className={styles.mark} aria-hidden="true">
              <Icon name={status === 'done' ? 'check' : 'circle'} size={14} />
            </span>
            {t(`tour.task.${step.task}.${status}`)}
          </p>
        )}
        <div className={styles.footer}>
          <span className={styles.progress}>
            {index + 1} / {TOUR_STEPS.length}
          </span>
          <span className={styles.spacer} />
          {!last && (
            <button type="button" className={`tap ${styles.skip}`} onClick={closeTutorial}>
              {t('tour.skip')}
            </button>
          )}
          {index > 0 && (
            <button type="button" className={`tap ${styles.back}`} onClick={prevTutorialStep}>
              {t('tour.prev')}
            </button>
          )}
          <button
            ref={primaryRef}
            type="button"
            className={`tap ${styles.next}`}
            disabled={blocked}
            title={blocked ? t('tour.blocked') : undefined}
            onClick={nextTutorialStep}
          >
            {t(index === 0 ? 'tour.start' : last ? 'tour.finish' : 'tour.next')}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Tutoriel guidé : l'écran est légèrement assombri, sauf ce que la bulle explique ou demande de toucher. */
export function Tutorial() {
  const active = useTutorialStore((s) => s.active);
  return active ? <TutorialRun /> : null;
}
