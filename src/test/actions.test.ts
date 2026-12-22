import { beforeEach, describe, expect, it } from 'vitest';
import { ownedBy, pickPair, siteReadiness, sourceGap, surfaceGaps } from '../lib/gap';
import { buildNotes, csvCell, exportCsvRows, loadNoteState, notesMarkdown, saveNoteState, savedNotes, toCsv, updateSeenWeek, type ExportContext } from '../lib/notes';
import { categoryRoute, parseRoute, routeHref } from '../lib/route';
import type { CitationsResponse, EntitySite, MatrixResponse, OverviewResponse } from '../lib/types';

const ov = (sources: [string, string, number][], site: EntitySite | null = null) =>
  ({ entity: { id: 'x', slug: 'x', name: 'x', site }, sources: sources.map(([domain, type, answers]) => ({ domain, type, answers, questions: 1, surfaces: 2 })) }) as unknown as OverviewResponse;

const citations = {
  domains: [
    { domain: 'blog.naver.com', type: 'social', responses: 40, questions: 5, models: 4, by_model: [], urls: [{ url: 'https://blog.naver.com/a/1', title: 'a', responses: 3 }] },
    { domain: 'namu.wiki', type: 'reference', responses: 12, questions: 3, models: 2, by_model: [], urls: [] },
  ],
} as unknown as CitationsResponse;

const matrix = {
  surfaces: [
    { model_id: 'gpt', name: 'GPT' },
    { model_id: 'claude', name: 'Claude' },
    { model_id: 'gemini', name: 'Gemini' },
  ],
  rows: [
    { id: 'A', slug: 'a', name: '에이', rank: 1, cells: [{ model_id: 'gpt', mentions: 10, trials: 12 }, { model_id: 'claude', mentions: 3, trials: 12 }, { model_id: 'gemini', mentions: 5, trials: 10 }], total: { trials: 0, mentions: 0 } },
    { id: 'B', slug: 'b', name: '비', rank: 2, cells: [{ model_id: 'gpt', mentions: 8, trials: 12 }, { model_id: 'claude', mentions: 3, trials: 12 }, { model_id: 'gemini', mentions: 6, trials: 8 }], total: { trials: 0, mentions: 0 } },
  ],
} as unknown as MatrixResponse;

