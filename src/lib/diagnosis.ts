// 격차 진단 규칙: 우선 공략 3곳 · 출처 쏠림 · 최근 4주 순위 추세 · 복사용 robots.txt/브리프.
// API 숫자를 그대로 쓴다. 조건·기준선은 Cite-Map이 정한 것이라 화면과 복사본에 규칙 문장(RULE)을 함께 적는다.
import type { CitationsResponse, OverviewResponse, OverviewSource } from './types';
import type { SiteReadiness, SourceGap, SourceRow, SurfaceGap } from './gap';
import { isBreak, type SparkPoint } from './transform';
import { fmt, OWN_SITE_STEPS, TYPE_STEPS, typeMeta } from './palette';
import { shortWeek } from './week';

// ── 이번 주 우선 공략 3곳 ─────────────────────────────────────────

export const TARGET_COUNT = 3;
export const CATEGORY_TOP = 10;

export interface Check {
  label: string;
  /** null = 이번 주 카테고리 인용을 불러오지 못해 확인 못 함(맞은 개수에 넣지 않는다) */
  ok: boolean | null;
}

export interface Target {
  row: SourceRow;
  checks: Check[];
  met: number;
  /** 같은 숫자면 같은 순위(공동) */
  place: number;
  shared: boolean;
}

export interface Targets {
  picks: Target[];
  /** 3위 경계에서 모든 숫자가 같아 순서를 정하지 않은 곳 */
  tied: Target[];
  /** 규칙 순서로 늘어놓은 후보 전체 */
  ranked: Target[];
  /** 후보들의 경쟁 브랜드 답변 수 중앙값 */
  median: number | null;
  /** 자체 사이트·GenRank.com이라 후보에서 뺀 곳 */
  excluded: string[];
  /** 다른 브랜드·기관 공식 사이트로 보여 "타 브랜드 공식(참고)"로 뺀 곳 — 공략 대상이 아니라 참고로만 보여 준다 */
  reference: SourceRow[];
}

export const RULE_CHECKS = ['경쟁 답변 수가 후보 중앙값 이상', '질문 2개 이상에서 인용', 'AI 2곳 이상이 함께 인용', `이번 주 카테고리 인용 ${CATEGORY_TOP}위 안`];
export const RULE = `조건 4개(${RULE_CHECKS.map((c, i) => `${'①②③④'[i]} ${c}`).join(', ')}) 중 맞는 개수가 많은 순. 개수가 같으면 경쟁 답변 → 질문 → AI 수 → 이번 주 카테고리 답변 순으로 비교하고, 그래도 같으면 순서를 정하지 않습니다.`;

