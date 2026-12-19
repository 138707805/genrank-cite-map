import { useEffect, useState, type ReactNode } from 'react';
import { ApiError, createLiveClient, createSampleClient, type Client } from './lib/api';
import { clearCache } from './lib/cache';
import { DataContext, useAsync, useClient, useUrlState, type AsyncState, type View } from './lib/hooks';
import { detectMode } from './lib/sampleMode';
import { buildSurfaceRankings, findAgreement } from './lib/transform';
import { typeMeta } from './lib/palette';
import { weekLabel } from './lib/week';
import type { CategoriesResponse, CitationsResponse, GraphResponse, HistoryResponse, MatrixResponse, ModelsResponse, RankingsResponse } from './lib/types';
import { Header } from './components/Header';
import { ModeBanner } from './components/ModeBanner';
import { SourceFooter } from './components/SourceFooter';
import { CategoryPicker } from './components/CategoryPicker';
import { SurfaceSplit } from './components/SurfaceSplit';
import { CitationMap } from './components/CitationMap';
import { LanguageCompare } from './components/LanguageCompare';
import { RankMovement } from './components/RankMovement';
import { Card, Empty, ErrorBoundary, ErrorView, Loading, StaleNotice } from './components/States';

const TABS: { view: View; label: string }[] = [
  { view: 'ai', label: '① AI별 추천 지형' },
  { view: 'citations', label: '② 인용 출처 역산' },
  { view: 'compare', label: '③ 언어권 온도차' },
  { view: 'trend', label: '④ 주간 순위 변동' },
];

export default function App() {
  const [client, setClient] = useState<Client | null>(null);
  useEffect(() => {
    void detectMode().then((m) => setClient(m === 'live' ? createLiveClient() : createSampleClient()));
  }, []);

  if (!client) {
    return (
      <div className="min-h-screen pb-16">
        <Header mode={null} />
        <main className="mx-auto max-w-6xl px-4 py-6">
          <Loading label="데이터 연결 확인 중" />
        </main>
        <SourceFooter mode={null} />
      </div>
    );
  }
  return (
    <DataContext.Provider value={client}>
      <ErrorBoundary>
        <Main />
      </ErrorBoundary>
    </DataContext.Provider>
  );
}

/** 로딩·오류·404를 한곳에서 처리 */
function Resource<T>({ state, empty, children }: { state: AsyncState<T>; empty: string; children: (data: T) => ReactNode }) {
  if (state.status === 'loading' || state.status === 'idle') return <Loading />;
  if (state.status === 'error') {
    if (state.error instanceof ApiError && state.error.status === 404) return <Empty>{empty}</Empty>;
    return <ErrorView error={state.error} onRetry={state.reload} />;
  }
  return (
    <>
      <StaleNotice error={state.staleBecause} />
      {children(state.data as T)}
    </>
  );
}

