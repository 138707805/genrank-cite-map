import { useId } from 'react';
import { ApiError } from '../lib/api';
import type { CitationsResponse, MatrixResponse, OverviewResponse } from '../lib/types';
import { useClient, type AsyncState } from '../lib/hooks';
import { buildBrief, gapLine, robotsPatch, verdict, type Targets } from '../lib/diagnosis';
import { siteReadiness, surfaceGaps, type SiteReadiness, type SourceGap, type SurfaceGap } from '../lib/gap';
import { fmt, pct, serviceInfo } from '../lib/palette';
import { weekLabel } from '../lib/week';
import { shortUrl } from './CitationMap';
import { CopyButton } from './CopyButton';
import { BrandName } from './Links';
import { PrintReport } from './PrintReport';
import { PriorityTargets } from './PriorityTargets';
import { NextWeekVerify } from './NextWeekVerify';
import { SourceLedger } from './SourceLedger';
import { ServiceName } from './SurfaceSplit';
import { TrendFocus } from './TrendFocus';
import { Card, Empty, ErrorView, Loading, StaleNotice } from './States';

export interface BrandOption {
  id: string;
  slug: string;
  name: string;
  rank: number;
}

interface Props {
  cat: string;
  categoryName: string;
  options: BrandOption[];
  me: BrandOption | null;
  vs: BrandOption | null;
  onPair: (me: string, vs: string) => void;
  matrix: AsyncState<MatrixResponse>;
  citations: AsyncState<CitationsResponse>;
  meOv: AsyncState<OverviewResponse>;
  vsOv: AsyncState<OverviewResponse>;
  /** 두 브랜드 출처를 모두 받았을 때만 있다 */
  sg: SourceGap | null;
  targets: Targets | null;
  noteDomains: Set<string>;
  done: string[];
  onToggleNote: (domain: string, include: boolean) => void;
  onToggleDone: (domain: string) => void;
  /** 출처 · 측정 주 · 방법론 한 줄 */
  source: string;
  /** 현재 측정 주(week_start). 다음 주 자동 대조 저장에 쓴다 */
  weekStart: string | null;
  shareUrl: () => string;
}

const signed = (n: number | null, unit = '') => (n === null ? '—' : `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n)}${unit}`);
const notFound = (e: unknown) => e instanceof ApiError && e.status === 404;

