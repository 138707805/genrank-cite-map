import { BrandName } from './Links';
import type { HistoryResponse, RankingsResponse } from '../lib/types';
import { biggestRiser, methodologyBreaks, rankMovement, type Change, type SparkPoint } from '../lib/transform';
import { shortWeek, weekLabel } from '../lib/week';
import { Card, Empty } from './States';

function ChangeLabel({ change }: { change: Change }) {
  switch (change.kind) {
    case 'up':
      return <span className="font-semibold text-emerald-700">▲ {change.delta} 상승</span>;
    case 'down':
      return <span className="font-semibold text-rose-700">▼ {change.delta} 하락</span>;
    case 'new':
      return <span className="rounded bg-accent-100 px-1.5 py-0.5 text-xs font-bold text-accent-800">NEW</span>;
    default:
      return <span className="text-ink-500">— 변동 없음</span>;
  }
}

/** 순위 스파크라인(위가 1위). 방법론 메이저 버전이 바뀐 지점과 빈 주에서 선을 끊는다. */
export function Sparkline({ series, label }: { series: SparkPoint[]; label: string }) {
  const ranks = series.map((p) => p.rank).filter((r): r is number => r !== null);
  if (ranks.length === 0) return <span className="text-xs text-ink-500">기록 없음</span>;
  const W = 120;
  const H = 32;
  const max = Math.max(10, ...ranks);
  const x = (i: number) => (series.length === 1 ? W / 2 : 4 + (i * (W - 8)) / (series.length - 1));
  const y = (r: number) => 4 + ((r - 1) / (max - 1)) * (H - 8);
  const segments: string[] = [];
  let cur = '';
  series.forEach((p, i) => {
    if (p.rank === null || p.breakBefore) {
      if (cur) segments.push(cur);
      cur = '';
    }
    if (p.rank !== null) cur += `${cur ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.rank).toFixed(1)}`;
  });
  if (cur) segments.push(cur);
  const breakIdx = series.findIndex((p) => p.breakBefore);
  const last = series.length - 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={label} className="col-start-2 col-end-4 shrink-0 sm:col-start-auto sm:col-end-auto">
      {breakIdx > 0 && <line x1={(x(breakIdx - 1) + x(breakIdx)) / 2} x2={(x(breakIdx - 1) + x(breakIdx)) / 2} y1={2} y2={H - 2} stroke="#a89c86" strokeDasharray="2 2" />}
      {segments.map((d) => (
        <path key={d} d={d} fill="none" stroke="#8a3519" strokeWidth={2} strokeLinejoin="round" />
      ))}
      {series[last]?.rank != null && <circle cx={x(last)} cy={y(series[last].rank!)} r={3} fill="#8a3519" />}
    </svg>
  );
}

/** ④ 주간 순위 변동: rankings.previous_rank + history 8주 */
export function RankMovement({ rankings, history }: { rankings: RankingsResponse; history?: HistoryResponse }) {
  if (!rankings.rankings.length) return <Empty>이 카테고리는 이번 주 순위 데이터가 없습니다.</Empty>;
  const rows = rankMovement(rankings, history ?? null, 10);
  const slugOf = new Map(rankings.rankings.map((r) => [r.id, r.slug]));
  const top = rows[0];
  const riser = biggestRiser(rows);
  const breaks = methodologyBreaks(history ?? null);
  const hasHistory = !!history && history.weeks.length > 0;

  return (
    <div className="space-y-4">
      <Card title="이번 주 vs 지난주">
        <p className="text-sm text-ink-800">
          이번 주({weekLabel(rankings.week_start)}) vs 지난주({rankings.previous_week ? weekLabel(rankings.previous_week) : '비교 주 없음'})
        </p>
        <ul className="mt-3 divide-y divide-ink-200 border-y border-ink-200 text-sm">
          <li className={`py-2 ${top.previousRank !== 1 ? 'font-semibold text-accent-900' : ''}`}>
            <span className="font-semibold">이번 주 1위:</span> {top.name}{' '}
            {top.previousRank === 1 ? '(1위 유지)' : top.previousRank === null ? '(새 1위 · 지난주 비교 불가)' : `(지난주 ${top.previousRank}위 → 1위 교체)`}
          </li>
          <li className="py-2">
            <span className="font-semibold">최상승:</span> {riser && riser.change.kind === 'up' ? `${riser.name} (${riser.previousRank}위 → ${riser.rank}위, ▲${riser.change.delta})` : '상승한 브랜드 없음'}
          </li>
        </ul>
      </Card>

      <Card title="상위 10 순위 변동">
        <ol className="divide-y divide-ink-100">
          {rows.map((r) => (
            <li key={r.id} className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-2 text-sm sm:grid-cols-[2.5rem_minmax(0,1fr)_7rem_auto]">
              <span className="font-bold text-accent-800">{r.rank}위</span>
              <BrandName name={r.name} slug={slugOf.get(r.id)} className="break-words font-medium" />
              <span className="text-right">
                <ChangeLabel change={r.change} />
              </span>
              {hasHistory && <Sparkline series={r.series} label={`${r.name} 최근 ${r.series.length}주 순위: ${r.series.map((p) => `${shortWeek(p.week)} ${p.rank ?? '—'}위`).join(', ')}`} />}
            </li>
          ))}
        </ol>
        {hasHistory ? (
          <p className="mt-2 text-xs text-ink-600">
            스파크라인: 최근 {history!.weeks.length}주 순위(위쪽이 1위, {weekLabel(history!.weeks[0].week_start)} ~ {weekLabel(history!.weeks[history!.weeks.length - 1].week_start)}).
            {breaks.length > 0 && <> 방법론 버전 변경({breaks.join(', ')}) 구간은 비교 선을 끊음.</>}
          </p>
        ) : (
          <p className="mt-2 text-xs text-ink-600">주별 기록(history)을 불러오지 못해 추이선은 생략했습니다. 변동은 rankings의 previous_rank 기준입니다.</p>
        )}
      </Card>
    </div>
  );
}
