// /entities/search 응답 다루기 — 홈 "내 브랜드" 검색, 브랜드 화면, /e Pages Function이 같이 쓴다.
import type { CategoryRef, Meta } from './types';

export interface SearchEntity {
  id: string;
  slug: string;
  name: string;
  type?: string | null;
  aliases?: string[];
  website?: string | null;
  /** 앞쪽이 주 업종 */
  categories: CategoryRef[];
  score_summary?: { inclusion_rate_4w: number | null; trials_4w: number; mentions_4w: number; questions: number } | null;
  match?: { kind: string; score: number } | null;
}

export interface EntitySearchResponse {
  meta: Meta;
  entities: SearchEntity[];
}

export const SEARCH_LIMIT = 10;

/** 브랜드 slug로 검색할 때의 질의어. slug의 '-'는 이름의 띄어쓰기라 되돌린다(프록시 q 최대 100자). */
export const slugQuery = (slug: string) => slug.replace(/-/g, ' ').trim().slice(0, 100);

/** 같은 slug(없으면 같은 이름)인 항목. 다른 브랜드로 넘겨짚지 않는다. */
export const exactEntity = (list: SearchEntity[], slug: string) => list.find((e) => e.slug === slug) ?? list.find((e) => e.name === slug) ?? null;

/** 업종 순위가 있는 브랜드를 앞으로, 그다음 일치 점수·최근 4주 언급 순 */
export function rankResults(list: SearchEntity[]): SearchEntity[] {
  return [...list].sort(
    (a, b) =>
      Number(b.categories.length > 0) - Number(a.categories.length > 0) ||
      (b.match?.score ?? 0) - (a.match?.score ?? 0) ||
      (b.score_summary?.mentions_4w ?? 0) - (a.score_summary?.mentions_4w ?? 0),
  );
}
