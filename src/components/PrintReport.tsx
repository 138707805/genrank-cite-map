import { siteReadiness, type SourceGap, type SurfaceGap } from '../lib/gap';
import { concentration, concentrationText, gapLine, momentum, momentumGapText, momentumText, robotsPatch, RULE, targetEvidence, verdict, type Targets } from '../lib/diagnosis';
import { grCategoryUrl } from '../lib/genrank';
import { pct, serviceInfo, TYPE_ACTION, typeMeta } from '../lib/palette';
import type { MatrixResponse, OverviewResponse } from '../lib/types';
import { weekLabel } from '../lib/week';
import type { BrandOption } from './BrandGap';
import { shortUrl } from './CitationMap';

interface Props {
  cat: string;
  categoryName: string;
  me: BrandOption;
  vs: BrandOption;
  gaps: SurfaceGap[];
  matrix?: MatrixResponse;
  sg: SourceGap | null;
  targets: Targets | null;
  meOv?: OverviewResponse;
  vsOv?: OverviewResponse;
  source: string;
  sample: boolean;
  shareUrl: string;
}

const rankText = (b: BrandOption) => (b.rank < 1e9 ? `${b.rank}위` : '순위 밖');
const H = 'mb-1 border-b border-ink-900 pb-0.5 font-serif text-[12pt] font-bold';

