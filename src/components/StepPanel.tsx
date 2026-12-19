import { possessionIssues } from '../domain/possession';
import { maxStep, stepGroups, stepNote } from '../domain/steps';
import { clampStepView, type StepView } from '../domain/stepView';
import { dropAction, focusAction, insertStepAt } from '../store/commands';
import { Icon } from './Icon';
import { StepNote } from './StepNote';
import type { ActionType } from '../domain/types';
import { createPortal } from 'react-dom';
import { Fragment, useState, type PointerEvent } from 'react';
import { usePlayStore } from '../store/playStore';
import { useUiStore } from '../store/uiStore';
import { t } from '../i18n';
import styles from './StepPanel.module.css';

/** Pictogramme de chaque type d'action, repris des conventions de l'ardoise. */
const GLYPH: Record<ActionType, string> = {
  move: '→',
  dribble: '〰',
  pass: '⇢',
  shot: '⇨',
  screen: '⊥',
};

/**
 * Liste des étapes (colonne de droite) : un tap sur l'en-tête n'affiche que cette étape (un
 * second tap réaffiche tout), un tap sur une action la sélectionne. Puis les incohérences.
 */
interface Drag {
  id: string;
  /** Étape visée (la prochaine, encore vide, pour une nouvelle étape) et rang parmi les autres actions. */
  over: { step: number; index: number } | null;
  /** Position du pointeur et copie de l'action, pour la montrer sous le doigt pendant le glisser. */
  x: number;
  y: number;
  ghost: { html: string; width: number; className: string };
}

/** Cible sous le doigt : carte d'étape (ou zone « nouvelle étape ») et rang d'insertion. */
function dropTarget(x: number, y: number, draggedId: string): Drag['over'] {
  for (const el of document.elementsFromPoint(x, y)) {
    const row = el.closest<HTMLElement>('[data-drop-step]');
    if (!row) continue;
    const step = Number(row.dataset.dropStep);
    const items = [...row.querySelectorAll<HTMLElement>('[data-step-action]')].filter(
      (b) => b.dataset.stepAction !== draggedId,
    );
    const index = items.filter((b) => {
      const r = b.getBoundingClientRect();
      return y > r.top + r.height / 2;
    }).length;
    return { step, index };
  }
  return null;
}

const ADD_TOOLS = ['move', 'pass', 'screen', 'shot'] as const;

/**
 * Étape affichée seule : ajouter une action dedans. Les tracés et passes dessinés vont déjà dans
 * l'étape affichée (CLAUDE.md 9) ; ce bloc le dit, et donne les outils sous la main.
 */
function AddToStep({ step }: { step: number }) {
  const tool = useUiStore((s) => s.tool);
  const setTool = useUiStore((s) => s.setTool);
  return (
    <div className={styles.add} data-add-to-step={step}>
      <span className={styles.addTitle}>{t('steps.addTo', { step })}</span>
      <div className={styles.addTools} role="group" aria-label={t('steps.addTo', { step })}>
        {ADD_TOOLS.map((id) => (
          <button
            key={id}
            type="button"
            className={`tap ${styles.addTool}`}
            aria-pressed={tool === id}
            onClick={() => setTool(id)}
          >
            {t(`tool.${id}`)}
          </button>
        ))}
      </div>
      <span className={styles.addHint}>{t('steps.addHint')}</span>
    </div>
  );
}

/** Bouton fin au bord d'une carte : insère une étape vide avant l'étape `before` (règle 48). */
function InsertButton({ before, passive }: { before: number; passive: boolean }) {
  return (
    <span className={`${styles.insertItem} ${passive ? styles.passive : ''}`}>
      <button
        type="button"
        className={`tap ${styles.insert}`}
        aria-label={t('steps.insertAria', { step: before })}
        onClick={() => insertStepAt(before)}
      >
        + {t('steps.insert')}
      </button>
    </span>
  );
}

