import { useEffect, useRef, useState } from 'react';

/** 복사 버튼 + 결과 안내(aria-live). 글은 누른 순간의 값으로 만든다 */
export function CopyButton({
  text,
  label,
  done,
  fail = '복사하지 못했습니다. 브라우저의 클립보드 권한을 확인해 주세요.',
  disabled = false,
}: {
  text: () => string;
  label: string;
  done: string;
  fail?: string;
  disabled?: boolean;
}) {
  const [msg, setMsg] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    let m = done;
    try {
      await navigator.clipboard.writeText(text());
    } catch {
      m = fail;
    }
    setMsg(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(''), 4000);
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <button type="button" onClick={() => void copy()} disabled={disabled} className="min-h-11 border border-ink-900 px-3 text-sm font-semibold hover:bg-ink-900 hover:text-paper-light disabled:cursor-not-allowed disabled:border-ink-400 disabled:text-ink-500 disabled:hover:bg-transparent">
        {label}
      </button>
      <span role="status" aria-live="polite" className="text-xs text-ink-700">
        {msg}
      </span>
    </span>
  );
}
