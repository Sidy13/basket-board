import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { useDialogStore, type DialogRequest } from '../store/dialogStore';
import styles from './Dialog.module.css';

function DialogBody({ request }: { request: DialogRequest }) {
  const close = useDialogStore((s) => s.close);
  const [text, setText] = useState(request.input?.value ?? '');
  const primary = request.choices.find((c) => c.tone === 'primary') ?? request.choices[0];
  const [checks, setChecks] = useState<Record<string, boolean>>(
    Object.fromEntries((request.checks ?? []).map((c) => [c.id, c.checked])),
  );
  const cancel = () => close({ choice: null, text, checks });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (primary) close({ choice: primary.id, text, checks });
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      cancel();
    }
  };

  return (
    <div
      className={styles.backdrop}
      onPointerDown={(e) => e.target === e.currentTarget && cancel()}
    >
      <form
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        onSubmit={onSubmit}
        onKeyDown={onKeyDown}
      >
        <h2 id="dialog-title" className={styles.title}>
          {request.title}
        </h2>
        {request.message && <p className={styles.message}>{request.message}</p>}
        {request.input && (
          <label className={styles.field}>
            <span>{request.input.label}</span>
            <input
              className={styles.input}
              value={text}
              autoFocus
              readOnly={request.input.readOnly}
              onFocus={request.input.readOnly ? (e) => e.currentTarget.select() : undefined}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
        )}
        {request.checks?.map((c) => (
          <label key={c.id} className={styles.check}>
            <input
              type="checkbox"
              checked={checks[c.id] ?? false}
              onChange={(e) => setChecks((prev) => ({ ...prev, [c.id]: e.target.checked }))}
            />
            <span>{c.label}</span>
          </label>
        ))}
        <div className={styles.choices}>
          {request.choices.map((c, i) => (
            <button
              key={c.id}
              type={c === primary ? 'submit' : 'button'}
              className={`tap ${styles.choice} ${c.tone ? styles[c.tone] : ''}`}
              autoFocus={!request.input && i === 0}
              onClick={c === primary ? undefined : () => close({ choice: c.id, text, checks })}
            >
              {c.label}
            </button>
          ))}
        </div>
      </form>
    </div>
  );
}

/** Boîte de dialogue modale unique, pilotée par dialogStore. */
export function Dialog() {
  const request = useDialogStore((s) => s.request);
  const seq = useDialogStore((s) => s.seq);
  return request ? <DialogBody key={seq} request={request} /> : null;
}
