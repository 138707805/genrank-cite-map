// 브랜드 격차: "내 브랜드" vs "경쟁 브랜드". API 숫자는 그대로 쓰고, 차이·비율만 계산한다(계산식은 화면에 명시).
import type { CitationDomain, CitationsResponse, EntitySite, MatrixResponse, OverviewResponse, OverviewSource, Surface } from './types';
import { mentionRate } from './transform';

export interface Mention {
  mentions: number;
  trials: number;
  /** 언급률(%) = mentions ÷ trials × 100 */
  rate: number | null;
}

export interface SurfaceGap {
  surface: Surface;
  me: Mention | null;
  vs: Mention | null;
  /** 언급 수 차이 = 내 mentions − 경쟁 mentions */
  diff: number | null;
  /** 언급률 차이(%p) = 내 언급률 − 경쟁 언급률 */
  rateDiff: number | null;
  ahead: 'me' | 'vs' | 'tie' | null;
}

const cellOf = (matrix: MatrixResponse, id: string, surface: Surface, i: number): Mention | null => {
  const row = matrix.rows.find((r) => r.id === id);
  if (!row) return null;
  const c = row.cells.find((x) => x.model_id === surface.model_id) ?? row.cells[i];
  return c ? { mentions: c.mentions, trials: c.trials, rate: mentionRate(c.mentions, c.trials) } : null;
};

/** AI 서비스별 두 브랜드 비교(matrix). 브랜드가 matrix 행(상위 N)에 없으면 그쪽은 null */
export function surfaceGaps(matrix: MatrixResponse, meId: string, vsId: string): SurfaceGap[] {
  return matrix.surfaces.map((surface, i) => {
    const me = cellOf(matrix, meId, surface, i);
    const vs = cellOf(matrix, vsId, surface, i);
    const both = me && vs;
    const rateDiff = both && me.rate !== null && vs.rate !== null ? Math.round((me.rate - vs.rate) * 10) / 10 : null;
    const diff = both ? me.mentions - vs.mentions : null;
    // 시행 수가 같으면 언급 수로, 다르면 언급률로 앞섬을 판단
    const key = both ? (me.trials === vs.trials ? diff : rateDiff) : null;
    return { surface, me, vs, diff, rateDiff, ahead: key === null ? null : key > 0 ? 'me' : key < 0 ? 'vs' : 'tie' };
  });
}

export interface SourceRow {
  domain: string;
  type: string;
  /** 브랜드 기준 최근 4주(overview.sources) */
  me?: OverviewSource;
  vs?: OverviewSource;
  /** 카테고리 기준 이번 주(citations.domains). 없으면 이번 주 카테고리 인용 상위 목록 밖 */
  citation?: CitationDomain;
  /** 브랜드 자체 사이트('me'|'vs') 또는 다른 브랜드·기관 공식 사이트('other' — 타 브랜드 공식(참고)).
   *  실행 노트·우선 공략 자동 항목에서 뺀다 */
  owner?: 'me' | 'vs' | 'other';
}

export interface SourceGap {
  /** 경쟁 브랜드에만 있는 출처(격차) — 경쟁 answers 내림차순 */
  gap: SourceRow[];
  /** 내 브랜드에만 있는 출처(강점) */
  strength: SourceRow[];
  /** 둘 다 있는 출처 */
  common: SourceRow[];
}

// 브랜드 이름에서 나온 흔한 영어 낱말은 도메인 비교에 쓰지 않는다
const GENERIC = new Set(['dental', 'clinic', 'hospital', 'network', 'group', 'korea', 'official', 'play', 'plus', 'app', 'tv', 'the', 'co', 'kr', 'com', 'net', 'www', 'store', 'shop', 'news']);
const bareHost = (h: string) => h.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];

/** 규칙: 출처 도메인이 그 브랜드의 웹사이트(entity.website·site.host)이거나 그 하위 도메인,
 *  또는 도메인 낱말(점·하이픈으로 나눔) 하나가 브랜드 이름·별칭의 영문 낱말과 같으면 "자체 사이트"로 본다 */
