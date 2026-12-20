import { describe, expect, it } from 'vitest';
import { buildCitationView, buildSurfaceRankings, compareIndices, findAgreement, methodologyBreaks, normalizeName, rankMovement } from '../lib/transform';
import { serviceInfo } from '../lib/palette';
import { shortUrl } from '../components/CitationMap';
import { weekLabel } from '../lib/week';
import type { CitationsResponse, GraphResponse, HistoryResponse, MatrixResponse, RankingRow, RankingsResponse } from '../lib/types';

const cat = { key: 'c', name_ko: '테스트', name_en: 'Test' };
const surfaces = [
  { model_id: 'a', name: 'ChatGPT', weight: 0.5 },
  { model_id: 'b', name: 'Claude', weight: 0.5 },
  { model_id: 'c', name: 'Gemini', weight: 0.5 },
];
const row = (id: string, rank: number, mentions: number[]) => ({
  id, slug: id, name: id.toUpperCase(), rank,
  cells: mentions.map((m, i) => ({ model_id: surfaces[i].model_id, trials: 12, mentions: m })),
  total: { trials: 36, mentions: mentions.reduce((a, b) => a + b, 0) },
});
const matrix: MatrixResponse = {
  meta: {}, category: cat, window: { from_week: '2026-11-22', to_week: '2026-12-13' }, surfaces,
  rows: [row('x', 1, [9, 5, 7]), row('y', 2, [9, 8, 7]), row('z', 3, [3, 2, 8]), row('w', 4, [1, 0, 1]), row('v', 5, [2, 1, 1]), row('u', 6, [4, 3, 2])],
};
const rk = (id: string, rank: number, previous_rank: number | null, name = id.toUpperCase(), slug = id): RankingRow => ({ id, slug, name, rank, score: 100 - rank, previous_rank });

describe('buildSurfaceRankings', () => {
  it('surface별 mentions 내림차순, 동점이면 종합 rank 순, 상위 5, 언급률 계산', () => {
    const r = buildSurfaceRankings(matrix);
    expect(r).toHaveLength(3);
    expect(r[0].top.map((e) => e.id)).toEqual(['x', 'y', 'u', 'z', 'v']); // x·y 동점(9) → rank 순
    expect(r[0].top[0]).toMatchObject({ mentions: 9, trials: 12, rate: 75 });
    expect(r[1].top[0].id).toBe('y');
    expect(r[1].top.some((e) => e.id === 'w')).toBe(false); // mentions 0 제외
    expect(buildSurfaceRankings({ ...matrix, rows: [row('q', 1, [1, 0, 0])] })[0].top[0].rate).toBe(8.3);
  });
  it('동점은 같은 순위(공동)로 표시하고 1위 동점은 모두 leaders', () => {
    const [a, b] = buildSurfaceRankings(matrix);
    expect(a.top.map((e) => [e.id, e.position, e.tied])).toEqual([
      ['x', 1, true], ['y', 1, true], ['u', 3, false], ['z', 4, false], ['v', 5, false],
    ]);
    expect(a.leaders.map((e) => e.id)).toEqual(['x', 'y']);
    expect(b.leaders.map((e) => e.id)).toEqual(['y']);
  });
  it('limit보다 동점 1위가 많아도 leaders는 전부', () => {
    const m = { ...matrix, rows: [row('p', 1, [4, 0, 0]), row('q', 2, [4, 0, 0]), row('r', 3, [4, 0, 0])] };
    expect(buildSurfaceRankings(m, 1)[0].leaders.map((e) => e.id)).toEqual(['p', 'q', 'r']);
  });
});

