// 화면용 파생 계산(순수 함수). API 숫자는 바꾸지 않고 정렬·조인·비율(라벨 명시)만 계산한다.
import type {
  CitationDomain,
  CitationsResponse,
  GraphResponse,
  HistoryResponse,
  MatrixResponse,
  RankingRow,
  RankingsResponse,
  Surface,
} from './types';

// ── ① AI별 추천 지형 ─────────────────────────────────────────────

export interface SurfaceEntry {
  id: string;
  name: string;
  mentions: number;
  trials: number;
  /** 언급률(%) = mentions / trials × 100, 소수 1자리. trials가 0이면 null */
  rate: number | null;
  overallRank: number;
  /** 그 서비스 안의 언급 순위. 언급 수가 같으면 같은 순위(공동) — 1, 1, 3 … */
  position: number;
  /** 같은 언급 수의 다른 브랜드가 있음 */
  tied: boolean;
}

export interface SurfaceRanking {
  surface: Surface;
  /** 언급 순 상위 n (동점은 종합 rank 순으로 나열만 하고 순위는 같게) */
  top: SurfaceEntry[];
  /** 언급 1위(공동 포함) 전부 */
  leaders: SurfaceEntry[];
}

export function mentionRate(mentions: number, trials: number): number | null {
  return trials > 0 ? Math.round((mentions / trials) * 1000) / 10 : null;
}

/** surface별 mentions 내림차순 상위 n. mentions 0은 제외. 동점은 같은 순위(공동)로 표시한다. */
export function buildSurfaceRankings(matrix: MatrixResponse, n = 5): SurfaceRanking[] {
  return matrix.surfaces.map((surface, i) => {
    const sorted = matrix.rows
      .map((row) => {
        const cell = row.cells.find((c) => c.model_id === surface.model_id) ?? row.cells[i];
        const mentions = cell?.mentions ?? 0;
        const trials = cell?.trials ?? 0;
        return { id: row.id, name: row.name, mentions, trials, rate: mentionRate(mentions, trials), overallRank: row.rank };
      })
      .filter((e) => e.mentions > 0)
      .sort((a, b) => b.mentions - a.mentions || a.overallRank - b.overallRank);
    const entries: SurfaceEntry[] = sorted.map((e) => ({
      ...e,
      position: 1 + sorted.filter((o) => o.mentions > e.mentions).length,
      tied: sorted.some((o) => o !== e && o.mentions === e.mentions),
    }));
    return { surface, top: entries.slice(0, n), leaders: entries.filter((e) => e.position === 1) };
  });
}

export interface Agreement {
  /** 서비스별 언급 1위(공동 포함) */
  leaders: { surface: Surface; brands: { id: string; name: string }[] }[];
  /** 1위(공동 포함)에 오른 서로 다른 브랜드 수 */
  distinctLeaders: number;
  /** 과반 서비스에서 1위(공동 포함)인 브랜드. sole = 단독 1위인 서비스 수 */
  consensus: { id: string; name: string; surfaces: number; sole: number; total: number } | null;
  /** 합의 1위가 1위가 아닌 서비스와 그 서비스의 1위 */
  dissent: { surface: Surface; brands: { id: string; name: string }[] }[];
}

export function findAgreement(rankings: SurfaceRanking[]): Agreement {
  const leaders = rankings
    .filter((r) => r.leaders.length > 0)
    .map((r) => ({ surface: r.surface, brands: r.leaders.map(({ id, name }) => ({ id, name })), overall: r.leaders }));
  const counts = new Map<string, { id: string; name: string; n: number; sole: number; rank: number }>();
  for (const l of leaders) {
    for (const e of l.overall) {
      const c = counts.get(e.id) ?? { id: e.id, name: e.name, n: 0, sole: 0, rank: e.overallRank };
      c.n += 1;
      if (l.overall.length === 1) c.sole += 1;
      counts.set(e.id, c);
    }
  }
  const best = [...counts.values()].sort((a, b) => b.n - a.n || b.sole - a.sole || a.rank - b.rank)[0];
  const consensus = best && best.n > leaders.length / 2 ? { id: best.id, name: best.name, surfaces: best.n, sole: best.sole, total: leaders.length } : null;
  const dissent = consensus ? leaders.filter((l) => !l.brands.some((b) => b.id === consensus.id)) : [];
  return {
    leaders: leaders.map(({ surface, brands }) => ({ surface, brands })),
    distinctLeaders: counts.size,
    consensus,
    dissent: dissent.map(({ surface, brands }) => ({ surface, brands })),
  };
}