/** Étape vide en attente (après « Insérer une étape ») : on peut y dessiner ou y glisser une action. */
function EmptyStep({ step, view, drop }: { step: number; view: StepView; drop: boolean }) {
  const setStepView = useUiStore((s) => s.setStepView);
  return (
    <li
      className={`${styles.row} ${styles.emptyRow} ${drop ? styles.dropping : ''}`}
      data-drop-step={step}
      data-empty-step={step}
    >
      <button
        type="button"
        className={`tap ${styles.step}`}
        aria-pressed={view === step}
        onClick={() => setStepView(view === step ? 'all' : step)}
      >
        <span className={styles.number}>{step}</span>
        <span className={styles.stepName}>{t('steps.empty.title', { step })}</span>
      </button>
      {view === step && <AddToStep step={step} />}
      <p className={styles.emptyText}>{t('steps.empty.text')}</p>
      <button
        type="button"
        className={`tap ${styles.insert}`}
        onClick={() => usePlayStore.getState().removeEmptySteps()}
      >
        {t('steps.empty.remove')}
      </button>
    </li>
  );
}

export function StepPanel() {
  const [drag, setDrag] = useState<Drag | null>(null);
  /** Après un glisser, le « click » qui suit ne doit pas sélectionner l'action. */
  const [justDragged, setJustDragged] = useState(false);

  const startGrip = (e: PointerEvent<HTMLElement>, id: string) => {
    e.stopPropagation();
    const grip = e.currentTarget;
    const scroller = grip.closest<HTMLElement>('aside');
    grip.setPointerCapture(e.pointerId);
    const source = grip.closest('button');
    const ghost = {
      html: source?.innerHTML ?? '',
      width: source?.getBoundingClientRect().width ?? 180,
      className: source?.className ?? '',
    };
    setDrag({ id, over: null, x: e.clientX, y: e.clientY, ghost });
    const move = (ev: globalThis.PointerEvent) => {
      // Défilement automatique près des bords de la colonne.
      if (scroller) {
        const r = scroller.getBoundingClientRect();
        if (ev.clientY < r.top + 40) scroller.scrollTop -= 12;
        else if (ev.clientY > r.bottom - 40) scroller.scrollTop += 12;
      }
      setDrag({
        id,
        over: dropTarget(ev.clientX, ev.clientY, id),
        x: ev.clientX,
        y: ev.clientY,
        ghost,
      });
    };
    const end = (ev: globalThis.PointerEvent, drop: boolean) => {
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', up);
      grip.removeEventListener('pointercancel', cancel);
      const over = drop ? dropTarget(ev.clientX, ev.clientY, id) : null;
      setDrag(null);
      setJustDragged(true);
      setTimeout(() => setJustDragged(false), 0);
      if (over) dropAction(id, over.step, over.index);
    };
    const up = (ev: globalThis.PointerEvent) => end(ev, true);
    const cancel = (ev: globalThis.PointerEvent) => end(ev, false);
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', up);
    grip.addEventListener('pointercancel', cancel);
  };

  const play = usePlayStore((s) => s.play);
  const selectedActionIds = useUiStore((s) => s.selectedActionIds);
  const setStepView = useUiStore((s) => s.setStepView);
  const view = clampStepView(
    play,
    useUiStore((s) => s.stepView),
  );
  const groups = stepGroups(play);
  /** 1 à la dernière étape, y compris les étapes vides en attente. */
  const numbers = Array.from({ length: maxStep(play) }, (_, i) => i + 1);
  const issues = possessionIssues(play);
  const invalid = new Set(issues.map((i) => i.actionId));
  const playerOf = new Map(play.players.map((p) => [p.id, p]));
  const actionOf = new Map(play.actions.map((a) => [a.id, a]));

  return (
    <section className={styles.panel} aria-label={t('steps.title')}>
      {play.notes && (
        <div className={styles.notes} data-play-notes="">
          <h2 className={styles.title}>{t('notes.title')}</h2>
          <p className={styles.notesText}>{play.notes}</p>
        </div>
      )}
      <h2 className={styles.title}>{t('steps.title')}</h2>
      {groups.length === 0 && <p className={styles.empty}>{t('steps.empty')}</p>}
      {groups.length > 0 && <p className={styles.hint}>{t('steps.hint')}</p>}
      <ol className={styles.list}>
        {numbers.map((n) => {
          const g = groups.find((x) => x.step === n);
          if (!g)
            return (
              <EmptyStep key={`empty-${n}`} step={n} view={view} drop={drag?.over?.step === n} />
            );
          return (
            <Fragment key={g.step}>
              <li
                className={`${styles.row} ${drag?.over?.step === g.step ? styles.dropping : ''}`}
                data-drop-step={g.step}
              >
                {n === 1 && <InsertButton before={1} passive={!!drag} />}
                <button
                  type="button"
                  className={`tap ${styles.step}`}
                  aria-pressed={view === g.step}
                  aria-label={t('stepView.only', { step: g.step })}
                  title={t('stepView.only', { step: g.step })}
                  onClick={() => setStepView(view === g.step ? 'all' : g.step)}
                >
                  <span className={styles.number}>{g.step}</span>
                  <span className={styles.stepName}>{t('steps.step', { step: g.step })}</span>
                  <span className={styles.see}>
                    <Icon name="eye" size={14} />
                    {t(view === g.step ? 'steps.showAll' : 'steps.showOnly')}
                  </span>
                </button>
                <StepNote step={g.step} note={stepNote(play, g.step)} />
                {view === g.step && <AddToStep step={g.step} />}
                <div className={styles.actions}>
                  {g.actions.map((a, position) => {
                    const others = g.actions.filter((x) => x.id !== drag?.id);
                    const mark =
                      drag?.over?.step === g.step && others[drag.over.index]?.id === a.id;
                    const p = playerOf.get(a.playerId);
                    const label =
                      a.type === 'pass'
                        ? t('action.passTo', {
                            from: p?.position ?? '?',
                            to: playerOf.get(a.toPlayerId)?.position ?? '?',
                          })
                        : (p?.position ?? '?');
                    return (
                      <Fragment key={a.id}>
                        {mark && <div className={styles.dropLine} aria-hidden="true" />}
                        <button
                          type="button"
                          data-step-action={a.id}
                          data-position={position}
                          className={`tap ${styles.action} ${p ? styles[p.teamId] : ''} ${invalid.has(a.id) ? styles.invalid : ''} ${drag?.id === a.id ? styles.dragged : ''}`}
                          aria-pressed={selectedActionIds.includes(a.id)}
                          title={t(`action.${a.type}`)}
                          onClick={(e) => {
                            if (!justDragged)
                              focusAction(a.id, e.shiftKey || e.ctrlKey || e.metaKey);
                          }}
                        >
                          <span
                            className={styles.grip}
                            role="img"
                            data-grip={a.id}
                            aria-label={t('steps.grip', {
                              name: `${t(`action.${a.type}`)} ${label}`,
                            })}
                            onPointerDown={(e) => startGrip(e, a.id)}
                          >
                            ⠿
                          </span>
                          <span className={styles.glyph} aria-hidden="true">
                            {GLYPH[a.type]}
                          </span>
                          <span className={styles.who}>{label}</span>
                          <span className={styles.kind}>{t(`action.${a.type}`)}</span>
                          <span className={styles.chevron} aria-hidden="true">
                            ›
                          </span>
                        </button>
                        {drag?.over?.step === g.step &&
                          drag.over.index >= others.length &&
                          position === g.actions.length - 1 && (
                            <div className={styles.dropLine} aria-hidden="true" />
                          )}
                      </Fragment>
                    );
                  })}
                </div>
                {groups.some((x) => x.step === n + 1) && (
                  <InsertButton before={n + 1} passive={!!drag} />
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
      {drag &&
        createPortal(
          <div
            className={`${drag.ghost.className} ${styles.ghost}`}
            aria-hidden="true"
            data-drag-ghost=""
            style={{ width: drag.ghost.width, left: drag.x - 24, top: drag.y - 17 }}
            dangerouslySetInnerHTML={{ __html: drag.ghost.html }}
          />,
          document.body,
        )}
      {drag && (
        <div
          className={`${styles.newStep} ${drag.over?.step === maxStep(play) + 1 ? styles.dropping : ''}`}
          data-drop-step={maxStep(play) + 1}
        >
          {t('steps.newStep')}
        </div>
      )}
      {issues.length > 0 && (
        <div className={styles.issues} role="alert">
          <h3 className={styles.issuesTitle}>{t('steps.issues')}</h3>
          <ul className={styles.issueList}>
            {issues.map((i) => {
              const a = actionOf.get(i.actionId);
              const p = a && playerOf.get(a.playerId);
              return (
                <li key={`${i.actionId}:${i.error}`}>
                  <button
                    type="button"
                    className={styles.issue}
                    onClick={() => focusAction(i.actionId)}
                  >
                    {t(`issue.${i.error}`, {
                      step: i.step,
                      player: p?.position ?? '?',
                      action: a ? t(`action.${a.type}`).toLowerCase() : '',
                    })}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
