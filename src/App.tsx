import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ApiError, createLiveClient, createSampleClient, type Client, type Params } from './lib/api';
import { CORE, markWarmed, shouldWarm, warmCategories } from './lib/warm';
import { clearCache } from './lib/cache';
import { DataContext, useAsync, useClient, type AsyncState } from './lib/hooks';
import { detectMode } from './lib/sampleMode';
import { buildCitationView, buildSurfaceRankings, contentPriorities, findAgreement } from './lib/transform';
import { pickPair, sourceGap, surfaceGaps } from './lib/gap';
import { buildNotes, loadNoteState, loadPair, savedNotes, saveNoteState, savePair, updateSeenWeek, type ExportContext, type NoteState } from './lib/notes';
import { grCategoryUrl } from './lib/genrank';
import { useDocumentMeta } from './lib/meta';
import { HOME_DESCRIPTION, HOME_TITLE, questionTitle } from './lib/seo';
import { categoryRoute, RouteContext, routeHref, useRoute, useRouteApi, type Route, type View } from './lib/route';
import { weekLabel } from './lib/week';
import type {
  CategoriesResponse,
  CategoryListItem,
  CitationsResponse,
  GraphResponse,
  HistoryResponse,
  MatrixResponse,
  ModelsResponse,
  OverviewResponse,
  QuestionsResponse,
  RankingsResponse,
} from './lib/types';
import { Header } from './components/Header';
import { ModeBanner } from './components/ModeBanner';
import { SourceFooter } from './components/SourceFooter';
import { CategoryPicker } from './components/CategoryPicker';
import { SurfaceSplit } from './components/SurfaceSplit';
import { CitationMap } from './components/CitationMap';
import { LanguageCompare } from './components/LanguageCompare';
import { RankMovement } from './components/RankMovement';
import { BrandGap, type BrandOption } from './components/BrandGap';
import { ActionNotes } from './components/ActionNotes';
import { Questions } from './components/Questions';
import { EntityPage } from './components/EntityPage';
import { BrandSearch } from './components/BrandSearch';
import { AppLink, GrLink } from './components/Links';
import { Empty, ErrorBoundary, ErrorView, Loading, StaleNotice } from './components/States';

const TABS: { view: View; label: string }[] = [
  { view: 'notes', label: '이번 주 할 일' },
  { view: 'gap', label: '격차 진단' },
  { view: 'citations', label: '인용 출처' },
  { view: 'ai', label: 'AI별 언급' },
  { view: 'questions', label: '질문' },
  { view: 'trend', label: '순위 변동' },
  { view: 'compare', label: '한·영 비교' },
];


