import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TOUR_STEPS } from '../content/tutorial';
import { dockBubble, placeBubble, type Box, type BubblePlacement } from '../rendering/bubble';
import { closeTutorial, nextTutorialStep, prevTutorialStep } from '../store/tutorialCommands';
import { useTutorialStore } from '../store/tutorialStore';
import { t } from '../i18n';
import styles from './Tutorial.module.css';

/** Marge claire autour de l'élément mis en valeur. */
const SPOT_PADDING = 6;
const FALLBACK_SIZE = { width: 320, height: 170 };

interface Layout {
  /** Rectangle de l'élément (marge comprise) ; null : pas d'élément, tout l'écran est assombri. */
  box: Box | null;
  /** Zone qui reste utilisable pendant l'étape (ex : la barre de lecture), ou null. */
  hole: Box | null;
  placement: BubblePlacement;
}

function rectOf(name: string | undefined, scroll: boolean): Box | null {
  const el = name ? document.querySelector<HTMLElement>(`[data-tour="${name}"]`) : null;
  if (!el) return null;
  if (scroll) el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  const r = el.getBoundingClientRect();
  return r.width === 0 || r.height === 0
    ? null
    : { x: r.x, y: r.y, width: r.width, height: r.height };
}

/** Rectangle de l'élément (ou de la réunion de plusieurs), agrandi de la marge claire. */
function measure(targets: (string | undefined)[], scroll = true, pad = SPOT_PADDING): Box | null {
  const boxes = targets.flatMap((name) => {
    const b = rectOf(name, scroll);
    return b ? [b] : [];
  });
  if (boxes.length === 0) return null;
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  const right = Math.max(...boxes.map((b) => b.x + b.width));
  const bottom = Math.max(...boxes.map((b) => b.y + b.height));
  return { x: x - pad, y: y - pad, width: right - x + 2 * pad, height: bottom - y + 2 * pad };
}

function TutorialRun() {
  const index = useTutorialStore((s) => s.index);
  const step = TOUR_STEPS[index]!;
  const last = index === TOUR_STEPS.length - 1;
  const bubbleRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [tick, setTick] = useState(0);

  // Écran redimensionné ou défilé : on remesure l'élément.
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
    for (const name of [step.target, step.also, step.interactive]) {
      const el = name ? document.querySelector(`[data-tour="${name}"]`) : null;
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [step]);

  useLayoutEffect(() => {
    const box = measure([step.target, step.also]);
    const hole = box && step.interactive ? measure([step.interactive], false) : null;
    const bubble = bubbleRef.current;
    const size = bubble
      ? { width: bubble.offsetWidth, height: bubble.offsetHeight }
      : FALLBACK_SIZE;
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    const placement =
      box && step.dock ? dockBubble(box, size, viewport, hole) : placeBubble(box, size, viewport);
    setLayout({ box, hole, placement });
  }, [step, tick]);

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
        nextTutorialStep();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevTutorialStep();
      } else if (e.key === 'Tab') {
        const buttons = [...(bubbleRef.current?.querySelectorAll('button') ?? [])];
        if (buttons.length === 0) return;
        const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next = (at + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
        e.preventDefault();
        buttons[next]!.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const box = layout?.box ?? null;
  const hole = layout?.hole ?? null;
  const placement = layout?.placement;
  // Sans élément, un cadre sans taille au centre : son ombre assombrit tout l'écran.
  const spot = box ?? { x: window.innerWidth / 2, y: window.innerHeight / 2, width: 0, height: 0 };

  return (
    <div className={styles.root} data-tutorial="">
      <div
        className={`${styles.spot} ${box ? styles.lit : ''}`}
        style={{ left: spot.x, top: spot.y, width: spot.width, height: spot.height }}
      />
      {hole ? (
        // Quatre pans autour de la zone utilisable : le reste de la page ne répond pas.
        <>
          <div className={styles.block} style={{ left: 0, top: 0, right: 0, height: hole.y }} />
          <div
            className={styles.block}
            style={{ left: 0, top: hole.y + hole.height, right: 0, bottom: 0 }}
          />
          <div
            className={styles.block}
            style={{ left: 0, top: hole.y, width: hole.x, height: hole.height }}
          />
          <div
            className={styles.block}
            style={{ left: hole.x + hole.width, top: hole.y, right: 0, height: hole.height }}
          />
        </>
      ) : (
        <div className={styles.block} style={{ inset: 0 }} />
      )}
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
            onClick={nextTutorialStep}
          >
            {t(index === 0 ? 'tour.start' : last ? 'tour.finish' : 'tour.next')}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Tutoriel guidé : l'écran est légèrement assombri, sauf l'élément expliqué par la bulle. */
export function Tutorial() {
  const active = useTutorialStore((s) => s.active);
  return active ? <TutorialRun /> : null;
}
