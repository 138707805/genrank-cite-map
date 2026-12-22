import { concentration, FOCUS, momentum, momentumGapText, momentumText, TREND_WEEKS, type Concentration, type Momentum } from '../lib/diagnosis';
import { fmt } from '../lib/palette';
import type { OverviewResponse } from '../lib/types';
import { shortWeek } from '../lib/week';

interface Side {
  name: string;
  ov: OverviewResponse;
}

const INK = '#2f2a25';
const BRICK = '#b9502f';

/** 최근 4주: 두 브랜드 순위 추세(overview.trend) + 출처 쏠림(overview.sources) */
export function TrendFocus({ cat, me, vs }: { cat: string; me: Side; vs: Side }) {
  const mm = momentum(me.ov, cat);
  const vm = momentum(vs.ov, cat);
  const gap = momentumGapText(mm, vm);
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="min-w-0">
        <h4 className="font-bold">순위 추세</h4>
        <RankTrail series={[{ name: me.name, m: mm, color: INK }, { name: vs.name, m: vm, color: BRICK }]} />
        <dl className="mt-2 space-y-1 text-sm">
          {[
            { name: me.name, m: mm, swatch: 'bg-ink-800' },
            { name: vs.name, m: vm, swatch: 'bg-accent-500' },
          ].map((s) => (
            <div key={s.name} className="flex flex-wrap gap-x-2">
              <dt className="font-semibold">
                <span aria-hidden className={`mr-1.5 inline-block h-2 w-3 ${s.swatch}`} />
                {s.name}
              </dt>
              <dd className="tabular-nums">{momentumText(s.m)}</dd>
            </div>
          ))}
        </dl>
        {gap && <p className="mt-1 text-sm font-semibold">{gap}</p>}
        <p className="mt-2 text-xs text-ink-600">
          GenRank.com이 준 최근 {TREND_WEEKS}주 업종 순위(overview.trend)입니다. 점수는 이 응답에 없어 순위만 비교합니다. 방법론 앞자리 숫자가 바뀐 주는 선을 끊고 비교에서 뺍니다.
        </p>
      </div>
      <div className="min-w-0">
        <h4 className="font-bold">출처 쏠림</h4>
        <div className="mt-2 space-y-5">
          <FocusBar name={me.name} c={concentration(me.ov.sources)} tones={['bg-ink-800', 'bg-ink-500', 'bg-ink-300']} />
          <FocusBar name={vs.name} c={concentration(vs.ov.sources)} tones={['bg-accent-700', 'bg-accent-400', 'bg-accent-200']} />
        </div>
        <p className="mt-3 text-xs text-ink-600">
          비중 = 상위 1곳(또는 3곳)을 인용한 답변 수 ÷ 받은 상위 출처(최대 10곳)의 답변 수 합계 × 100, 브랜드 기준 최근 4주. 한 답변이 여러 출처를 인용할 수 있어 합계는 고유 답변 수가 아닙니다. 1곳 {FOCUS.top1}% 이상 또는 3곳 {FOCUS.top3}% 이상이면
          경고하고, 출처 {FOCUS.minSources}곳 미만이거나 합계 {FOCUS.minAnswers}건 미만이면 표본 부족으로 둡니다. 이 기준은 Cite-Map의 해석입니다.
        </p>
      </div>
    </div>
  );
}

