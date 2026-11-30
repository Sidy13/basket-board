import { useUiStore, type SidePanel } from '../store/uiStore';
import { t } from '../i18n';
import styles from './PanelTab.module.css';

/**
 * Onglet au bord du terrain qui ouvre ou ferme un panneau latéral (tablette). L'onglet Joueurs
 * signale qu'un joueur ou une action est sélectionné : ses réglages sont dans ce panneau.
 */
export function PanelTab({ panel }: { panel: SidePanel }) {
  const open = useUiStore((s) => s.panels[panel]);
  const setPanel = useUiStore((s) => s.setPanel);
  const selected = useUiStore((s) => s.selectedPlayerId !== null || s.selectedActionIds.length > 0);
  const alert = panel === 'players' && selected;
  const label = t(alert ? 'panel.settings' : `panel.${panel}`);
  const left = panel === 'players';
  // Chevron vers le terrain pour ouvrir, vers le bord pour fermer.
  const chevron = left === open ? '‹' : '›';

  return (
    <button
      type="button"
      className={`${styles.tab} ${left ? styles.left : styles.right}`}
      aria-expanded={open}
      aria-controls={`panel-${panel}`}
      aria-label={t(open ? 'panel.close' : 'panel.open', { name: label })}
      data-panel-tab={panel}
      onClick={() => setPanel(panel, !open)}
    >
      <span className={styles.face}>
        {alert && <span className={styles.dot} data-panel-dot="" />}
        <span className={styles.label}>{label}</span>
        <span aria-hidden="true">{chevron}</span>
      </span>
    </button>
  );
}
