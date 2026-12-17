'use client';

import { useEffect, useRef, useState } from 'react';

export default function CopyLinkButton({
  value,
  label = 'Copy',
  copiedLabel = 'Copied',
  failedLabel = 'Select the text below to copy',
  primary = false,
}: {
  value: string;
  label?: string;
  copiedLabel?: string;
  failedLabel?: string;
  primary?: boolean;
}) {
  const [result, setResult] = useState<'ok' | 'failed' | ''>('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copyLink() {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(value);
      setResult('ok');
      timer.current = setTimeout(() => setResult(''), 1800);
    } catch {
      setResult('failed');
    }
  }
  return (
    <>
      <button
        className={primary ? 'copy-button primary' : 'copy-button'}
        aria-live="polite"
        type="button"
        onClick={copyLink}
      >
        {result === 'ok' ? copiedLabel : label}
      </button>
      {result === 'failed' ? (
        <label className="field copy-fallback">
          {failedLabel}
          <textarea
            value={value}
            onFocus={(event) => event.currentTarget.select()}
            readOnly
            rows={3}
          />
        </label>
      ) : null}
    </>
  );
}