// ── ② 인용 출처 역산 ─────────────────────────────────────────────

export const CITATION_TYPES = ['portal', 'social', 'community', 'directory', 'shopping', 'media', 'reference', 'public', 'other'] as const;

export interface TypeShare {
  type: string;
  responses: number;
  /** 전체 유형 합 대비 비중(%), 소수 1자리 */
  share: number;
}

/** 유형별 인용 응답 수 = citations.types[].by_model[].responses 합 */
export function typeShares(citations: CitationsResponse): TypeShare[] {
  const sums = citations.types.map((t) => ({ type: t.type, responses: t.by_model.reduce((s, m) => s + m.responses, 0) }));
  const total = sums.reduce((s, t) => s + t.responses, 0);
  return sums
    .filter((t) => t.responses > 0)
    .map((t) => ({ ...t, share: total > 0 ? Math.round((t.responses / total) * 1000) / 10 : 0 }))
    .sort((a, b) => b.responses - a.responses);
}

export interface LinkedDomain {
  domain: string;
  type: string;
  /** graph links: 최근 4주 이 도메인과 브랜드가 같은 답변에 함께 나온 수 */
  answers: number;
  /** citations.domains와 join된 이번 주 정보(없으면 undefined) */
  citation?: CitationDomain;
}

export interface BrandSources {
  id: string;
  name: string;
  rank: number;
  domains: LinkedDomain[];
}

export interface CitationView {
  shares: TypeShare[];
  topDomains: CitationDomain[];
  brands: BrandSources[];
}

export function buildCitationView(citations: CitationsResponse | null, graph: GraphResponse | null, rankings: RankingRow[], brandCount = 3): CitationView {
  const byDomain = new Map((citations?.domains ?? []).map((d) => [d.domain, d]));
  const graphType = new Map((graph?.sources.domains ?? []).map((d) => [d.domain, d.type]));
  const top = [...rankings].sort((a, b) => a.rank - b.rank).slice(0, brandCount);
  const brands = top.map((r) => ({
    id: r.id,
    name: r.name,
    rank: r.rank,
    domains: (graph?.sources.links ?? [])
      .filter((l) => l.entity_id === r.id)
      .map((l) => {
        const citation = byDomain.get(l.domain);
        return { domain: l.domain, type: citation?.type ?? graphType.get(l.domain) ?? 'other', answers: l.answers, citation };
      })
      .sort((a, b) => b.answers - a.answers || a.domain.localeCompare(b.domain)),
  }));
  return {
    shares: citations ? typeShares(citations) : [],
    topDomains: [...(citations?.domains ?? [])].sort((a, b) => b.responses - a.responses).slice(0, 10),
    brands,
  };
}

export interface Priority {
  domain: string;
  type: string;
  /** 이 도메인과 연결된 1~3위 브랜드 이름 */
  brands: string[];
  /** 1~3위 브랜드와 함께 나온 답변 수 합(graph links) */
  linkAnswers: number;
  /** 이 도메인을 인용한 AI 서비스 수(citations.models) */
  models: number;
  /** 이 도메인을 인용한 답변 수(citations.responses) */
  responses: number;
}

/**
 * "어디부터 써야 할까": 새 점수를 만들지 않고 응답 숫자로만 정렬한다.
 * 정렬 키 = ① 연결된 1~3위 브랜드 수 ② 인용 AI 서비스 수 ③ 인용 답변 수 ④ 브랜드와 함께 나온 답변 수
 */
