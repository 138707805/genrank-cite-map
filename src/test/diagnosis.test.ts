import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildBrief, concentration, concentrationText, momentum, momentumGapText, momentumText, rankTargets, robotsPatch, RULE, verdict } from '../lib/diagnosis';
import { hasSources, siteReadiness, sourceGap, type SurfaceGap } from '../lib/gap';
import { buildNotes } from '../lib/notes';
import { popularFile } from '../lib/popular';
import { categoryRoute, parseRoute, shareUrl } from '../lib/route';
import { sourceLine } from '../lib/week';
import popular from '../data/popular.json';
import type { CitationsResponse, EntitySite, OverviewResponse, OverviewSource } from '../lib/types';

type S = [string, string, number, number, number];
const src = (rows: S[]): OverviewSource[] => rows.map(([domain, type, answers, questions, surfaces]) => ({ domain, type, answers, questions, surfaces }));
const ov = (name: string, rows: S[], extra: object = {}) => ({ entity: { id: name, slug: name, name, site: null }, sources: src(rows), partial: [], ...extra }) as unknown as OverviewResponse;
const cite = (rows: [string, number, number][]) =>
  ({ week_start: '2026-12-20', domains: rows.map(([domain, responses, models]) => ({ domain, type: VS.find(([d]) => d === domain)?.[1] ?? 'other', responses, questions: 1, models, by_model: [], urls: [{ url: `https://${domain}/a`, title: 'a', responses: 1 }] })) }) as unknown as CitationsResponse;

// 2026-12-22 치과 실응답에서 옮긴 숫자(1위 vs 2위)
const VS: S[] = [
  ['blog.naver.com', 'portal', 14, 6, 5],
  ['goodhosrank.com', 'directory', 10, 1, 5],
  ['genrank.com', 'other', 9, 5, 2],
  ['dental.severance.healthcare', 'other', 7, 2, 3],
  ['kuh.ac.kr', 'public', 4, 1, 2],
  ['seoulface21.com', 'other', 4, 1, 1],
  ['unni.app', 'directory', 4, 1, 1],
  ['82cook.com', 'community', 3, 1, 3],
];
const citations = cite([['blog.naver.com', 6, 3], ['genrank.com', 4, 2], ['goodhosrank.com', 2, 2], ['gangnam.dentist', 2, 2], ['dental.severance.healthcare', 1, 1]]);