function Main() {
  const client = useClient();
  const { cat, view, selectCategory, selectView } = useUrlState();
  const [refresh, setRefresh] = useState(0);

  const categories = useAsync<CategoriesResponse>((signal) => client.get('categories', { language: 'ko' }, { signal }), [client]);
  const models = useAsync<ModelsResponse>((signal) => client.get('models', { language: 'ko' }, { signal }), [client]);

  const load = <T,>(sub: string, params: Record<string, string | number>) =>
    useAsync<T>(cat ? (signal) => client.get<T>(`categories/${cat}/${sub}`, { language: 'ko', ...params }, { signal }) : null, [client, cat, refresh]);
  const rankings = load<RankingsResponse>('rankings', { limit: 10 });
  const matrix = load<MatrixResponse>('matrix', { limit: 20 });
  const citations = load<CitationsResponse>('citations', { limit: 30, urls: 3 });
  const graph = load<GraphResponse>('graph', { nodes: 30, min_answers: 2, domains: 15 });
  const history = load<HistoryResponse>('history', { weeks: 8, top: 10 });

  const listItem = categories.data?.categories.find((c) => c.key === cat);
  const r = rankings.data;
  const week = r ? weekLabel(r.week_start) : undefined;
  const methodology = r?.methodology_version ?? r?.meta.methodology_version ?? categories.data?.meta.methodology_version;

  const doRefresh = () => {
    if (!cat) return;
    clearCache(`categories/${cat}/`);
    setRefresh((n) => n + 1);
  };

  return (
    <div className="min-h-screen pb-20">
      <Header mode={client.mode} week={week} />
      {client.mode === 'sample' && <ModeBanner />}

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        <CategoryPicker categories={categories.data?.categories ?? []} onSelect={selectCategory} selected={cat} />
        {categories.status === 'error' && <p className="text-sm text-rose-800">카테고리 목록을 불러오지 못했습니다. 추천 업종 칩으로 바로 볼 수 있습니다.</p>}

        {!cat ? (
          <Landing />
        ) : (
          <>
            <section aria-labelledby="cat-title" className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 id="cat-title" className="break-words text-xl font-bold">
                    {r?.category.name_ko ?? listItem?.name_ko ?? cat}
                  </h2>
                  <p className="mt-1 text-sm text-slate-700">
                    총 브랜드 {(listItem?.brands ?? r?.total ?? '—').toLocaleString()}개{listItem?.questions !== undefined && <> · 질문 {listItem.questions}개</>}
                    {week && <> · 측정 주 {week}</>}
                  </p>
                </div>
                <button type="button" onClick={doRefresh} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-medium hover:bg-slate-50">
                  새로고침
                </button>
              </div>
              <Summary matrix={matrix.data} citations={citations.data} />
            </section>

            <nav className="sticky top-0 z-20 -mx-4 border-b border-slate-200 bg-slate-50/95 px-4 py-2 backdrop-blur" aria-label="섹션">
              <div role="tablist" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {TABS.map((t) => (
                  <button
                    key={t.view}
                    id={`tab-${t.view}`}
                    role="tab"
                    type="button"
                    aria-selected={view === t.view}
                    aria-controls={`panel-${t.view}`}
                    onClick={() => selectView(t.view)}
                    className={`min-h-11 rounded-lg px-2 text-sm font-semibold ${view === t.view ? 'bg-indigo-700 text-white' : 'border border-slate-300 bg-white text-slate-800 hover:border-indigo-400'}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </nav>

            <section id={`panel-${view}`} role="tabpanel" aria-labelledby={`tab-${view}`} className="min-w-0">
              <h2 className="mb-3 text-lg font-bold">{TABS.find((t) => t.view === view)!.label}</h2>
              <ErrorBoundary key={`${cat}:${view}`}>
                {view === 'ai' && (
                  <Resource state={matrix} empty="이 카테고리는 아직 AI별 세부 데이터가 없습니다.">
                    {(m) => <SurfaceSplit matrix={m} rankings={rankings.data} models={models.data} />}
                  </Resource>
                )}
                {view === 'citations' && (
                  <Resource state={citations} empty="이 카테고리는 아직 인용 출처 데이터가 없습니다. 다른 카테고리를 선택해 보세요.">
                    {(c) =>
                      graph.status === 'loading' ? <Loading /> : <CitationMap category={cat} citations={c} graph={graph.data} rankings={rankings.data} matrix={matrix.data} />
                    }
                  </Resource>
                )}
                {view === 'compare' && (
                  <Resource state={rankings} empty="이 카테고리는 한국어 인덱스 순위 데이터가 없어 비교할 수 없습니다.">
                    {(ko) => <LanguageCompare ko={ko} />}
                  </Resource>
                )}
                {view === 'trend' && (
                  <Resource state={rankings} empty="이 카테고리/주에는 순위 데이터가 없습니다.">
                    {(rk) => (history.status === 'loading' ? <Loading /> : <RankMovement rankings={rk} history={history.data} />)}
                  </Resource>
                )}
              </ErrorBoundary>
            </section>
          </>
        )}
      </main>

      <SourceFooter mode={client.mode} week={week} methodology={methodology} />
    </div>
  );
}

function Summary({ matrix, citations }: { matrix?: MatrixResponse; citations?: CitationsResponse }) {
  const items: string[] = [];
  if (matrix?.rows.length) {
    const a = findAgreement(buildSurfaceRankings(matrix, 1));
    items.push(a.consensus ? `AI ${a.consensus.total}곳 중 ${a.consensus.surfaces}곳이 ${a.consensus.name}을(를) 가장 많이 언급` : `AI 서비스별 1위가 ${a.distinctLeaders}개 브랜드로 갈림`);
  }
  const topDomain = citations?.domains.length ? [...citations.domains].sort((x, y) => y.responses - x.responses)[0] : undefined;
  if (topDomain) items.push(`가장 많이 인용된 출처 ${topDomain.domain} (${typeMeta(topDomain.type).label}, 답변 ${topDomain.responses}개)`);
  if (!items.length) return null;
  return (
    <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-sm text-slate-800">
      {items.map((t) => (
        <li key={t}>• {t}</li>
      ))}
    </ul>
  );
}

function Landing() {
  return (
    <Card>
      <h2 className="text-xl font-bold">내 업종이 AI 추천 1~5위에 오르려면, 어디에 글을 써야 할까?</h2>
      <p className="mt-2 text-base text-slate-800">업종을 고르면 30초 안에 AI별 1~5위 차이와 인용 출처를 보여 줍니다.</p>
      <ol className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <li className="rounded-lg bg-slate-50 p-3">
          <strong>① AI별 추천 지형</strong>
          <br />
          ChatGPT·Claude·Gemini·네이버 AI 브리핑·네이버 AI탭·구글 AI 개요가 각각 누구를 1~5위로 언급하는지
        </li>
        <li className="rounded-lg bg-slate-50 p-3">
          <strong>② 인용 출처 역산</strong>
          <br />
          1~3위 브랜드가 어떤 매체·블로그·커뮤니티에서 인용됐는지
        </li>
        <li className="rounded-lg bg-slate-50 p-3">
          <strong>③ 언어권 온도차</strong>
          <br />
          한국어 vs 영어/북미 인덱스에서 상위 브랜드가 어떻게 다른지
        </li>
        <li className="rounded-lg bg-slate-50 p-3">
          <strong>④ 주간 순위 변동</strong>
          <br />
          지난주 대비 ▲/▼/NEW와 최근 8주 추이
        </li>
      </ol>
    </Card>
  );
}
