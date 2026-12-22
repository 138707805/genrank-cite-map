// 「AI 6곳 딴소리 지도」 데이터: 같은 질문에 한국어 AI 6곳이 서로 다른 1위를 꼽는 곳과 갈린 이유(인용 출처 차이).
// GenRank.com API v2 응답(matrix·citations)만으로 계산한다 — 지어낸 수치 없음.
import type { CitationsResponse, MatrixResponse } from './types';
import { grCategoryUrl } from './genrank';

export interface SplitSource {
  domain: string;
  /** 그 AI의 답변 중 이 도메인을 인용한 응답 수(citations.domains[].by_model[].responses) */
  responses: number;
  /** 그 AI의 답변 수(분모, by_model[].answers) */
  answers: number;
}

export interface SplitSurface {
  model_id: string;
  name: string;
  /** 그 AI가 가장 많이 언급한 브랜드(공동 1위 포함)와 언급 수 */
  tops: { name: string; mentions: number }[];
  /** 1위 브랜드의 언급 수(최다) */
  top_mentions: number;
  trials: number;
  /** 그 AI가 가장 많이 인용한 출처 2곳 */
  sources: SplitSource[];
}

export interface SplitCategory {
  key: string;
  name_ko: string;
  week_start: string | null;
  window_from: string | null;
  window_to: string | null;
  surfaces: SplitSurface[];
  /** 이번 주 데이터가 있는 AI 수(1위 브랜드를 꼽은 AI). 보통 6, 응답에 브랜드 언급이 없으면 줄어든다 */
  counted: number;
  /** 합의 n/counted: 같은 1위 묶음(공동 1위 포함)을 꼽은 최대 AI 수 */
  agreement: number;
  /** 합의가 2곳 이상일 때 그 1위 묶음(브랜드 이름). 합의가 1이면 null(6곳이 모두 다름) */
  agree_with: string[] | null;
  /** 가장 많은 AI가 1위(공동 포함)로 꼽은 브랜드 */
  top_brand: { name: string; ai: number } | null;
  /** 서로 다른 1위 브랜드 수(공동 1위 포함) */
  distinct_leaders: number;
  /** 서로 다른 1위 묶음 수 */
  distinct_sets: number;
  /** AI별 1위 인용 출처 중 서로 다른 도메인 수 */
  distinct_sources: number;
  /** 1위를 가른 인용 출처 도메인 목록(많이 쓴 순) */
  source_domains: string[];
  genrank_href: string;
  app_href: string;
}

export interface SplitsFile {
  meta: {
    week_start: string | null;
    methodology_version: string | null;
    generated_at: string;
    scope_categories: string[];
    scope_note: string;
    note: string;
  };
  categories: SplitCategory[];
}

const surfaceCell = (row: MatrixResponse['rows'][number], i: number, modelId: string) => {
  const cell = row.cells.find((x) => x.model_id === modelId) ?? row.cells[i];
  return { mentions: cell?.mentions ?? 0, trials: cell?.trials ?? 0 };
};

