import { BrandName } from './Links';
import type { MatrixResponse, ModelsResponse, RankingsResponse } from '../lib/types';
import { buildSurfaceRankings, findAgreement } from '../lib/transform';
import { fmt, pct, serviceInfo } from '../lib/palette';
import { Card, Empty } from './States';

/** ① AI별 추천 지형: matrix의 surface별 mentions/trials로 서비스별 상위 5 비교 */
/** "ChatGPT" + 작은 글씨 "GPT-6 Luna" */
export function ServiceName({ surface, index }: { surface: { model_id: string; name?: string }; index: number }) {
  const { label, model } = serviceInfo(surface, index);
  return (
    <>
      {label}
      {model && <span className="ml-1 text-xs font-normal text-ink-600">{model}</span>}
    </>
  );
}

/** 공동 1위가 많으면(실측 최대 6곳) 앞 3개만 쓰고 "외 n곳" */
const names = (brands: { name: string }[], max = 3) =>
  brands.slice(0, max).map((b) => b.name).join(' · ') + (brands.length > max ? ` 외 ${brands.length - max}곳` : '');

export function SurfaceSplit({ matrix, rankings, models }: { matrix: MatrixResponse; rankings?: RankingsResponse; models?: ModelsResponse }) {
  if (!matrix.surfaces.length || !matrix.rows.length) {
    return <Empty>이 카테고리는 아직 AI별 세부 데이터가 없습니다. 다른 업종을 선택해 보세요.</Empty>;
  }
  const perSurface = buildSurfaceRankings(matrix, 5);
  const agreement = findAgreement(perSurface);
  const slugOf = new Map(matrix.rows.map((r) => [r.id, r.slug]));
  const overallTop = rankings ? [...rankings.rankings].sort((a, b) => a.rank - b.rank).slice(0, 5) : [];

  return (
    <div className="space-y-4">
      <Card title="한눈에 보기: AI 서비스마다 1위가 같을까?">
        <p className="text-base">
          {agreement.consensus ? (
            <>
              <strong className="text-accent-800">합의 1위: {agreement.consensus.name}</strong> — AI 서비스 {agreement.consensus.total}곳 중 {agreement.consensus.surfaces}곳에서 언급 1위
              {agreement.consensus.sole < agreement.consensus.surfaces && <> (단독 1위 {agreement.consensus.sole}곳, 나머지는 공동 1위)</>}
            </>
          ) : (
            <>
              <strong className="text-accent-800">합의 1위 없음</strong> — 서비스별 1위가 <strong>{agreement.distinctLeaders}개</strong> 브랜드로 갈렸습니다.
            </>
          )}
        </p>
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {agreement.leaders.map((l, i) => (
            <li key={l.surface.model_id} className="flex min-w-0 items-center gap-1.5 rounded-full border border-ink-200 bg-ink-50 px-3 py-1">
              <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: serviceInfo(l.surface, i).color }} />
              <span className="min-w-0 break-words">
                {serviceInfo(l.surface, i).label} {l.brands.length > 1 ? '공동 1위' : '1위'} <strong>{names(l.brands)}</strong>
              </span>
            </li>
          ))}
        </ul>
        {agreement.dissent.length > 0 && (
          <p className="mt-3 text-sm text-ink-700">
            <strong>이견:</strong>{' '}
            {agreement.dissent.map((d) => `${serviceInfo(d.surface, matrix.surfaces.indexOf(d.surface)).label}에서는 ${names(d.brands)}`).join(', ')}
          </p>
        )}
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {perSurface.map(({ surface, top, leaders }, i) => {
          const color = serviceInfo(surface, i).color;
          return (
            <Card
              key={surface.model_id}
              title={
                <span className="flex items-center gap-2">
                  <span aria-hidden className="h-3 w-3 shrink-0 rounded-full" style={{ background: color }} />
                  <span>
                    <ServiceName surface={surface} index={i} />
                  </span>
                </span>
              }
              aside={<span className="text-xs text-ink-600">가중치 {pct(surface.weight)}</span>}
            >
              {top.length === 0 ? (
                <Empty>이 서비스에서 언급된 브랜드가 없습니다.</Empty>
              ) : (
                <ol className="space-y-2">
                  {top.map((e) => (
                    <li key={e.id}>
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="min-w-0 break-words">
                          <span className="mr-1 font-bold text-ink-500">
                            {e.position}
                            {e.tied && <span className="ml-0.5 text-xs font-medium">공동</span>}
                          </span>
                          <BrandName name={e.name} slug={slugOf.get(e.id)} className="font-medium" />
                        </span>
                        <span className="shrink-0 tabular-nums text-ink-700">
                          {e.mentions}/{e.trials} · {pct(e.rate)}
                        </span>
                      </div>
                      <div className="mt-1 h-2 rounded bg-ink-100" aria-hidden>
                        <div className="h-2 rounded" style={{ width: `${e.rate ?? 0}%`, background: color }} />
                      </div>
                    </li>
                  ))}
                </ol>
              )}
              {leaders.length > top.length && <p className="mt-2 text-xs text-ink-600">공동 1위 {leaders.length}곳 중 {top.length}곳만 표시</p>}
            </Card>
          );
        })}
      </div>

      {overallTop.length > 0 && (
        <Card title="종합 순위 Top 5 (GenRank.com 가중 점수)">
          <ol className="divide-y divide-ink-200 text-sm">
            {overallTop.map((r) => (
              <li key={r.id} className="flex flex-wrap items-baseline gap-x-2 py-2">
                <span className="font-bold text-accent-800">{r.rank}위</span> <BrandName name={r.name} slug={r.slug} />
                <span className="ml-auto text-xs tabular-nums text-ink-600">점수 {fmt(r.score)}</span>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-ink-600">점수는 같은 카테고리·같은 주 안에서만 비교할 수 있습니다.</p>
        </Card>
      )}

      <p className="text-xs text-ink-600">
        GenRank.com API <code>matrix</code> 응답의 AI 서비스별 언급 수(mentions / trials) 기준 — 가중 점수 순위가 아닌 언급 기준 비교. 언급률 = mentions ÷ trials.
        언급 수가 같으면 같은 순위(공동)로 표시. 대상은 종합 상위 {matrix.rows.length}개 브랜드.
        {matrix.window && <> 집계 기간 {matrix.window.from_week} ~ {matrix.window.to_week}.</>}
        {models && models.models.length > 0 && <> 측정 패널: {models.models.map((m) => m.name).join(' · ')}.</>}
      </p>
    </div>
  );
}
