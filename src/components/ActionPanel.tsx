import { maxStep } from '../domain/steps';
import type { Action, Play } from '../domain/types';
import { deleteAction, report, setScreenTarget } from '../store/commands';
import { usePlayStore } from '../store/playStore';
import { t } from '../i18n';
import styles from './SelectionPanel.module.css';

/** Action sélectionnée : ajuster son numéro d'étape (CLAUDE.md 8.2), sa cible, ou la supprimer. */
export function ActionPanel({ play, action }: { play: Play; action: Action }) {
  const setActionStep = usePlayStore((s) => s.setActionStep);
  const playerOf = new Map(play.players.map((p) => [p.id, p]));
  const player = playerOf.get(action.playerId);
  const steps = Array.from({ length: maxStep(play) + 1 }, (_, i) => i + 1);

  let who = player ? `${player.position} · ${t(`team.${player.teamId}`)}` : '';
  if (action.type === 'pass') {
    who = t('action.passTo', {
      from: player?.position ?? '?',
      to: playerOf.get(action.toPlayerId)?.position ?? '?',
    });
  }

  return (
    <section className={styles.panel} aria-label={t(`action.${action.type}`)}>
      <h2 className={styles.title}>
        {t(`action.${action.type}`)} · {who}
      </h2>
      <span className={styles.label}>{t('action.step')}</span>
      <div className={styles.steps}>
        {steps.map((step) => (
          <button
            key={step}
            type="button"
            className={styles.pos}
            aria-pressed={step === action.step}
            onClick={() => report(setActionStep(action.id, step))}
          >
            {step}
          </button>
        ))}
      </div>
      {action.type === 'screen' && (
        <>
          <span className={styles.label}>{t('action.target')}</span>
          <div className={styles.targets} role="group" aria-label={t('action.target')}>
            <button
              type="button"
              className={`${styles.target} ${styles.none}`}
              aria-pressed={!action.targetPlayerId}
              onClick={() => setScreenTarget(action.id, null)}
            >
              {t('action.noTarget')}
            </button>
            {play.players
              .filter((p) => p.id !== action.playerId)
              .map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`${styles.target} ${p.teamId === 'defense' ? styles.defense : ''}`}
                  aria-pressed={action.targetPlayerId === p.id}
                  title={`${t(`team.${p.teamId}`)} · ${t(`position.${p.position}`)}`}
                  onClick={() => setScreenTarget(action.id, p.id)}
                >
                  {p.position}
                </button>
              ))}
          </div>
        </>
      )}
      <button type="button" className={styles.delete} onClick={() => deleteAction(action.id)}>
        {t('action.delete')}
      </button>
    </section>
  );
}