export function contentPriorities(view: CitationView, n = 5): Priority[] {
  const map = new Map<string, Priority>();
  const get = (domain: string, type: string, c?: CitationDomain) => {
    let p = map.get(domain);
    if (!p) {
      p = { domain, type, brands: [], linkAnswers: 0, models: c?.models ?? 0, responses: c?.responses ?? 0 };
      map.set(domain, p);
    }
    return p;
  };
  for (const b of view.brands) {
    for (const d of b.domains) {
      const p = get(d.domain, d.type, d.citation);
      p.brands.push(b.name);
      p.linkAnswers += d.answers;
    }
  }
  for (const c of view.topDomains) get(c.domain, c.type, c);
  return [...map.values()]
    .sort((a, b) => b.brands.length - a.brands.length || b.models - a.models || b.responses - a.responses || b.linkAnswers - a.linkAnswers || a.domain.localeCompare(b.domain))
    .slice(0, n);
}

export interface SurfaceSources {
  modelId: string;
  /** 그 서비스의 답변 수(분모) */
  answers: number;
  top: { domain: string; type: string; responses: number }[];
}

/** AI 서비스별로 가장 많이 인용한 도메인(by_model[].responses 내림차순) */
export function sourcesBySurface(citations: CitationsResponse, modelIds: string[], n = 3): SurfaceSources[] {
  return modelIds.map((modelId) => {
    const rows = citations.domains
      .map((d) => ({ domain: d.domain, type: d.type, m: d.by_model.find((x) => x.model_id === modelId) }))
      .filter((r) => r.m && r.m.responses > 0);
    const answers = rows[0]?.m?.answers ?? citations.answers.find((a) => a.model_id === modelId)?.answers ?? 0;
    return {
      modelId,
      answers,
      top: rows
        .sort((a, b) => b.m!.responses - a.m!.responses || a.domain.localeCompare(b.domain))
        .slice(0, n)
        .map((r) => ({ domain: r.domain, type: r.type, responses: r.m!.responses })),
    };
  });
}

// ── ③ 언어권 온도차 ─────────────────────────────────────────────

/** 비교용 이름: 소문자, 공백·문장부호(’ ' + & . - 등) 제거 */
export const normalizeName = (s: string) => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/**
 * 한국어(ko)·영어(en) 인덱스는 엔터티 id·slug가 달라(넷플릭스 ↔ netflix) 이름만으로는 같은 브랜드를 못 찾는다.
 * shortcut: Cite-Map이 직접 정리한 한·영 브랜드명 대응표(정규화된 이름). 목록에 없는 브랜드는 다른 브랜드로 본다 — API가 언어 간 공통 id를 주면 그것으로 교체.
 */
export const KO_EN_ALIASES: Record<string, string> = {
  넷플릭스: 'netflix', 디즈니: 'disney', 디즈니플러스: 'disney', 유튜브: 'youtube', 유튜브프리미엄: 'youtubepremium',
  애플tv: 'appletv', 애플티비: 'appletv', 아마존프라임비디오: 'amazonprimevideo', 프라임비디오: 'primevideo', 스포티파이: 'spotify',
  버거킹: 'burgerking', 맥도날드: 'mcdonalds', 스타벅스: 'starbucks', 서브웨이: 'subway', 써브웨이: 'subway', 도미노피자: 'dominos',
  피자헛: 'pizzahut', 파파존스: 'papajohns', 타코벨: 'tacobell', 쉐이크쉑: 'shakeshack', 파이브가이즈: 'fiveguys', 케이에프씨: 'kfc',
  노드vpn: 'nordvpn', 서프샤크: 'surfshark', 익스프레스vpn: 'expressvpn',
};

/** 정규화한 이름을 언어 공통 키로: 대응표 → 영문 이름 그대로, 'disney+'·'디즈니+'는 '+' 제거로 같아짐 */
const brandKey = (name: string) => {
  const n = normalizeName(name);
  return KO_EN_ALIASES[n] ?? n;
};

export interface CompareResult {
  common: { ko: RankingRow; en: RankingRow }[];
  koOnly: RankingRow[];
  enOnly: RankingRow[];
}

