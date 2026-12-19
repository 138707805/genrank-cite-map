import { describe, expect, it } from 'vitest';
import { buildCitationView, contentPriorities, sourcesBySurface } from '../lib/transform';
import type { CitationDomain, CitationsResponse, GraphResponse, RankingRow } from '../lib/types';

const cat = { key: 'c', name_ko: '테스트', name_en: 'Test' };
const dom = (domain: string, type: string, a: number, b: number, models: number): CitationDomain => ({
  domain, type, responses: a + b, questions: 1, models, urls: [],
  by_model: [
    { model_id: 'm1', responses: a, questions: 1, answers: 20 },
    { model_id: 'm2', responses: b, questions: 1, answers: 10 },
  ],
});
const citations: CitationsResponse = {
  meta: {}, category: cat, week_start: '2026-12-13', weeks: [], types: [],
  answers: [{ model_id: 'm1', asked: 22, answers: 20, cited_answers: 15 }, { model_id: 'm3', asked: 5, answers: 4, cited_answers: 0 }],
  domains: [dom('big.example', 'media', 30, 0, 1), dom('blog.example', 'community', 3, 4, 2), dom('wiki.example', 'reference', 5, 1, 2), dom('lonely.example', 'other', 1, 0, 1)],
};
const graph = {
  sources: {
    domains: [{ domain: 'graph-only.example', type: 'portal', answers: 9 }],
    entities: [],
    links: [
      { domain: 'blog.example', entity_id: 'a', answers: 2 },
      { domain: 'blog.example', entity_id: 'b', answers: 2 },
      { domain: 'wiki.example', entity_id: 'a', answers: 9 },
      { domain: 'wiki.example', entity_id: 'b', answers: 1 },
      { domain: 'graph-only.example', entity_id: 'c', answers: 9 },
    ],
  },
} as unknown as GraphResponse;
const rk = (id: string, rank: number): RankingRow => ({ id, slug: id, name: id.toUpperCase(), rank, score: 1, previous_rank: null });
const rankings = [rk('a', 1), rk('b', 2), rk('c', 3)];

describe('contentPriorities', () => {
  it('연결 브랜드 수 → 인용 AI 수 → 인용 답변 수 순으로 정렬하고 숫자는 응답 그대로', () => {
    const p = contentPriorities(buildCitationView(citations, graph, rankings));
    expect(p.map((x) => x.domain)).toEqual(['blog.example', 'wiki.example', 'graph-only.example', 'big.example', 'lonely.example']);
    expect(p[0]).toMatchObject({ brands: ['A', 'B'], linkAnswers: 4, models: 2, responses: 7 });
    expect(p[1]).toMatchObject({ brands: ['A', 'B'], linkAnswers: 10, models: 2, responses: 6 }); // 동률이면 인용 답변 수
    expect(p[2]).toMatchObject({ type: 'portal', brands: ['C'], models: 0, responses: 0 }); // citations에 없는 graph 도메인
    expect(contentPriorities(buildCitationView(citations, graph, rankings), 2)).toHaveLength(2);
  });
  it('데이터가 없으면 빈 배열', () => {
    expect(contentPriorities(buildCitationView(null, null, rankings))).toEqual([]);
  });
});

describe('sourcesBySurface', () => {
  it('서비스별 by_model.responses 내림차순 상위 n, 분모는 그 서비스 answers', () => {
    const [m1, m2, m3] = sourcesBySurface(citations, ['m1', 'm2', 'm3'], 2);
    expect(m1).toEqual({ modelId: 'm1', answers: 20, top: [{ domain: 'big.example', type: 'media', responses: 30 }, { domain: 'wiki.example', type: 'reference', responses: 5 }] });
    expect(m2.top.map((d) => d.domain)).toEqual(['blog.example', 'wiki.example']); // responses 0인 도메인 제외
    expect(m2.answers).toBe(10);
    expect(m3).toEqual({ modelId: 'm3', answers: 4, top: [] });
  });
});
