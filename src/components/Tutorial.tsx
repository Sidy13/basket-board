import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TOUR_STEPS } from '../content/tutorial';
import { placeBubble, type Box, type BubblePlacement } from '../rendering/bubble';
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
  placement: BubblePlacement;
}

function measure(target: string | undefined): Box | null {
  const el = target ? document.querySelector<HTMLElement>(`[data-tour="${target}"]`) : null;
  if (!el) return null;
  el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return null;
  return {
    x: r.x - SPOT_PADDING,
    y: r.y - SPOT_PADDING,
    width: r.width + 2 * SPOT_PADDING,
    height: r.height + 2 * SPOT_PADDING,
  };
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

  useLayoutEffect(() => {
    const box = measure(step.target);
    const bubble = bubbleRef.current;
    const size = bubble
      ? { width: bubble.offsetWidth, height: bubble.offsetHeight }
      : FALLBACK_SIZE;
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    setLayout({ box, placement: placeBubble(box, size, viewport) });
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
  const placement = layout?.placement;
  // Sans élément, un cadre sans taille au centre : son ombre assombrit tout l'écran.
  const spot = box ?? { x: window.innerWidth / 2, y: window.innerHeight / 2, width: 0, height: 0 };

  return (
    <div className={styles.root} data-tutorial="">
      <div
        className={`${styles.spot} ${box ? styles.lit : ''}`}
        style={{ left: spot.x, top: spot.y, width: spot.width, height: spot.height }}
      />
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
