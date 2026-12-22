import { useId, useRef, useState } from 'react';
import { useClient } from '../lib/hooks';
import { categoryRoute } from '../lib/route';
import { rankResults, type EntitySearchResponse, type SearchEntity } from '../lib/entitySearch';
import { AppLink } from './Links';
import { errorMessage } from './States';

type State = { status: 'idle' } | { status: 'loading'; q: string } | { status: 'done'; q: string; items: SearchEntity[] } | { status: 'error'; q: string; message: string; retry: boolean };

const rate = (e: SearchEntity) => e.score_summary?.inclusion_rate_4w;

/** 첫 화면: "내 브랜드 이름 입력" → GenRank.com 브랜드 검색 → 주 업종의 격차 진단(me=내 브랜드)으로 바로 간다.
 *  입력마다 부르지 않고 Enter·버튼을 눌렀을 때만 1회 부른다(API 한도). */
export function BrandSearch() {
  const client = useClient();
  const inputId = useId();
  const [query, setQuery] = useState('');
  const [state, setState] = useState<State>({ status: 'idle' });
  const seq = useRef(0);

  const run = async () => {
    const q = query.trim();
    if (!q) return;
    const n = ++seq.current;
    setState({ status: 'loading', q });
    try {
      const r = await client.get<EntitySearchResponse>('entities/search', { language: 'ko', q: q.slice(0, 100), limit: 20 });
      if (n === seq.current) setState({ status: 'done', q, items: rankResults(r.data.entities) });
    } catch (e) {
      if (n === seq.current) setState({ status: 'error', q, message: client.mode === 'sample' ? '예시 데이터(?sample=1)에는 브랜드 검색이 없습니다. 아래에서 업종을 골라 주세요.' : errorMessage(e), retry: client.mode !== 'sample' });
    }
  };

  return (
    <section aria-labelledby={`${inputId}-h`} className="space-y-3 border-b-2 border-ink-900 pb-5">
      <h2 id={`${inputId}-h`} className="font-serif text-2xl font-bold leading-tight">
        내 브랜드, AI 추천에서 누구에게 밀리고 있나
      </h2>
      <form
        role="search"
        aria-label="내 브랜드 검색"
        onSubmit={(e) => {
          e.preventDefault();
          void run();
        }}
      >
        <label htmlFor={inputId} className="mb-1 block text-sm font-semibold text-ink-800">
          내 브랜드 이름 입력
        </label>
        <div className="flex gap-2">
          <input
            id={inputId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="예: 유디치과, 맘스터치, TVING"
            autoComplete="off"
            enterKeyHint="search"
            className="min-h-11 min-w-0 flex-1 border-0 border-b-2 border-ink-900 bg-paper-light px-3 text-base focus:border-accent-700 focus:outline-none"
          />
          <button type="submit" disabled={!query.trim() || state.status === 'loading'} className="min-h-11 shrink-0 bg-ink-900 px-4 text-sm font-semibold text-paper-light disabled:bg-ink-400">
            찾기
          </button>
        </div>
        <p className="mt-1 text-xs text-ink-600">한글·영문 이름 모두 됩니다. 고르면 그 브랜드가 순위에 오른 업종에서 1위와의 출처 격차와 이번 주 할 일을 바로 보여 줍니다.</p>
      </form>

      <div aria-live="polite">
        {state.status === 'loading' && (
          <p role="status" className="text-sm text-ink-700">
            “{state.q}” 찾는 중…
          </p>
        )}
        {state.status === 'error' && (
          <div role="alert" className="border border-accent-300 bg-accent-50 p-3 text-sm text-accent-900">
            <p>{state.message}</p>
            {state.retry && (
              <button type="button" onClick={() => void run()} className="mt-2 min-h-11 border border-accent-700 px-3 font-medium text-accent-800 hover:bg-accent-100">
                다시 찾기
              </button>
            )}
          </div>
        )}
        {state.status === 'done' && state.items.length === 0 && (
          <p className="border border-dashed border-ink-400 bg-paper-light p-3 text-sm text-ink-700">
            “{state.q}”와 일치하는 브랜드를 GenRank.com에서 찾지 못했습니다. 다른 표기(한글·영문, 띄어쓰기)로 찾거나 아래에서 업종을 골라 주세요.
          </p>
        )}
        {state.status === 'done' && state.items.length > 0 && (
          <ul className="divide-y divide-ink-200 border border-ink-300 bg-paper-light" aria-label={`“${state.q}” 브랜드 검색 결과`}>
            {state.items.map((e) => {
              const [main, ...rest] = e.categories;
              const r = rate(e);
              return (
                <li key={e.id} className="px-3 py-2">
                  {main ? (
                    <AppLink to={categoryRoute(main.key, { view: 'gap', me: e.id })} className="flex min-h-11 w-full flex-wrap items-baseline gap-x-2 hover:text-accent-800">
                      <span className="font-semibold underline decoration-ink-300 underline-offset-2">{e.name}</span>
                      <span className="text-sm text-ink-700">{main.name_ko}</span>
                      {r != null && <span className="text-xs text-ink-600">최근 4주 AI 답변 포함률 {Math.round(r * 1000) / 10}%</span>}
                    </AppLink>
                  ) : (
                    <p className="flex min-h-11 flex-wrap items-baseline gap-x-2">
                      <span className="font-semibold">{e.name}</span>
                      <span className="text-sm text-ink-600">아직 순위에 오른 업종 없음{e.type ? ` · ${e.type}` : ''}</span>
                    </p>
                  )}
                  {rest.length > 0 && (
                    <p className="text-xs text-ink-700">
                      다른 업종:{' '}
                      {rest.map((c, i) => (
                        <span key={c.key}>
                          {i > 0 && ', '}
                          <AppLink to={categoryRoute(c.key, { view: 'gap', me: e.id })} className="inline-block py-1 underline decoration-ink-300">
                            {c.name_ko}
                          </AppLink>
                        </span>
                      ))}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
