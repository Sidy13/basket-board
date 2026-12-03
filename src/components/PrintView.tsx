import { createPortal } from 'react-dom';
import { printPages } from '../domain/printPages';
import { stepNote } from '../domain/steps';
import { usePrintStore } from '../store/printStore';
import { useUiStore } from '../store/uiStore';
import { t } from '../i18n';
import { StaticBoard } from './StaticBoard';
import { StepLegend } from './StepLegend';

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' });

/**
 * Document imprimé (export PDF) : couverture et sommaire pour un playbook, puis **une page par
 * étape** de chaque système (titre, terrain, description de l'étape ; l'explication du système
 * sur sa première page). Invisible à l'écran (voir global.css).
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
      {printPages(job.plays).map(({ play, step, stepCount, systemIndex }, i, pages) => {
        const first = i === 0 || pages[i - 1]!.systemIndex !== systemIndex;
        const notes = first ? play.notes : undefined;
        const note = step === null ? null : stepNote(play, step);
        return (
          <section
            key={`${play.id}:${step}`}
            className={`print-page ${notes || note ? 'print-with-notes' : ''}`}
            data-print-page={play.id}
            data-print-step={step ?? 0}
          >
            <header className="print-header">
              <h2>{play.title || t('library.untitled')}</h2>
              {job.cover && (
                <span className="print-muted">
                  {t('print.page', { n: systemIndex + 1, total })}
                </span>
              )}
            </header>
            {step !== null && (
              <p className="print-step">{t('playback.stepOf', { step, total: stepCount })}</p>
            )}
            <div className="print-board">
              <StaticBoard play={play} step={step} tokenStyle={tokenStyle} />
            </div>
            <StepLegend play={{ ...play, actions: play.actions.filter((a) => a.step === step) }} />
            {note && (
              <>
                <h3>{t('print.stepNote')}</h3>
                <p className="print-notes">{note}</p>
              </>
            )}
            {notes && (
              <>
                <h3>{t('print.notes')}</h3>
                <p className="print-notes">{notes}</p>
              </>
            )}
          </section>
        );
      })}
    </div>,
    document.body,
  );
}