describe('findAgreement', () => {
  it('공동 1위도 1위로 세어 과반이면 합의 1위(단독 수 따로), 나머지 서비스는 이견', () => {
    // a: x·y 공동(9) / b: y(8) / c: z(8)
    const a = findAgreement(buildSurfaceRankings(matrix));
    expect(a.leaders.map((l) => l.brands.map((b) => b.id))).toEqual([['x', 'y'], ['y'], ['z']]);
    expect(a.consensus).toMatchObject({ id: 'y', surfaces: 2, sole: 1, total: 3 });
    expect(a.distinctLeaders).toBe(3);
    expect(a.dissent.map((d) => [d.surface.model_id, d.brands.map((b) => b.id)])).toEqual([['c', ['z']]]);
  });
  it('과반 1위가 없으면 합의 없음', () => {
    const m = { ...matrix, rows: [row('x', 1, [9, 1, 1]), row('y', 2, [1, 9, 1]), row('z', 3, [1, 1, 9])] };
    const a = findAgreement(buildSurfaceRankings(m));
    expect(a.consensus).toBeNull();
    expect(a.distinctLeaders).toBe(3);
    expect(a.dissent).toEqual([]);
  });
  it('과반 서비스 단독 1위면 합의 1위', () => {
    const m = { ...matrix, rows: [row('x', 1, [9, 9, 1]), row('y', 2, [1, 1, 9])] };
    const a = findAgreement(buildSurfaceRankings(m));
    expect(a.consensus).toMatchObject({ id: 'x', surfaces: 2, sole: 2, total: 3 });
    expect(a.dissent.map((d) => d.brands[0].id)).toEqual(['y']);
  });
});

describe('buildCitationView', () => {
  const citations: CitationsResponse = {
    meta: {}, category: cat, week_start: '2026-12-13', weeks: ['2026-12-13'], answers: [],
    types: [
      { type: 'community', by_model: [{ model_id: 'a', responses: 6, questions: 1, answers: 10 }, { model_id: 'b', responses: 2, questions: 1, answers: 10 }] },
      { type: 'media', by_model: [{ model_id: 'a', responses: 2, questions: 1, answers: 10 }] },
    ],
    domains: [
      { domain: 'blog.naver.com', type: 'community', responses: 8, questions: 2, models: 2, by_model: [], urls: [{ url: 'https://example.com/1', title: 't', responses: 3 }] },
      { domain: 'news.example', type: 'media', responses: 2, questions: 1, models: 1, by_model: [], urls: [] },
    ],
  };
  const graph: GraphResponse = {
    meta: {}, category: cat, window: { from_week: '', to_week: '', weeks: 4 }, nodes: [], edges: [],
    sources: {
      domains: [{ domain: 'only-in-graph.example', type: 'portal', answers: 4 }],
      entities: [],
      links: [
        { domain: 'news.example', entity_id: 'y', answers: 2 },
        { domain: 'blog.naver.com', entity_id: 'x', answers: 5 },
        { domain: 'only-in-graph.example', entity_id: 'x', answers: 7 },
        { domain: 'blog.naver.com', entity_id: 'y', answers: 6 },
        { domain: 'blog.naver.com', entity_id: 'w', answers: 9 },
      ],
    },
  };
  const rankings = [rk('w', 4, 4), rk('y', 2, 1), rk('x', 1, 2), rk('z', 3, 3)];

  it('1~3위 브랜드별 도메인을 answers 내림차순으로 join', () => {
    const v = buildCitationView(citations, graph, rankings);
    expect(v.brands.map((b) => b.id)).toEqual(['x', 'y', 'z']);
    expect(v.brands[0].domains.map((d) => d.domain)).toEqual(['only-in-graph.example', 'blog.naver.com']);
    expect(v.brands[0].domains[1].citation?.urls[0].url).toBe('https://example.com/1');
    expect(v.brands[1].domains.map((d) => [d.domain, d.answers])).toEqual([['blog.naver.com', 6], ['news.example', 2]]);
    expect(v.brands[2].domains).toEqual([]);
  });
  it('citations에 없는 link 도메인은 graph 유형으로 안전 처리', () => {
    const d = buildCitationView(citations, graph, rankings).brands[0].domains[0];
    expect(d).toMatchObject({ type: 'portal', citation: undefined });
  });
  it('유형 비중과 Top 도메인', () => {
    const v = buildCitationView(citations, graph, rankings);
    expect(v.shares).toEqual([{ type: 'community', responses: 8, share: 80 }, { type: 'media', responses: 2, share: 20 }]);
    expect(v.topDomains[0].domain).toBe('blog.naver.com');
  });
  it('graph/citations가 없어도 깨지지 않음', () => {
    const v = buildCitationView(null, null, rankings);
    expect(v.shares).toEqual([]);
    expect(v.brands.every((b) => b.domains.length === 0)).toBe(true);
  });
});

