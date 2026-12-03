import { useRef, useState } from 'react';
import { usePlayStore } from '../store/playStore';
import { t } from '../i18n';
import styles from './StepNote.module.css';

const MAX_LENGTH = 1000;

/**
 * Note écrite d'une étape (règle 46), dans sa carte de la colonne des étapes. Sans note : un
 * bouton « Ajouter une note ». Avec : le texte, qu'on touche pour le modifier. La saisie est
 * validée en quittant le champ (une seule entrée d'historique) ; Échap l'annule.
 */
export function StepNote({ step, note }: { step: number; note: string | null }) {
  const [draft, setDraft] = useState<string | null>(null);
  /** Échap : on quitte le champ sans écrire, même si le blur qui suit validerait. */
  const cancelled = useRef(false);

  const open = () => {
    cancelled.current = false;
    setDraft(note ?? '');
  };
  const commit = () => {
    const text = draft;
    setDraft(null);
    if (cancelled.current || text === null) return;
    usePlayStore.getState().setStepNote(step, text);
  };

  if (draft !== null) {
    return (
      <div className={styles.note}>
        <textarea
          className={styles.field}
          value={draft}
          rows={3}
          maxLength={MAX_LENGTH}
          autoFocus
          aria-label={t('stepNote.label', { step })}
          aria-describedby={`step-note-hint-${step}`}
          placeholder={t('stepNote.placeholder')}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              cancelled.current = true;
              e.currentTarget.blur();
            } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
        />
        <span id={`step-note-hint-${step}`} className={styles.hint}>
          {t('stepNote.hint')}
        </span>
      </div>
    );
  }

  return note ? (
    <button
      type="button"
      className={`tap ${styles.text}`}
      data-step-note={step}
      aria-label={t('stepNote.edit', { step })}
      onClick={open}
    >
      {note}
    </button>
  ) : (
    <button type="button" className={`tap ${styles.add}`} onClick={open}>
      + {t('stepNote.add')}
    </button>
  );
}
