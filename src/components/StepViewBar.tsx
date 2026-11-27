import { maxStep } from '../domain/steps';
import { clampStepView, type StepView } from '../domain/stepView';
import { usePlayStore } from '../store/playStore';
import { useUiStore } from '../store/uiStore';
import { t } from '../i18n';
import styles from './StepViewBar.module.css';

/** Mise en place : afficher toutes les courbes, une seule étape, la prochaine, ou aucune. */
export function StepViewBar() {
  const play = usePlayStore((s) => s.play);
  const stored = useUiStore((s) => s.stepView);
  const setStepView = useUiStore((s) => s.setStepView);
  if (play.actions.length === 0) return null;
  const view = clampStepView(play, stored);
  const last = maxStep(play);

  const option = (value: StepView, text: string, name: string) => (
    <button
      key={value}
      type="button"
      role="radio"
      aria-checked={view === value}
      aria-label={name}
      title={name}
      className={`tap ${styles.option}`}
      onClick={() => setStepView(value)}
    >
      {text}
    </button>
  );

  return (
    <div className={styles.bar}>
      <span className={styles.label} aria-hidden="true">
        {t('stepView.label')}
      </span>
      <div className={styles.options} role="radiogroup" aria-label={t('stepView.label')}>
        {option('all', t('stepView.all'), t('stepView.all'))}
        {Array.from({ length: last }, (_, i) =>
          option(i + 1, String(i + 1), t('stepView.only', { step: i + 1 })),
        )}
        {option(last + 1, '+', t('stepView.new', { step: last + 1 }))}
        {option('none', t('stepView.none'), t('stepView.noneName'))}
      </div>
    </div>
  );
}
