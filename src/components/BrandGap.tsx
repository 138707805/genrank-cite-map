import { useId } from 'react';
import type { CitationsResponse, MatrixResponse, OverviewResponse } from '../lib/types';
import type { AsyncState } from '../lib/hooks';
import { siteReadiness, sourceGap, surfaceGaps, type SiteReadiness, type SourceRow, type SurfaceGap } from '../lib/gap';
import { fmt, pct, serviceInfo, typeMeta } from '../lib/palette';
import { weekLabel } from '../lib/week';
import { shortUrl } from './CitationMap';
import { BrandName } from './Links';
import { ServiceName } from './SurfaceSplit';
import { Card, Empty, ErrorView, Loading, StaleNotice } from './States';

export interface BrandOption {
  id: string;
  slug: string;
  name: string;
  rank: number;
}

interface Props {
  options: BrandOption[];
  me: BrandOption | null;
  vs: BrandOption | null;
  onPair: (me: string, vs: string) => void;
  matrix?: MatrixResponse;
  citations?: CitationsResponse;
  meOv: AsyncState<OverviewResponse>;
  vsOv: AsyncState<OverviewResponse>;
  noteDomains: Set<string>;
  onToggleNote: (domain: string, include: boolean) => void;
}

const signed = (n: number | null, unit = '') => (n === null ? '—' : `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n)}${unit}`);

