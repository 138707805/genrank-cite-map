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
