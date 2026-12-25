import { useState } from 'react';
import { useT } from '../../i18n/context';

/** One of several values to take elsewhere, each with its own button; a single link is a CopyField. */
export function CopyRow({ label, value }: { label: string; value: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const take = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="copy-row">
      <span className="copy-label">{label}</span>
      <code>{value}</code>
      <button type="button" className="button small" onClick={() => void take()}>
        {copied ? t('common.copied') : t('common.copy')}
        <span className="sr-only">: {label}</span>
      </button>
    </div>
  );
}
