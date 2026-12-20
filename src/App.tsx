import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ApiError, createLiveClient, createSampleClient, type Client } from './lib/api';
import { clearCache } from './lib/cache';
import { DataContext, useAsync, useClient, useUrlState, type AsyncState, type View } from './lib/hooks';
import { detectMode } from './lib/sampleMode';
import { buildCitationView, buildSurfaceRankings, contentPriorities, findAgreement } from './lib/transform';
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
  const matrix = load<MatrixResponse>('matrix', { limit: 50 });
  const citations = load<CitationsResponse>('citations', { limit: 30, urls: 3 });
  const graph = load<GraphResponse>('graph', { nodes: 30, min_answers: 2, domains: 15 });
  const history = load<HistoryResponse>('history', { weeks: 8, top: 10 });

  const listItem = categories.data?.categories.find((c) => c.key === cat);
  const r = rankings.data;
  const week = r ? weekLabel(r.week_start) : undefined;
  // 방법론 버전은 이 카테고리 rankings 응답 것만 쓴다(측정 중단 카테고리는 null → 표시 안 함)
  const methodology = (r ? r.methodology_version : categories.data?.meta.methodology_version) ?? undefined;
  const unmeasured = r !== undefined && (r.methodology_version === null || listItem?.questions === 0);

  // WAI-ARIA 탭 패턴: ←/→/Home/End로 이동하며 선택
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = TABS.findIndex((t) => t.view === view);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const t = TABS[(next + TABS.length) % TABS.length];
    selectView(t.view);
    document.getElementById(`tab-${t.view}`)?.focus();
  };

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
                    총 브랜드 {(r?.total ?? listItem?.brands ?? '—').toLocaleString()}개{listItem?.questions !== undefined && <> · 질문 {listItem.questions}개</>}
                    {week && <> · 측정 주 {week}</>}
                  </p>
                </div>
                <div className="flex gap-2">
                  <ShareButton />
                  <button type="button" onClick={doRefresh} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-medium hover:bg-slate-50">
                    새로고침
                  </button>
                </div>
              </div>
              {unmeasured && (
                <p role="note" className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  이 카테고리는 현재 GenRank.com 주간 측정 대상이 아닙니다. 아래 순위는 마지막 측정 주인 {weekLabel(r!.week_start)}의 값이며, AI별 세부·인용 출처 데이터는
                  비어 있거나 오래된 값일 수 있습니다.
                </p>
              )}
              <Summary matrix={matrix.data} citations={citations.data} graph={graph.data} rankings={rankings.data} />
              <ReadingGuide />
            </section>

            <nav className="sticky top-0 z-20 -mx-4 border-b border-slate-200 bg-slate-50/95 px-4 py-2 backdrop-blur" aria-label="섹션">
              <div role="tablist" aria-label="분석 섹션" onKeyDown={onTabKey} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {TABS.map((t) => (
                  <button
                    key={t.view}
                    id={`tab-${t.view}`}
                    role="tab"
                    type="button"
                    aria-selected={view === t.view}
                    tabIndex={view === t.view ? 0 : -1}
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

function Summary({ matrix, citations, graph, rankings }: { matrix?: MatrixResponse; citations?: CitationsResponse; graph?: GraphResponse; rankings?: RankingsResponse }) {
  const items: string[] = [];
  if (matrix?.rows.length) {
    const a = findAgreement(buildSurfaceRankings(matrix, 1));
    items.push(a.consensus ? `AI ${a.consensus.total}곳 중 ${a.consensus.surfaces}곳이 ${a.consensus.name}을(를) 가장 많이 언급${a.consensus.sole < a.consensus.surfaces ? '(공동 1위 포함)' : ''}` : `AI 서비스별 1위가 ${a.distinctLeaders}개 브랜드로 갈림`);
  }
  const topDomain = citations?.domains.length ? [...citations.domains].sort((x, y) => y.responses - x.responses)[0] : undefined;
  if (topDomain) items.push(`가장 많이 인용된 출처 ${topDomain.domain} (${typeMeta(topDomain.type).label}, 답변 ${topDomain.responses}개)`);
  if (citations?.domains.length && rankings) {
    const first = contentPriorities(buildCitationView(citations, graph ?? null, rankings.rankings), 3);
    if (first.length) items.push(`먼저 공략할 출처: ${first.map((p) => p.domain).join(', ')} (② 인용 출처 역산에서 근거 보기)`);
  }
  if (!items.length) return null;
  return (
    <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-sm text-slate-800">
      {items.map((t) => (
        <li key={t}>• {t}</li>
      ))}
    </ul>
  );
}

function ShareButton() {
  const [msg, setMsg] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setMsg('링크를 복사했습니다');
    } catch {
      setMsg('주소창의 링크를 복사해 주세요');
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(''), 3000);
  };
  return (
    <>
      <button type="button" onClick={() => void copy()} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-medium hover:bg-slate-50">
        링크 복사
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {msg}
      </span>
      {msg && <span className="self-center text-xs text-slate-700" aria-hidden>{msg}</span>}
    </>
  );
}

function ReadingGuide() {
  return (
    <details className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-800">
      <summary className="min-h-11 cursor-pointer content-center font-semibold">데이터 읽는 법</summary>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>GenRank.com은 AI 서비스(ChatGPT·Claude·Gemini·네이버 AI 브리핑·네이버 AI탭·구글 AI 개요 등)에 업종별 질문을 반복해 묻고, 답변에 나온 브랜드와 인용 출처를 셉니다.</li>
        <li>화면의 숫자(mentions·trials·responses·answers·rank·score)는 API 응답 그대로입니다. 언급률·비중처럼 나눈 값은 계산식을 옆에 적었습니다.</li>
        <li>종합 순위·점수는 GenRank.com의 가중 점수이고, ① AI별 순위는 서비스별 언급 수 기준입니다. 점수는 같은 카테고리·같은 주 안에서만 비교합니다.</li>
        <li>인용 출처는 AI가 답변에서 참고한 웹 문서입니다. 자주 인용된 매체·블로그·커뮤니티는 콘텐츠를 어디에 둘지 정하는 근거로 쓸 수 있지만, 그곳에 글을 쓰면 순위가 오른다는 보장은 아닙니다.</li>
      </ul>
    </details>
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
