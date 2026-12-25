import { describe, expect, it } from 'vitest';
import { applyPage, categoryPage, entityPage, esc, homePage, pairPage, regionPage, sitemap, type RegionsSnapshot, type RollCallSnapshot, type Snapshot } from '../lib/seo';
import regionsJson from '../../data/regions-snapshot.json';
import rollcallJson from '../data/rollcall-snapshot.json';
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
    expect(html).toContain('<title>치과 &lt;&amp;&gt; AI 추천 데이터·인용 출처 — 동네 호명부</title>');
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
    expect(applyPage(html, homePage(snap))).toContain('<title>동네 호명부');
  });

  it('표시가 없는 템플릿은 실패, esc는 HTML 특수문자를 막는다', () => {
    expect(() => applyPage('<html></html>', homePage(snap))).toThrow();
    expect(esc(`"<a href='x'>&`)).toBe('&quot;&lt;a href=&#39;x&#39;&gt;&amp;');
  });

  it('브랜드 페이지·sitemap', () => {
    expect(entityPage('없음', snap)).toBeNull();
    const e = entityPage('ud', snap)!;
    expect(e.title).toBe('유디치과 AI 추천 데이터·인용 출처 — 동네 호명부');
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

  it('동네 호명부 홈 첫 HTML: 실제 응답 스냅샷(평촌 치과)의 질문·숫자·문장·출처와 동네 67곳 링크', () => {
    const regions = regionsJson as unknown as RegionsSnapshot;
    const rollcall = rollcallJson as unknown as RollCallSnapshot;
    const p = homePage(snap, regions, rollcall);
    expect(p.title).toContain('동네 호명부');
    expect(p.body).toContain('“평촌 치과 추천해 줘”');
    // 첫 화면 후크: 동네 이름을 빼면(전국 질문) vs 넣으면 — 스냅샷 숫자 그대로
    expect(p.body).toContain('동네 이름을 빼면');
    expect(rollcall.national?.silent.length).toBeGreaterThan(0);
    expect(p.body).toContain(`AI ${rollcall.answered}곳 중 ${rollcall.national!.silent.length}곳은 가게 이름을 하나도 대지 않았습니다`);
    expect(p.body).toContain('동네 이름을 넣으면');
    expect(p.body).toContain(`AI ${rollcall.answered}곳이 ${rollcall.stats.namedThisWeek}곳을 부릅니다`);
    expect(p.body).toContain(`<strong>${rollcall.stats.named4w}곳</strong>`);
    expect(p.body).toContain(`<strong>${rollcall.stats.namedThisWeek}곳</strong>`);
    expect(p.body).toContain(`<strong>${rollcall.stats.unanimous}곳</strong>`);
    expect(p.body).toContain(esc(rollcall.top[0].name));
    expect(p.body).toContain('실시간으로 열기 — 내 가게 이름이 불렸는지 확인');
    expect(p.body).toContain('href="/r/gg-anyang/services-health-dental"');
    expect(p.body).toContain('href="/r/gg-anyang"');
    expect(p.body).toContain('href="/r/seoul-gangnam"');
    expect(p.body).toContain('측정 주 2026-52주 (2026-12-20 기준)');
    expect(p.body).toContain('출처:');
    expect(p.body).toContain('GenRank.com');
    expect(p.body).toContain('https://www.genrank.com/ko-kr/q/');
    // 데이터 옆 GenRank.com 원문 링크: 가게 줄마다 브랜드 원문, 질문·전국 질문·인용 출처 옆 질문 원문
    expect(p.body).toMatch(/4주 \d+회 · <a class="[^"]*" href="https:\/\/www\.genrank\.com\/ko-kr\/e\//);
    expect(p.body).toContain('GenRank.com 전국 질문 원문');
    expect(p.body).toContain('GenRank.com 질문 원문에서 인용 출처 보기');
    expect(p.body).toMatch(/모두가 부른 곳은 <strong>\d+곳<\/strong>입니다\. — <a class="[^"]*" href="https:\/\/www\.genrank\.com\/ko-kr\/q\/[^"]+" target="_blank"/);
    // 동네 67곳 목록에 동네별 설명 (업종 예시)
    expect(p.body).toContain('— 평촌에서 AI가 부르는 가게:');
    expect(regions.regions.length).toBe(67);
  });

  it('동네 페이지 /r/{slug}: 동네 이름·별칭·발표된 업종별 호명부 링크·출처', () => {
    const r = regionsJson as unknown as RegionsSnapshot;
    const anyang = r.regions.find((x) => x.slug === 'gg-anyang')!;
    const p = regionPage(anyang, snap);
    expect(p.path).toBe('/r/gg-anyang');
    expect(p.title).toContain('평촌');
    const html = applyPage(TEMPLATE, p);
    expect(html).toContain('href="https://genrank-cite-map.pages.dev/r/gg-anyang"');
    expect(html).toContain('평촌에서 AI가 부르는 가게');
    expect(html).toContain('AI가 아는 동네 이름: 평촌, 안양, 범계, 인덕원');
    expect(html).toContain('href="/r/gg-anyang/services-health-dental"');
    expect(html).toContain('href="/r/gg-anyang/services-beauty-hair"');
    expect(html).not.toContain('href="/r/gg-anyang/places-dining"'); // 발표 전 업종은 뺀다
    expect(html).toContain('출처:');
    expect(html).toContain('GenRank.com');
    // 동네별로 맞춘 meta description — 별칭·발표 업종·동네 이름이 들어가고, 본문에도 같은 설명이 보인다
    expect(p.description).toContain('평촌(안양시 동안구) AI 추천');
    expect(p.description).toContain('발표 업종');
    expect(p.description).toContain('평촌·안양·범계·인덕원');
    expect(html).toContain(`<meta name="description" content="${esc(p.description)}" />`);
    expect(html).toContain(`<p class="mt-2 text-sm text-ink-700">${esc(p.description)}</p>`);
    const gangnam = r.regions.find((x) => x.slug === 'seoul-gangnam')!;
    const gp = regionPage(gangnam, snap);
    expect(gp.description).not.toBe(p.description);
    expect(gp.description).toContain('강남(강남구)');
    expect(gp.description).toContain('강남 발표 업종');
  });

  it('동네×업종 페이지 /r/{동네}/{업종}: 질문·측정 주가 들어간 동네별 설명이 meta와 본문에', () => {
    const r = regionsJson as unknown as RegionsSnapshot;
    const anyang = r.regions.find((x) => x.slug === 'gg-anyang')!;
    const p = pairPage(anyang, 'services-health-dental', '치과', snap);
    expect(p.path).toBe('/r/gg-anyang/services-health-dental');
    expect(p.description).toContain('“평촌 치과 추천해 줘”');
    expect(p.description).toContain('측정 주 2026-52주 (2026-12-20 기준)');
    expect(p.description).toContain('평촌(안양시 동안구) 치과 호명부');
    const html = applyPage(TEMPLATE, p);
    expect(html).toContain(`<meta name="description" content="${esc(p.description)}" />`);
    expect(html).toContain(esc('“평촌 치과 추천해 줘”'));
    const cafe = pairPage(anyang, 'places-cafes', '카페', snap);
    expect(cafe.description).toContain('“평촌 카페 추천해 줘”');
    expect(cafe.description).not.toBe(p.description);
  });
});