/** 주마다 두 브랜드 순위를 숫자와 함께 찍는다. 위가 1위 쪽 */
function RankTrail({ series }: { series: { name: string; m: Momentum; color: string }[] }) {
  const weeks = [...new Set(series.flatMap((s) => s.m.points.map((p) => p.week)))].sort();
  const ranks = series.flatMap((s) => s.m.points.map((p) => p.rank)).filter((r): r is number => r !== null);
  if (!ranks.length) return <p className="mt-2 border border-dashed border-ink-300 p-4 text-sm text-ink-700">이 업종의 주간 순위 기록이 없습니다.</p>;
  const [W, H, L, T, B] = [360, 170, 26, 44, 42];
  const [lo, hi] = [Math.min(...ranks), Math.max(...ranks)];
  const x = (week: string) => (weeks.length === 1 ? W / 2 : L + (weeks.indexOf(week) * (W - 2 * L)) / (weeks.length - 1));
  const y = (r: number) => (hi === lo ? (T + H - B) / 2 : T + ((r - lo) / (hi - lo)) * (H - B - T));
  const rankAt = (s: (typeof series)[number], week: string) => s.m.points.find((p) => p.week === week)?.rank ?? null;
  const breaks = weeks.filter((w, i) => i > 0 && series.some((s) => s.m.points.some((p) => p.week === w && p.breakBefore)));
  const version = (w: string) => series.flatMap((s) => s.m.points).find((p) => p.week === w)?.methodology;
  const label = series.map((s) => `${s.name}: ${s.m.points.map((p) => `${shortWeek(p.week)} ${p.rank ?? '기록 없음'}${p.rank ? '위' : ''}`).join(', ') || '기록 없음'}`).join('. ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="mt-1 block w-full max-w-lg">
      {breaks.map((w) => {
        const bx = (x(weeks[weeks.indexOf(w) - 1]) + x(w)) / 2;
        return (
          <g key={w}>
            <line x1={bx} x2={bx} y1={4} y2={H - 24} stroke="#736856" strokeDasharray="3 3" />
            <text x={bx + 4} y={12} fontSize={10} fill="#5f564a">
              방법론 v{version(weeks[weeks.indexOf(w) - 1])} → v{version(w)}
            </text>
          </g>
        );
      })}
      {weeks.map((w) => (
        <text key={w} x={x(w)} y={H - 6} textAnchor="middle" fontSize={11} fill="#5f564a">
          {shortWeek(w)}
        </text>
      ))}
      {series.map((s, si) => {
        const other = series[1 - si];
        return (
          <g key={s.name}>
            {s.m.points.slice(1).map((p, i) => {
              const prev = s.m.points[i];
              return p.rank === null || prev.rank === null || p.breakBefore ? null : <line key={p.week} x1={x(prev.week)} y1={y(prev.rank)} x2={x(p.week)} y2={y(p.rank)} stroke={s.color} strokeWidth={2} />;
            })}
            {s.m.points.map((p) => {
              if (p.rank === null) return null;
              const o = other ? rankAt(other, p.week) : null;
              const below = o !== null && (p.rank > o || (p.rank === o && si === 1));
              return (
                <g key={p.week}>
                  <circle cx={x(p.week)} cy={y(p.rank)} r={4.5} fill={s.color} stroke="#f6f1e6" strokeWidth={2} />
                  <text x={x(p.week)} y={y(p.rank) + (below ? 17 : -9)} textAnchor="middle" fontSize={12} fontWeight={700} fill="#1f1b17">
                    {p.rank}위
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

function FocusBar({ name, c, tones }: { name: string; c: Concentration | null; tones: [string, string, string] }) {
  const badge = !c ? '기록 없음' : !c.enough ? '표본 부족' : c.warn1 ? '쏠림 경고: 1곳 의존' : c.warn3 ? '쏠림 경고: 3곳 의존' : null;
  return (
    <div className="text-sm">
      <p className="flex flex-wrap items-baseline gap-x-2">
        <strong>{name}</strong>
        {badge ? (
          <span className={`border px-1.5 text-xs font-bold ${c?.enough ? 'border-accent-700 bg-accent-50 text-accent-800' : 'border-ink-400 text-ink-700'}`}>{badge}</span>
        ) : (
          <span className="text-xs text-ink-600">경고 기준 미만</span>
        )}
      </p>
      {!c ? (
        <p className="mt-1 text-ink-700">최근 4주에 이 브랜드 답변이 인용한 출처 기록이 없습니다.</p>
      ) : (
        <>
          {c.enough && (
            <div aria-hidden className="relative mb-4 mt-2">
              <div className="flex h-4 gap-0.5">
                <span className={tones[0]} style={{ width: `${c.share1}%` }} />
                <span className={tones[1]} style={{ width: `${c.share3 - c.share1}%` }} />
                <span className={`flex-1 ${tones[2]}`} />
              </div>
              {[FOCUS.top1, FOCUS.top3].map((p, i) => (
                <span key={p} className="absolute -bottom-4 top-0 border-l border-dashed border-ink-900 pl-1 pt-4 text-[0.6875rem] leading-4 text-ink-700" style={{ left: `${p}%` }}>
                  {i ? '3곳' : '1곳'} {p}%
                </span>
              ))}
            </div>
          )}
          <p className="tabular-nums">
            1위 출처 <span className="break-all font-semibold">{c.top[0].domain}</span> {fmt(c.top[0].answers)}건 ÷ 상위 {c.sources}곳 합계 {fmt(c.total)}건{c.enough && <> = <strong>{c.share1.toFixed(1)}%</strong></>}
          </p>
          {c.enough ? (
            <p className="tabular-nums">
              상위 3곳 {fmt(c.sum3)}건 ÷ {fmt(c.total)}건 = <strong>{c.share3.toFixed(1)}%</strong>
            </p>
          ) : (
            <p className="text-ink-700">비율을 해석하기에는 수가 적어 비중을 계산하지 않았습니다.</p>
          )}
        </>
      )}
    </div>
  );
}
