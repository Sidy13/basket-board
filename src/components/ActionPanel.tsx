import { maxStep } from '../domain/steps';
import type { Action, Play } from '../domain/types';
import {
  changeActionsStep,
  deleteActions,
  pickAction,
  selectWholeStep,
  setScreenBarAngle,
  setScreenTarget,
} from '../store/commands';
import { useUiStore } from '../store/uiStore';
import { t } from '../i18n';
import styles from './SelectionPanel.module.css';
import { Icon } from './Icon';

/** Rotation par appui sur un bouton, en degrés (la poignée du terrain est plus fine). */
const TURN = 15;

/**
 * Une ou plusieurs actions sélectionnées (d'une même étape) : ajuster leur numéro d'étape
 * (CLAUDE.md 8.2), les supprimer ; pour un écran seul, choisir sa cible.
 */
export function ActionPanel({ play, actions }: { play: Play; actions: Action[] }) {
  const multiSelect = useUiStore((s) => s.multiSelect);
  const setMultiSelect = useUiStore((s) => s.setMultiSelect);
  const playerOf = new Map(play.players.map((p) => [p.id, p]));
  const steps = Array.from({ length: maxStep(play) + 1 }, (_, i) => i + 1);
  const first = actions[0]!;
  const single = actions.length === 1 ? first : null;
  const ids = actions.map((a) => a.id);
  const inStep = play.actions.filter((a) => a.step === first.step).length;

  const who = (action: Action) => {
    const player = playerOf.get(action.playerId);
    if (action.type === 'pass') {
      return t('action.passTo', {
        from: player?.position ?? '?',
        to: playerOf.get(action.toPlayerId)?.position ?? '?',
      });
    }
    return player ? `${player.position} · ${t(`team.${player.teamId}`)}` : '';
  };
  const title = single
    ? `${t(`action.${single.type}`)} · ${who(single)}`
    : t('action.many', { count: actions.length, step: first.step });

  return (
    <section
      className={styles.panel}
      aria-label={single ? t(`action.${single.type}`) : t('action.manyLabel')}
    >
      <h2 className={styles.title}>{title}</h2>
      {inStep > 1 && (
        <div className={styles.multi}>
          <button
            type="button"
            className={`tap ${styles.compact}`}
            aria-pressed={multiSelect}
            onClick={() => setMultiSelect(!multiSelect)}
          >
            {t('action.multi')}
          </button>
          {actions.length < inStep && (
            <button
              type="button"
              className={`tap ${styles.compact}`}
              onClick={() => selectWholeStep(first.step)}
            >
              {t('action.wholeStep', { count: inStep })}
            </button>
          )}
        </div>
      )}
      {multiSelect && inStep > 1 && (
        <p className={styles.empty}>{t('action.multiHint', { step: first.step })}</p>
      )}
      {!single && (
        <ul className={styles.chosen} aria-label={t('action.manyLabel')}>
          {actions.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                className={`tap ${styles.compact}`}
                aria-label={t('action.unselect', {
                  name: `${t(`action.${a.type}`)} · ${who(a)}`,
                })}
                onClick={() => pickAction(a.id, true)}
              >
                {t(`action.${a.type}`)} · {playerOf.get(a.playerId)?.position ?? '?'}
                <Icon name="close" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <span className={styles.label}>{t(single ? 'action.step' : 'action.stepAll')}</span>
      <div className={styles.steps}>
        {steps.map((step) => (
          <button
            key={step}
            type="button"
            className={`tap ${styles.pos}`}
            aria-pressed={step === first.step}
            onClick={() => changeActionsStep(ids, step)}
          >
            {step}
          </button>
        ))}
      </div>
      {single?.type === 'screen' && (
        <>
          <span className={styles.label}>{t('action.target')}</span>
          <div className={styles.targets} role="group" aria-label={t('action.target')}>
            <button
              type="button"
              className={`tap ${styles.target} ${styles.none}`}
              aria-pressed={!single.targetPlayerId}
              onClick={() => setScreenTarget(single.id, null)}
            >
              {t('action.noTarget')}
            </button>
            {play.players
              .filter((p) => p.id !== single.playerId)
              .map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`tap ${styles.target} ${p.teamId === 'defense' ? styles.defense : ''}`}
                  aria-pressed={single.targetPlayerId === p.id}
                  title={`${t(`team.${p.teamId}`)} · ${t(`position.${p.position}`)}`}
                  onClick={() => setScreenTarget(single.id, p.id)}
                >
                  {p.position}
                </button>
              ))}
          </div>
        </>
      )}
      {single?.type === 'screen' && (
        <>
          <span className={styles.label}>{t('screen.angle')}</span>
          <div className={styles.multi} role="group" aria-label={t('screen.angle')}>
            {[-TURN, TURN].map((turn) => (
              <button
                key={turn}
                type="button"
                className={`tap ${styles.compact}`}
                aria-label={t(turn < 0 ? 'screen.turnLeft' : 'screen.turnRight', { angle: TURN })}
                onClick={() => setScreenBarAngle(single.id, (single.barAngle ?? 0) + turn)}
              >
                <Icon name={turn < 0 ? 'rotateLeft' : 'rotateRight'} size={14} /> {TURN}°
              </button>
            ))}
            <button
              type="button"
              className={`tap ${styles.compact}`}
              aria-pressed={!single.barAngle}
              onClick={() => setScreenBarAngle(single.id, 0)}
            >
              {t('screen.perpendicular')}
            </button>
          </div>
          <p className={styles.empty}>{t('screen.angleHint', { angle: single.barAngle ?? 0 })}</p>
        </>
      )}
      <button type="button" className={`tap ${styles.delete}`} onClick={() => deleteActions(ids)}>
        {single ? t('action.delete') : t('action.deleteMany', { count: actions.length })}
      </button>
    </section>
  );
}