/** 인쇄할 때만 보이는 A4 한 장 요약. 화면에서는 숨긴다(index.css의 @media print와 짝) */
export function PrintReport({ cat, categoryName, me, vs, gaps, matrix, sg, targets, meOv, vsOv, source, sample, shareUrl }: Props) {
  const both = gaps.some((g) => g.me) && gaps.some((g) => g.vs);
  const line = both ? verdict(gaps, me.name, vs.name) : null;
  const site = siteReadiness(meOv?.entity.site);
  const closed = robotsPatch(site) ? site : null;
  const sides = [
    { b: me, ov: meOv },
    { b: vs, ov: vsOv },
  ];
  const mm = momentum(meOv, cat);
  const vm = momentum(vsOv, cat);
  const between = momentumGapText(mm, vm);
  return (
    <article aria-label="인쇄용 진단 리포트" className="print-report hidden text-[9.5pt] leading-snug text-ink-900 print:block">
      <header className="mb-3 border-b-2 border-ink-900 pb-2">
        <p className="flex justify-between text-[9pt]">
          <span>Cite-Map 진단 리포트{sample && ' · 예시 데이터(실제 측정값 아님)'}</span>
          <span>측정 주 {weekLabel(meOv?.meta.week_start ?? matrix?.window?.to_week)}</span>
        </p>
        <p className="mt-1 font-serif text-[19pt] font-bold leading-tight">
          {me.name} <span className="font-normal">대</span> {vs.name}
        </p>
        <p>
          업종 {categoryName} · {me.name} {rankText(me)} · {vs.name} {rankText(vs)}
        </p>
      </header>

      <section className="mb-3">
        <p className={H}>요약</p>
        {line && <p className="text-[11pt] font-bold">{line}</p>}
        <p>{sg ? gapLine(sg, me.name, vs.name) : '두 브랜드의 출처를 모두 불러오지 못해 출처 격차는 계산하지 않았습니다.'}</p>
      </section>

      {both && (
        <section className="mb-3">
          <p className={H}>AI 서비스별 언급 (최근 4주, 언급 답변/전체 답변)</p>
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-ink-400 text-left">
                <th scope="col">AI 서비스</th>
                <th scope="col">{me.name}</th>
                <th scope="col">{vs.name}</th>
                <th scope="col" className="text-right">
                  언급률 차이
                </th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {gaps.map((g) => (
                <tr key={g.surface.model_id} className="border-b border-ink-200">
                  <th scope="row" className="py-0.5 text-left font-medium">
                    {serviceInfo(g.surface).label}
                  </th>
                  {[g.me, g.vs].map((m, i) => (
                    <td key={i}>{m ? `${m.mentions}/${m.trials} (${pct(m.rate)})` : '상위 밖'}</td>
                  ))}
                  <td className={`text-right ${g.ahead === 'vs' ? 'font-bold text-accent-800' : ''}`}>{g.rateDiff === null ? '비교 불가' : `${g.rateDiff > 0 ? '+' : g.rateDiff < 0 ? '−' : '±'}${Math.abs(g.rateDiff).toFixed(1)}%p`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="mb-3">
        <p className={H}>이번 주 우선 공략</p>
        {!targets ? (
          <p>출처를 불러오지 못해 고르지 않았습니다.</p>
        ) : (
          <>
            {targets.picks.map((t) => (
              <div key={t.row.domain} className="print-keep grid grid-cols-[9mm_1fr] border-b border-ink-200 py-1">
                <p className="font-serif text-[15pt] font-bold leading-none text-accent-700">{t.place}</p>
                <div>
                  <p>
                    <strong>{t.row.domain}</strong> ({typeMeta(t.row.type).label}) · 조건 {t.met}/4 충족{t.shared && ' · 공동 순위'}
                  </p>
                  {targetEvidence(t, me.name, vs.name).map((e) => (
                    <p key={e}>{e}</p>
                  ))}
                  <p>할 일(Cite-Map 해석): {TYPE_ACTION[t.row.type] ?? TYPE_ACTION.other}</p>
                  {t.row.citation?.urls[0] && <p className="break-all text-ink-700">대표 페이지: {shortUrl(t.row.citation.urls[0].url, 90)}</p>}
                </div>
              </div>
            ))}
            {targets.tied.length > 0 && <p className="mt-1">숫자가 모두 같아 순서를 정하지 않은 곳: {targets.tied.map((t) => t.row.domain).join(', ')}</p>}
            {!targets.ranked.length && <p>공략 후보가 없습니다.</p>}
          </>
        )}
      </section>

      <section className="print-keep mb-3">
        <p className={H}>최근 4주 순위 추세와 출처 쏠림</p>
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-ink-400 text-left">
              <th scope="col">브랜드</th>
              <th scope="col">업종 순위</th>
              <th scope="col">출처 쏠림</th>
            </tr>
          </thead>
          <tbody>
            {sides.map(({ b, ov }, i) => (
              <tr key={b.id} className="border-b border-ink-200 align-top">
                <th scope="row" className="py-0.5 pr-2 text-left font-medium">
                  {b.name}
                </th>
                <td className="pr-2">{ov ? momentumText(i ? vm : mm) : '불러오지 못함'}</td>
                <td>{ov ? concentrationText(concentration(ov.sources)) : '불러오지 못함'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {between && <p className="mt-1">{between}</p>}
        {closed && (
          <p className="mt-1">
            {closed.host} robots.txt에서 막힌 AI 크롤러:{' '}
            {[...closed.closed, ...closed.partial]
              .filter((c) => c.ai)
              .map((c) => `${c.name}${c.access === 'partial' ? '(일부)' : ''}`)
              .join(', ')}
          </p>
        )}
      </section>

      <footer className="print-keep border-t-2 border-ink-900 pt-1 text-[8pt] text-ink-700">
        <p className="font-bold text-ink-900">
          {source}
        </p>
        <p>원본 페이지: {grCategoryUrl(cat)}</p>
        <p>우선 공략 규칙: {RULE}</p>
        <p>
          쏠림 = 상위 1곳(3곳) 답변 수 ÷ 받은 상위 출처(최대 10곳) 답변 수 합계. 1곳 50% 또는 3곳 80% 이상이면 경고. 브랜드 출처는 최근 4주 상위 10곳만 제공되어, 목록에 없다고 인용이 0은 아닙니다. 규칙과 기준은 Cite-Map의 해석이며 실행해도 순위 상승을 보장하지
          않습니다.
        </p>
        <p className="break-all">이 화면 다시 열기: {shareUrl}</p>
      </footer>
    </article>
  );
}
