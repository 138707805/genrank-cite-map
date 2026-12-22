// 카테고리 스냅샷 만들기(정적 사전 렌더용). 키 없이 배포된 프록시로만 부른다.
//   npx vite-node scripts/snapshot.ts                     → 프록시에서 categories(limit 200 페이지) + rankings 1회로 측정 주 확인
//   npx vite-node scripts/snapshot.ts -- --from 파일.json --week 2026-12-20   → 이미 받은 categories 응답으로 만들기(호출 0)
import { readFileSync, writeFileSync } from 'node:fs';
import type { CategoriesResponse, RankingsResponse } from '../src/lib/types';
import { popularFile } from '../src/lib/popular';
import type { Snapshot } from '../src/lib/seo';

const args = process.argv.slice(2);
const opt = (k: string) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : undefined;
};
const BASE = opt('--base') ?? 'https://genrank-cite-map.pages.dev/api/genrank';
const OUT = opt('--out') ?? 'data/categories-snapshot.json';

async function get<T>(path: string): Promise<T> {
  const r = await fetch(`${BASE}/${path}`);
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return (await r.json()) as T;
}

let list: CategoriesResponse;
const from = opt('--from');
if (from) {
  list = JSON.parse(readFileSync(from, 'utf8')) as CategoriesResponse;
} else {
  const all: CategoriesResponse['categories'] = [];
  let first: CategoriesResponse | null = null;
  for (let offset = 0; offset < 5000; offset += 200) {
    const page = await get<CategoriesResponse>(`categories?language=ko&limit=200&offset=${offset}`);
    first ??= page;
    all.push(...page.categories);
    if (page.categories.length < 200) break;
  }
  list = { ...first!, categories: all };
}

const measured = list.categories.filter((c) => (c.questions ?? 0) > 0);
let week = opt('--week') ?? null;
let methodology = list.meta.methodology_version ?? null;
if (!week) {
  const r = await get<RankingsResponse>(`categories/${measured[0].key}/rankings?language=ko&limit=1`);
  week = r.week_start;
  methodology = r.methodology_version ?? methodology;
}

const snap: Snapshot = {
  meta: { generated_at: list.meta.generated_at ?? new Date().toISOString(), week_start: week, methodology_version: methodology, note: '출처: GenRank.com API 응답 스냅샷' },
  categories: measured.map((c) => ({
    key: c.key,
    name_ko: c.name_ko,
    name_en: c.name_en,
    parent_key: c.parent_key ?? null,
    questions: c.questions ?? 0,
    brands: c.brands ?? 0,
    leaders: (c.leaders ?? []).map((l, i) => ({ id: l.id, slug: l.slug, name: l.name, score: l.score, rank: i + 1 })),
  })),
};
// 한 줄에 카테고리 하나: 주간 갱신 diff를 읽기 쉽게
writeFileSync(OUT, `{"meta":${JSON.stringify(snap.meta)},\n"categories":[\n${snap.categories.map((c) => JSON.stringify(c)).join(',\n')}\n]}\n`);
// 첫 화면 업종 칩(스냅샷 전체는 300KB라 브라우저로 보내지 않는다)
writeFileSync('src/data/popular.json', `${JSON.stringify(popularFile(snap), null, 2)}\n`);
console.log(`스냅샷 ${snap.categories.length}개 카테고리 → ${OUT} (측정 주 ${week})`);
