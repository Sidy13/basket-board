import { createPortal } from 'react-dom';
import { usePrintStore } from '../store/printStore';
import { useUiStore } from '../store/uiStore';
import { t } from '../i18n';
import { StaticBoard } from './StaticBoard';
import { StepLegend } from './StepLegend';

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' });

/**
 * Document imprimé (export PDF) : couverture et sommaire pour un playbook, puis une page par
 * ardoise (titre, terrain, légende des étapes). Invisible à l'écran (voir global.css).
 */
export function PrintView() {
  const job = usePrintStore((s) => s.job);
  const tokenStyle = useUiStore((s) => s.tokenStyle);
  if (!job) return null;
  const total = job.plays.length;
  return createPortal(
    <div className="print-root" data-print-root="">
      {job.cover && (
        <section className="print-page print-cover" data-print-page="cover">
          <h1>{job.title}</h1>
          <p className="print-muted">
            {t('print.count', { count: total })} ·{' '}
            {t('print.date', { date: dateFormat.format(new Date()) })}
          </p>
          <h2>{t('print.contents')}</h2>
          <ol className="print-contents">
            {job.plays.map((p) => (
              <li key={p.id}>{p.title || t('library.untitled')}</li>
            ))}
          </ol>
        </section>
      )}
      {job.plays.map((play, i) => (
        <section key={play.id} className="print-page" data-print-page={play.id}>
          <header className="print-header">
            <h2>{play.title || t('library.untitled')}</h2>
            {job.cover && (
              <span className="print-muted">{t('print.page', { n: i + 1, total })}</span>
            )}
          </header>
          <div className="print-board">
            <StaticBoard play={play} tokenStyle={tokenStyle} />
          </div>
          <h3>{t('print.steps')}</h3>
          <StepLegend play={play} />
          {play.notes && (
            <>
              <h3>{t('print.notes')}</h3>
              <p className="print-notes">{play.notes}</p>
            </>
          )}
        </section>
      ))}
    </div>,
    document.body,
  );
}