/** 한 업종의 matrix·citations로 딴소리 지도 한 칸을 만든다 */
export function buildSplit(cat: { key: string; name_ko: string }, matrix: MatrixResponse, citations: CitationsResponse, weekStart: string | null): SplitCategory {
  const surfaces: SplitSurface[] = matrix.surfaces.map((s, i) => {
    const cells = matrix.rows.map((row) => ({ name: row.name, rank: row.rank, ...surfaceCell(row, i, s.model_id) }));
    const max = cells.reduce((m, c) => Math.max(m, c.mentions), 0);
    const leaders = max > 0 ? cells.filter((c) => c.mentions === max).sort((a, b) => a.rank - b.rank) : [];
    const trials = cells[0]?.trials ?? 0;

    const srcRows = citations.domains
      .map((d) => {
        const m = d.by_model.find((x) => x.model_id === s.model_id);
        return m && m.responses > 0 ? { domain: d.domain, responses: m.responses, answers: m.answers } : null;
      })
      .filter((x): x is SplitSource => !!x)
      .sort((a, b) => b.responses - a.responses || a.domain.localeCompare(b.domain));

    return {
      model_id: s.model_id,
      name: s.name,
      tops: leaders.map((l) => ({ name: l.name, mentions: l.mentions })),
      top_mentions: max,
      trials,
      sources: srcRows.slice(0, 2),
    };
  });

  const keyOf = (s: SplitSurface) => [...new Set(s.tops.map((t) => t.name))].sort().join('|');
  const sets = surfaces.filter((s) => s.tops.length > 0).map(keyOf);
  const counted = sets.length;
  const setCount = new Map<string, number>();
  for (const k of sets) setCount.set(k, (setCount.get(k) ?? 0) + 1);
  const bestSet = [...setCount.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const agreement = bestSet ? bestSet[1] : 0;

  const brandCount = new Map<string, number>();
  for (const s of surfaces) for (const t of new Set(s.tops.map((x) => x.name))) brandCount.set(t, (brandCount.get(t) ?? 0) + 1);
  const bestBrand = [...brandCount.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];

  const topSources = surfaces.map((s) => s.sources[0]?.domain ?? null).filter((d): d is string => !!d);
  const domainCount = new Map<string, number>();
  for (const d of topSources) domainCount.set(d, (domainCount.get(d) ?? 0) + 1);
  const sourceDomains = [...domainCount.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([d]) => d);

  return {
    key: cat.key,
    name_ko: cat.name_ko,
    week_start: weekStart ?? matrix.window?.to_week ?? null,
    window_from: matrix.window?.from_week ?? null,
    window_to: matrix.window?.to_week ?? null,
    surfaces,
    counted,
    agreement,
    agree_with: agreement >= 2 ? bestSet[0].split('|') : null,
    top_brand: bestBrand ? { name: bestBrand[0], ai: bestBrand[1] } : null,
    distinct_leaders: brandCount.size,
    distinct_sets: setCount.size,
    distinct_sources: domainCount.size,
    source_domains: sourceDomains,
    genrank_href: grCategoryUrl(cat.key),
    app_href: `/c/${cat.key}?view=ai`,
  };
}

/** 딴소리 큰 순(합의가 낮은 순 → 다른 1위 묶음·출처가 많은 순) */
export function sortSplits(list: SplitCategory[]): SplitCategory[] {
  return [...list].sort(
    (a, b) =>
      a.agreement / Math.max(a.counted, 1) - b.agreement / Math.max(b.counted, 1) ||
      b.counted - a.counted ||
      a.agreement - b.agreement ||
      b.distinct_sets - a.distinct_sets ||
      b.distinct_sources - a.distinct_sources ||
      b.distinct_leaders - a.distinct_leaders ||
      a.key.localeCompare(b.key),
  );
}

/** 데이터가 있는 AI 중 같은 1위를 꼽은 AI 수 라벨 (보통 n/6) */
export const agreementLabel = (c: Pick<SplitCategory, 'agreement' | 'counted'>) => `${c.agreement}/${c.counted}`;

/** 헤드라인 문장: "스낵 및 과자 — AI 6곳이 모두 다른 1위를 꼽았습니다" 등 */
export function splitHeadline(c: SplitCategory): string {
  if (c.agreement <= 1) return c.counted < 6 ? `${c.name_ko}: AI ${c.counted}곳이 모두 다른 1위를 꼽았습니다` : `${c.name_ko}: AI 6곳이 모두 다른 1위를 꼽았습니다`;
  if (c.agreement >= 5) return `${c.name_ko}: AI ${c.counted}곳 중 ${c.agreement}곳이 같은 1위를 꼽았습니다`;
  return `${c.name_ko}: 합의 ${c.agreement}/${c.counted} — AI ${c.counted - c.agreement}곳이 딴소리를 합니다`;
}

/** 왜 갈렸나: AI별 1위 인용 출처가 몇 곳으로 갈렸는지 한 문장 */
export function splitReason(c: SplitCategory): string {
  const n = c.distinct_sources;
  const names = c.surfaces
    .filter((s) => s.sources[0])
    .map((s) => `${s.name} → ${s.sources[0].domain}`);
  if (!names.length) return 'AI별 인용 출처 자료가 없어 갈린 이유를 계산하지 못했습니다.';
  return n <= 1
    ? `1위를 가른 인용 출처는 1곳으로 같습니다: ${names.join(' · ')}`
    : `AI ${c.counted}곳이 1위를 고른 근거로 가장 많이 인용한 출처가 ${n}곳으로 갈렸습니다: ${names.join(' · ')}`;
}