describe('우선 공략 3곳', () => {
  const sg = sourceGap(ov('나', [['blog.naver.com', 'portal', 3, 1, 2]]), ov('경쟁', VS), citations);
  const t = rankTargets(sg, citations);

  it('조건 개수 → 답변 → 질문 → AI → 이번 주 순. GenRank.com과 타 브랜드·기관 공식 사이트(참고)는 후보에서 뺀다', () => {
    expect(t.excluded).toEqual(['genrank.com']);
    expect(t.reference.map((r) => r.domain)).toEqual(['dental.severance.healthcare', 'kuh.ac.kr']);
    expect(t.median).toBe(4); // 10,7,4,4,4,3 → 참고 분리 후 10,4,4,3 → 중앙값 4
    expect(t.picks.map((p) => [p.row.domain, p.met, p.place])).toEqual([
      ['goodhosrank.com', 3, 1], // 질문 1개라 ② 미충족
      ['seoulface21.com', 1, 2],
      ['unni.app', 1, 2], // 3위 경계에서 seoulface21.com과 숫자가 모두 같아 공동 2위
    ]);
    expect(t.tied).toEqual([]);
    expect(t.picks[0].checks.map((c) => c.ok)).toEqual([true, false, true, true]);
    expect(t.picks[0].checks[3].label).toBe('이번 주 카테고리 3위');
  });

  it('3위 경계에서 숫자가 모두 같으면 고르지 않고 따로 알린다', () => {
    const tie = rankTargets(sourceGap(ov('나', []), ov('경쟁', [['a.com', 'other', 9, 3, 3], ['b.com', 'other', 2, 1, 1], ['c.com', 'other', 2, 1, 1], ['d.com', 'other', 2, 1, 1]]), null), null);
    expect(tie.picks.map((p) => p.row.domain)).toEqual(['a.com']);
    expect(tie.tied.map((p) => p.row.domain)).toEqual(['b.com', 'c.com', 'd.com']);
    expect(tie.tied.every((p) => p.place === 2 && p.shared)).toBe(true);
    // 전부 같으면 아무것도 고르지 않는다
    expect(rankTargets(sourceGap(ov('나', []), ov('경쟁', ['a', 'b', 'c', 'd'].map((d) => [`${d}.com`, 'other', 1, 1, 1] as S)), null), null).picks).toEqual([]);
  });

  it('카테고리 인용을 못 불러왔으면 ④는 "확인 못 함"(null)으로 두고, 자체 사이트·후보 0곳은 빈 목록', () => {
    const c = rankTargets(sg, null).picks[0].checks[3];
    expect([c.ok, c.label]).toEqual([null, '이번 주 카테고리 인용 확인 못 함']);
    const own = ov('경쟁', [['rival.co.kr', 'other', 9, 3, 3]], { entity: { id: 'v', slug: 'v', name: '경쟁', website: 'rival.co.kr' } });
    const none = rankTargets(sourceGap(ov('나', []), own, null), null);
    expect([none.picks, none.median, none.excluded]).toEqual([[], null, ['rival.co.kr']]);
  });

  it('이번 주 할 일의 격차 항목은 우선 공략과 같은 순서다', () => {
    const items = buildNotes({ priorities: [], gap: sg, citations, meName: '나', vsName: '경쟁' });
    expect(items.slice(0, 3).map((i) => i.domain)).toEqual(t.picks.map((p) => p.row.domain));
    expect(items.some((i) => i.domain === 'genrank.com')).toBe(false);
  });

  it('한쪽 출처를 계산하지 못했으면(partial) 비교하지 않는다', () => {
    expect(hasSources(undefined)).toBe(false);
    expect(hasSources(ov('나', [], { partial: ['sources'] }))).toBe(false);
    expect(hasSources(ov('나', []))).toBe(true);
  });

  it('브리프: 근거 숫자·대표 URL·유형별 할 일·체크 상태·robots 블록이 들어간다', () => {
    const site = siteReadiness({ host: 'me.kr', cited_answers: 0, reading: { status: 200, robots: 'found', crawlers: { gptbot: 'closed' }, sitemap: true, llms_txt: null }, links: null, cited_pages: null });
    const md = buildBrief({ categoryKey: 'services-health-dental', categoryName: '치과', me: '나', vs: '경쟁', targets: t, done: ['goodhosrank.com'], site, source: sourceLine('2026-12-20', '7.2') });
    expect(md).toContain('출처: GenRank.com API 응답 · 측정 주 2026-52주 (2026-12-20 기준) · 방법론 v7.2');
    expect(md).toContain(RULE);
    expect(md).toContain('- [x] **goodhosrank.com** 공략 완료');
    expect(md).toContain('- [ ] **seoulface21.com** 공략 완료');
    expect(md).not.toContain('kuh.ac.kr'); // 타 브랜드 공식(참고)로 분리
    expect(md).toContain('최근 4주: 경쟁 언급 답변 10건 · 질문 1개 · AI 5곳, 나 상위 출처 목록에는 없음');
    expect(md).toContain('- 대표 페이지: https://goodhosrank.com/a');
    expect(md).toContain('대표 페이지: 이번 주 카테고리 인용 목록에 주소가 없음'); // seoulface21.com
    expect(md).toContain('우리 업체가 등록돼 있는지'); // directory 단계
    expect(md).toContain('User-agent: GPTBot\nAllow: /');
    expect(md).toContain('보장은 없습니다');
    expect(md).not.toMatch(/undefined|null|NaN/);
  });
});