/** 격차: 내 브랜드 vs 경쟁 브랜드 — 진단 → 우선 공략 → 출처 역산표 → AI별 언급 → 추세·쏠림 → 사이트 */
export function BrandGap(props: Props) {
  const { cat, categoryName, options, me, vs, onPair, matrix: matrixState, citations: citationsState, meOv, vsOv, sg, targets, noteDomains, done, onToggleNote, onToggleDone, source, weekStart, shareUrl } = props;
  const { mode } = useClient();
  const meId = useId();
  const vsId = useId();
  if (options.length < 2 || !me || !vs) return <Empty>비교할 브랜드가 2개 이상 필요합니다. 이 카테고리는 순위 데이터가 부족합니다.</Empty>;

  const matrix = matrixState.data;
  const citations = citationsState.data;
  const gaps = matrix ? surfaceGaps(matrix, me.id, vs.id) : [];
  const inMatrix = { me: gaps.some((g) => g.me), vs: gaps.some((g) => g.vs) };
  const loading = [meOv, vsOv, citationsState].some((s) => s.status === 'loading');
  const surfaceTotal = matrix?.surfaces.length ?? citations?.answers.length ?? 0;
  const ahead = (k: 'me' | 'vs' | 'tie') => gaps.filter((g) => g.ahead === k).map((g) => serviceInfo(g.surface, matrix!.surfaces.indexOf(g.surface)).label);
  const line = inMatrix.me && inMatrix.vs ? verdict(gaps, me.name, vs.name) : null;
  const names = (k: 'me' | 'vs' | 'tie') => ahead(k).join('·') || '없음';
  const site = siteReadiness(meOv.data?.entity.site);
  const sourceNote = <p className="mt-3 text-xs text-ink-600">{source}</p>;
  // 받은 목록이 10곳으로 꽉 찼을 때만: 목록 밖 출처의 답변 수 상한
  const tail = meOv.data && meOv.data.sources.length >= 10 ? Math.min(...meOv.data.sources.map((x) => x.answers)) : null;

  return (
    <>
      <div className="space-y-8 print:hidden">
        <div className="space-y-3">
          <form className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end" onSubmit={(e) => e.preventDefault()} aria-label="비교할 브랜드">
            <BrandSelect id={meId} label="내 브랜드" value={me.id} options={options} onChange={(id) => onPair(id, id === vs.id ? me.id : vs.id)} />
            <button type="button" onClick={() => onPair(vs.id, me.id)} className="min-h-11 border border-ink-400 px-3 text-sm font-medium hover:border-accent-600">
              서로 바꾸기
            </button>
            <BrandSelect id={vsId} label="경쟁 브랜드" value={vs.id} options={options} onChange={(id) => onPair(id === me.id ? vs.id : me.id, id)} />
          </form>
          <p className="text-sm text-ink-700">
            GenRank.com 브랜드 페이지: <BrandName name={me.name} slug={me.slug} /> · <BrandName name={vs.name} slug={vs.slug} />
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton text={shareUrl} label="이 비교 주소 복사" done="두 브랜드가 담긴 주소를 복사했습니다." fail="복사하지 못했습니다. 주소창의 주소를 복사해 주세요." />
            <button type="button" onClick={() => window.print()} disabled={loading} className="min-h-11 border border-ink-900 px-3 text-sm font-semibold hover:bg-ink-900 hover:text-paper-light disabled:cursor-not-allowed disabled:border-ink-400 disabled:text-ink-500 disabled:hover:bg-transparent">
              인쇄 / PDF 저장
            </button>
          </div>
        </div>

        <Card title="한 줄 진단">
          {line && <p className="font-serif text-xl font-bold leading-snug sm:text-2xl">{line}</p>}
          <ul className="mt-2 space-y-1 text-base leading-relaxed">
            {line ? (
              <li>
                {me.name} 앞섬: {names('me')} / {vs.name} 앞섬: {names('vs')}
                {ahead('tie').length > 0 && ` / 같음: ${names('tie')}`}
              </li>
            ) : matrixState.status === 'error' && !notFound(matrixState.error) ? (
              <li>AI 서비스별 언급을 불러오지 못했습니다. 아래에서 다시 시도할 수 있습니다.</li>
            ) : (
              <li>AI 서비스별 언급 비교는 두 브랜드가 모두 matrix 상위 {matrix?.rows.length ?? 0}개 안에 있을 때만 할 수 있습니다.</li>
            )}
            {sg && !loading && <li>{gapLine(sg, me.name, vs.name)}</li>}
          </ul>
          {sourceNote}
        </Card>

        <Card title="이번 주 우선 공략 3곳">
          {loading ? (
            <Loading label="우선 공략 출처 계산 중" shape="table" />
          ) : vsOv.data?.sources.length === 0 ? (
            <Empty>GenRank.com 응답에 {vs.name} 답변의 인용 출처가 아직 없어 공략할 곳을 고를 수 없습니다.</Empty>
          ) : targets ? (
            <PriorityTargets
              cat={cat}
              targets={targets}
              me={me}
              vs={vs}
              noteDomains={noteDomains}
              done={new Set(done)}
              onToggleNote={onToggleNote}
              onToggleDone={onToggleDone}
              brief={() => buildBrief({ categoryKey: cat, categoryName, me: me.name, vs: vs.name, targets, done, site, source })}
            />
          ) : (
            <Empty>두 브랜드의 출처를 모두 불러와야 고를 수 있습니다. 한쪽만으로 추정하지 않습니다.</Empty>
          )}
          {sourceNote}
        </Card>

        <Card title="실행 → 다음 주 자동 대조">
          <NextWeekVerify
            cat={cat}
            catName={categoryName}
            me={me}
            vs={vs}
            weekStart={weekStart}
            picks={targets?.picks.map((t) => t.row.domain) ?? []}
            meOv={meOv.data}
            vsOv={vsOv.data}
            citations={citations}
          />
          {sourceNote}
        </Card>

        <Card title={`1:1 출처 역산표 — ${me.name} 대 ${vs.name}`}>
          {meOv.status === 'error' && <OverviewError name={me.name} state={meOv} />}
          {vsOv.status === 'error' && <OverviewError name={vs.name} state={vsOv} />}
          {citationsState.status === 'error' && !notFound(citationsState.error) && (
            <div className="mb-3">
              <p className="mb-1 text-sm font-semibold">이번 주 카테고리 인용을 불러오지 못했습니다. 브랜드 기준 숫자만 표시합니다.</p>
              <ErrorView error={citationsState.error} onRetry={citationsState.reload} />
            </div>
          )}
          <StaleNotice error={meOv.staleBecause ?? vsOv.staleBecause} />
          {[meOv.data, vsOv.data].map((o) => o && o.partial.length > 0 && <p key={o.entity.id} className="mb-2 text-sm text-amber-900">{o.entity.name}: 일부 항목({o.partial.join(', ')})을 GenRank.com이 아직 계산하지 못했습니다.</p>)}
          {loading ? (
            <Loading label="브랜드 출처 불러오는 중" shape="table" />
          ) : (
            sg && <SourceLedger sg={sg} me={me} vs={vs} citedList={citations ? citations.domains.length : null} surfaceTotal={surfaceTotal} noteDomains={noteDomains} onToggleNote={onToggleNote} />
          )}
          <div className="mt-3 space-y-1 text-xs text-ink-600">
            <p>
              <strong>목록에 없음은 인용 0이라는 뜻이 아닙니다.</strong> GenRank.com은 브랜드마다 상위 출처 10곳까지만 줍니다.
              {tail !== null && ` ${me.name} 목록에서 가장 적은 출처가 답변 ${tail}건이라, 목록에 없는 출처도 ${tail}건까지는 있을 수 있습니다.`}
            </p>
            <p>
              <strong>최근 4주</strong>(overview.sources)는 그 브랜드를 언급한 답변 중 이 출처를 인용한 답변 수입니다. <strong>이번 주</strong>(citations)는 카테고리 전체 답변에서 이 출처를 인용한 답변 수입니다{citations?.week_start ? ` — 측정 주 ${weekLabel(citations.week_start)}` : ''}. 기간과 기준이 달라 두 숫자를 더하거나 나누지 않습니다.
            </p>
          </div>
          {sourceNote}
        </Card>

        <Card title="AI 서비스별 언급 비교">
          {matrixState.status === 'error' && !notFound(matrixState.error) ? (
            <ErrorView error={matrixState.error} onRetry={matrixState.reload} />
          ) : !matrix || !matrix.rows.length ? (
            <Empty>이 카테고리는 AI 서비스별 언급 데이터(matrix)가 없습니다.</Empty>
          ) : (
            <>
              {(!inMatrix.me || !inMatrix.vs) && (
                <p className="mb-3 text-sm text-ink-700">
                  {[!inMatrix.me && me.name, !inMatrix.vs && vs.name].filter(Boolean).join('·')}은(는) matrix 상위 {matrix.rows.length}개 브랜드 밖이라 서비스별 언급 수가 없습니다.
                </p>
              )}
              <SurfaceTable gaps={gaps} me={me} vs={vs} surfaces={matrix.surfaces} />
              <p className="mt-2 text-xs text-ink-600">
                언급률 = mentions ÷ trials × 100. 차이 = {me.name} − {vs.name} (언급 수, 언급률은 %p). 시행 수가 같으면 언급 수로, 다르면 언급률로 앞섬을 판단.
                {matrix.window && <> 집계 {weekLabel(matrix.window.from_week)} ~ {weekLabel(matrix.window.to_week)} (GenRank.com matrix).</>}
              </p>
            </>
          )}
          {sourceNote}
        </Card>

        <Card title="최근 4주: 순위 추세와 출처 쏠림">
          {meOv.data && vsOv.data ? (
            <TrendFocus cat={cat} me={{ name: me.name, ov: meOv.data }} vs={{ name: vs.name, ov: vsOv.data }} />
          ) : loading ? (
            <Loading label="순위 추세 불러오는 중" />
          ) : (
            <Empty>두 브랜드의 최근 4주 기록을 모두 불러오지 못했습니다. 위 출처 역산표에서 다시 시도해 주세요.</Empty>
          )}
          {sourceNote}
        </Card>

        <Card title={`${me.name} 사이트, AI가 읽을 수 있나`}>
          {meOv.status === 'loading' ? (
            <Loading />
          ) : meOv.data ? (
            <SiteReadinessView r={site} other={vsOv.data ? { name: vs.name, r: siteReadiness(vsOv.data.entity.site) } : undefined} />
          ) : (
            <Empty>브랜드 정보를 불러오지 못했습니다. 위 출처 역산표에서 다시 시도해 주세요.</Empty>
          )}
          {sourceNote}
        </Card>
      </div>

      <PrintReport cat={cat} categoryName={categoryName} me={me} vs={vs} gaps={gaps} matrix={matrix} sg={sg} targets={targets} meOv={meOv.data} vsOv={vsOv.data} source={source} sample={mode === 'sample'} shareUrl={shareUrl()} />
    </>
  );
}

