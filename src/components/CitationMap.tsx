import { BrandName } from './Links';
import { useState } from 'react';
import type { CitationsResponse, GraphResponse, MatrixResponse, RankingsResponse } from '../lib/types';
import { buildCitationView, contentPriorities, sourcesBySurface, type BrandSources, type LinkedDomain, type Priority } from '../lib/transform';
import { fmt, pct, serviceInfo, TYPE_ACTION, typeMeta } from '../lib/palette';
import { useAsync, useClient } from '../lib/hooks';
import { weekLabel } from '../lib/week';
import { Card, Empty, ErrorView, Loading, StaleNotice } from './States';

interface Props {
  category: string;
  citations?: CitationsResponse;
  graph?: GraphResponse;
  rankings?: RankingsResponse;
  matrix?: MatrixResponse;
}

/** ② 인용 출처 역산: citations(이번 주 도메인 통계) + graph links(최근 4주 도메인→브랜드) */
export function CitationMap({ category, citations: latest, graph, rankings, matrix }: Props) {
  const client = useClient();
  const [week, setWeek] = useState<string | null>(null);
  const past = useAsync<CitationsResponse>(
    week ? (signal) => client.get('categories/' + category + '/citations', { language: 'ko', week, limit: 30, urls: 3 }, { signal }) : null,
    [client, category, week],
  );
  const [brandIdx, setBrandIdx] = useState(0);

  const citations = week ? past.data : latest;
  const view = buildCitationView(citations ?? null, graph ?? null, rankings?.rankings ?? []);
  const surfaceIndex = new Map((matrix?.surfaces ?? []).map((s, i) => [s.model_id, i]));
  const service = (modelId: string, i: number) => {
    const sf = matrix?.surfaces.find((s) => s.model_id === modelId);
    return serviceInfo(sf ?? { model_id: modelId }, surfaceIndex.get(modelId) ?? i);
  };
  const modelIds = matrix?.surfaces.map((s) => s.model_id) ?? citations?.answers.map((a) => a.model_id) ?? [];
  const weeks = latest?.weeks ?? [];
  const noCitations = !citations || citations.week_start === null || citations.domains.length === 0;
  const brand: BrandSources | undefined = view.brands[brandIdx] ?? view.brands[0];

  return (
    <div className="space-y-4">
      {weeks.length > 1 && (
        <label className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold">인용 데이터 주</span>
          <select
            value={week ?? latest?.week_start ?? ''}
            onChange={(e) => setWeek(e.target.value === latest?.week_start ? null : e.target.value)}
            className="min-h-11 border border-ink-400 bg-paper-light px-2"
          >
            {weeks.map((w) => (
              <option key={w} value={w}>
                {weekLabel(w)}
              </option>
            ))}
          </select>
        </label>
      )}

      {week && past.status === 'loading' && <Loading />}
      {week && past.status === 'error' && <ErrorView error={past.error} onRetry={past.reload} />}
      {week && <StaleNotice error={past.staleBecause} />}

      {(!week || past.status === 'success') &&
        (noCitations ? (
          <Empty>이 카테고리는 아직 인용 출처 데이터가 없습니다. 다른 주(weeks 목록)나 다른 카테고리를 선택해 보세요.</Empty>
        ) : (
          <>
            <PriorityCard priorities={contentPriorities(view)} />

            <Card title="AI 서비스별로 가장 많이 인용한 출처">
              <ul className="divide-y divide-ink-200">
                {sourcesBySurface(citations!, modelIds).map((s, i) => {
                  const sv = service(s.modelId, i);
                  return (
                    <li key={s.modelId} className="py-3 text-sm">
                      <p className="mb-1 flex items-center gap-2 font-semibold">
                        <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: sv.color }} />
                        <span>
                          {sv.label}
                          {sv.model && <span className="ml-1 text-xs font-normal text-ink-600">{sv.model}</span>}
                        </span>
                      </p>
                      {s.top.length === 0 ? (
                        <p className="text-ink-600">인용 출처 없음</p>
                      ) : (
                        <ol className="space-y-0.5">
                          {s.top.map((d, j) => (
                            <li key={d.domain} className="flex justify-between gap-2">
                              <span className="min-w-0 break-all">
                                {j + 1}. {d.domain} <span className="text-xs text-ink-600">({typeMeta(d.type).label})</span>
                              </span>
                              <span className="shrink-0 tabular-nums text-ink-700">
                                {d.responses}/{s.answers}
                              </span>
                            </li>
                          ))}
                        </ol>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-xs text-ink-600">숫자 = 그 서비스 답변 중 이 도메인을 인용한 답변 수 / 그 서비스의 답변 수 (citations by_model).</p>
            </Card>

            <Card title={`AI가 인용한 출처 유형 지형도 · ${weekLabel(citations!.week_start)}`}>
              <div className="flex h-6 w-full overflow-hidden rounded" role="img" aria-label={view.shares.map((s) => `${typeMeta(s.type).label} ${pct(s.share)}`).join(', ')}>
                {view.shares.map((s) => (
                  <div key={s.type} style={{ width: `${s.share}%`, background: typeMeta(s.type).color }} title={`${typeMeta(s.type).label} ${pct(s.share)}`} />
                ))}
              </div>
              <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
                {view.shares.map((s) => (
                  <li key={s.type} className="flex items-center gap-2">
                    <span aria-hidden className="h-3 w-3 shrink-0 rounded-sm" style={{ background: typeMeta(s.type).color }} />
                    <span className="min-w-0">
                      {typeMeta(s.type).label} <span className="tabular-nums text-ink-600">{pct(s.share)} ({fmt(s.responses)})</span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-ink-600">비중 = 유형별 인용 응답 수(types[].by_model[].responses 합) ÷ 전체 유형 합.</p>
            </Card>

            <Card title="1~3위 브랜드는 어디서 인용됐나 (도메인 → 브랜드)">
              {view.brands.length === 0 ? (
                <Empty>순위 데이터가 없어 브랜드별 출처를 계산할 수 없습니다.</Empty>
              ) : (
                <>
                  <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="브랜드 선택">
                    {view.brands.map((b, i) => (
                      <button
                        key={b.id}
                        type="button"
                        aria-pressed={brand?.id === b.id}
                        onClick={() => setBrandIdx(i)}
                        className={`min-h-11 rounded-full border px-4 text-sm font-medium ${brand?.id === b.id ? 'border-accent-700 bg-accent-700 text-white' : 'border-ink-300 bg-paper-light hover:border-accent-400'}`}
                      >
                        {b.rank}위 {b.name}
                      </button>
                    ))}
                  </div>
                  <FlowDiagram brands={view.brands} selectedId={brand?.id} />
                  {brand && <BrandSourceList brand={brand} slug={rankings?.rankings.find((r) => r.id === brand.id)?.slug} />}
                </>
              )}
            </Card>

            <Card title="주요 출처 Top 10">
              <ol className="space-y-3">
                {view.topDomains.map((d, i) => (
                  <li key={d.domain} className="border-b border-ink-100 pb-3 last:border-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-ink-500">{i + 1}</span>
                      <TypeBadge type={d.type} />
                      <span className="break-all font-medium">{d.domain}</span>
                      <span className="ml-auto text-sm tabular-nums text-ink-700">
                        인용 답변 {fmt(d.responses)} · AI {d.models}곳
                      </span>
                    </div>
                    <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs sm:grid-cols-3" aria-label={`${d.domain} 서비스별 인용 비율`}>
                      {d.by_model.map((m, j) => {
                        const sv = service(m.model_id, j);
                        const rate = m.answers > 0 ? Math.round((m.responses / m.answers) * 1000) / 10 : null;
                        return (
                          <li key={m.model_id} className="min-w-0">
                            <span className="flex justify-between gap-1">
                              <span className="truncate" title={sv.model || undefined}>{sv.label}</span>
                              <span className="tabular-nums text-ink-600">
                                {m.responses}/{m.answers}
                              </span>
                            </span>
                            <span className="mt-0.5 block h-1.5 rounded bg-ink-100" aria-hidden>
                              <span className="block h-1.5 rounded" style={{ width: `${rate ?? 0}%`, background: sv.color }} />
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                    {d.urls.length > 0 && (
                      <ul className="mt-2 space-y-1 text-sm">
                        {d.urls.slice(0, 3).map((u) => (
                          <li key={u.url}>
                            <a href={u.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center break-all text-accent-800 underline underline-offset-2 sm:min-h-0">
                              {u.title || shortUrl(u.url)}
                            </a>{' '}
                            <span className="text-xs text-ink-600">({u.responses}회)</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ol>
              <p className="mt-2 text-xs text-ink-600">서비스별 막대 = by_model[].responses ÷ 그 서비스의 answers (그 서비스 답변 중 이 도메인을 인용한 비율).</p>
            </Card>
          </>
        ))}

      <p className="text-xs text-ink-600">citations: 이번 주 카테고리(하위 포함) 답변 기준 · graph links: 최근 4주 공동 인용 기준 (GenRank.com API)</p>
    </div>
  );
}

export function PriorityCard({ priorities }: { priorities: Priority[] }) {
  if (!priorities.length) return null;
  return (
    <Card title="그래서 어디부터 써야 할까? — 출처 우선순위">
      <ol className="space-y-3">
        {priorities.map((p, i) => (
          <li key={p.domain} className="border-b border-ink-200 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-lg font-extrabold text-accent-800">{i + 1}</span>
              <TypeBadge type={p.type} />
              <span className="break-all font-semibold">{p.domain}</span>
            </div>
            <p className="mt-1 text-sm text-ink-800">
              {p.brands.length > 0 ? <>연결된 1~3위: <strong>{p.brands.join('·')}</strong></> : '1~3위 브랜드와 직접 연결 없음'}
              {' · '}AI {p.models}곳이 인용 · 인용 답변 {fmt(p.responses)}
            </p>
            <p className="mt-1 text-sm text-ink-700">→ {TYPE_ACTION[p.type] ?? TYPE_ACTION.other}</p>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-xs text-ink-600">
        순서 = ① 연결된 1~3위 브랜드 수 ② 인용한 AI 서비스 수 ③ 인용 답변 수 ④ 브랜드와 함께 나온 답변 수 (GenRank.com 응답 숫자로만 정렬, 새 점수 없음). “→” 문장은 출처 유형별 일반 가이드로, GenRank.com 데이터가 아닌 Cite-Map의 해석입니다.
      </p>
    </Card>
  );
}

function TypeBadge({ type }: { type: string }) {
  const m = typeMeta(type);
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-ink-200 bg-ink-50 px-2 py-0.5 text-xs">
      <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: m.color }} />
      {m.label}
    </span>
  );
}

function BrandSourceList({ brand, slug }: { brand: BrandSources; slug?: string }) {
  if (!brand.domains.length) return <Empty>{brand.name}와(과) 연결된 출처 도메인이 graph 응답에 없습니다.</Empty>;
  const max = brand.domains[0].answers || 1;
  return (
    <div className="mt-2">
      <h4 className="mb-2 text-sm font-semibold">
        {brand.name}의 출처 ({brand.domains.length}개 도메인)
        {slug && (
          <span className="ml-2 font-normal">
            <BrandName name="GenRank.com 브랜드 페이지" slug={slug} />
          </span>
        )}
      </h4>
      <ol className="space-y-2">
        {brand.domains.map((d: LinkedDomain) => (
          <li key={d.domain} className="text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <TypeBadge type={d.type} />
              <span className="break-all font-medium">{d.domain}</span>
              <span className="ml-auto tabular-nums text-ink-700">함께 나온 답변 {fmt(d.answers)}</span>
            </div>
            <div className="mt-1 h-2 rounded bg-ink-100" aria-hidden>
              <div className="h-2 rounded" style={{ width: `${(d.answers / max) * 100}%`, background: typeMeta(d.type).color }} />
            </div>
            {d.citation?.urls[0] && (
              <a href={d.citation.urls[0].url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-11 items-center break-all text-xs text-accent-800 underline underline-offset-2 sm:min-h-0">
                대표 페이지: {d.citation.urls[0].title || d.citation.urls[0].url}
              </a>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** 데스크톱용 연결도(SVG): 왼쪽 출처 도메인 → 오른쪽 1~3위 브랜드. 모바일은 아래 리스트로 대체. */
function FlowDiagram({ brands, selectedId }: { brands: BrandSources[]; selectedId?: string }) {
  const totals = new Map<string, { type: string; answers: number }>();
  for (const b of brands) for (const d of b.domains) totals.set(d.domain, { type: d.type, answers: (totals.get(d.domain)?.answers ?? 0) + d.answers });
  const domains = [...totals.entries()].sort((a, b) => b[1].answers - a[1].answers).slice(0, 10);
  if (!domains.length) return null;
  const rowH = 34;
  const H = Math.max(domains.length, brands.length) * rowH + 20;
  const W = 720;
  const dy = (i: number) => 20 + i * rowH;
  const by = (i: number) => (H / (brands.length + 1)) * (i + 1);
  const maxA = Math.max(...brands.flatMap((b) => b.domains.map((d) => d.answers)), 1);
  const selected = brands.find((b) => b.id === selectedId);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mb-4 hidden w-full md:block" role="img" aria-label={`${selected?.name ?? ''}로 이어지는 출처 연결도. 아래 목록에 같은 내용이 있습니다.`}>
      {brands.flatMap((b, bi) =>
        b.domains
          .filter((d) => domains.some(([name]) => name === d.domain))
          .map((d) => {
            const di = domains.findIndex(([name]) => name === d.domain);
            const on = b.id === selectedId;
            const x1 = 250;
            const x2 = 520;
            return (
              <path
                key={b.id + d.domain}
                d={`M${x1},${dy(di)} C${(x1 + x2) / 2},${dy(di)} ${(x1 + x2) / 2},${by(bi)} ${x2},${by(bi)}`}
                fill="none"
                stroke={on ? typeMeta(d.type).color : '#d9cfbd'}
                strokeOpacity={on ? 0.85 : 0.5}
                strokeWidth={1 + (d.answers / maxA) * 9}
              />
            );
          }),
      )}
      {domains.map(([name, info], i) => (
        <g key={name}>
          <circle cx={244} cy={dy(i)} r={6} fill={typeMeta(info.type).color} />
          <text x={232} y={dy(i) + 5} textAnchor="end" fontSize={14} fill="#1f1b17">
            {name}
          </text>
        </g>
      ))}
      {brands.map((b, i) => (
        <g key={b.id}>
          <circle cx={528} cy={by(i)} r={9} fill={b.id === selectedId ? '#8a3519' : '#a89c86'} />
          <text x={544} y={by(i) + 5} fontSize={15} fontWeight={b.id === selectedId ? 700 : 400} fill="#1f1b17">
            {b.rank}위 {b.name}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** 제목 없는 긴 URL(수백 자)은 호스트+경로 앞부분만 보여 준다. 전체 주소는 링크 대상에 그대로 남는다. */
export function shortUrl(url: string, max = 60): string {
  const bare = url.replace(/^https?:\/\/(www\.)?/, '');
  let text = bare;
  try {
    text = decodeURI(bare);
  } catch {
    // 잘못된 퍼센트 인코딩은 원문 그대로
  }
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}
