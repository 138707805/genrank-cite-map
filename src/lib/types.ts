// GenRank.com API v2 응답 타입 (docs/GENRANK_API_NOTES.md 기준, 구현에 쓰는 필드만)

export type Language = 'ko' | 'en';

export interface Meta {
  api_version?: string;
  language?: string;
  week_start?: string | null;
  generated_at?: string;
  /** 측정되지 않는 카테고리 등에서는 null */
  methodology_version?: string | null;
  /** "예시 데이터"에만 true. 실제 API 응답에는 없음. */
  sample?: boolean;
}

export interface CategoryRef {
  key: string;
  name_ko: string;
  name_en: string;
  level?: number;
  geo_mode?: string | null;
}

export interface CategoryListItem extends CategoryRef {
  parent_key?: string | null;
  questions?: number;
  regional_questions?: number;
  brands?: number;
  leaders?: { id: string; slug: string; name: string; score: number }[];
}

export interface CategoriesResponse {
  meta: Meta;
  total: number;
  categories: CategoryListItem[];
}

export interface RankingRow {
  id: string;
  slug: string;
  name: string;
  rank: number;
  score: number;
  previous_rank: number | null;
}

export interface RankingsResponse {
  meta: Meta;
  category: CategoryRef;
  week_start: string;
  previous_week: string | null;
  /** 현재 측정 대상이 아닌 카테고리는 null (week_start는 마지막 측정 주) */
  methodology_version: string | null;
  total: number;
  offset: number;
  rankings: RankingRow[];
}

export interface Surface {
  model_id: string;
  name: string;
  role?: string;
  /** matrix.surfaces에서는 정수 퍼센트(25). 같은 값이 /models에서는 비율(0.25)로 온다 */
  weight: number;
}

export interface MatrixCell {
  model_id: string;
  trials: number;
  mentions: number;
}

export interface MatrixRow {
  id: string;
  slug: string;
  name: string;
  rank: number;
  pinned?: boolean;
  cells: MatrixCell[];
  total: { trials: number; mentions: number };
}

export interface MatrixResponse {
  meta: Meta;
  category: CategoryRef;
  /** 행이 없으면 null */
  window: { from_week: string; to_week: string } | null;
  surfaces: Surface[];
  rows: MatrixRow[];
}

export type CitationType =
  | 'portal'
  | 'social'
  | 'community'
  | 'directory'
  | 'shopping'
  | 'media'
  | 'reference'
  | 'public'
  | 'other';

export interface ByModel {
  model_id: string;
  responses: number;
  questions: number;
  answers: number;
}

export interface CitationDomain {
  domain: string;
  type: CitationType | string;
  responses: number;
  questions: number;
  models: number;
  by_model: ByModel[];
  urls: { url: string; title: string; responses: number }[];
}

export interface CitationsResponse {
  meta: Meta;
  category: CategoryRef;
  week_start: string | null;
  weeks: string[];
  answers: { model_id: string; asked: number; answers: number; cited_answers: number }[];
  types: { type: CitationType | string; by_model: ByModel[] }[];
  domains: CitationDomain[];
}

export interface GraphResponse {
  meta: Meta;
  category: CategoryRef;
  window: { from_week: string | null; to_week: string | null; weeks: number };
  nodes: { id: string; slug: string; name: string; rank: number; answers: number }[];
  edges: { a: string; b: string; answers: number; questions: number; surfaces: number }[];
  sources: {
    domains: { domain: string; type: CitationType | string; answers: number }[];
    entities: { id: string; slug: string; name: string; rank: number }[];
    links: { domain: string; entity_id: string; answers: number }[];
  };
}

export interface HistoryResponse {
  meta: Meta;
  category: CategoryRef;
  weeks: { week_start: string; methodology_version: string | null }[];
  entities: { id: string; slug: string; name: string; current_rank: number | null }[];
  points: { week_start: string; entity_id: string; rank: number; score: number }[];
}

export interface ModelInfo {
  model_id: string;
  name: string;
  provider: string;
  weight: number;
  effective_from?: string;
  web_search?: boolean;
  collection?: string;
}

export interface ModelsResponse {
  meta: Meta;
  models: ModelInfo[];
  retired: ModelInfo[];
}

export interface ApiErrorBody {
  error: string;
  code: string;
}

// ── /entities/{id}/overview (브랜드 기준, 최근 4주) ─────────────────────
export type CrawlerAccess = 'open' | 'partial' | 'closed';

