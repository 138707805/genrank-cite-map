import { useId, useRef, useState } from 'react';
import { useClient } from '../lib/hooks';
import { rankResults, type EntitySearchResponse, type SearchEntity } from '../lib/entitySearch';
import { robotsPatch } from '../lib/diagnosis';
import { siteReadiness, type SiteReadiness } from '../lib/gap';
import { categoryRoute } from '../lib/route';
import { errorMessage } from './States';
import { AppLink } from './Links';
import { CopyButton } from './CopyButton';
import type { OverviewResponse } from '../lib/types';

type CheckState =
  | { status: 'idle' }
  | { status: 'searching'; q: string }
  | { status: 'pick'; q: string; items: SearchEntity[] }
  | { status: 'loading'; entity: SearchEntity }
  | { status: 'done'; entity: SearchEntity; ov: OverviewResponse; site: SiteReadiness | null; cats: { key: string; name_ko: string; rank?: number }[] }
  | { status: 'error'; message: string; retry: () => void };

/** 첫 화면: 내 사이트(브랜드) 이름을 넣으면 GenRank.com의 entity.site 판독으로 닫힌 AI 크롤러를 찾고 robots.txt Allow 패치를 바로 복사하게 한다 */
export function CrawlerCheck() {
  const client = useClient();
  const inputId = useId();
  const [query, setQuery] = useState('');
  const [state, setState] = useState<CheckState>({ status: 'idle' });
  const seq = useRef(0);

  const search = async (qRaw: string) => {
    const q = qRaw.trim();
    if (!q) return;
    const n = ++seq.current;
    setState({ status: 'searching', q });
    try {
      const r = await client.get<EntitySearchResponse>('entities/search', { language: 'ko', q: q.slice(0, 100), limit: 10 });
      if (n !== seq.current) return;
      const items = rankResults(r.data.entities).slice(0, 5);
      if (!items.length) {
        setState({ status: 'error', message: `“${q}”와 일치하는 브랜드를 GenRank.com에서 찾지 못했습니다. 다른 표기(한글·영문)로 찾거나 아래 「내 브랜드 검색」에서 업종을 골라 주세요.`, retry: () => void search(q) });
        return;
      }
      if (items.length === 1) void check(items[0], n);
      else setState({ status: 'pick', q, items });
    } catch (e) {
      if (n === seq.current) setState({ status: 'error', message: client.mode === 'sample' ? '예시 데이터(?sample=1)에는 브랜드 검색이 없습니다.' : errorMessage(e), retry: () => void search(q) });
    }
  };

  const check = async (entity: SearchEntity, outer = ++seq.current) => {
    const n = outer;
    seq.current = n;
    setState({ status: 'loading', entity });
    try {
      const r = await client.get<OverviewResponse>(`entities/${entity.id}/overview`, { language: 'ko' });
      if (seq.current !== n) return;
      const ov = r.data;
      const site = siteReadiness(ov.entity.site ?? null);
      const cats = [...ov.categories].sort((a, b) => (a.rank ?? 9999) - (b.rank ?? 9999)).slice(0, 4);
      setState({ status: 'done', entity, ov, site, cats });
    } catch (e) {
      if (seq.current === n) setState({ status: 'error', message: errorMessage(e), retry: () => void check(entity, n) });
    }
  };

  const r = state.status === 'done' ? state.site : null;
  const patch = r ? robotsPatch(r) : null;
  const aiClosed = r ? r.closed.filter((c) => c.ai) : [];
  const aiPartial = r ? r.partial.filter((c) => c.ai) : [];
  const aiAllOpen = r ? r.crawlers.some((c) => c.ai) && aiClosed.length === 0 && aiPartial.length === 0 : false;
  const mainCat = state.status === 'done' ? state.cats[0] : undefined;

  return (
    <section aria-labelledby="crawler-check-title" className="flex min-w-0 flex-col border-2 border-ink-900 bg-paper-light p-4 sm:p-5">
      <p className="text-xs font-semibold tracking-wide text-accent-700">① 30초 점검</p>
      <h2 id="crawler-check-title" className="mt-0.5 font-serif text-xl font-bold leading-snug">
        내 사이트, AI 크롤러가 들어올 수 있나
      </h2>
      <p className="mt-1 text-sm text-ink-700">
        브랜드 이름을 넣으면 GenRank.com이 판독한 robots.txt에서 닫힌 AI 크롤러를 찾고, 붙일 Allow 줄을 바로 만들어 줍니다.
      </p>
      <form
        role="search"
        aria-label="내 사이트 AI 크롤러 차단 점검"
        className="mt-3"
        onSubmit={(e) => {
          e.preventDefault();
          void search(query);
        }}
      >
        <label htmlFor={inputId} className="mb-1 block text-sm font-semibold text-ink-800">
          브랜드 이름 입력
        </label>
        <div className="flex gap-2">
          <input
            id={inputId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="예: 공임나라, 유디치과"
            autoComplete="off"
            enterKeyHint="search"
            className="min-h-11 min-w-0 flex-1 border-0 border-b-2 border-ink-900 bg-paper-light px-3 text-base focus:border-accent-700 focus:outline-none"
          />
          <button type="submit" disabled={!query.trim() || state.status === 'searching' || state.status === 'loading'} className="min-h-11 shrink-0 bg-ink-900 px-4 text-sm font-semibold text-paper-light disabled:bg-ink-400">
            차단 점검
          </button>
        </div>
      </form>

      <div aria-live="polite" className="mt-3 min-w-0 text-sm">
        {state.status === 'searching' && <p role="status" className="text-ink-700">“{state.q}” 찾는 중…</p>}
        {state.status === 'loading' && (
          <p role="status" className="text-ink-700">
            <strong>{state.entity.name}</strong> 사이트 판독 결과 불러오는 중…
          </p>
        )}
        {state.status === 'pick' && (
          <div>
            <p className="text-xs font-semibold text-ink-700">“{state.q}” 검색 결과 — 점검할 브랜드를 고르세요</p>
            <ul className="mt-1 divide-y divide-ink-200 border-y border-ink-300">
              {state.items.map((e) => (
                <li key={e.id}>
                  <button type="button" onClick={() => void check(e)} className="flex min-h-11 w-full flex-wrap items-baseline gap-x-2 py-1 text-left hover:text-accent-800">
                    <span className="font-semibold underline decoration-ink-300 underline-offset-2">{e.name}</span>
                    {e.categories[0] && <span className="text-xs text-ink-600">{e.categories[0].name_ko}</span>}
                    {e.website && <span className="text-xs text-ink-600">{e.website}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {state.status === 'error' && (
          <div role="alert" className="border border-accent-300 bg-accent-50 p-3 text-sm text-accent-900">
            <p>{state.message}</p>
            <button type="button" onClick={state.retry} className="mt-2 min-h-11 border border-accent-700 px-3 font-medium text-accent-800 hover:bg-accent-100">
              다시 점검
            </button>
          </div>
        )}
        {state.status === 'done' && (
          <div className="space-y-2">
            <p className="font-semibold text-ink-900">
              {state.entity.name}
              {r && <span className="ml-1 font-normal text-ink-600">({r.host})</span>}
            </p>
            {!r ? (
              <p className="border border-dashed border-ink-300 p-2 text-ink-700">GenRank.com에 이 브랜드의 웹사이트 정보가 저장돼 있지 않습니다. 다른 표기로 찾거나 다른 브랜드를 점검해 보세요.</p>
            ) : (
              <>
                {aiClosed.length || aiPartial.length ? (
                  <p role="status" className="border border-accent-300 bg-accent-50 px-2 py-1 font-semibold text-accent-900">
                    AI 크롤러 {aiClosed.length + aiPartial.length}개가 막혀 있습니다 — 닫힘 {aiClosed.length}개{aiPartial.length ? ` · 일부 닫힘 ${aiPartial.length}개` : ''}
                  </p>
                ) : aiAllOpen ? (
                  <p role="status" className="border border-ink-300 bg-paper-dark px-2 py-1 text-ink-800">판독한 AI 크롤러 {r.crawlers.filter((c) => c.ai).length}종이 모두 열려 있습니다 — 지금 고칠 robots.txt 줄은 없습니다.</p>
                ) : (
                  <p className="text-ink-700">AI 크롤러 판독 값이 없습니다.</p>
                )}
                {(aiClosed.length > 0 || aiPartial.length > 0) && (
                  <ul className="flex flex-wrap gap-1">
                    {[...aiClosed, ...aiPartial].map((c) => (
                      <li key={c.token} className="border border-accent-300 bg-accent-50 px-1.5 py-0.5 text-xs font-semibold text-accent-900">
                        {c.name} <span className="font-normal text-ink-600">{c.owner}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {patch && (
                  <div>
                    <pre tabIndex={0} aria-label="robots.txt에 붙일 Allow 패치" className="max-h-44 overflow-auto border border-ink-300 bg-paper p-2 text-xs leading-relaxed">
                      {patch}
                    </pre>
                    <div className="mt-1.5">
                      <CopyButton text={() => patch} label="robots.txt Allow 패치 복사" done="복사했습니다. 사이트 robots.txt에 붙여 넣으세요." />
                    </div>
                  </div>
                )}
                <p className="text-xs text-ink-600">
                  GenRank.com entity.site 판독 기준(읽은 시각 {state.ov.entity.site?.reading?.read_at?.slice(0, 10) ?? '정보 없음'}). 열어도 AI가 실제로 수집하거나 순위가 오른다고 보장하지 않습니다.
                </p>
                {mainCat && (
                  <p className="text-sm">
                    <AppLink to={categoryRoute(mainCat.key, { view: 'gap', me: state.entity.id })} className="min-h-11 content-center font-semibold underline decoration-ink-300 underline-offset-2 hover:text-accent-800">
                      {mainCat.name_ko} 전체 점검 열기 →
                    </AppLink>
                  </p>
                )}
              </>
            )}
          </div>
        )}
        {state.status === 'idle' && (
          <p className="text-xs text-ink-600">
            이미 차단 사례: 공임나라(자동차 정비소 2위)는 robots.txt가 AI 크롤러 7개를 막고 있습니다 — “공임나라”를 넣어 보세요.
          </p>
        )}
      </div>
    </section>
  );
}
