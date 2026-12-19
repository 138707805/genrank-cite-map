import type { MatrixResponse, ModelsResponse, RankingsResponse } from '../lib/types';
import { buildSurfaceRankings, findAgreement } from '../lib/transform';
import { fmt, pct, surfaceColor } from '../lib/palette';
import { Card, Empty } from './States';

/** ① AI별 추천 지형: matrix의 surface별 mentions/trials로 서비스별 상위 5 비교 */
export function SurfaceSplit({ matrix, rankings, models }: { matrix: MatrixResponse; rankings?: RankingsResponse; models?: ModelsResponse }) {
  if (!matrix.surfaces.length || !matrix.rows.length) {
    return <Empty>이 카테고리는 아직 AI별 세부 데이터가 없습니다. 다른 업종을 선택해 보세요.</Empty>;
  }
  const perSurface = buildSurfaceRankings(matrix, 5);
  const agreement = findAgreement(perSurface);
  const overallTop = rankings ? [...rankings.rankings].sort((a, b) => a.rank - b.rank).slice(0, 5) : [];

  return (
    <div className="space-y-4">
      <Card title="한눈에 보기: AI 서비스마다 1위가 같을까?">
        <p className="text-base">
          {agreement.consensus ? (
            <>
              <strong className="text-indigo-800">합의 1위: {agreement.consensus.name}</strong> — AI 서비스 {agreement.consensus.total}곳 중 {agreement.consensus.surfaces}곳에서 언급 1위
            </>
          ) : (
            <>
              <strong className="text-indigo-800">합의 1위 없음</strong> — 서비스별 1위가 <strong>{agreement.distinctLeaders}개</strong> 브랜드로 갈렸습니다.
            </>
          )}
        </p>
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {agreement.leaders.map((l, i) => (
            <li key={l.surface.model_id} className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1">
              <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: surfaceColor(l.surface.name, i) }} />
              {l.surface.name} 1위 <strong>{l.name}</strong>
            </li>
          ))}
        </ul>
        {agreement.dissent.length > 0 && (
          <p className="mt-3 text-sm text-slate-700">
            <strong>이견:</strong> {agreement.dissent.map((d) => `${d.name}(${d.surface.name}에서만 1위)`).join(', ')}
          </p>
        )}
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {perSurface.map(({ surface, top }, i) => {
          const color = surfaceColor(surface.name, i);
          return (
            <Card
              key={surface.model_id}
              title={
                <span className="flex items-center gap-2">
                  <span aria-hidden className="h-3 w-3 rounded-full" style={{ background: color }} />
                  {surface.name}
                </span>
              }
              aside={<span className="text-xs text-slate-600">가중치 {pct(Math.round(surface.weight * 1000) / 10)}</span>}
            >
              {top.length === 0 ? (
                <Empty>이 서비스에서 언급된 브랜드가 없습니다.</Empty>
              ) : (
                <ol className="space-y-2">
                  {top.map((e, j) => (
                    <li key={e.id}>
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="min-w-0 break-words">
                          <span className="mr-1 font-bold text-slate-500">{j + 1}</span>
                          <span className="font-medium">{e.name}</span>
                        </span>
                        <span className="shrink-0 tabular-nums text-slate-700">
                          {e.mentions}/{e.trials} · {pct(e.rate)}
                        </span>
                      </div>
                      <div className="mt-1 h-2 rounded bg-slate-100" aria-hidden>
                        <div className="h-2 rounded" style={{ width: `${e.rate ?? 0}%`, background: color }} />
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          );
        })}
      </div>

      {overallTop.length > 0 && (
        <Card title="종합 순위 Top 5 (GenRank.com 가중 점수)">
          <ol className="grid gap-2 text-sm sm:grid-cols-3 lg:grid-cols-5">
            {overallTop.map((r) => (
              <li key={r.id} className="rounded-lg bg-slate-50 px-3 py-2">
                <span className="font-bold text-indigo-800">{r.rank}위</span> {r.name}
                <span className="block text-xs text-slate-600">점수 {fmt(r.score)}</span>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-slate-600">점수는 같은 카테고리·같은 주 안에서만 비교할 수 있습니다.</p>
        </Card>
      )}

      <p className="text-xs text-slate-600">
        GenRank.com API <code>matrix</code> 응답의 AI 서비스별 언급 수(mentions / trials) 기준 — 가중 점수 순위가 아닌 언급 기준 비교. 언급률 = mentions ÷ trials.
        집계 기간 {matrix.window.from_week} ~ {matrix.window.to_week}.
        {models && models.models.length > 0 && <> 측정 패널: {models.models.map((m) => m.name).join(' · ')}.</>}
      </p>
    </div>
  );
}