export interface EntitySite {
  host: string;
  /** 최근 4주 이 사이트 페이지를 인용한 답변 수(API 문서: latest four-week window) */
  cited_answers: number;
  reading: {
    read_at?: string;
    /** HTTP 상태. 읽지 못하면 -1. 숫자가 아니면 확인 못 함으로 본다 */
    status: number | null;
    https?: boolean;
    robots: string;
    crawlers: Record<string, CrawlerAccess | string>;
    /** boolean이 아닌 값(-1 등)은 확인 못 함으로 본다 */
    sitemap: boolean | number | null;
    llms_txt: boolean | number | null;
  } | null;
  links: {
    release?: string;
    domain?: string;
    linking_domains: number;
    rank?: { harmonic: number; pagerank: number; of: number } | null;
    top: { domain: string; rank: number }[];
  } | null;
  cited_pages: { week: string; pages: number; marked: number; list: { url: string; answers: number; links: number; marked: boolean }[] } | null;
}

export interface OverviewQuestionModel {
  model_id: string;
  trials: number;
  mentions: number;
  mean_rank: number | null;
}

export interface OverviewQuestion {
  slug: string;
  text: string;
  status?: string;
  from_week?: string;
  to_week?: string;
  inclusion_rate_4w: number | null;
  mean_rank: number | null;
  models: OverviewQuestionModel[];
}

export interface OverviewSource {
  domain: string;
  type: CitationType | string;
  /** 이 브랜드를 언급한 답변 중 이 도메인을 인용한 답변 수(최근 4주) */
  answers: number;
  questions: number;
  surfaces: number;
}

export interface OverviewResponse {
  meta: Meta;
  entity: {
    id: string;
    slug: string;
    name: string;
    aliases?: string[];
    website?: string | null;
    description?: string | null;
    site?: EntitySite | null;
  };
  categories: (CategoryRef & { rank: number; total: number; score: number; mentions_4w?: number; questions?: number })[];
  questions: OverviewQuestion[];
  co_mentions: { id: string; slug: string; name: string; answers: number; questions: number; surfaces: number }[];
  sources: OverviewSource[];
  /** 순위에 오른 카테고리별 주간 순위(오래된 주부터). 점수는 오지 않는다(2026-12-22 실응답 확인) */
  trend?: { category: CategoryRef; points: { week_start: string; methodology_version: string | null; rank: number | null; total: number | null }[] }[];
  /** 일부 항목을 계산하지 못했을 때 그 항목 이름 */
  partial: string[];
}

// ── /categories/{key}/questions ─────────────────────────────────────
export interface CategoryQuestion {
  slug: string;
  text: string;
  intent?: string | null;
  status?: string | null;
  topic?: string | null;
  region_id?: string | null;
  weeks_measured?: number | null;
  first_measured_week?: string | null;
  gate?: { published?: boolean; entities?: number; models_agreeing?: number; weeks?: number } | null;
}

export interface QuestionsResponse {
  meta: Meta;
  category?: CategoryRef;
  total?: number;
  questions: CategoryQuestion[];
}

// ── /regions ────────────────────────────────────────────────────────
export interface RegionLeaf {
  key: string;
  published: boolean;
  weeks_measured?: number | null;
}

export interface RegionRef {
  id: string;
  slug: string;
  level: 'sido' | 'sigungu';
  parent_id?: string | null;
  name_ko: string;
  name_en?: string;
  aliases?: string[];
  leaves?: RegionLeaf[];
}

export interface RegionsResponse {
  meta: Meta;
  regions: RegionRef[];
}

// ── /questions/{slug}/results ───────────────────────────────────────
export interface QuestionResultEntityRef {
  id: string;
  slug: string;
  name: string;
  rank?: number;
  role?: string;
}

export interface QuestionResultCitation {
  url: string;
  domain: string;
  title?: string;
  type?: string | null;
}

export interface QuestionResultResponse {
  model_id: string;
  measured_at?: string;
  week_start?: string;
  route?: string;
  search_location?: string | null;
  response_text: string;
  entities: QuestionResultEntityRef[];
  citations: QuestionResultCitation[];
  status: 'ok' | 'empty' | 'failed' | string;
}

export interface QuestionResultModel {
  model_id: string;
  name: string;
  provider?: string;
  weight?: number;
  web_search?: boolean;
  collection?: string;
}

export interface Cells4wCell {
  entity_id: string;
  model_id: string;
  trials: number;
  mentions: number;
  mean_rank: number | null;
  cited?: number | null;
}

export interface QuestionResultsResponse {
  meta: Meta;
  question: {
    id: string;
    slug: string;
    text: string;
    status?: string;
    intent?: string | null;
    topic?: string | null;
    region_id?: string | null;
    categories?: string[];
  };
  week_start: string;
  methodology_version?: string | null;
  models: QuestionResultModel[];
  responses: QuestionResultResponse[];
  cells_4w?: { from_week: string; to_week: string; cells: Cells4wCell[] };
  entities: { id: string; slug: string; name: string }[];
}