describe('robots.txt 스니펫', () => {
  const site = (crawlers: Record<string, string>) => siteReadiness({ host: 'x.kr', cited_answers: 0, reading: { status: 200, robots: 'found', crawlers, sitemap: true, llms_txt: null }, links: null, cited_pages: null } as EntitySite);
  it('닫힘·일부 닫힘 AI 크롤러만 넣고, 열린 것·검색 크롤러·모르는 토큰은 넣지 않는다', () => {
    const p = robotsPatch(site({ gptbot: 'closed', 'google-extended': 'closed', claudebot: 'partial', perplexitybot: 'open', googlebot: 'closed', mysterybot: 'closed' }))!;
    expect(p.match(/^User-agent: .+$/gm)).toEqual(['User-agent: Google-Extended', 'User-agent: GPTBot', 'User-agent: ClaudeBot']);
    expect(p.match(/^Allow: \/$/gm)).toHaveLength(2);
    expect(p).toContain('일부 경로만 막힌 크롤러');
    expect(p).not.toMatch(/Perplexity|Googlebot|mystery/i);
  });
  it('막힌 AI 크롤러가 없거나 판독이 없으면 null', () => {
    expect(robotsPatch(site({ gptbot: 'open' }))).toBeNull();
    expect(robotsPatch(site({}))).toBeNull();
    expect(robotsPatch(null)).toBeNull();
  });
});

describe('출처 쏠림', () => {
  it('비중 = 상위 1곳·3곳 답변 ÷ 받은 목록 합계, 50%·80%부터 경고', () => {
    const c = concentration(src(VS))!; // 합계 55
    expect([c.total, c.sum3, c.share1.toFixed(1), c.share3.toFixed(1), c.warn1, c.warn3]).toEqual([55, 33, '25.5', '60.0', false, false]);
    const one = concentration(src([['a', 'x', 10, 1, 1], ['b', 'x', 5, 1, 1], ['c', 'x', 3, 1, 1], ['d', 'x', 2, 1, 1]]))!;
    expect([one.share1, one.warn1, one.share3, one.warn3]).toEqual([50, true, 90, true]);
    expect(concentrationText(one)).toContain('1곳 쏠림 경고');
  });
  it('출처 4곳 미만이나 합계 10건 미만은 "표본 부족", 0건은 기록 없음', () => {
    const few = concentration(src([['a', 'x', 30, 1, 1], ['b', 'x', 1, 1, 1], ['c', 'x', 1, 1, 1]]))!;
    expect([few.enough, few.warn1]).toEqual([false, false]);
    expect(concentrationText(few)).toBe('표본 부족 — 출처 3곳, 답변 합계 32건');
    expect(concentration(src([['a', 'x', 4, 1, 1], ['b', 'x', 1, 1, 1], ['c', 'x', 1, 1, 1], ['d', 'x', 1, 1, 1]]))!.enough).toBe(false);
    expect(concentration([])).toBeNull();
  });
});

