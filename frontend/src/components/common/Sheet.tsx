import { useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useSheet } from '../../hooks/useSheet';
import { useT } from '../../i18n/context';
import { PlusIcon } from '../Icons';

/**
 * A few fields for one thing: a sheet from the bottom that a finger pulls down again by its head,
 * in a wide window a pane in the middle. Escape, the cross and a tap beside it close it as well.
 * The focus returns to the button that opened it (native <dialog>).
 */
export function Sheet({
  label,
  name,
  title,
  text,
  fields = false,
  locked = false,
  onClose,
  children,
}: {
  /** The whole name for screen readers: "Note: Read, Tuesday, November 24" */
  label: string;
  /** What it is about, small: "Note" */
  name: string;
  /** Whose it is, large: "Read" */
  title: string;
  text?: ReactNode;
  /** The first field gets the focus instead of the heading */
  fields?: boolean;
  /** While something is being saved, nothing closes it */
  locked?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useT();
  const id = useId();
  const { dialog, panel, head, heading, close } = useSheet(onClose, { fields });
  const { ref, onCancel, onClick } = dialog;
  return createPortal(
    <dialog
      ref={ref}
      className="sheet"
      aria-label={label}
      aria-describedby={text ? id : undefined}
      onCancel={(event) => (locked ? event.preventDefault() : onCancel(event))}
      onClick={(event) => {
        if (!locked) onClick(event);
      }}
    >
      <div className="panel" ref={panel}>
        <div className="grab" {...(locked ? {} : head)}>
          <div className="sheet-head">
            <h2 ref={heading} tabIndex={-1}>{name}</h2>
            <button type="button" className="icon-button close" aria-label={t('common.close')} disabled={locked} onClick={close}>
              <PlusIcon />
            </button>
          </div>
          <p className="big">{title}</p>
          {text && <p className="text" id={id}>{text}</p>}
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </dialog>,
    document.body,
  );
}