describe('compareIndices', () => {
  it('공통/한국 단독/영어 단독 (대소문자·공백 정규화, slug 일치)', () => {
    const ko = [rk('k1', 1, 1, '버거킹', 'burger-king'), rk('k2', 2, 2, 'Star Bucks', 'sb-ko'), rk('k3', 3, 3, '맘스터치', 'moms-touch')];
    const en = [rk('e1', 1, null, "McDonald's", 'mcdonalds'), rk('e2', 2, null, 'Burger King', 'burger-king'), rk('e3', 3, null, 'starbucks', 'sb-en')];
    const c = compareIndices(ko, en);
    expect(c.common.map((x) => [x.ko.id, x.en.id])).toEqual([['k1', 'e2'], ['k2', 'e3']]);
    expect(c.koOnly.map((x) => x.id)).toEqual(['k3']);
    expect(c.enOnly.map((x) => x.id)).toEqual(['e1']);
  });
  it('실제 ko/en 이름 차이: 한·영 대응표, 문장부호(’ · +) 무시', () => {
    // 실측: ko slug '넷플릭스'·'디즈니'(이름 디즈니+), en slug 'netflix'·'disney-2'(이름 Disney+)
    const ko = [rk('k1', 1, 1, '넷플릭스', '넷플릭스'), rk('k2', 2, 2, '디즈니+', '디즈니'), rk('k3', 3, 3, '맥도날드', '맥도날드'), rk('k4', 4, 4, 'TVING', 'tving')];
    const en = [rk('e1', 1, null, 'Netflix', 'netflix'), rk('e2', 2, null, 'Disney+', 'disney-2'), rk('e3', 3, null, 'McDonald’s', 'mcdonalds'), rk('e4', 4, null, 'Max', 'max')];
    const c = compareIndices(ko, en);
    expect(c.common.map((x) => [x.ko.id, x.en.id])).toEqual([['k1', 'e1'], ['k2', 'e2'], ['k3', 'e3']]);
    expect(c.koOnly.map((x) => x.id)).toEqual(['k4']);
    expect(normalizeName("McDonald's")).toBe(normalizeName('McDonald’s'));
  });
});

describe('측정 중단 카테고리(methodology_version null)', () => {
  it('null 버전 주는 방법론 단절로 보지 않음', () => {
    const h: HistoryResponse = {
      meta: {}, category: cat, entities: [], points: [],
      weeks: [{ week_start: '2026-10-11', methodology_version: null }, { week_start: '2026-10-18', methodology_version: '7.0' }],
    };
    expect(methodologyBreaks(h)).toEqual([]);
  });
});

describe('serviceInfo / shortUrl', () => {
  it('실제 model_id·이름을 서비스 이름으로', () => {
    expect(serviceInfo({ model_id: 'openai/gpt-6-luna', name: 'GPT-6 Luna' })).toMatchObject({ label: 'ChatGPT', model: 'GPT-6 Luna' });
    expect(serviceInfo({ model_id: 'serpapi/naver-ai-overview', name: 'Naver AI Briefing' }).label).toBe('네이버 AI 브리핑');
    expect(serviceInfo({ model_id: 'serpapi/naver-ai-mode', name: 'Naver AI Tab' }).label).toBe('네이버 AI탭');
    expect(serviceInfo({ model_id: 'google/gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite' }).label).toBe('Gemini');
    expect(serviceInfo({ model_id: 'serpapi/google-ai-overview', name: 'Google AI Overviews' }).label).toBe('구글 AI 개요');
    expect(serviceInfo({ model_id: 'serpapi/google-ai-mode', name: 'Google AI Mode' }).label).toBe('구글 AI 모드');
    expect(serviceInfo({ model_id: 'serpapi/bing-copilot', name: 'Microsoft Copilot' }).label).toBe('Copilot');
    expect(serviceInfo({ model_id: 'new/unknown', name: 'Brand New AI' }, 1)).toMatchObject({ label: 'Brand New AI', model: '' });
  });
  it('긴 URL은 줄여 표시', () => {
    const u = shortUrl(`https://www.example.com/${'a'.repeat(500)}`);
    expect(u.length).toBe(60);
    expect(u.startsWith('example.com/')).toBe(true);
    expect(shortUrl('https://blog.naver.com/x/1')).toBe('blog.naver.com/x/1');
    expect(shortUrl('https://ko.wikipedia.org/wiki/%EC%B9%98%EA%B3%BC')).toBe('ko.wikipedia.org/wiki/치과');
  });
});