function BrandSelect({ id, label, value, options, onChange }: { id: string; label: string; value: string; options: BrandOption[]; onChange: (id: string) => void }) {
  return (
    <label htmlFor={id} className="block text-sm font-semibold">
      {label}
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 block min-h-11 w-full border border-ink-400 bg-paper-light px-2 text-base font-normal">
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.rank < 1e9 ? `${o.rank}위` : '순위 밖'} {o.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function OverviewError({ name, state }: { name: string; state: AsyncState<OverviewResponse> }) {
  return (
    <div className="mb-3">
      <p className="mb-1 text-sm font-semibold">{name} 출처를 불러오지 못했습니다.</p>
      <ErrorView error={state.error} onRetry={state.reload} />
    </div>
  );
}

function Cell({ m }: { m: SurfaceGap['me'] }) {
  if (!m) return <span className="text-ink-500">상위 밖</span>;
  return (
    <>
      <span className="tabular-nums">
        {m.mentions}/{m.trials}
      </span>
      <span className="block text-xs tabular-nums text-ink-600">{pct(m.rate)}</span>
    </>
  );
}

function SurfaceTable({ gaps, me, vs, surfaces }: { gaps: SurfaceGap[]; me: BrandOption; vs: BrandOption; surfaces: MatrixResponse['surfaces'] }) {
  return (
    <table className="w-full table-fixed border-collapse text-sm">
      <caption className="sr-only">AI 서비스별 두 브랜드 언급 수와 언급률, 차이</caption>
      <thead>
        <tr className="border-b border-ink-900 text-left text-xs text-ink-700">
          <th scope="col" className="w-[34%] py-2 pr-2 font-semibold">AI 서비스</th>
          <th scope="col" className="py-2 pr-2 font-semibold">
            <span className="line-clamp-2 break-words">{me.name}</span>
          </th>
          <th scope="col" className="py-2 pr-2 font-semibold">
            <span className="line-clamp-2 break-words">{vs.name}</span>
          </th>
          <th scope="col" className="w-[22%] py-2 text-right font-semibold">차이</th>
        </tr>
      </thead>
      <tbody>
        {gaps.map((g) => (
          <tr key={g.surface.model_id} className="border-b border-ink-200 align-top">
            <th scope="row" className="py-2 pr-2 text-left font-medium">
              <span className="block break-words">
                <ServiceName surface={g.surface} index={surfaces.indexOf(g.surface)} />
              </span>
            </th>
            <td className="py-2 pr-2">
              <Cell m={g.me} />
            </td>
            <td className="py-2 pr-2">
              <Cell m={g.vs} />
            </td>
            <td className={`py-2 text-right tabular-nums ${g.ahead === 'me' ? 'font-semibold text-ink-900' : g.ahead === 'vs' ? 'font-semibold text-accent-800' : 'text-ink-600'}`}>
              {signed(g.diff)}
              <span className="block text-xs font-normal">{signed(g.rateDiff, '%p')}</span>
              <span className="sr-only">{g.ahead === 'me' ? `${me.name} 앞섬` : g.ahead === 'vs' ? `${vs.name} 앞섬` : g.ahead === 'tie' ? '같음' : '비교 불가'}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const ACCESS_LABEL: Record<string, string> = { open: '열림', partial: '일부', closed: '닫힘' };
const yesNo = (v: boolean | null) => (v === null ? '확인 못 함' : v ? '있음' : '없음');

/** entity.site: robots.txt·sitemap·llms.txt, AI 크롤러 접근, 인용·링크. 데이터가 말하는 사실만 적는다. */
export function SiteReadinessView({ r, other }: { r: SiteReadiness | null; other?: { name: string; r: SiteReadiness | null } }) {
  if (!r) return <Empty>GenRank.com에 이 브랜드의 웹사이트 정보가 저장돼 있지 않습니다.</Empty>;
  const ai = r.crawlers.filter((c) => c.ai);
  const aiClosed = ai.filter((c) => c.access === 'closed');
  return (
    <div className="space-y-4 text-sm">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-ink-600">사이트</dt>
        <dd className="break-all font-semibold">{r.host}</dd>
        <dt className="text-ink-600">읽기 결과</dt>
        <dd>{r.read === 'ok' ? '정상' : r.read === 'failed' ? 'GenRank.com이 이번 주 사이트를 읽지 못함(아래 값은 마지막으로 읽은 결과일 수 있음)' : '확인 못 함'}</dd>
        <dt className="text-ink-600">robots.txt</dt>
        <dd>{r.robots === 'found' ? '있음' : r.robots ?? '확인 못 함'}</dd>
        <dt className="text-ink-600">sitemap</dt>
        <dd>{yesNo(r.sitemap)}</dd>
        <dt className="text-ink-600">llms.txt</dt>
        <dd>{yesNo(r.llmsTxt)}</dd>
        <dt className="text-ink-600">최근 4주 인용</dt>
        <dd className="tabular-nums">이 사이트 페이지를 인용한 답변 {fmt(r.citedAnswers)}건</dd>
        {r.linkingDomains !== null && (
          <>
            <dt className="text-ink-600">링크해 오는 도메인</dt>
            <dd className="tabular-nums">
              {fmt(r.linkingDomains)}개 (Common Crawl){r.topLinks.length > 0 && <span className="block break-all text-xs text-ink-600">상위: {r.topLinks.join(', ')}</span>}
            </dd>
          </>
        )}
      </dl>

      <div>
        <h4 className="mb-1 font-bold">
          AI 크롤러 접근 (robots.txt 판독){' '}
          <span className="font-normal text-ink-600">
            닫힘 {aiClosed.length} · 일부 {r.partial.filter((c) => c.ai).length} · AI 크롤러 {r.crawlers.filter((c) => c.ai).length}개
          </span>
        </h4>
        {aiClosed.length > 0 && (
          <p className="mb-2 border border-accent-300 bg-accent-50 p-2 text-accent-900">
            닫힌 AI 크롤러: <strong>{aiClosed.map((c) => c.name).join(', ')}</strong> — robots.txt가 이 크롤러의 접근을 막고 있습니다.
          </p>
        )}
        <ul className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          {ai.map((c) => (
            <li key={c.token} className="flex justify-between gap-2 border-b border-ink-200 py-1">
              <span className="min-w-0">
                {c.name} <span className="text-xs text-ink-600">{c.owner}</span>
              </span>
              <span className={c.access === 'closed' ? 'font-bold text-accent-800' : c.access === 'partial' ? 'font-semibold text-amber-900' : 'text-ink-700'}>{ACCESS_LABEL[c.access] ?? c.access}</span>
            </li>
          ))}
        </ul>
        {r.crawlers.length > ai.length && (
          <p className="mt-1 text-xs text-ink-600">
            검색 크롤러: {r.crawlers.filter((c) => !c.ai).map((c) => `${c.name} ${ACCESS_LABEL[c.access] ?? c.access}`).join(' · ')}
          </p>
        )}
      </div>

      <RobotsPatch r={r} aiAllOpen={ai.length > 0 && ai.every((c) => c.access === 'open')} />

      {r.citedPages && r.citedPages.list.length > 0 && (
        <div>
          <h4 className="mb-1 font-bold">AI가 인용한 페이지 중 이 사이트로 링크한 곳 · 측정 주 {weekLabel(r.citedPages.week)}</h4>
          <ul className="space-y-0.5 text-xs">
            {r.citedPages.list.map((p) => (
              <li key={p.url}>
                <a href={p.url} target="_blank" rel="noopener noreferrer" className="break-all underline decoration-ink-300 hover:text-accent-800">
                  {shortUrl(p.url)}
                </a>{' '}
                <span className="text-ink-600">(답변 {p.answers}건)</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {other && (
        <p className="border-t border-ink-200 pt-2 text-xs text-ink-700">
          비교 — {other.name}:{' '}
          {other.r ? `닫힌 AI 크롤러 ${other.r.closed.filter((c) => c.ai).length}개 · llms.txt ${yesNo(other.r.llmsTxt)} · sitemap ${yesNo(other.r.sitemap)} · 최근 4주 인용 답변 ${fmt(other.r.citedAnswers)}건` : '저장된 웹사이트 정보 없음'}
        </p>
      )}
      <p className="text-xs text-ink-600">entity.site (GenRank.com이 읽은 robots.txt·sitemap·llms.txt와 Common Crawl 링크 정보). 열림/닫힘은 robots.txt 규칙 판독 결과이며 실제 수집 여부를 뜻하지는 않습니다.</p>
    </div>
  );
}

function RobotsPatch({ r, aiAllOpen }: { r: SiteReadiness; aiAllOpen: boolean }) {
  const patch = robotsPatch(r);
  if (!patch) return aiAllOpen ? <p className="text-ink-700">판독한 AI 크롤러가 모두 열려 있어 robots.txt에서 고칠 줄이 없습니다.</p> : null;
  return (
    <div>
      <h4 className="mb-1 font-bold">막힌 AI 크롤러를 여는 robots.txt 줄</h4>
      <pre tabIndex={0} aria-label="robots.txt에 붙일 줄" className="overflow-x-auto border border-ink-300 bg-paper-light p-3 text-xs leading-relaxed">
        {patch}
      </pre>
      <div className="mt-2">
        <CopyButton text={() => patch} label="robots.txt 줄 복사" done="복사했습니다. 사이트의 robots.txt에 붙여 넣으세요." />
      </div>
      <p className="mt-1 text-xs text-ink-600">GenRank.com이 닫힘 또는 일부로 판독한 AI 크롤러만 넣은 일반 지침입니다. 열어도 AI가 실제로 수집하거나 순위가 오른다고 보장하지 않습니다. 이름을 따로 적은 크롤러에는 User-agent: * 규칙이 적용되지 않으니, 관리자·결제처럼 막아 둘 경로는 Disallow 줄로 다시 적으세요.</p>
    </div>
  );
}
