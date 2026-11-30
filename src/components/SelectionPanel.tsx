import { useEffect, useRef } from 'react';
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

  // La palette peut pousser le panneau hors de vue (portrait, petits écrans) : on l'y amène.
  const key = `${selectedId ?? ''}|${selectedActionIds.join()}`;
  const anchor = useRef<HTMLDivElement>(null);
  const open = useUiStore((s) => s.panels.players);
  useEffect(() => {
    if (key !== '|' && open) anchor.current?.scrollIntoView({ block: 'nearest' });
  }, [key, open]);

  if (actions.length > 0) {
    return (
      <div ref={anchor}>
        <ActionPanel play={play} actions={actions} />
      </div>
    );
  }

  if (!player) {
    return <p className={styles.empty}>{t('selection.none')}</p>;
  }

  const free = new Set(availablePositions(play, player.teamId));
  const hasBall = play.initialBallHolderId === player.id;

  return (
    <section ref={anchor} className={styles.panel} aria-label={t('selection.title')}>
      <h2 className={styles.title}>
        {t(`team.${player.teamId}`)} · {player.position} · {t(`position.${player.position}`)}
      </h2>
      <span className={styles.label}>{t('selection.changePosition')}</span>
      <div className={styles.positions}>
        {POSITIONS.map((pos) => (
          <button
            key={pos}
            type="button"
            className={`tap ${styles.pos}`}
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
          className={`tap ${styles.ball}`}
          aria-pressed={hasBall}
          onClick={() => toggleBall(player.id)}
        >
          {hasBall ? t('selection.hasBall') : t('selection.giveBall')}
        </button>
      )}
      <button
        type="button"
        className={`tap ${styles.delete}`}
        onClick={() => deletePlayer(player.id)}
      >
        {t('selection.delete')}
      </button>
    </section>
  );
}
