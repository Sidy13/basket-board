import { availablePositions } from '../domain/rules';
import { POSITIONS } from '../domain/types';
import { deletePlayer, report, toggleBall } from '../store/commands';
import { usePlayStore } from '../store/playStore';
import { useUiStore } from '../store/uiStore';
import { t } from '../i18n';
import { ActionPanel } from './ActionPanel';
import styles from './SelectionPanel.module.css';

export function SelectionPanel() {
  const play = usePlayStore((s) => s.play);
  const changePosition = usePlayStore((s) => s.changePosition);
  const selectedId = useUiStore((s) => s.selectedPlayerId);
  const selectedActionIds = useUiStore((s) => s.selectedActionIds);
  const player = play.players.find((p) => p.id === selectedId);
  const actions = play.actions.filter((a) => selectedActionIds.includes(a.id));

  if (actions.length > 0) return <ActionPanel play={play} actions={actions} />;

  if (!player) {
    return <p className={styles.empty}>{t('selection.none')}</p>;
  }

  const free = new Set(availablePositions(play, player.teamId));
  const hasBall = play.initialBallHolderId === player.id;

  return (
    <section className={styles.panel} aria-label={t('selection.title')}>
      <h2 className={styles.title}>
        {t(`team.${player.teamId}`)} · {player.position} · {t(`position.${player.position}`)}
      </h2>
      <span className={styles.label}>{t('selection.changePosition')}</span>
      <div className={styles.positions}>
        {POSITIONS.map((pos) => (
          <button
            key={pos}
            type="button"
            className={styles.pos}
            aria-pressed={pos === player.position}
            disabled={pos !== player.position && !free.has(pos)}
            onClick={() => report(changePosition(player.id, pos))}
            title={t(`position.${pos}`)}
          >
            {pos}
          </button>
        ))}
      </div>
      {player.teamId === 'offense' && (
        <button
          type="button"
          className={styles.ball}
          aria-pressed={hasBall}
          onClick={() => toggleBall(player.id)}
        >
          {hasBall ? t('selection.hasBall') : t('selection.giveBall')}
        </button>
      )}
      <button type="button" className={styles.delete} onClick={() => deletePlayer(player.id)}>
        {t('selection.delete')}
      </button>
    </section>
  );
}