describe('격차 계산', () => {
  it('AI 서비스별 차이: 시행 수가 같으면 언급 수, 다르면 언급률로 앞섬 판단', () => {
    const g = surfaceGaps(matrix, 'A', 'B');
    expect(g.map((x) => x.ahead)).toEqual(['me', 'tie', 'vs']);
    expect(g[0].diff).toBe(2);
    expect(g[2].rateDiff).toBe(-25); // 50% − 75%
    expect(surfaceGaps(matrix, 'A', 'Z')[0].vs).toBeNull();
  });

  it('출처 격차: 경쟁만·나만·공통으로 나누고 이번 주 카테고리 인용을 붙인다', () => {
    const sg = sourceGap(ov([['namu.wiki', 'reference', 4], ['me.com', 'other', 2]]), ov([['blog.naver.com', 'social', 9], ['namu.wiki', 'reference', 7], ['cafe.naver.com', 'community', 3]]), citations);
    expect(sg.gap.map((r) => r.domain)).toEqual(['blog.naver.com', 'cafe.naver.com']);
    expect(sg.gap[0].citation?.responses).toBe(40);
    expect(sg.strength.map((r) => r.domain)).toEqual(['me.com']);
    expect(sg.common.map((r) => r.domain)).toEqual(['namu.wiki']);
  });

  it('사이트 AI 준비: 닫힌 크롤러를 앞에, 사이트 정보가 없으면 null', () => {
    const r = siteReadiness({
      host: 'x.com',
      cited_answers: 3,
      reading: { status: 200, robots: 'found', crawlers: { googlebot: 'open', gptbot: 'closed', claudebot: 'open' }, sitemap: true, llms_txt: null },
      links: null,
      cited_pages: null,
    });
    expect(r?.crawlers[0].name).toBe('GPTBot');
    expect(r?.closed.map((c) => c.token)).toEqual(['gptbot']);
    expect(r?.read).toBe('ok');
    expect(siteReadiness(null)).toBeNull();
  });

  it('사이트 판독 값이 boolean·숫자가 아니면(-1, null) "확인 못 함"으로 둔다', () => {
    const site = (reading: unknown) => ({ host: 'x.com', cited_answers: 0, reading, links: null, cited_pages: null }) as unknown as EntitySite;
    const r = siteReadiness(site({ status: -1, robots: 'found', crawlers: {}, sitemap: -1, llms_txt: -1 }))!;
    expect([r.read, r.sitemap, r.llmsTxt]).toEqual(['failed', null, null]);
    const u = siteReadiness(site({ status: null, robots: 'found', crawlers: {}, sitemap: false, llms_txt: true }))!;
    expect([u.read, u.sitemap, u.llmsTxt]).toEqual(['unknown', false, true]);
    expect(siteReadiness(site(null))!.read).toBe('unknown');
  });

  it('자체 사이트 판별: 웹사이트·하위 도메인·영문 별칭 낱말, 흔한 낱말은 제외', () => {
    const ud = { entity: { name: '유디치과', aliases: ['UD치과', '유디치과 (UD Dental Network)'], website: 'udh.co.kr', site: { host: 'udh.co.kr' } } } as unknown as OverviewResponse;
    expect(ownedBy('udh.co.kr', ud)).toBe(true);
    expect(ownedBy('www.udh.co.kr', ud)).toBe(true);
    expect(ownedBy('guro-ud.co.kr', ud)).toBe(true);
    // 별칭 토큰으로 시작하는 라벨(2자 이하 더 긴 것)도 자체 사이트: udc-bg.kr(범계유디치과)
    expect(ownedBy('udc-bg.kr', { entity: { name: '유디치과', aliases: ['UD'] } } as unknown as OverviewResponse)).toBe(true);
    expect(ownedBy('udc-bg.kr', ud)).toBe(true);
    // 토큰보다 3자 이상 긴 라벨은 제외(오탐 방지)
    expect(ownedBy('udemy.com', ud)).toBe(false);
    expect(ownedBy('udacity.kr', ud)).toBe(false);
    expect(ownedBy('dental.severance.healthcare', ud)).toBe(false);
    expect(ownedBy('blog.naver.com', ud)).toBe(false);
    expect(ownedBy('udh.co.kr', null)).toBe(false);
    const me = ov([]);
    const vs = { ...ov([['guro-ud.co.kr', 'other', 9], ['udc-bg.kr', 'other', 7], ['hira.or.kr', 'public', 5], ['cafe.naver.com', 'community', 3]]), entity: ud.entity } as OverviewResponse;
    const g = sourceGap(me, vs, null);
    // hira.or.kr은 공공기관 공식 사이트(otherOrgSite)로 "타 브랜드 공식(참고)"로 분류해 자동 항목에서 뺀다
    expect(g.gap.map((r) => r.owner)).toEqual(['vs', 'vs', 'other', undefined]);
    expect(buildNotes({ priorities: [], gap: g, citations: null, meName: 'A', vsName: 'B' }).map((i) => i.domain)).toEqual(['cafe.naver.com']);
  });

  it('기본 비교쌍은 1위 vs 2위, 목록 밖 id·같은 id는 무시', () => {
    expect(pickPair(['A', 'B', 'C'], null, null)).toEqual({ me: 'A', vs: 'B' });
    expect(pickPair(['A', 'B', 'C'], 'C', 'C')).toEqual({ me: 'C', vs: 'A' });
    expect(pickPair(['A'], 'Z', null)).toEqual({ me: 'A', vs: null });
  });
});