const median = (ns: number[]): number | null => {
  if (!ns.length) return null;
  const s = [...ns].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** 이번 주 카테고리 인용 순위(답변 수가 같으면 공동). 목록에 없으면 null */
export function categoryRank(domain: string, citations: CitationsResponse | null): number | null {
  const hit = citations?.domains.find((d) => d.domain === domain);
  return hit ? 1 + citations!.domains.filter((d) => d.responses > hit.responses).length : null;
}

/** 측정 사이트 자신은 글을 올릴 곳이 아니라 권하지 않는다 */
export const isGenRank = (d: string) => /(^|\.)genrank\.com$/i.test(d);
const sortKeys = (t: Target) => [t.met, t.row.vs!.answers, t.row.vs!.questions, t.row.vs!.surfaces, t.row.citation?.responses ?? 0];
const compare = (a: Target, b: Target) => {
  const x = sortKeys(a);
  const y = sortKeys(b);
  const i = x.findIndex((v, k) => v !== y[k]);
  return i < 0 ? 0 : y[i] - x[i];
};

export function rankTargets(sg: SourceGap, citations: CitationsResponse | null): Targets {
  const usable = sg.gap.filter((r) => !r.owner && !isGenRank(r.domain));
  const mid = median(usable.map((r) => r.vs!.answers));
  const ranked = usable
    .map((row): Target => {
      const rank = categoryRank(row.domain, citations);
      const checks: Check[] = [
        { label: `답변 ${fmt(row.vs!.answers)}건 (중앙값 ${mid}건)`, ok: row.vs!.answers >= mid! },
        { label: `질문 ${row.vs!.questions}개`, ok: row.vs!.questions >= 2 },
        { label: `AI ${row.vs!.surfaces}곳`, ok: row.vs!.surfaces >= 2 },
        { label: citations ? (rank ? `이번 주 카테고리 ${rank}위` : '이번 주 카테고리 인용 목록 밖') : '이번 주 카테고리 인용 확인 못 함', ok: citations ? rank !== null && rank <= CATEGORY_TOP : null },
      ];
      return { row, checks, met: checks.filter((c) => c.ok).length, place: 0, shared: false };
    })
    .sort((a, b) => compare(a, b) || a.row.domain.localeCompare(b.row.domain));
  for (const t of ranked) {
    t.place = 1 + ranked.filter((o) => compare(o, t) < 0).length;
    t.shared = ranked.some((o) => o !== t && compare(o, t) === 0);
  }
  const edge = ranked[TARGET_COUNT - 1];
  const split = ranked.length > TARGET_COUNT && compare(edge, ranked[TARGET_COUNT]) === 0;
  return {
    picks: split ? ranked.filter((t) => t.place < edge.place) : ranked.slice(0, TARGET_COUNT),
    tied: split ? ranked.filter((t) => t.place === edge.place) : [],
    ranked,
    median: mid,
    excluded: sg.gap.filter((r) => (r.owner && r.owner !== 'other') || isGenRank(r.domain)).map((r) => r.domain),
    reference: sg.gap.filter((r) => r.owner === 'other'),
  };
}

// ── 출처 쏠림 ────────────────────────────────────────────────────

export const FOCUS = { top1: 50, top3: 80, minSources: 4, minAnswers: 10 };

export interface Concentration {
  sources: number;
  total: number;
  top: OverviewSource[];
  /** 상위 1곳·3곳 답변 수 합 ÷ 받은 목록 전체 답변 수 합 × 100 */
  share1: number;
  share3: number;
  sum3: number;
  /** 출처 4곳·답변 합계 10건 미만이면 false: 비율을 해석하지 않는다 */
  enough: boolean;
  warn1: boolean;
  warn3: boolean;
}

export function concentration(sources: OverviewSource[]): Concentration | null {
  const s = [...sources].sort((a, b) => b.answers - a.answers);
  const total = s.reduce((n, x) => n + x.answers, 0);
  if (!total) return null;
  const sum3 = s.slice(0, 3).reduce((n, x) => n + x.answers, 0);
  const share1 = (s[0].answers / total) * 100;
  const share3 = (sum3 / total) * 100;
  const enough = s.length >= FOCUS.minSources && total >= FOCUS.minAnswers;
  return { sources: s.length, total, top: s.slice(0, 3), share1, share3, sum3, enough, warn1: enough && share1 >= FOCUS.top1, warn3: enough && share3 >= FOCUS.top3 };
}

export function concentrationText(c: Concentration | null): string {
  if (!c) return '최근 4주 출처 기록 없음';
  if (!c.enough) return `표본 부족 — 출처 ${c.sources}곳, 답변 합계 ${fmt(c.total)}건`;
  return `상위 1곳 ${c.share1.toFixed(1)}% · 상위 3곳 ${c.share3.toFixed(1)}%${c.warn1 ? ' — 1곳 쏠림 경고' : c.warn3 ? ' — 3곳 쏠림 경고' : ' — 경고 기준 미만'}`;
}

// ── 최근 4주 순위 추세(overview.trend) ───────────────────────────

export const TREND_WEEKS = 4;

export interface Momentum {
  points: (SparkPoint & { methodology: string | null })[];
  /** ok: 비교 가능 · few: 순위 기록 4주 미만 · break: 방법론이 막 바뀌어 비교할 이전 주가 없음 */
  status: 'ok' | 'few' | 'break';
  from: { week: string; rank: number } | null;
  to: { week: string; rank: number } | null;
  /** 양수 = 순위 상승(숫자가 작아짐) */
  change: number;
  /** 비교에 쓴 주 수(방법론 메이저 버전이 같은 마지막 구간) */
  compared: number;
}

export function momentum(ov: OverviewResponse | null | undefined, cat: string): Momentum {
  const raw = [...(ov?.trend?.find((t) => t.category.key === cat)?.points ?? [])].sort((a, b) => a.week_start.localeCompare(b.week_start)).slice(-TREND_WEEKS);
  const points = raw.map((p, i) => ({ week: p.week_start, rank: p.rank, methodology: p.methodology_version, breakBefore: i > 0 && isBreak(raw[i - 1].methodology_version, p.methodology_version) }));
  const start = points.reduce((s, p, i) => (p.breakBefore ? i : s), 0);
  const seg = points.slice(start).filter((p): p is typeof p & { rank: number } => p.rank !== null);
  const status = points.filter((p) => p.rank !== null).length < TREND_WEEKS ? 'few' : seg.length < 2 ? 'break' : 'ok';
  const from = seg[0] ?? null;
  const to = seg[seg.length - 1] ?? null;
  return { points, status, from, to, change: status === 'ok' ? from.rank - to.rank : 0, compared: seg.length };
}

export function momentumText(m: Momentum): string {
  const n = m.points.filter((p) => p.rank !== null).length;
  if (m.status === 'few') return `표본 부족 — 순위 기록 ${n}주(4주 필요)`;
  if (m.status === 'break') return '비교 불가 — 이번 주에 방법론이 크게 바뀌어 비교할 이전 주가 없음';
  const move = m.change > 0 ? `${m.change}계단 상승` : m.change < 0 ? `${-m.change}계단 하락` : '유지';
  return `${shortWeek(m.from!.week)} ${m.from!.rank}위 → ${shortWeek(m.to!.week)} ${m.to!.rank}위, ${move}${m.compared < TREND_WEEKS ? ` (방법론이 같은 ${m.compared}주만 비교)` : ''}`;
}

/** 두 브랜드가 같은 주부터 비교 가능할 때만: 순위 차이가 좁혀졌는지 */
export function momentumGapText(me: Momentum, vs: Momentum): string | null {
  if (me.status !== 'ok' || vs.status !== 'ok' || me.from!.week !== vs.from!.week || me.to!.week !== vs.to!.week) return null;
  const was = me.from!.rank - vs.from!.rank;
  const now = me.to!.rank - vs.to!.rank;
  const before = Math.abs(was);
  const after = Math.abs(now);
  if (was * now < 0) return `두 브랜드의 앞뒤가 바뀌었습니다(${before}계단 ${was > 0 ? '뒤' : '앞'} → ${after}계단 ${now > 0 ? '뒤' : '앞'}, 내 브랜드 기준).`;
  if (before === after) return `두 브랜드의 순위 차이는 ${after}계단 그대로입니다.`;
  return `두 브랜드의 순위 차이가 ${before}계단에서 ${after}계단으로 ${after < before ? '좁혀졌습니다' : '벌어졌습니다'}.`;
}

// ── 한 줄 진단 ───────────────────────────────────────────────────

export function verdict(gaps: SurfaceGap[], me: string, vs: string): string | null {
  const n = (k: SurfaceGap['ahead']) => gaps.filter((g) => g.ahead === k).length;
  const [m, v] = [n('me'), n('vs')];
  if (!m && !v && !n('tie')) return null;
  if (v > m) return `${me}보다 ${vs}의 언급이 많은 AI가 ${gaps.length}곳 중 ${v}곳입니다.`;
  if (m > v) return `${vs}보다 ${me}의 언급이 많은 AI가 ${gaps.length}곳 중 ${m}곳입니다.`;
  return `AI ${gaps.length}곳에서 두 브랜드가 앞선 곳 수가 같습니다(각 ${m}곳).`;
}

export function gapLine(sg: SourceGap, me: string, vs: string): string {
  return sg.gap.length ? `${vs} 답변에는 인용됐지만 ${me} 상위 출처 목록에는 없는 곳이 ${sg.gap.length}곳입니다.` : `받은 목록에서 ${vs}에만 있는 출처는 없습니다.`;
}

// ── 복사용 문서 ──────────────────────────────────────────────────

/** robots.txt에 붙일 Allow 블록. GenRank.com이 closed/partial로 판독한 AI 크롤러만, 없으면 null */
export function robotsPatch(r: SiteReadiness | null): string | null {
  if (!r) return null;
  // 이름을 아는 크롤러만(ai=true는 CRAWLERS에 있는 토큰뿐)
  const closed = r.closed.filter((c) => c.ai);
  const partial = r.partial.filter((c) => c.ai);
  if (!closed.length && !partial.length) return null;
  const block = (rows: typeof closed) => [...rows.map((c) => `User-agent: ${c.name}`), 'Allow: /'];
  const lines = [
    `# ${r.host} robots.txt - AI 크롤러 허용`,
    '# 같은 크롤러를 막는 기존 Disallow 줄이 있으면 먼저 지우세요.',
    '# 이름을 따로 적은 크롤러에는 User-agent: * 규칙이 적용되지 않습니다.',
    '# 관리자·결제처럼 막아 둘 경로는 Allow 줄 아래에 Disallow로 다시 적으세요.',
  ];
  if (closed.length) lines.push(...block(closed));
  if (partial.length) lines.push('', '# 지금 일부 경로만 막힌 크롤러', ...block(partial));
  return `${lines.join('\n')}\n`;
}

export interface BriefInput {
  categoryKey: string;
  categoryName: string;
  me: string;
  vs: string;
  targets: Targets;
  done: string[];
  site: SiteReadiness | null;
  source: string;
}

/** 출처의 근거 숫자 한 줄: 브랜드 기준 최근 4주 / 카테고리 기준 이번 주를 나눠 적는다 */
export function targetEvidence(t: Target, me: string, vs: string): string[] {
  const { vs: v, citation: c } = t.row;
  return [
    `최근 4주: ${vs} 언급 답변 ${fmt(v!.answers)}건 · 질문 ${v!.questions}개 · AI ${v!.surfaces}곳, ${me} 상위 출처 목록에는 없음`,
    c ? `이번 주: 카테고리 답변 ${fmt(c.responses)}건 · AI ${c.models}곳이 인용` : '이번 주: 카테고리 인용 상위 목록 밖',
  ];
}

export function buildBrief(b: BriefInput): string {
  const done = new Set(b.done);
  const lines = [`# ${b.categoryName} 우선 공략 브리프 — ${b.me} vs ${b.vs}`, '', b.source, '', `고른 규칙(Cite-Map 해석): ${RULE}`];
  b.targets.picks.forEach((t) => {
    const { domain, type, citation } = t.row;
    lines.push('', `## ${t.shared ? '공동 ' : ''}${t.place}. ${domain} (${typeMeta(type).label})`, '', `- [${done.has(domain) ? 'x' : ' '}] **${domain}** 공략 완료`);
    for (const e of targetEvidence(t, b.me, b.vs)) lines.push(`- ${e}`);
    lines.push(`- 조건 ${t.met}/4: ${t.checks.map((c) => `${c.label} ${c.ok ? '충족' : c.ok === null ? '' : '미충족'}`.trim()).join(', ')}`);
    lines.push(citation?.urls.length ? `- 대표 페이지: ${citation.urls[0].url}` : '- 대표 페이지: 이번 주 카테고리 인용 목록에 주소가 없음');
    lines.push('- 할 일(Cite-Map 해석)', ...(TYPE_STEPS[type] ?? TYPE_STEPS.other).map((s) => `  - [ ] ${s}`));
  });
  if (!b.targets.picks.length) lines.push('', '이번 주는 숫자로 순서를 정할 수 있는 우선 공략 출처가 없습니다.');
  if (b.targets.tied.length) lines.push('', `숫자가 모두 같아 순서를 정하지 않은 곳: ${b.targets.tied.map((t) => t.row.domain).join(', ')}`);
  lines.push('', '## 내 사이트(공식 안내·FAQ)', '', ...OWN_SITE_STEPS.map((s) => `- [ ] ${s}`));
  const patch = robotsPatch(b.site);
  if (patch) lines.push('- [ ] robots.txt에서 막힌 AI 크롤러 열기(일반 지침이며 수집·순위 상승을 보장하지 않음)', '', '```', patch.trimEnd(), '```');
  lines.push('', '---', `원본: https://www.genrank.com/ko-kr/c/${b.categoryKey} · 실행해도 AI 추천 순위가 오른다는 보장은 없습니다.`);
  return lines.join('\n');
}
