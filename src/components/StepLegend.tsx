import { stepGroups } from '../domain/steps';
import type { Action, Play, Player } from '../domain/types';
import { t } from '../i18n';
import styles from './StepLegend.module.css';

function who(p: Player | undefined): string {
  if (!p) return '?';
  return p.teamId === 'defense' ? t('legend.defense', { position: p.position }) : p.position;
}

function describe(a: Action, playerOf: Map<string, Player>): string {
  const player = who(playerOf.get(a.playerId));
  switch (a.type) {
    case 'move':
      return t('legend.move', { player });
    case 'dribble':
      return t('legend.dribble', { player });
    case 'pass':
      return t('legend.pass', { from: player, to: who(playerOf.get(a.toPlayerId)) });
    case 'shot':
      return t('legend.shot', { player });
    case 'screen':
      return a.targetPlayerId
        ? t('legend.screenOn', { player, target: who(playerOf.get(a.targetPlayerId)) })
        : t('legend.screen', { player });
  }
}

/** Légende écrite des étapes, sous l'ardoise imprimée : ce que fait chaque joueur à chaque numéro. */
export function StepLegend({ play }: { play: Play }) {
  const groups = stepGroups(play);
  const playerOf = new Map(play.players.map((p) => [p.id, p]));
  if (groups.length === 0) return <p className={styles.empty}>{t('print.noSteps')}</p>;
  return (
    <ol className={styles.legend} aria-label={t('print.steps')}>
      {groups.map((g) => (
        <li key={g.step} className={styles.step}>
          <span className={styles.number}>{g.step}</span>
          <span>{g.actions.map((a) => describe(a, playerOf)).join(' · ')}</span>
        </li>
      ))}
    </ol>
  );
}