export function ownedBy(domain: string, ov: OverviewResponse | null): boolean {
  if (!ov) return false;
  const d = bareHost(domain);
  const hosts = [ov.entity.website, ov.entity.site?.host].filter((h): h is string => !!h).map(bareHost);
  if (hosts.some((h) => d === h || d.endsWith(`.${h}`))) return true;
  const tokens = new Set([ov.entity.name, ...(ov.entity.aliases ?? [])].flatMap((a) => a.toLowerCase().match(/[a-z0-9]{2,}/g) ?? []).filter((t) => !GENERIC.has(t)));
  // 같은 낱말, 또는 낱말로 시작하되 2자 이하만 긴 라벨(udc-bg.kr의 udc ← UD). 3자 이상 길면 오탐이 많아 제외
  return d
    .split('.')
    .slice(0, -1)
    .flatMap((l) => l.split('-'))
    .some((l) => [...tokens].some((t) => l.startsWith(t) && l.length - t.length <= 2));
}

// 다른 브랜드·기관의 공식 사이트로 보이는 도메인(Cite-Map 해석 규칙). 예: dental.severance.healthcare(병원 공식), kuh.ac.kr(대학병원)
// 글을 올릴 수 있는 매체·커뮤니티·디렉터리 유형은 제외하고, 기관·기타 유형만 본다.
const OPEN_TYPES = new Set(['portal', 'social', 'community', 'directory', 'media', 'reference', 'shopping']);
const ORG_TLD = /\.(ac\.kr|go\.kr|or\.kr|edu|gov|mil|re\.kr)$/i;
const ORG_WORD = /(^|[.-])(dental|dent|hospital|clinic|medical|healthcare|medicine|univ|university|college|orthodontics|implant|surgery|치과|병원|의원|대학교|의료원)([.-]|$)/i;

/** 타 브랜드·기관 공식 사이트 여부: 공공·학교 도메인이거나, 병원·대학 이름이 도메인에 들어 있으면 참고로만 분류 */
export function otherOrgSite(domain: string, type?: string): boolean {
  if (type && OPEN_TYPES.has(type)) return false;
  const d = bareHost(domain);
  return ORG_TLD.test(d) || ORG_WORD.test(d);
}

/** 출처 비교는 두 브랜드의 출처 목록이 다 있을 때만 한다. 한쪽이 없으면 상대 출처가 전부 "격차"로 잘못 잡힌다 */
export const hasSources = (ov: OverviewResponse | undefined): ov is OverviewResponse => !!ov && !ov.partial.includes('sources');

export function sourceGap(me: OverviewResponse | null, vs: OverviewResponse | null, citations: CitationsResponse | null): SourceGap {
  const byDomain = new Map((citations?.domains ?? []).map((d) => [d.domain, d]));
  const meMap = new Map((me?.sources ?? []).map((s) => [s.domain, s]));
  const vsMap = new Map((vs?.sources ?? []).map((s) => [s.domain, s]));
  const row = (domain: string): SourceRow => {
    const m = meMap.get(domain);
    const v = vsMap.get(domain);
    const citation = byDomain.get(domain);
    const type = citation?.type ?? v?.type ?? m?.type ?? 'other';
    const owner = ownedBy(domain, vs) ? 'vs' : ownedBy(domain, me) ? 'me' : otherOrgSite(domain, type) ? 'other' : undefined;
    return { domain, type: citation?.type ?? v?.type ?? m?.type ?? 'other', me: m, vs: v, citation, owner };
  };
  const all = [...new Set([...vsMap.keys(), ...meMap.keys()])].map(row);
  const by = (k: 'me' | 'vs') => (a: SourceRow, b: SourceRow) => (b[k]?.answers ?? 0) - (a[k]?.answers ?? 0) || a.domain.localeCompare(b.domain);
  return {
    gap: all.filter((r) => r.vs && !r.me).sort(by('vs')),
    strength: all.filter((r) => r.me && !r.vs).sort(by('me')),
    common: all.filter((r) => r.me && r.vs).sort(by('vs')),
  };
}

