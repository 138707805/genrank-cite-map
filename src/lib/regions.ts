// 「동네 호명부」 지역 도우미 — GenRank.com /regions 응답(시군구 67곳)과 동네 고르기.
// 동네 이름(평촌·강남…)은 API가 주는 regions[].aliases 그대로 쓴다.
import type { RegionLeaf, RegionRef, RegionsResponse } from './types';

export interface RegionInfo {
  id: string;
  slug: string;
  name_ko: string;
  /** 상위 시도 이름 (예: 경기도) */
  parent: string | null;
  aliases: string[];
  leaves: RegionLeaf[];
}

/** /regions 응답 → 측정 업종이 있는 시군구 목록 (가나다순) */
export function regionsFromApi(resp: RegionsResponse): RegionInfo[] {
  const byId = new Map(resp.regions.map((r) => [r.id, r]));
  return resp.regions
    .filter((r) => r.level === 'sigungu' && (r.leaves?.length ?? 0) > 0)
    .map((r) => toInfo(r, r.parent_id ? byId.get(r.parent_id)?.name_ko ?? null : null))
    .sort((a, b) => a.name_ko.localeCompare(b.name_ko, 'ko') || a.slug.localeCompare(b.slug));
}

export function toInfo(r: RegionRef, parent: string | null): RegionInfo {
  return { id: r.id, slug: r.slug, name_ko: r.name_ko, parent, aliases: r.aliases ?? [], leaves: r.leaves ?? [] };
}

/** 동네 대표 이름: 별칭 첫 번째(평촌) 또는 행정구역 이름 */
export const regionAlias = (r: Pick<RegionInfo, 'name_ko' | 'aliases'>) => r.aliases[0] ?? r.name_ko;

/** "평촌 (안양시 동안구)" — 별칭이 없으면 행정구역 이름만 */
export function regionTitle(r: Pick<RegionInfo, 'name_ko' | 'aliases'>): string {
  const a = r.aliases[0];
  return a && a !== r.name_ko ? `${a} (${r.name_ko})` : r.name_ko;
}

export const publishedLeaves = (r: RegionInfo) => r.leaves.filter((l) => l.published);

/** 업종 고르기에 먼저 보여 줄 차례 (동네 가게에서 많이 찾는 것부터) */
export const FEATURED_CATEGORIES = [
  'services-health-dental',
  'places-cafes',
  'services-beauty-hair',
  'services-health-oriental',
  'services-education-english',
  'services-fitness-gyms',
  'services-pets-vets',
  'places-study-cafes',
];

/** 이 동네의 첫 업종: 대표 업종 중 발표된 것, 없으면 첫 발표 업종 */
export function defaultCategory(r: RegionInfo): string | null {
  const on = publishedLeaves(r);
  for (const k of FEATURED_CATEGORIES) if (on.some((l) => l.key === k)) return k;
  return on[0]?.key ?? r.leaves[0]?.key ?? null;
}

/** 동네 검색: 행정구역 이름·별칭(평촌, 범계…)·슬러그 */
export function filterRegions(regions: RegionInfo[], query: string): RegionInfo[] {
  const q = query.replace(/\s+/g, '').toLowerCase();
  if (!q) return regions;
  return regions.filter((r) =>
    [r.name_ko, r.slug, ...r.aliases].some((x) => x.replace(/\s+/g, '').toLowerCase().includes(q)),
  );
}

const RAD = Math.PI / 180;
function distKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const dLat = (b.lat - a.lat) * RAD;
  const dLng = (b.lng - a.lng) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** 내 위치(위도·경도)에서 가장 가까운 시군구. 좌표 표(OSM 대표 좌표)는 data/regions-snapshot.json에 있다 */
export function nearestRegion<T extends { lat?: number; lng?: number }>(regions: T[], lat: number, lng: number): T | null {
  let best: T | null = null;
  let bestD = Infinity;
  for (const r of regions) {
    if (typeof r.lat !== 'number' || typeof r.lng !== 'number') continue;
    const d = distKm({ lat, lng }, { lat: r.lat, lng: r.lng });
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

/** 업종 key → 이름 (카테고리 목록 응답·스냅샷에서 만든 표) */
export function categoryNameOf(names: Map<string, string> | Record<string, string>, key: string): string {
  const v = names instanceof Map ? names.get(key) : names[key];
  return v ?? key;
}
