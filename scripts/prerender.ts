// 빌드 후 정적 HTML 만들기: dist/index.html(홈), dist/r/{동네}.html(시군구 67개), dist/c/{key}.html(업종 561개), dist/404.html, dist/sitemap.xml.
// Cloudflare Pages는 /r/{동네}, /c/{key} 요청에 같은 이름의 .html을 리디렉션 없이 돌려준다.
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { applyPage, categoryPage, entitySlugs, homePage, notFoundPage, pairPage, regionPage, sitemap, type RegionsSnapshot, type RollCallSnapshot, type Snapshot } from '../src/lib/seo';

const DIST = 'dist';
const snap = JSON.parse(readFileSync('data/categories-snapshot.json', 'utf8')) as Snapshot;
const regions = JSON.parse(readFileSync('data/regions-snapshot.json', 'utf8')) as RegionsSnapshot;
const rollcall = JSON.parse(readFileSync('src/data/rollcall-snapshot.json', 'utf8')) as RollCallSnapshot;
const template = readFileSync(join(DIST, 'index.html'), 'utf8');

writeFileSync(join(DIST, 'index.html'), applyPage(template, homePage(snap, regions, rollcall)));
// 404.html이 있으면 Pages가 모르는 주소에 홈(200) 대신 이 파일을 404로 준다(SPA 대체 응답 끔)
writeFileSync(join(DIST, '404.html'), applyPage(template, notFoundPage('이 주소')));
mkdirSync(join(DIST, 'c'), { recursive: true });
for (const c of snap.categories) writeFileSync(join(DIST, 'c', `${c.key}.html`), applyPage(template, categoryPage(c, snap)));
mkdirSync(join(DIST, 'r'), { recursive: true });
const catNames = new Map(snap.categories.map((c) => [c.key, c.name_ko]));
const pairPaths: string[] = [];
for (const r of regions.regions) {
  writeFileSync(join(DIST, 'r', `${r.slug}.html`), applyPage(template, regionPage(r, snap)));
  mkdirSync(join(DIST, 'r', r.slug), { recursive: true });
  for (const leaf of r.leaves) {
    if (!leaf.published) continue;
    const pp = pairPage(r, leaf.key, catNames.get(leaf.key) ?? leaf.key, snap);
    writeFileSync(join(DIST, 'r', r.slug, `${leaf.key}.html`), applyPage(template, pp));
    pairPaths.push(pp.path);
  }
}

const paths = [
  '/',
  ...regions.regions.map((r) => `/r/${r.slug}`),
  ...pairPaths,
  ...snap.categories.map((c) => `/c/${c.key}`),
  ...entitySlugs(snap).map((s) => `/e/${encodeURIComponent(s)}`),
];
writeFileSync(join(DIST, 'sitemap.xml'), sitemap(paths, snap.meta.generated_at));

// Cloudflare Pages 한도: 배포 하나에 파일 20,000개
const count = (d: string): number => readdirSync(d).reduce((n, f) => n + (statSync(join(d, f)).isDirectory() ? count(join(d, f)) : 1), 0);
const files = count(DIST);
if (files > 20000) throw new Error(`dist 파일 ${files}개 — Cloudflare Pages 한도 20,000개 초과`);
console.log(`사전 렌더: 홈 1 + 동네 ${regions.regions.length}개 + 동네×업종 ${pairPaths.length}개 + 업종 ${snap.categories.length}개, sitemap URL ${paths.length}개, dist 파일 ${files}개`);