/** 같은 브랜드 판정: slug 일치, 이름(대소문자·공백·문장부호 무시) 일치, 또는 한·영 대응표 일치 */
export function compareIndices(ko: RankingRow[], en: RankingRow[], n = 5): CompareResult {
  const koTop = [...ko].sort((a, b) => a.rank - b.rank).slice(0, n);
  const enTop = [...en].sort((a, b) => a.rank - b.rank).slice(0, n);
  const same = (a: RankingRow, b: RankingRow) => (a.slug && a.slug === b.slug) || brandKey(a.name) === brandKey(b.name);
  const common: CompareResult['common'] = [];
  for (const k of koTop) {
    const match = enTop.find((e) => same(k, e));
    if (match) common.push({ ko: k, en: match });
  }
  return {
    common,
    koOnly: koTop.filter((k) => !common.some((c) => c.ko === k)),
    enOnly: enTop.filter((e) => !common.some((c) => c.en === e)),
  };
}

// ── ④ 주간 순위 변동 ─────────────────────────────────────────────

export type Change = { kind: 'up' | 'down'; delta: number } | { kind: 'new' } | { kind: 'same' };

export interface SparkPoint {
  week: string;
  rank: number | null;
  /** 이 점 앞에서 방법론 메이저 버전이 바뀌어 선을 끊어야 함 */
  breakBefore: boolean;
}

export interface MovementRow {
  id: string;
  name: string;
  rank: number;
  previousRank: number | null;
  change: Change;
  series: SparkPoint[];
}

const major = (v: string | null | undefined) => (v ?? '').split('.')[0];
/** 두 주 모두 버전이 있고 메이저가 다를 때만 단절로 본다(측정 중단 주는 null) */
export const isBreak = (a: string | null, b: string | null) => a !== null && b !== null && major(a) !== major(b);

export function changeOf(rank: number, previousRank: number | null, seenBefore: boolean): Change {
  if (previousRank === null) return seenBefore ? { kind: 'same' } : { kind: 'new' };
  if (previousRank > rank) return { kind: 'up', delta: previousRank - rank };
  if (previousRank < rank) return { kind: 'down', delta: rank - previousRank };
  return { kind: 'same' };
}

export function rankMovement(rankings: RankingsResponse, history: HistoryResponse | null, n = 10): MovementRow[] {
  const weeks = history?.weeks ?? [];
  const current = rankings.week_start;
  return [...rankings.rankings]
    .sort((a, b) => a.rank - b.rank)
    .slice(0, n)
    .map((r) => {
      const series: SparkPoint[] = weeks.map((w, i) => ({
        week: w.week_start,
        rank: history!.points.find((p) => p.entity_id === r.id && p.week_start === w.week_start)?.rank ?? null,
        breakBefore: i > 0 && isBreak(weeks[i - 1].methodology_version, w.methodology_version),
      }));
      // previous_rank가 null이어도 history에 이번 주 이전 기록이 있으면 NEW가 아님(비교 불가 → 변동 없음 표시)
      const seenBefore = series.some((p) => p.week < current && p.rank !== null);
      return { id: r.id, name: r.name, rank: r.rank, previousRank: r.previous_rank, change: changeOf(r.rank, r.previous_rank, seenBefore), series };
    });
}

/** 방법론 메이저 버전이 바뀐 지점("4.4→7.1") 목록 */
export function methodologyBreaks(history: HistoryResponse | null): string[] {
  const w = history?.weeks ?? [];
  const out: string[] = [];
  for (let i = 1; i < w.length; i++) {
    if (isBreak(w[i - 1].methodology_version, w[i].methodology_version)) out.push(`${w[i - 1].methodology_version}→${w[i].methodology_version}`);
  }
  return out;
}

export function biggestRiser(rows: MovementRow[]): MovementRow | null {
  let best: MovementRow | null = null;
  for (const r of rows) {
    if (r.change.kind === 'up' && (!best || (best.change.kind === 'up' && r.change.delta > best.change.delta))) best = r;
  }
  return best;
}
