import { possessionIssues } from '../domain/possession';
import { stepGroups } from '../domain/steps';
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
  screen: '⊥',
};

/** Liste des étapes et de leurs actions (un tap sélectionne l'action), puis les incohérences. */
export function StepPanel() {
  const play = usePlayStore((s) => s.play);
  const selectedActionId = useUiStore((s) => s.selectedActionId);
  const selectAction = useUiStore((s) => s.selectAction);
  const groups = stepGroups(play);
  const issues = possessionIssues(play);
  const invalid = new Set(issues.map((i) => i.actionId));
  const playerOf = new Map(play.players.map((p) => [p.id, p]));
  const actionOf = new Map(play.actions.map((a) => [a.id, a]));

  return (
    <section className={styles.panel} aria-label={t('steps.title')}>
      <h2 className={styles.title}>{t('steps.title')}</h2>
      {groups.length === 0 && <p className={styles.empty}>{t('steps.empty')}</p>}
      <ol className={styles.list}>
        {groups.map((g) => (
          <li key={g.step} className={styles.row}>
            <span className={styles.number}>{g.step}</span>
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
                    className={`${styles.action} ${p ? styles[p.teamId] : ''} ${invalid.has(a.id) ? styles.invalid : ''}`}
                    aria-pressed={a.id === selectedActionId}
                    title={t(`action.${a.type}`)}
                    onClick={() => selectAction(a.id)}
                  >
                    <span className={styles.glyph} aria-hidden="true">
                      {GLYPH[a.type]}
                    </span>
                    {label}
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
                    onClick={() => selectAction(i.actionId)}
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
