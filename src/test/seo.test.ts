import { describe, expect, it } from 'vitest';
import { applyPage, categoryPage, entityPage, esc, homePage, sitemap, type Snapshot } from '../lib/seo';
import { renderEntity } from '../../functions/e/[slug]';
import snapshot from '../../data/categories-snapshot.json';

const snap: Snapshot = {
  meta: { generated_at: '2026-12-21T14:24:20Z', week_start: '2026-12-20', methodology_version: '7.2', note: '출처: GenRank.com API 응답 스냅샷' },
  categories: [
    { key: 'health', name_ko: '의료', name_en: 'Health', parent_key: null, questions: 9, brands: 500, leaders: [] },
    {
      key: 'health-dental',
      name_ko: '치과 <&>',
      name_en: 'Dental',
      parent_key: 'health',
      questions: 5,
      brands: 216,
      leaders: [
        { id: '1', slug: '서울대학교치과병원', name: '서울대학교치과병원', score: 120.5, rank: 1 },
        { id: '2', slug: 'ud', name: '유디치과', score: 99, rank: 2 },
      ],
    },
  ],
};
const TEMPLATE = '<html><head><!-- seo:head --><title>x</title><!-- /seo:head --></head><body><div id="root"><!-- seo:body --><!-- /seo:body --></div></body></html>';

describe('정적 사전 렌더', () => {
  it('카테고리 페이지: 제목·설명·canonical·og와 본문(상위 브랜드·점수·측정 주·출처·GenRank 링크)', () => {
    const p = categoryPage(snap.categories[1], snap);
    expect(p.path).toBe('/c/health-dental');
    const html = applyPage(TEMPLATE, p);
    expect(html).toContain('<title>치과 &lt;&amp;&gt; AI 추천 순위·인용 출처 — Cite-Map</title>');
    expect(html).toContain('<link rel="canonical" href="https://genrank-cite-map.pages.dev/c/health-dental" />');
    expect(html).toContain('og:image" content="https://genrank-cite-map.pages.dev/og.png"');
    expect(html).toContain('twitter:card');
    expect(html).toMatch(/질문 5개, 순위에 오른 브랜드 216개\. 상위 서울대학교치과병원·유디치과 — 측정 주 2026-12-20 스냅샷/);
    expect(html).toContain('1위 <a');
    expect(html).toContain('점수 120.5');
    expect(html).toContain('https://www.genrank.com/ko-kr/e/%EC%84%9C%EC%9A%B8');
    expect(html).toContain('https://www.genrank.com/ko-kr/c/health-dental');
    expect(html).toContain('href="/c/health">의료</a>');
    expect(html).toContain('측정 주 2026-52주 (2026-12-20 기준)');
    expect(html).toContain('방법론 v7.2');
    expect(html).not.toContain('<&>');
    // 다시 적용해도 표시가 남아 있어 함수(/e)에서 재사용 가능
    expect(applyPage(html, homePage(snap))).toContain('<title>Cite-Map');
  });

  it('표시가 없는 템플릿은 실패, esc는 HTML 특수문자를 막는다', () => {
    expect(() => applyPage('<html></html>', homePage(snap))).toThrow();
    expect(esc(`"<a href='x'>&`)).toBe('&quot;&lt;a href=&#39;x&#39;&gt;&amp;');
  });

  it('브랜드 페이지·sitemap', () => {
    expect(entityPage('없음', snap)).toBeNull();
    const e = entityPage('ud', snap)!;
    expect(e.title).toBe('유디치과 AI 추천 순위·인용 출처 — Cite-Map');
    expect(e.description).toContain('치과 <&> 2위');
    const xml = sitemap(['/', '/c/health-dental'], snap.meta.generated_at);
    expect(xml).toContain('<loc>https://genrank-cite-map.pages.dev/c/health-dental</loc><lastmod>2026-12-21</lastmod>');
  });

  it('커밋된 스냅샷: 측정 질문이 있는 카테고리만, 출처 표기', () => {
    const s = snapshot as Snapshot;
    expect(s.meta.note).toBe('출처: GenRank.com API 응답 스냅샷');
    expect(s.categories.length).toBeGreaterThan(500);
    expect(s.categories.every((c) => c.questions > 0 && c.leaders.every((l, i) => l.rank === i + 1))).toBe(true);
  });

  it('/e/{slug} 함수: 앱 HTML에 브랜드 메타를 넣고, 모르는 브랜드는 앱 그대로', async () => {
    const s = snapshot as Snapshot;
    const leader = s.categories.find((c) => c.leaders.length)!.leaders[0];
    const env = { ASSETS: { fetch: async () => new Response(TEMPLATE, { headers: { 'Content-Type': 'text/html' } }) } };
    const res = await renderEntity(new Request('https://h/e/x'), env, encodeURIComponent(leader.slug));
    const html = await res.text();
    expect(html).toContain(`<title>${esc(leader.name)} AI 추천 순위·인용 출처 — Cite-Map</title>`);
    expect(html).toContain(`/e/${encodeURIComponent(leader.slug)}`);
    const miss = await renderEntity(new Request('https://h/e/x'), env, 'no-such-brand-zzz');
    expect(await miss.text()).toBe(TEMPLATE);
  });
});
