/** 하위 업종이 없는 업종만, 질문 수 → 브랜드 수 순. 첫 화면 칩·목록과 스냅샷이 같은 규칙을 쓴다 */
export function popularCategories<T extends { key: string; name_ko: string; parent_key?: string | null; questions?: number; brands?: number }>(list: T[], n: number): T[] {
  const parents = new Set(list.map((c) => c.parent_key).filter(Boolean));
  return list
    .filter((c) => (c.questions ?? 0) > 0 && !parents.has(c.key))
    .sort((a, b) => (b.questions ?? 0) - (a.questions ?? 0) || (b.brands ?? 0) - (a.brands ?? 0) || a.name_ko.localeCompare(b.name_ko, 'ko'))
    .slice(0, n);
}

export const popularFile = (s: { meta: { week_start: string | null }; categories: Parameters<typeof popularCategories>[0] }) => ({
  week: s.meta.week_start,
  categories: popularCategories(s.categories, 5).map(({ key, name_ko }) => ({ key, name_ko })),
});
