import { possessionIssues } from '../domain/possession';
import { stepGroups, stepNote } from '../domain/steps';
import { clampStepView } from '../domain/stepView';
import { focusAction } from '../store/commands';
import { Icon } from './Icon';
import { StepNote } from './StepNote';
import type { ActionType } from '../domain/types';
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
export function StepPanel() {
  const play = usePlayStore((s) => s.play);
  const selectedActionIds = useUiStore((s) => s.selectedActionIds);
  const setStepView = useUiStore((s) => s.setStepView);
  const view = clampStepView(
    play,
    useUiStore((s) => s.stepView),
  );
  const groups = stepGroups(play);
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
        {groups.map((g) => (
          <li key={g.step} className={styles.row}>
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
            <div className={styles.actions}>
              {g.actions.map((a) => {
                const p = playerOf.get(a.playerId);
                const label =
                  a.type === 'pass'
                    ? t('action.passTo', {
                        from: p?.position ?? '?',
                        to: playerOf.get(a.toPlayerId)?.position ?? '?',
                      })
                    : (p?.position ?? '?');
                return (
                  <button
                    key={a.id}
                    type="button"
                    className={`tap ${styles.action} ${p ? styles[p.teamId] : ''} ${invalid.has(a.id) ? styles.invalid : ''}`}
                    aria-pressed={selectedActionIds.includes(a.id)}
                    title={t(`action.${a.type}`)}
                    onClick={(e) => focusAction(a.id, e.shiftKey || e.ctrlKey || e.metaKey)}
                  >
                    <span className={styles.glyph} aria-hidden="true">
                      {GLYPH[a.type]}
                    </span>
                    <span className={styles.who}>{label}</span>
                    <span className={styles.kind}>{t(`action.${a.type}`)}</span>
                    <span className={styles.chevron} aria-hidden="true">
                      ›
                    </span>
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ol>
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
