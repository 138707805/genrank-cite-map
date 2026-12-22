import { useEffect, useMemo, useState } from 'react';
import { weekLabel } from '../lib/week';
import { agreementLabel, splitHeadline, splitReason, type SplitsFile } from '../lib/splits';
import { GrLink } from './Links';

// 첫 로드 때의 주소(?split=업종key)는 useRoute가 주소를 정리하기 전에 미리 담아 둔다
const initialSplitKey = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('split') : null;

/** 「AI 6곳 딴소리 지도」 — 같은 질문에 AI 6곳이 서로 다른 1위를 꼽는 업종과 갈린 이유(인용 출처 차이) */
export function SplitMap({ data }: { data: SplitsFile }) {
  const list = data.categories;
  const byKey = useMemo(() => new Map(list.map((c, i) => [c.key, i])), [list]);
  const [idx, setIdx] = useState(() => (initialSplitKey && byKey.has(initialSplitKey) ? byKey.get(initialSplitKey)! : 0));
  // ?split= 주소로 들어오면 그 업종을 연다
  useEffect(() => {
    const onPop = () => {
      const q = new URLSearchParams(window.location.search).get('split');
      if (q && byKey.has(q)) setIdx(byKey.get(q)!);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [byKey]);
  if (!list.length) return null;
  const c = list[Math.min(idx, list.length - 1)];
  const next = () => setIdx((i) => (i + 1) % list.length);
  const week = weekLabel(data.meta.week_start);
  const methodology = data.meta.methodology_version;

  return (
    <section aria-labelledby="splitmap-title" className="border-2 border-ink-900 bg-paper-light">
      {/* 머리: 검은 띠 + 합의율 큰 숫자 */}
      <div className="bg-ink-900 px-4 py-4 text-paper-light sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0 flex-1 basis-72">
            <p className="text-xs font-semibold tracking-wide text-accent-200">
              AI 6곳 딴소리 지도 <span className="text-ink-300">·</span> 측정 주 {week}
              {methodology && (
                <>
                  {' '}
                  <span className="text-ink-300">·</span> 방법론 v{methodology}
                </>
              )}
            </p>
            <h2 id="splitmap-title" aria-live="polite" className="mt-1 text-balance font-serif text-2xl font-bold leading-snug sm:text-3xl">
              {splitHeadline(c)}
            </h2>
            <p className="mt-1 text-sm text-ink-100">
              같은 업종·같은 주 질문인데 AI 서비스마다 가장 많이 언급한 1위 브랜드가 다릅니다.
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="font-serif text-5xl font-bold leading-none tabular-nums sm:text-6xl" aria-label={`합의 ${agreementLabel(c)}`}>
              {c.agreement}
              <span className="text-2xl text-ink-300 sm:text-3xl">/{c.counted}</span>
            </p>
            <p className="mt-1 text-xs font-semibold text-accent-200">같은 1위를 꼽은 AI</p>
          </div>
        </div>
      </div>

      {/* 숫자 3개 */}
      <dl className="grid grid-cols-3 divide-x divide-ink-300 border-b border-ink-300 bg-paper-dark text-center">
        <div className="px-2 py-2">
          <dt className="text-[11px] font-semibold text-ink-600">서로 다른 1위</dt>
          <dd className="font-serif text-xl font-bold tabular-nums sm:text-2xl">{c.distinct_leaders}곳</dd>
        </div>
        <div className="px-2 py-2">
          <dt className="text-[11px] font-semibold text-ink-600">1위를 가른 인용 출처</dt>
          <dd className="font-serif text-xl font-bold tabular-nums sm:text-2xl">{c.distinct_sources}곳</dd>
        </div>
        <div className="px-2 py-2">
          <dt className="text-[11px] font-semibold text-ink-600">서로 다른 1위 묶음</dt>
          <dd className="font-serif text-xl font-bold tabular-nums sm:text-2xl">{c.distinct_sets}가지</dd>
        </div>
      </dl>

      {/* AI 6곳 × 1위 브랜드 × 1위 인용 출처 */}
      <div className="px-4 pt-3 sm:px-6">
        <div className="hidden grid-cols-[2rem_minmax(0,10.5rem)_minmax(0,1fr)_minmax(0,13rem)] gap-x-3 border-b border-ink-300 pb-1 text-[11px] font-semibold text-ink-600 sm:grid">
          <span>#</span>
          <span>AI 서비스</span>
          <span>1위로 꼽은 브랜드 (언급 수)</span>
          <span>1위를 고른 인용 출처 (인용 응답)</span>
        </div>
        <ol className="divide-y divide-ink-200">
          {c.surfaces.map((s, i) => (
            <li key={s.model_id} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-2 gap-y-1 py-2.5 sm:grid-cols-[2rem_minmax(0,10.5rem)_minmax(0,1fr)_minmax(0,13rem)] sm:gap-x-3 sm:items-baseline">
              <span className="row-span-2 font-serif text-lg font-bold leading-none text-accent-700 tabular-nums sm:row-span-1" aria-hidden>
                {i + 1}
              </span>
              <p className="min-w-0 text-sm font-bold leading-snug text-ink-900">{s.name}</p>
              <div className="col-start-2 min-w-0 sm:col-start-3">
                {s.tops.length ? (
                  <p className="text-sm leading-snug text-ink-900">
                    {s.tops.map((t, j) => (
                      <span key={t.name}>
                        {j > 0 && <span className="text-ink-400"> · </span>}
                        <span className="font-semibold">{t.name}</span>
                        <span className="text-xs text-ink-600"> {t.mentions}회</span>
                      </span>
                    ))}
                    {s.tops.length > 1 && <span className="ml-1 text-xs text-ink-600">(공동 1위)</span>}
                  </p>
                ) : (
                  <p className="text-sm text-ink-600">이번 주 1위 없음 — 브랜드 언급·인용 0건</p>
                )}
              </div>
              <p className="col-start-2 min-w-0 text-xs text-ink-700 sm:col-start-4">
                {s.sources.length ? (
                  <>
                    <span className="break-all font-semibold text-ink-800">{s.sources[0].domain}</span>
                    <span className="text-ink-600"> {s.sources[0].responses}건</span>
                    {s.sources[1] && (
                      <span className="text-ink-600">
                        {' '}
                        · <span className="break-all">{s.sources[1].domain}</span> {s.sources[1].responses}건
                      </span>
                    )}
                  </>
                ) : (
                  '인용 출처 없음'
                )}
              </p>
            </li>
          ))}
        </ol>
      </div>

      {/* 왜 갈렸나 */}
      <div className="mx-4 mt-3 border-l-4 border-accent-600 bg-accent-50 px-3 py-2 sm:mx-6">
        <p className="text-xs font-bold text-accent-800">왜 갈렸나 — 1위를 고른 근거가 된 인용 출처</p>
        <p className="mt-0.5 break-words text-sm leading-relaxed text-ink-800">{splitReason(c)}</p>
      </div>

      {/* 조작: 다른 충돌 업종 보기 + 업종 칩 */}
      <div className="px-4 pb-4 pt-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={next} className="min-h-11 bg-ink-900 px-4 text-sm font-semibold text-paper-light hover:bg-accent-800">
            다른 충돌 업종 보기 →
          </button>
          <span className="text-xs text-ink-600">
            업종을 누르면 AI 6곳 합의율과 갈린 이유가 바로 바뀝니다 ({idx + 1}/{list.length})
          </span>
        </div>
        <div role="group" aria-label="충돌 업종 고르기" className="mt-3 flex flex-wrap gap-1.5">
          {list.map((x, i) => {
            const on = i === idx;
            return (
              <button
                key={x.key}
                type="button"
                aria-pressed={on}
                onClick={() => setIdx(i)}
                className={`min-h-9 border px-2 py-1 text-xs font-semibold leading-tight ${on ? 'border-ink-900 bg-ink-900 text-paper-light' : 'border-ink-400 text-ink-800 hover:border-ink-900 hover:bg-paper-dark'}`}
              >
                {x.name_ko} <span className={on ? 'text-accent-200' : 'text-accent-800'}>{agreementLabel(x)}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <a href={c.app_href} className="min-h-11 content-center font-semibold underline decoration-ink-300 underline-offset-2 hover:text-accent-800">
            이 업종 AI별 언급 비교 →
          </a>
          <GrLink href={c.genrank_href} className="min-h-11 content-center">
            {c.name_ko} 원본 데이터
          </GrLink>
        </p>
        <p className="text-xs text-ink-600">
          합의율 {agreementLabel(c)} = {c.counted}곳 중 같은 1위 묶음(공동 1위 포함)을 꼽은 최대 AI 수
          {c.counted < 6 ? ` · 이번 주 브랜드를 언급한 AI ${c.counted}곳 기준` : ''} · 출처: GenRank.com API v2 응답
          {c.window_from && c.window_to ? ` (${c.window_from}~${c.window_to} matrix·이번 주 citations)` : ''} · 지어낸 수치 없음
        </p>
      </div>
    </section>
  );
}
