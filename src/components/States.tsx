import { Component, useEffect, useState, type ReactNode } from 'react';
import { ApiError } from '../lib/api';
import { useClient } from '../lib/hooks';
import popular from '../data/popular.json';

export function SampleBadge() {
  return <span className="inline-flex shrink-0 items-center rounded-full border border-amber-400 bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">예시 데이터</span>;
}

/** 데이터 묶음: 상자 대신 굵은 위 구분선 + 제목. sample 모드에서는 `예시 데이터` 배지를 단다. */
export function Card({ title, children, aside, className = '' }: { title?: ReactNode; children: ReactNode; aside?: ReactNode; className?: string }) {
  const { mode } = useClient();
  return (
    <section className={`min-w-0 border-t-2 border-ink-900 pt-3 ${className}`}>
      {(title || mode === 'sample' || aside) && (
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          {title && <h3 className="min-w-0 font-serif text-lg font-bold leading-snug text-ink-900">{title}</h3>}
          <div className="flex items-center gap-2">
            {aside}
            {mode === 'sample' && <SampleBadge />}
          </div>
        </div>
      )}
      {children}
    </section>
  );
}

/** table: 순번·이름·숫자 칸이 있는 목록/표 자리, block: 그 밖 */
export function Loading({ label = '불러오는 중', shape = 'block' }: { label?: string; shape?: 'block' | 'table' }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 1500);
    return () => clearTimeout(t);
  }, []);
  return (
    <div aria-busy="true" role="status" aria-live="polite" className="space-y-3 py-2">
      <span className="sr-only">{label}</span>
      {shape === 'table' ? (
        <div className="divide-y divide-ink-200 border-y border-ink-300">
          {[0, 1, 2].map((i) => (
            <div key={i} className="grid animate-pulse grid-cols-[2.5rem_1fr_1fr] gap-4 py-4 motion-reduce:animate-none">
              <div className="h-8 bg-ink-200" />
              <div className="space-y-2">
                <div className="h-4 w-4/5 bg-ink-200" />
                <div className="h-3 w-3/5 bg-ink-100" />
              </div>
              <div className="space-y-2">
                <div className="h-3 bg-ink-100" />
                <div className="h-3 w-2/3 bg-ink-100" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="h-4 w-2/3 animate-pulse bg-ink-200 motion-reduce:animate-none" />
          <div className="h-4 w-1/2 animate-pulse bg-ink-200 motion-reduce:animate-none" />
          <div className="h-24 w-full animate-pulse bg-ink-100 motion-reduce:animate-none" />
        </>
      )}
      {slow && (
        <p role="status" aria-live="polite" className="border border-amber-400 bg-amber-50 p-2 text-sm text-amber-950">
          응답이 평소보다 늦습니다(1.5초 이상). GenRank.com API를 기다리는 중입니다 — 느리면 저장해 둔 지난 응답을 대신 보여 줍니다. 이 화면은 그대로 둬도 됩니다.
        </p>
      )}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="border border-dashed border-ink-300 p-4 text-sm text-ink-700">
      <p>{children}</p>
      <p className="mt-2 text-xs text-ink-600">
        대신 인기 업종으로 보기:{' '}
        {popular.categories.map((c, i) => (
          <span key={c.key}>
            {i > 0 && ' · '}
            <a href={`/c/${c.key}`} className="underline decoration-ink-300 underline-offset-2 hover:text-accent-800">
              {c.name_ko}
            </a>
          </span>
        ))}
        {' '}· <a href="/" className="underline decoration-ink-300 underline-offset-2 hover:text-accent-800">내 브랜드 검색</a>
      </p>
    </div>
  );
}

export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return '데이터를 처리하는 중 문제가 생겼습니다. 다시 시도해 주세요.';
  const { status, code } = error;
  if (status === 401 || status === 403) return `GenRank.com API 키가 없거나 유효하지 않습니다 (${status}). 서버의 GENRANK_API_KEY를 확인해 주세요.`;
  if (code === 'QUOTA_EXCEEDED') return '오늘/이번 달 GenRank.com API 한도를 다 썼습니다. 표시된 시간 후 다시 시도해 주세요.';
  if (status === 429) return 'GenRank.com API 호출이 잠시 너무 많습니다(분당 한도).';
  if (code === 'WEEK_NOT_MEASURED') return '이 주는 아직 측정되지 않았습니다. 다른 주를 선택해 주세요.';
  if (status === 404) return '이 카테고리/주에는 데이터가 없습니다.';
  if (status === 400) return '요청 형식이 올바르지 않습니다. 다른 카테고리를 선택해 주세요.';
  if (status === 0 || status >= 500) return 'GenRank.com API가 잠시 응답하지 않습니다. 잠시 후 다시 시도해 주세요.';
  return `GenRank.com API 오류가 발생했습니다 (${status}).`;
}

export function ErrorView({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const retryAfter = error instanceof ApiError ? error.retryAfter : null;
  const [left, setLeft] = useState(retryAfter ?? 0);
  useEffect(() => {
    if (!left) return;
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  const notFound = error instanceof ApiError && error.status === 404;
  return (
    <div role="alert" className={`border p-4 text-sm ${notFound ? 'border-ink-300 text-ink-800' : 'border-accent-300 bg-accent-50 text-accent-900'}`}>
      <p>{errorMessage(error)}</p>
      {left > 0 && <p className="mt-1 font-semibold">{left}초 후 다시 시도할 수 있습니다.</p>}
      {onRetry && !notFound && (
        <button type="button" onClick={onRetry} disabled={left > 0} className="mt-3 min-h-11 bg-ink-900 px-4 text-sm font-semibold text-paper-light disabled:cursor-not-allowed disabled:bg-ink-400">
          잠시 후 다시 시도
        </button>
      )}
    </div>
  );
}

/** 최신 응답 대신 저장본을 보여 줄 때(브라우저 저장본이든 서버 에지 저장본이든) 같은 말로 알린다 */
export function StaleNotice({ error }: { error?: ApiError }) {
  if (!error) return null;
  const why = error.code === 'SERVER_STALE' ? 'GenRank.com API가 잠시 응답하지 않거나 호출 한도에 걸렸습니다.' : errorMessage(error);
  return (
    <p role="status" className="mb-3 border border-amber-400 bg-amber-50 p-2 text-xs text-amber-900">
      <strong>잠시 전 데이터</strong> — {why} 최신 응답 대신 이전에 저장한 GenRank.com 응답을 표시합니다. 숫자는 저장 당시 그대로입니다.
    </p>
  );
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="mx-auto max-w-xl p-6 text-center">
        <h2 className="text-lg font-bold">화면을 그리는 중 문제가 생겼습니다.</h2>
        <p className="mt-2 text-sm text-ink-700">새로고침하거나 다른 업종을 선택해 주세요.</p>
        <button type="button" className="mt-4 min-h-11 bg-ink-900 px-4 text-paper-light" onClick={() => window.location.assign(window.location.pathname)}>
          처음으로
        </button>
      </div>
    );
  }
}