/** robots.txt 크롤러 토큰 → 사람이 아는 이름과 운영사 */
export const CRAWLERS: Record<string, { name: string; owner: string; ai: boolean }> = {
  gptbot: { name: 'GPTBot', owner: 'OpenAI', ai: true },
  'oai-searchbot': { name: 'OAI-SearchBot', owner: 'OpenAI(ChatGPT 검색)', ai: true },
  'chatgpt-user': { name: 'ChatGPT-User', owner: 'OpenAI', ai: true },
  claudebot: { name: 'ClaudeBot', owner: 'Anthropic', ai: true },
  'claude-searchbot': { name: 'Claude-SearchBot', owner: 'Anthropic', ai: true },
  'claude-user': { name: 'Claude-User', owner: 'Anthropic', ai: true },
  'google-extended': { name: 'Google-Extended', owner: 'Google(Gemini)', ai: true },
  perplexitybot: { name: 'PerplexityBot', owner: 'Perplexity', ai: true },
  'perplexity-user': { name: 'Perplexity-User', owner: 'Perplexity', ai: true },
  'applebot-extended': { name: 'Applebot-Extended', owner: 'Apple', ai: true },
  'meta-externalagent': { name: 'Meta-ExternalAgent', owner: 'Meta', ai: true },
  bytespider: { name: 'Bytespider', owner: 'ByteDance', ai: true },
  amazonbot: { name: 'Amazonbot', owner: 'Amazon', ai: true },
  ccbot: { name: 'CCBot', owner: 'Common Crawl', ai: true },
  googlebot: { name: 'Googlebot', owner: 'Google 검색', ai: false },
  bingbot: { name: 'Bingbot', owner: 'Microsoft 검색(Copilot)', ai: false },
  applebot: { name: 'Applebot', owner: 'Apple 검색', ai: false },
  yeti: { name: 'Yeti', owner: '네이버 검색', ai: false },
  daum: { name: 'Daum', owner: '다음 검색', ai: false },
};

export interface CrawlerRow {
  token: string;
  name: string;
  owner: string;
  ai: boolean;
  access: string;
}

export interface SiteReadiness {
  host: string;
  /** 사이트 읽기 결과: ok(2xx·3xx) · failed(그 밖의 숫자, -1 포함) · unknown(값 없음) */
  read: 'ok' | 'failed' | 'unknown';
  robots: string | null;
  sitemap: boolean | null;
  llmsTxt: boolean | null;
  crawlers: CrawlerRow[];
  closed: CrawlerRow[];
  partial: CrawlerRow[];
  /** 최근 4주 이 사이트 페이지를 인용한 답변 수 */
  citedAnswers: number;
  linkingDomains: number | null;
  topLinks: string[];
  /** AI가 인용한 페이지 중 이 사이트로 링크한 곳(이 사이트의 페이지가 아니다) */
  citedPages: { week: string; pages: number; list: { url: string; answers: number }[] } | null;
}

// true/false만 믿고, -1 같은 다른 값은 확인 못 함(null)
const bool = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null);

const ACCESS_ORDER: Record<string, number> = { closed: 0, partial: 1, open: 2 };

export function siteReadiness(site: EntitySite | null | undefined): SiteReadiness | null {
  if (!site) return null;
  const r = site.reading;
  const crawlers: CrawlerRow[] = Object.entries(r?.crawlers ?? {})
    .map(([token, access]) => ({ token, access: String(access), ...(CRAWLERS[token] ?? { name: token, owner: '', ai: false }) }))
    .sort((a, b) => (ACCESS_ORDER[a.access] ?? 3) - (ACCESS_ORDER[b.access] ?? 3) || Number(b.ai) - Number(a.ai) || a.name.localeCompare(b.name));
  return {
    host: site.host,
    read: typeof r?.status !== 'number' ? 'unknown' : r.status >= 200 && r.status < 400 ? 'ok' : 'failed',
    robots: r?.robots ?? null,
    sitemap: bool(r?.sitemap),
    llmsTxt: bool(r?.llms_txt),
    crawlers,
    closed: crawlers.filter((c) => c.access === 'closed'),
    partial: crawlers.filter((c) => c.access === 'partial'),
    citedAnswers: site.cited_answers,
    linkingDomains: site.links?.linking_domains ?? null,
    topLinks: (site.links?.top ?? []).slice(0, 5).map((t) => t.domain),
    citedPages: site.cited_pages ? { week: site.cited_pages.week, pages: site.cited_pages.pages, list: site.cited_pages.list.slice(0, 3) } : null,
  };
}

/** 격차 비교 기본값: 내 브랜드 = 1위, 경쟁 = 2위(목록에 없는 id는 무시) */
export function pickPair(ids: string[], me: string | null, vs: string | null): { me: string | null; vs: string | null } {
  const m = me && ids.includes(me) ? me : ids[0] ?? null;
  const v = vs && ids.includes(vs) && vs !== m ? vs : ids.find((id) => id !== m) ?? null;
  return { me: m, vs: v };
}