describe('rankMovement', () => {
  const rankings: RankingsResponse = {
    meta: {}, category: cat, week_start: '2026-12-13', previous_week: '2026-12-06', methodology_version: '7.1', total: 4, offset: 0,
    rankings: [rk('a', 1, 3), rk('b', 2, 1), rk('c', 3, 3), rk('d', 4, null), rk('e', 5, null)],
  };
  const history: HistoryResponse = {
    meta: {}, category: cat,
    weeks: [
      { week_start: '2026-11-29', methodology_version: '4.4' },
      { week_start: '2026-12-06', methodology_version: '7.1' },
      { week_start: '2026-12-13', methodology_version: '7.1' },
    ],
    entities: [],
    points: [
      { week_start: '2026-11-29', entity_id: 'a', rank: 2, score: 1 },
      { week_start: '2026-12-06', entity_id: 'a', rank: 3, score: 1 },
      { week_start: '2026-12-13', entity_id: 'a', rank: 1, score: 1 },
      { week_start: '2026-11-29', entity_id: 'e', rank: 7, score: 1 },
      { week_start: '2026-12-13', entity_id: 'e', rank: 5, score: 1 },
    ],
  };
  it('상승/하락/변동 없음/NEW', () => {
    const rows = rankMovement(rankings, history);
    expect(rows.map((r) => r.change)).toEqual([
      { kind: 'up', delta: 2 },
      { kind: 'down', delta: 1 },
      { kind: 'same' },
      { kind: 'new' }, // previous_rank null + 이전 기록 없음
      { kind: 'same' }, // previous_rank null이지만 history에 이전 기록 있음 → NEW 아님
    ]);
  });
  it('스파크라인 시리즈와 방법론 변경 지점', () => {
    const a = rankMovement(rankings, history)[0];
    expect(a.series).toEqual([
      { week: '2026-11-29', rank: 2, breakBefore: false },
      { week: '2026-12-06', rank: 3, breakBefore: true },
      { week: '2026-12-13', rank: 1, breakBefore: false },
    ]);
    expect(methodologyBreaks(history)).toEqual(['4.4→7.1']);
  });
  it('history가 없어도 rankings만으로 변동 계산', () => {
    const rows = rankMovement(rankings, null);
    expect(rows[0].series).toEqual([]);
    expect(rows[3].change).toEqual({ kind: 'new' });
  });
});

describe('weekLabel', () => {
  it.each([
    ['2026-12-13', '2026-51주 (2026-12-13 기준)'],
    ['2026-12-06', '2026-50주 (2026-12-06 기준)'],
    ['2026-12-27', '2026-53주 (2026-12-27 기준)'], // 2026년은 53주
    ['2027-01-03', '2027-01주 (2027-01-03 기준)'],
    ['2025-12-28', '2026-01주 (2025-12-28 기준)'], // 연말 일요일 → 다음 해 1주
    ['2020-12-27', '2020-53주 (2020-12-27 기준)'],
  ])('%s → %s', (input, expected) => {
    expect(weekLabel(input)).toBe(expected);
  });
  it('null/형식 오류', () => {
    expect(weekLabel(null)).toBe('측정 주 정보 없음');
    expect(weekLabel('bad')).toBe('bad');
  });
});