/** 격차: 내 브랜드 vs 경쟁 브랜드 — AI 서비스별 언급(matrix) · 출처(overview.sources) · 사이트 AI 준비(entity.site) */
export function BrandGap({ options, me, vs, onPair, matrix, citations, meOv, vsOv, noteDomains, onToggleNote }: Props) {
  const meId = useId();
  const vsId = useId();
  if (options.length < 2 || !me || !vs) return <Empty>비교할 브랜드가 2개 이상 필요합니다. 이 카테고리는 순위 데이터가 부족합니다.</Empty>;

  const gaps = matrix ? surfaceGaps(matrix, me.id, vs.id) : [];
  const inMatrix = { me: gaps.some((g) => g.me), vs: gaps.some((g) => g.vs) };
  const loading = meOv.status === 'loading' || vsOv.status === 'loading';
  const sg = meOv.data || vsOv.data ? sourceGap(meOv.data ?? null, vsOv.data ?? null, citations ?? null) : null;
  const surfaceTotal = matrix?.surfaces.length ?? citations?.answers.length ?? 0;
  const ahead = (k: 'me' | 'vs' | 'tie') => gaps.filter((g) => g.ahead === k).map((g) => serviceInfo(g.surface, matrix!.surfaces.indexOf(g.surface)).label);

  return (
    <div className="space-y-8">
      <form className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end" onSubmit={(e) => e.preventDefault()} aria-label="비교할 브랜드">
        <label htmlFor={meId} className="block text-sm font-semibold">
          내 브랜드
          <select id={meId} value={me.id} onChange={(e) => onPair(e.target.value, e.target.value === vs.id ? me.id : vs.id)} className="mt-1 block min-h-11 w-full border border-ink-400 bg-paper-light px-2 text-base font-normal">
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.rank < 1e9 ? `${o.rank}위` : '순위 밖'} {o.name}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={() => onPair(vs.id, me.id)} className="min-h-11 border border-ink-400 px-3 text-sm font-medium hover:border-accent-600">
          서로 바꾸기
        </button>
        <label htmlFor={vsId} className="block text-sm font-semibold">
          경쟁 브랜드
          <select id={vsId} value={vs.id} onChange={(e) => onPair(e.target.value === me.id ? vs.id : me.id, e.target.value)} className="mt-1 block min-h-11 w-full border border-ink-400 bg-paper-light px-2 text-base font-normal">
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.rank < 1e9 ? `${o.rank}위` : '순위 밖'} {o.name}
              </option>
            ))}
          </select>
        </label>
      </form>
      <p className="-mt-5 text-sm text-ink-700">
        GenRank.com 브랜드 페이지: <BrandName name={me.name} slug={me.slug} /> · <BrandName name={vs.name} slug={vs.slug} />
      </p>

      <Card title="한 줄 진단">
        <ul className="space-y-1 text-base leading-relaxed">
          {gaps.length > 0 && inMatrix.me && inMatrix.vs ? (
            <li>
              AI {gaps.length}곳 중 <strong>{me.name}</strong>이(가) 앞선 곳 {ahead('me').length}곳{ahead('me').length ? `(${ahead('me').join('·')})` : ''}, <strong>{vs.name}</strong>이(가) 앞선
              곳 {ahead('vs').length}곳{ahead('vs').length ? `(${ahead('vs').join('·')})` : ''}
              {ahead('tie').length > 0 && `, 같은 곳 ${ahead('tie').length}곳`}.
            </li>
          ) : (
            <li>AI 서비스별 언급 비교는 두 브랜드가 모두 matrix 상위 {matrix?.rows.length ?? 0}개 안에 있을 때만 할 수 있습니다.</li>
          )}
          {sg && (
            <li>
              출처: <strong>{vs.name}만</strong> 인용된 출처 {sg.gap.length}곳 · {me.name}만 {sg.strength.length}곳 · 공통 {sg.common.length}곳 (브랜드별 상위 출처 기준).
            </li>
          )}
        </ul>
      </Card>

      <Card title="AI 서비스별 언급 비교">
        {!matrix || !matrix.rows.length ? (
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
      </Card>

      <Card title={`출처 격차 — ${vs.name}에는 있고 ${me.name}에는 없는 출처`}>
        {loading && <Loading label="브랜드 출처 불러오는 중" />}
        {meOv.status === 'error' && <OverviewError name={me.name} state={meOv} />}
        {vsOv.status === 'error' && <OverviewError name={vs.name} state={vsOv} />}
        <StaleNotice error={meOv.staleBecause ?? vsOv.staleBecause} />
        {[meOv.data, vsOv.data].map((o) => o && o.partial.length > 0 && <p key={o.entity.id} className="mb-2 text-sm text-amber-900">{o.entity.name}: 일부 항목({o.partial.join(', ')})을 GenRank.com이 아직 계산하지 못했습니다.</p>)}
        {sg && !loading && (
          <div className="space-y-6">
            <SourceGroup title={`${vs.name}만 (격차)`} rows={sg.gap} me={me.name} vs={vs.name} surfaceTotal={surfaceTotal} noteDomains={noteDomains} onToggleNote={onToggleNote} empty={`${vs.name}에만 있는 출처가 없습니다.`} />
            <SourceGroup title={`${me.name}만 (강점)`} rows={sg.strength} me={me.name} vs={vs.name} surfaceTotal={surfaceTotal} noteDomains={noteDomains} onToggleNote={onToggleNote} empty={`${me.name}에만 있는 출처가 없습니다.`} />
            <SourceGroup title="공통" rows={sg.common} me={me.name} vs={vs.name} surfaceTotal={surfaceTotal} noteDomains={noteDomains} onToggleNote={onToggleNote} empty="두 브랜드가 함께 인용된 출처가 없습니다." />
          </div>
        )}
        <p className="mt-3 text-xs text-ink-600">
          <strong>브랜드 기준 최근 4주</strong>(overview.sources): 그 브랜드를 언급한 답변 중 이 출처를 인용한 답변 수 · 질문 수 · AI 서비스 수, 브랜드별 상위 출처만 제공됨.{' '}
          <strong>카테고리 기준 이번 주</strong>(citations): 카테고리 전체 답변에서 이 출처를 인용한 답변 수와 AI 서비스 수{citations?.week_start ? ` (${weekLabel(citations.week_start)})` : ''}.
        </p>
      </Card>

      <Card title={`${me.name} 사이트, AI가 읽을 수 있나`}>
        {meOv.status === 'loading' ? <Loading /> : meOv.data ? <SiteReadinessView r={siteReadiness(meOv.data.entity.site)} other={vsOv.data ? { name: vs.name, r: siteReadiness(vsOv.data.entity.site) } : undefined} /> : null}
      </Card>
    </div>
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

function SourceGroup(props: { title: string; rows: SourceRow[]; me: string; vs: string; surfaceTotal: number; noteDomains: Set<string>; onToggleNote: (d: string, include: boolean) => void; empty: string }) {
  const { title, rows, me, vs, surfaceTotal, noteDomains, onToggleNote, empty } = props;
  return (
    <section>
      <h4 className="mb-1 border-b border-ink-300 pb-1 text-sm font-bold">
        {title} <span className="font-normal text-ink-600">{rows.length}곳</span>
      </h4>
      {rows.length === 0 ? (
        <p className="py-2 text-sm text-ink-600">{empty}</p>
      ) : (
        <ul className="divide-y divide-ink-200">
          {rows.map((r) => {
            const inNotes = noteDomains.has(r.domain);
            return (
              <li key={r.domain} className="py-3 text-sm">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="break-all font-semibold">{r.domain}</span>
                  <span className="text-xs text-ink-600">{typeMeta(r.type).label}</span>
                  {r.owner && <span className="border border-ink-400 px-1.5 text-xs text-ink-700">{r.owner === 'vs' ? vs : me} 자체 사이트로 보임</span>}
                  <button
                    type="button"
                    onClick={() => onToggleNote(r.domain, !inNotes)}
                    aria-pressed={inNotes}
                    className={`ml-auto min-h-11 border px-3 text-xs font-semibold ${inNotes ? 'border-ink-900 bg-ink-900 text-paper-light' : 'border-ink-400 hover:border-accent-600'}`}
                  >
                    {inNotes ? '실행 노트에 있음 · 빼기' : '실행 노트에 담기'}
                  </button>
                </div>
                <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs text-ink-700">
                  <dt>최근 4주</dt>
                  <dd className="tabular-nums">
                    {r.vs ? `${vs} 답변 ${fmt(r.vs.answers)} · 질문 ${r.vs.questions} · AI ${r.vs.surfaces}곳` : `${vs} 없음`}
                    {' / '}
                    {r.me ? `${me} 답변 ${fmt(r.me.answers)} · 질문 ${r.me.questions} · AI ${r.me.surfaces}곳` : `${me} 없음`}
                  </dd>
                  <dt>이번 주</dt>
                  <dd className="tabular-nums">
                    {r.citation
                      ? `카테고리 인용 답변 ${fmt(r.citation.responses)} · AI ${r.citation.models}${surfaceTotal ? `/${surfaceTotal}` : ''}곳`
                      : '카테고리 인용 상위 목록 밖'}
                  </dd>
                </dl>
                {r.citation && r.citation.urls.length > 0 && (
                  <ul className="mt-1 space-y-0.5 text-xs">
                    {r.citation.urls.slice(0, 3).map((u) => (
                      <li key={u.url}>
                        <a href={u.url} target="_blank" rel="noopener noreferrer" className="break-all underline decoration-ink-300 hover:text-accent-800">
                          {u.title || shortUrl(u.url)}
                        </a>{' '}
                        <span className="text-ink-600">({u.responses}회)</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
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
        <dd className="tabular-nums">이 사이트 페이지를 인용한 답변 {fmt(r.citedAnswers)}개{r.citedPages ? ` · 인용된 페이지 ${r.citedPages.pages}개` : ''}</dd>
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

      {r.citedPages && r.citedPages.list.length > 0 && (
        <div>
          <h4 className="mb-1 font-bold">AI가 인용한 이 사이트 페이지 ({weekLabel(r.citedPages.week)})</h4>
          <ul className="space-y-0.5 text-xs">
            {r.citedPages.list.map((p) => (
              <li key={p.url}>
                <a href={p.url} target="_blank" rel="noopener noreferrer" className="break-all underline decoration-ink-300 hover:text-accent-800">
                  {shortUrl(p.url)}
                </a>{' '}
                <span className="text-ink-600">(답변 {p.answers})</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {other && (
        <p className="border-t border-ink-200 pt-2 text-xs text-ink-700">
          비교 — {other.name}:{' '}
          {other.r ? `닫힌 AI 크롤러 ${other.r.closed.filter((c) => c.ai).length}개 · llms.txt ${yesNo(other.r.llmsTxt)} · sitemap ${yesNo(other.r.sitemap)} · 최근 4주 인용 답변 ${fmt(other.r.citedAnswers)}개` : '저장된 웹사이트 정보 없음'}
        </p>
      )}
      <p className="text-xs text-ink-600">entity.site (GenRank.com이 읽은 robots.txt·sitemap·llms.txt와 Common Crawl 링크 정보). 열림/닫힘은 robots.txt 규칙 판독 결과이며 실제 수집 여부를 뜻하지는 않습니다.</p>
    </div>
  );
}