describe('최근 4주 순위 추세', () => {
  const W = ['2026-11-29', '2026-12-06', '2026-12-13', '2026-12-20'];
  const trend = (ranks: (number | null)[], versions = ['4.3', '7.0', '7.1', '7.2']) =>
    ov('x', [], { trend: [{ category: { key: 'cat' }, points: ranks.map((rank, i) => ({ week_start: W[W.length - ranks.length + i], methodology_version: versions[versions.length - ranks.length + i], rank, total: 216 })) }] });
  const same = ['7.0', '7.0', '7.1', '7.2'];

  it('방법론 메이저 버전이 바뀌면 그 뒤 주만 비교한다(실응답 4.3→7.0)', () => {
    const m = momentum(trend([2, 3, 2, 2]), 'cat');
    expect([m.status, m.change, m.compared]).toEqual(['ok', 1, 3]);
    expect(momentumText(m)).toBe('50주 3위 → 52주 2위, 1계단 상승 (방법론이 같은 3주만 비교)');
  });
  it('4주 모두 비교 가능하면 4주 전과 비교, 상승·하락·유지', () => {
    expect(momentumText(momentum(trend([5, 4, 3, 2], same), 'cat'))).toBe('49주 5위 → 52주 2위, 3계단 상승');
    expect(momentumText(momentum(trend([2, 4, 3, 6], same), 'cat'))).toContain('4계단 하락');
    expect(momentumText(momentum(trend([1, 1, 1, 1], same), 'cat'))).toMatch(/1위, 유지$/);
  });
  it('기록이 4주 미만·카테고리 없음·빈 주는 "표본 부족", 이번 주에 막 바뀌면 "비교 불가"', () => {
    expect(momentumText(momentum(trend([3, 2]), 'cat'))).toBe('표본 부족 — 순위 기록 2주(4주 필요)');
    expect(momentum(trend([3, null, 2, 2], same), 'cat').status).toBe('few');
    expect(momentum(trend([3, 2, 2, 2]), 'other').status).toBe('few');
    expect(momentum(ov('x', []), 'cat').points).toEqual([]);
    expect(momentum(trend([3, 2, 2, 2], ['7.0', '7.1', '7.2', '8.0']), 'cat').status).toBe('break');
  });
  it('두 브랜드 순위 차이 문장은 같은 주끼리 비교할 때만', () => {
    const vs = momentum(trend([1, 1, 1, 1]), 'cat');
    expect(momentumGapText(momentum(trend([2, 3, 2, 2]), 'cat'), vs)).toBe('두 브랜드의 순위 차이가 2계단에서 1계단으로 좁혀졌습니다.');
    expect(momentumGapText(momentum(trend([2, 2, 2, 2]), 'cat'), vs)).toBe('두 브랜드의 순위 차이는 1계단 그대로입니다.');
    expect(momentumGapText(momentum(trend([2, 2]), 'cat'), vs)).toBeNull();
    // 같은 2계단 차이라도 앞뒤가 뒤집혔으면 "그대로"라고 하지 않는다
    const same = ['7.0', '7.0', '7.0', '7.0'];
    expect(momentumGapText(momentum(trend([3, 3, 2, 1], same), 'cat'), momentum(trend([1, 1, 2, 3], same), 'cat'))).toBe('두 브랜드의 앞뒤가 바뀌었습니다(2계단 뒤 → 2계단 앞, 내 브랜드 기준).');
  });
});

describe('문장·공유 주소·첫 화면 업종', () => {
  it('한 줄 진단은 앞선 AI 수를 세고, 비교할 수 없으면 null', () => {
    const g = (a: SurfaceGap['ahead'][]) => a.map((ahead) => ({ ahead }) as SurfaceGap);
    expect(verdict(g(['vs', 'vs', 'me']), '나', '경쟁')).toBe('나보다 경쟁의 언급이 많은 AI가 3곳 중 2곳입니다.');
    expect(verdict(g(['me', 'me', 'vs']), '나', '경쟁')).toBe('경쟁보다 나의 언급이 많은 AI가 3곳 중 2곳입니다.');
    expect(verdict(g(['me', 'vs', 'tie']), '나', '경쟁')).toContain('같습니다(각 1곳)');
    expect(verdict(g([null, null]), '나', '경쟁')).toBeNull();
  });
  it('공유 주소에 실제로 보고 있는 두 브랜드가 들어가고, 열면 같은 화면이 된다', () => {
    const u = new URL(shareUrl('https://x.dev', categoryRoute('cat', { view: 'gap' }), 'A', 'B'));
    expect(u.href).toBe('https://x.dev/c/cat?view=gap&me=A&vs=B');
    expect(parseRoute(u.pathname, u.search)).toEqual(categoryRoute('cat', { view: 'gap', me: 'A', vs: 'B' }));
    expect(shareUrl('https://x.dev', categoryRoute('cat'), null, null, true)).toBe('https://x.dev/c/cat?sample=1');
  });
  it('첫 화면 업종 칩은 저장소 스냅샷에서 만든 그대로다', () => {
    expect(popular).toEqual(popularFile(JSON.parse(readFileSync('data/categories-snapshot.json', 'utf8'))));
  });
});