describe('실행 노트', () => {
  beforeEach(() => localStorage.clear());
  const sg = sourceGap(ov([['namu.wiki', 'reference', 4]]), ov([['blog.naver.com', 'social', 9], ['namu.wiki', 'reference', 7]]), citations);
  const priorities = [{ domain: 'namu.wiki', type: 'reference', brands: ['에이', '비'], linkAnswers: 5, models: 2, responses: 12 }];

  it('격차 출처 + 우선순위 출처를 이유·근거와 함께 합치고, 뺀 항목·직접 담은 항목을 반영', () => {
    const items = buildNotes({ priorities, gap: sg, citations, meName: '에이', vsName: '비', added: ['me.com'], removed: [] });
    expect(items.map((i) => i.domain)).toEqual(['blog.naver.com', 'namu.wiki', 'me.com']);
    expect(items[0].reasons[0]).toBe('비만 연결된 출처 — 비 언급 답변 9건이 인용(최근 4주), 에이 상위 출처 목록에는 없음');
    expect(items[0].urls).toHaveLength(1);
    expect(items[1].reasons).toContain('에이 답변에서도 이미 인용됨 — 정보 최신화');
    expect(items[2].origin).toEqual(['manual']);
    expect(buildNotes({ priorities, gap: sg, citations, meName: '에이', vsName: '비', removed: ['namu.wiki'] }).map((i) => i.domain)).toEqual(['blog.naver.com']);
  });

  it('체크 상태는 주·카테고리별로 저장되고, 새 주가 들어오면 이전 주를 알려 준다', () => {
    saveNoteState('cat', '2026-12-13', { done: ['a'], added: [], removed: [], name: '업종', total: 3 });
    saveNoteState('cat', '2026-12-20', { done: [], added: [], removed: [], name: '업종', total: 4 });
    expect(loadNoteState('cat', '2026-12-13').done).toEqual(['a']);
    expect(loadNoteState('cat', '2026-12-20').done).toEqual([]);
    expect(savedNotes()).toEqual([{ cat: 'cat', week: '2026-12-20', name: '업종', done: 0, total: 4 }]);
    expect(updateSeenWeek('cat', '2026-12-13')).toBeNull();
    expect(updateSeenWeek('cat', '2026-12-20')).toBe('2026-12-13');
    expect(updateSeenWeek('cat', '2026-12-20')).toBeNull();
  });

  it('Markdown·CSV 내보내기: 체크 표시·출처 표기, BOM·수식 실행 방지', () => {
    const items = buildNotes({ priorities, gap: sg, citations, meName: '에이', vsName: '비' });
    const ctx: ExportContext = { categoryKey: 'cat', categoryName: '업종|이름', week: '2026-12-20', methodology: '7.2', meName: '에이', vsName: '비', surfaceGaps: surfaceGaps(matrix, 'A', 'B'), gap: sg, items, done: ['namu.wiki'] };
    const md = notesMarkdown(ctx);
    expect(md).toContain('- [ ] **blog.naver.com**');
    expect(md).toContain('- [x] **namu.wiki**');
    expect(md).toContain('진행: 1/2 완료');
    expect(md).toContain('출처: GenRank.com — https://www.genrank.com/ko-kr/c/cat · 측정 주 2026-52주 (2026-12-20 기준) · 방법론 v7.2');

    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('-1+2')).toBe(`"'-1+2"`);
    expect(csvCell('@sum')).toBe(`"'@sum"`);
    expect(csvCell(-3)).toBe('-3');
    expect(csvCell(null)).toBe('');
    const csv = toCsv(exportCsvRows(ctx, matrix));
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('\r\n');
    expect(csv).toContain('"경쟁만(격차)","blog.naver.com"');
    expect(csv).toContain('"에이",1,"ChatGPT"');
  });
});

describe('주소', () => {
  it('새 주소·예전 ?cat= 주소·질문·브랜드 주소를 읽는다', () => {
    expect(parseRoute('/c/services-health-dental', '?view=gap&me=A&vs=B')).toEqual(categoryRoute('services-health-dental', { view: 'gap', me: 'A', vs: 'B' }));
    expect(parseRoute('/', '?cat=services-health-dental&view=trend')).toEqual(categoryRoute('services-health-dental', { view: 'trend' }));
    expect(parseRoute('/c/x/q/%EC%A7%88%EB%AC%B8-1', '')).toEqual(categoryRoute('x', { view: 'questions', q: '질문-1' }));
    expect(parseRoute('/e/%EC%9C%A0%EB%94%94%EC%B9%98%EA%B3%BC', '')).toEqual({ page: 'entity', slug: '유디치과' });
    expect(parseRoute('/c/BAD KEY', '')).toEqual({ page: 'home' });
    expect(parseRoute('/c/x', '?view=evil&me=<script>')).toEqual(categoryRoute('x'));
  });

  it('주소 만들기: 기본 섹션(할 일)은 view 생략, 질문은 경로에', () => {
    expect(routeHref(categoryRoute('x'))).toBe('/c/x');
    expect(routeHref(categoryRoute('x', { view: 'gap', me: 'A', vs: 'B' }))).toBe('/c/x?view=gap&me=A&vs=B');
    expect(routeHref(categoryRoute('x', { view: 'questions', q: '질문-1' }))).toBe('/c/x/q/%EC%A7%88%EB%AC%B8-1');
    expect(routeHref({ page: 'entity', slug: '유디치과' })).toBe('/e/%EC%9C%A0%EB%94%94%EC%B9%98%EA%B3%BC');
    for (const r of [categoryRoute('x', { view: 'trend', vs: 'B' }), categoryRoute('x', { view: 'questions', q: 'a-b' })]) {
      const href = routeHref(r);
      const u = new URL(href, 'http://h');
      expect(parseRoute(u.pathname, u.search)).toEqual(r);
    }
  });
});