export default function App() {
  const [client, setClient] = useState<Client | 'unavailable' | null>(null);
  // ?sample=1은 첫 주소에서만 읽는다(useRoute가 주소를 정리하기 전에)
  const [search] = useState(() => window.location.search);
  const routeApi = useRoute();
  const connect = () => {
    setClient(null);
    void detectMode(fetch, { search }).then((m) => setClient(m === 'unavailable' ? m : m === 'live' ? createLiveClient() : createSampleClient()));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(connect, []);

  return (
    <RouteContext.Provider value={routeApi}>
      {client && client !== 'unavailable' ? (
        <DataContext.Provider value={client}>
          <ErrorBoundary>
            <Main />
          </ErrorBoundary>
        </DataContext.Provider>
      ) : (
        <div className="min-h-screen pb-16">
          <Header mode={null} />
          <main className="mx-auto max-w-5xl px-4 py-6">
            {client === 'unavailable' ? (
              <div role="alert" className="border border-accent-300 bg-accent-50 p-4 text-sm text-accent-900">
                <p className="font-semibold">연결 실패 · GenRank.com 데이터 서버에 연결하지 못했습니다.</p>
                <p className="mt-1">잠시 후 다시 시도해 주세요. 예시 데이터로 대신 보여 주지 않습니다.</p>
                <button type="button" onClick={connect} className="mt-3 min-h-11 bg-ink-900 px-4 text-sm font-semibold text-paper-light">
                  다시 시도
                </button>
              </div>
            ) : (
              <Loading label="데이터 연결 확인 중" />
            )}
          </main>
          <SourceFooter mode={null} />
        </div>
      )}
    </RouteContext.Provider>
  );
}

/** 로딩·오류·404를 한곳에서 처리 */
function Resource<T>({ state, empty, children }: { state: AsyncState<T>; empty: string; children: (data: T) => ReactNode }) {
  if (state.status === 'loading' || state.status === 'idle') return <Loading />;
  if (state.status === 'error') {
    if (state.error instanceof ApiError && state.error.status === 404) return <Empty>{empty}</Empty>;
    return <ErrorView error={state.error} onRetry={state.reload} />;
  }
  // 저장본 안내는 업종 머리글에서 한 번만 보여 준다(CategoryView)
  return <>{children(state.data as T)}</>;
}

export interface FooterInfo {
  week?: string;
  methodology?: string;
}

function Main() {
  const client = useClient();
  const { route, navigate } = useRouteApi();
  const [footer, setFooter] = useState<FooterInfo>({});
  const categories = useAsync<CategoriesResponse>((signal) => client.get('categories', { language: 'ko' }, { signal }), [client]);
  const models = useAsync<ModelsResponse>((signal) => client.get('models', { language: 'ko' }, { signal }), [client]);
  const cat = route.page === 'category' ? route.cat : null;

  return (
    <div className="min-h-screen pb-20">
      <Header mode={client.mode} week={footer.week} />
      {client.mode === 'sample' && <ModeBanner />}

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-6">
        {route.page === 'home' && <BrandSearch />}
        {route.page !== 'entity' && (
          <CategoryPicker
            categories={categories.data?.categories ?? []}
            onSelect={(key) => navigate(categoryRoute(key), 'push')}
            selected={cat}
            compact={route.page === 'category'}
          />
        )}
        {categories.status === 'error' && <p className="text-sm text-rose-800">카테고리 목록을 불러오지 못했습니다. 추천 업종으로 바로 볼 수 있습니다.</p>}

        {route.page === 'home' && <Home categories={categories.data?.categories} onFooter={setFooter} />}
        {route.page === 'entity' && <EntityPage slug={route.slug} categories={categories} onFooter={setFooter} />}
        {route.page === 'category' && (
          <CategoryView key={route.cat} route={route} listItem={categories.data?.categories.find((c) => c.key === route.cat)} models={models.data} onFooter={setFooter} />
        )}
      </main>

      <SourceFooter mode={client.mode} week={footer.week} methodology={footer.methodology} />
    </div>
  );
}

type CategoryRoute = Extract<Route, { page: 'category' }>;

function CategoryView({ route, listItem, models, onFooter }: { route: CategoryRoute; listItem?: CategoryListItem; models?: ModelsResponse; onFooter: (f: FooterInfo) => void }) {
  const client = useClient();
  const { navigate } = useRouteApi();
  const { cat, view } = route;
  const [refresh, setRefresh] = useState(0);

  const load = <T,>(sub: string, params: Params, enabled = true) =>
    useAsync<T>(enabled ? (signal) => client.get<T>(`categories/${cat}/${sub}`, { language: 'ko', ...params }, { signal }) : null, [client, cat, refresh, enabled]);
  const rankings = load<RankingsResponse>('rankings', CORE.rankings);
  const matrix = load<MatrixResponse>('matrix', CORE.matrix);
  const citations = load<CitationsResponse>('citations', CORE.citations);
  const graph = load<GraphResponse>('graph', CORE.graph);
  // 필요할 때만 부른다(호출 수 절약)
  const [historyOn, setHistoryOn] = useState(view === 'trend');
  const [questionsOn, setQuestionsOn] = useState(view === 'questions');
  useEffect(() => {
    if (view === 'trend') setHistoryOn(true);
    if (view === 'questions') setQuestionsOn(true);
  }, [view]);
  const history = load<HistoryResponse>('history', { weeks: 8, top: 10 }, historyOn);
  const questions = load<QuestionsResponse>('questions', {}, questionsOn);

  const r = rankings.data;
  const name = r?.category.name_ko ?? listItem?.name_ko ?? cat;
  const weekStart = r?.week_start ?? null;
  const week = weekStart ? weekLabel(weekStart) : undefined;
  const methodology = (r ? r.methodology_version : undefined) ?? undefined;
  const unmeasured = r !== undefined && (r.methodology_version === null || listItem?.questions === 0);
  useEffect(() => onFooter({ week, methodology }), [week, methodology, onFooter]);

  // 비교 브랜드: 순위 20 + matrix 50
  const listed = useMemo<BrandOption[]>(() => {
    const m = new Map<string, BrandOption>();
    for (const x of r?.rankings ?? []) m.set(x.id, { id: x.id, slug: x.slug, name: x.name, rank: x.rank });
    for (const x of matrix.data?.rows ?? []) if (!m.has(x.id)) m.set(x.id, { id: x.id, slug: x.slug, name: x.name, rank: x.rank });
    return [...m.values()].sort((a, b) => a.rank - b.rank);
  }, [r, matrix.data]);
  // 홈 "내 브랜드" 검색으로 온 브랜드가 상위 50 밖이면 overview(어차피 격차 진단에 쓰는 같은 요청)로 선택지에 넣는다
  const outside = route.me && rankings.status !== 'loading' && matrix.status !== 'loading' && !listed.some((o) => o.id === route.me) ? route.me : null;
  const outsideOv = useAsync<OverviewResponse>(outside ? (signal) => client.get(`entities/${outside}/overview`, { language: 'ko' }, { signal }) : null, [client, outside, refresh]);
  const options = useMemo<BrandOption[]>(() => {
    const o = outsideOv.data;
    if (!outside || !o || o.entity.id !== outside) return listed;
    const rank = o.categories.find((c) => c.key === cat)?.rank ?? Number.MAX_SAFE_INTEGER;
    return [...listed, { id: o.entity.id, slug: o.entity.slug, name: o.entity.name, rank }].sort((a, b) => a.rank - b.rank);
  }, [listed, outside, outsideOv.data, cat]);
  const stored = useMemo(() => loadPair(cat), [cat]);
  const pair = pickPair(
    // 바깥 브랜드를 확인하는 동안은 고르지 않는다(1위로 잠깐 바뀌며 불필요한 요청이 나가지 않게)
    outside && outsideOv.status === 'loading' ? [] : options.map((o) => o.id),
    route.me ?? stored.me,
    route.vs ?? stored.vs,
  );
  const me = options.find((o) => o.id === pair.me) ?? null;
  const vs = options.find((o) => o.id === pair.vs) ?? null;
  const setPair = (meId: string, vsId: string) => {
    savePair(cat, meId, vsId);
    navigate({ ...route, me: meId, vs: vsId }, 'push');
  };

  const overview = (id: string | undefined) => useAsync<OverviewResponse>(id ? (signal) => client.get(`entities/${id}/overview`, { language: 'ko' }, { signal }) : null, [client, id, refresh]);
  const meOv = overview(me?.id);
  const vsOv = overview(vs?.id);

  // 실행 노트 상태(이 브라우저, 주·카테고리별)
  const [noteState, setNoteState] = useState<NoteState | null>(null);
  const [newWeekFrom, setNewWeekFrom] = useState<string | null>(null);
  useEffect(() => {
    if (!weekStart) return;
    setNoteState(loadNoteState(cat, weekStart));
    setNewWeekFrom(updateSeenWeek(cat, weekStart));
  }, [cat, weekStart]);
  const update = (fn: (s: NoteState) => NoteState) => {
    if (!weekStart || !noteState) return;
    const next = fn(noteState);
    setNoteState(next);
    saveNoteState(cat, weekStart, next);
  };

  const sg = useMemo(() => (meOv.data || vsOv.data ? sourceGap(meOv.data ?? null, vsOv.data ?? null, citations.data ?? null) : null), [meOv.data, vsOv.data, citations.data]);
  const priorities = useMemo(
    () => (citations.data && r ? contentPriorities(buildCitationView(citations.data, graph.data ?? null, r.rankings), 5) : []),
    [citations.data, graph.data, r],
  );
  const items = useMemo(
    () =>
      buildNotes({
        priorities,
        gap: sg,
        citations: citations.data ?? null,
        meName: me?.name ?? null,
        vsName: vs?.name ?? null,
        added: noteState?.added,
        removed: noteState?.removed,
      }),
    [priorities, sg, citations.data, me?.name, vs?.name, noteState?.added, noteState?.removed],
  );
  const settled = [citations, graph, meOv, vsOv].every((s) => s.status === 'success' || s.status === 'error' || s.status === 'idle') && rankings.status !== 'loading';
  // 홈 "이어서 하기"용으로 개수·이름 기록
  useEffect(() => {
    if (!settled || !weekStart || !noteState) return;
    if (noteState.total === items.length && noteState.name === name) return;
    update((s) => ({ ...s, total: items.length, name }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settled, items.length, name, weekStart, noteState]);

  const doneSet = new Set(noteState?.done ?? []);
  const doneCount = items.filter((i) => doneSet.has(i.domain)).length;
  const toggleDone = (domain: string) => update((s) => ({ ...s, done: s.done.includes(domain) ? s.done.filter((d) => d !== domain) : [...s.done, domain] }));
  const toggleNote = (domain: string, include: boolean) =>
    update((s) =>
      include
        ? { ...s, removed: s.removed.filter((d) => d !== domain), added: s.added.includes(domain) ? s.added : [...s.added, domain] }
        : { ...s, added: s.added.filter((d) => d !== domain), removed: s.removed.includes(domain) ? s.removed : [...s.removed, domain] },
    );

  const ctx: ExportContext = {
    categoryKey: cat,
    categoryName: name,
    week: weekStart ?? '',
    methodology: methodology ?? null,
    meName: me?.name ?? null,
    vsName: vs?.name ?? null,
    surfaceGaps: matrix.data && me && vs ? surfaceGaps(matrix.data, me.id, vs.id) : [],
    gap: sg,
    items,
    done: noteState?.done ?? [],
  };

  // 질문 주소(/c/{key}/q/{slug})는 그 질문의 제목·설명으로(Pages Function이 첫 HTML에 넣는 것과 같은 문구)
  const question = route.q ? questions.data?.questions.find((x) => x.slug === route.q) : undefined;
  useDocumentMeta(
    question ? questionTitle(question.text, name) : `${name} AI 추천 순위·인용 출처 — Cite-Map`,
    question
      ? `GenRank.com이 AI 서비스에 매주 묻는 ${name} 질문 “${question.text}”. AI 답변에 오른 브랜드와 인용 출처, 1·2위 브랜드의 격차와 이번 주 할 일을 Cite-Map에서 봅니다.${week ? ` 측정 주 ${weekStart}.` : ''}`
      : `${name}: AI 서비스별 추천 순위, 1·2위 브랜드의 출처 격차, 이번 주 할 일 체크리스트${week ? ` (측정 주 ${week})` : ''}. 출처: GenRank.com`,
    routeHref(categoryRoute(cat, { view: route.view === 'questions' ? 'questions' : undefined, q: route.q })),
  );

  const selectView = (v: View) => navigate({ ...route, view: v, q: v === 'questions' ? route.q : null }, 'replace');
  // WAI-ARIA 탭 패턴: ←/→/Home/End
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
    clearCache(`categories/${cat}/`);
    if (me) clearCache(`entities/${me.id}/`);
    if (vs) clearCache(`entities/${vs.id}/`);
    setRefresh((n) => n + 1);
  };

  return (
    <>
      <section aria-labelledby="cat-title" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-ink-900 pb-3">
          <div className="min-w-0">
            <p className="text-sm text-ink-600">업종</p>
            <h2 id="cat-title" className="break-words font-serif text-3xl font-bold leading-tight">
              {name}
            </h2>
            <p className="mt-1 text-sm text-ink-700">
              브랜드 {(r?.total ?? listItem?.brands ?? '—').toLocaleString()}개{listItem?.questions !== undefined && <> · 질문 {listItem.questions}개</>}
              {week && <> · 측정 주 {week}</>} · <GrLink href={grCategoryUrl(cat)}>GenRank.com 카테고리 페이지</GrLink>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ShareButton />
            <button type="button" onClick={doRefresh} className="min-h-11 border border-ink-400 px-3 text-sm font-medium hover:border-ink-900">
              새로고침
            </button>
          </div>
        </div>
        {unmeasured && (
          <p role="note" className="border border-amber-400 bg-amber-50 px-3 py-2 text-sm text-amber-950">
            이 카테고리는 현재 GenRank.com 주간 측정 대상이 아닙니다. 아래 값은 마지막 측정 주인 {weekLabel(r!.week_start)} 기준이며, AI별 세부·인용 출처 데이터는 비어 있거나 오래된 값일 수 있습니다.
          </p>
        )}
        <StaleNotice error={[rankings, matrix, citations, graph, history].find((x) => x.staleBecause)?.staleBecause} />
        {rankings.status === 'error' && view !== 'compare' && view !== 'trend' && !(rankings.error instanceof ApiError && rankings.error.status === 404) && <ErrorView error={rankings.error} onRetry={rankings.reload} />}

        <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="bg-ink-900 p-4 text-paper-light">
            <p className="text-sm text-ink-200">이번 주 할 일</p>
            <p className="font-serif text-4xl font-bold tabular-nums leading-tight">
              {weekStart ? (
                <>
                  {doneCount}
                  <span className="text-ink-400">/{items.length}</span>
                </>
              ) : (
                '—'
              )}
            </p>
            <p className="mt-1 text-sm text-ink-100">{weekStart ? `이번 주 할 일 ${items.length}개 중 ${doneCount}개 완료` : '측정 주 확인 중'}</p>
            {view !== 'notes' && (
              <button type="button" onClick={() => selectView('notes')} className="mt-3 min-h-11 border border-paper-light px-3 text-sm font-semibold hover:bg-paper-light hover:text-ink-900">
                실행 노트 열기
              </button>
            )}
          </div>
          <Summary matrix={matrix.data} citations={citations.data} gapCount={sg?.gap.length ?? null} me={me?.name} vs={vs?.name} />
        </div>
      </section>

      <nav className="sticky top-0 z-20 -mx-4 border-b border-ink-300 bg-paper/95 px-4 backdrop-blur" aria-label="섹션">
        <div role="tablist" aria-label="분석 섹션" onKeyDown={onTabKey} className="-mb-px flex gap-1 overflow-x-auto">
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
              className={`min-h-11 shrink-0 whitespace-nowrap border-b-2 px-3 text-sm font-semibold ${view === t.view ? 'border-accent-700 text-accent-800' : 'border-transparent text-ink-700 hover:text-ink-900'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      <section id={`panel-${view}`} role="tabpanel" aria-labelledby={`tab-${view}`} className="min-w-0">
        <h2 className="sr-only">{TABS.find((t) => t.view === view)!.label}</h2>
        <ErrorBoundary key={`${cat}:${view}`}>
          {view === 'notes' &&
            (rankings.status === 'loading' || !noteState ? (
              rankings.status === 'error' ? (
                <Empty>
                  {rankings.error instanceof ApiError && rankings.error.status === 404
                    ? 'GenRank.com에 이 카테고리의 순위 데이터가 없어 실행 노트를 만들 수 없습니다. 다른 업종을 골라 주세요.'
                    : '순위 데이터를 불러오지 못해 실행 노트를 만들 수 없습니다.'}
                </Empty>
              ) : (
                <Loading />
              )
            ) : (
              <ActionNotes
                ctx={ctx}
                matrix={matrix.data}
                sourcesLoading={!settled}
                gapUnavailable={meOv.status === 'error' || vsOv.status === 'error'}
                newWeekFrom={newWeekFrom}
                gapRoute={{ ...route, view: 'gap', me: me?.id ?? null, vs: vs?.id ?? null }}
                onToggleDone={toggleDone}
                onRemove={(d) => toggleNote(d, false)}
                onResetRemoved={() => update((s) => ({ ...s, removed: [] }))}
                removedCount={noteState.removed.length}
              />
            ))}
          {view === 'gap' &&
            (rankings.status === 'loading' || matrix.status === 'loading' ? (
              <Loading />
            ) : (
              <BrandGap
                options={options}
                me={me}
                vs={vs}
                onPair={setPair}
                matrix={matrix.data}
                citations={citations.data}
                meOv={meOv}
                vsOv={vsOv}
                noteDomains={new Set(items.map((i) => i.domain))}
                onToggleNote={toggleNote}
              />
            ))}
          {view === 'ai' && (
            <Resource state={matrix} empty="이 카테고리는 아직 AI별 세부 데이터가 없습니다.">
              {(m) => <SurfaceSplit matrix={m} rankings={rankings.data} models={models} />}
            </Resource>
          )}
          {view === 'citations' && (
            <Resource state={citations} empty="이 카테고리는 아직 인용 출처 데이터가 없습니다. 다른 카테고리를 선택해 보세요.">
              {(c) => (graph.status === 'loading' ? <Loading /> : <CitationMap category={cat} citations={c} graph={graph.data} rankings={rankings.data} matrix={matrix.data} />)}
            </Resource>
          )}
          {view === 'questions' && <Questions cat={cat} selected={route.q} pair={{ me: route.me, vs: route.vs }} state={questions} me={meOv.data} vs={vsOv.data} matrix={matrix.data} />}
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
  );
}

function Summary({ matrix, citations, gapCount, me, vs }: { matrix?: MatrixResponse; citations?: CitationsResponse; gapCount: number | null; me?: string; vs?: string }) {
  const items: string[] = [];
  if (gapCount !== null && me && vs) items.push(`${vs}만 연결된 출처 ${gapCount}곳 — ${me}에는 없는 곳 (격차 진단)`);
  if (matrix?.rows.length) {
    const a = findAgreement(buildSurfaceRankings(matrix, 1));
    items.push(
      a.consensus
        ? `AI ${a.consensus.total}곳 중 ${a.consensus.surfaces}곳이 ${a.consensus.name}을(를) 가장 많이 언급${a.consensus.sole < a.consensus.surfaces ? '(공동 1위 포함)' : ''}`
        : `AI 서비스별 1위가 ${a.distinctLeaders}개 브랜드로 갈림`,
    );
  }
  const topDomain = citations?.domains.length ? [...citations.domains].sort((x, y) => y.responses - x.responses)[0] : undefined;
  if (topDomain) items.push(`이번 주 가장 많이 인용된 출처 ${topDomain.domain} (답변 ${topDomain.responses}개)`);
  if (!items.length) return <p className="self-center text-sm text-ink-600">요약을 만드는 중입니다.</p>;
  return (
    <ul className="divide-y divide-ink-200 self-start border-y border-ink-200 text-sm text-ink-800">
      {items.map((t) => (
        <li key={t} className="py-2">
          {t}
        </li>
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
      <button type="button" onClick={() => void copy()} className="min-h-11 border border-ink-400 px-3 text-sm font-medium hover:border-ink-900">
        링크 복사
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {msg}
      </span>
      {msg && (
        <span className="self-center text-xs text-ink-700" aria-hidden>
          {msg}
        </span>
      )}
    </>
  );
}

function Home({ categories, onFooter }: { categories?: CategoryListItem[]; onFooter: (f: FooterInfo) => void }) {
  useEffect(() => onFooter({}), [onFooter]);
  useDocumentMeta(HOME_TITLE, HOME_DESCRIPTION, '/');
  const saved = useMemo(() => savedNotes(), []);
  // 상위 묶음(제품·서비스 등)보다 실제 업종(하위 카테고리가 없는 것)을 보여 준다
  const parents = new Set((categories ?? []).map((c) => c.parent_key).filter(Boolean));
  const busiest = [...(categories ?? [])]
    .filter((c) => (c.questions ?? 0) > 0 && !parents.has(c.key))
    .sort((a, b) => (b.questions ?? 0) - (a.questions ?? 0))
    .slice(0, 12);
  // 질문 많은 업종 상위 3개를 한가할 때 미리 불러 둔다(src/lib/warm.ts 주석 참고). 다른 화면으로 가면 멈춘다.
  const client = useClient();
  const warmKeys = busiest.slice(0, 3).map((c) => c.key).join(',');
  useEffect(() => {
    if (!warmKeys || !shouldWarm(client)) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      markWarmed();
      void warmCategories(client, warmKeys.split(','), ctrl.signal);
    }, 4000);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [client, warmKeys]);
  return (
    <div className="space-y-10">
      {saved.length > 0 && (
        <section aria-labelledby="resume">
          <h2 id="resume" className="border-b-2 border-ink-900 pb-1 font-serif text-xl font-bold">
            이어서 하기
          </h2>
          <ul className="divide-y divide-ink-200">
            {saved.slice(0, 6).map((s) => (
              <li key={s.cat} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                <AppLink to={categoryRoute(s.cat)} className="min-h-11 content-center font-semibold underline decoration-ink-300 hover:decoration-accent-600">
                  {s.name}
                </AppLink>
                <span className="text-sm text-ink-700">
                  {weekLabel(s.week)} · {s.total}개 중 {s.done}개 완료
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="how">
        <h2 id="how" className="border-b-2 border-ink-900 pb-1 font-serif text-xl font-bold">
          이렇게 씁니다
        </h2>
        <ol className="mt-3 space-y-3 text-ink-800">
          <li>
            <strong>1. 진단</strong> — 위에서 내 브랜드 이름을 찾으면 그 브랜드가 순위에 오른 업종에서, 업종만 고르면 1위 브랜드를 기준으로, 경쟁 브랜드(기본: 1위 또는 2위)와 AI 서비스별 언급 수, 인용 출처, 웹사이트의 AI 크롤러 허용 여부로 나란히
            비교합니다.
          </li>
          <li>
            <strong>2. 처방</strong> — 경쟁 브랜드 답변에만 인용된 출처와 업종 상위 브랜드가 함께 인용된 출처를, 응답 숫자와 이유를 붙여 이번 주 할 일로 만듭니다.
          </li>
          <li>
            <strong>3. 체크</strong> — 한 일을 체크하면 이 브라우저에 주 단위로 남고, 새 측정 주가 들어오면 새 목록을 만듭니다. Markdown·CSV로 팀에 공유합니다.
          </li>
        </ol>
      </section>

      {busiest.length > 0 && (
        <section aria-labelledby="busy">
          <h2 id="busy" className="border-b-2 border-ink-900 pb-1 font-serif text-xl font-bold">
            질문이 많은 업종
          </h2>
          <ul className="columns-1 gap-6 sm:columns-2">
            {busiest.map((c) => (
              <li key={c.key} className="flex break-inside-avoid items-baseline justify-between gap-2 border-b border-ink-200 py-2">
                <AppLink to={categoryRoute(c.key)} className="min-h-11 content-center underline decoration-ink-300 hover:decoration-accent-600">
                  {c.name_ko}
                </AppLink>
                <span className="shrink-0 text-xs text-ink-600">
                  질문 {c.questions} · 브랜드 {c.brands ?? '—'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
