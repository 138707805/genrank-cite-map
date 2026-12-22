import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { agreementLabel, buildSplit, sortSplits, splitHeadline, splitReason, type SplitsFile } from '../lib/splits';
import { homePage, type Snapshot } from '../lib/seo';
import type { CitationsResponse, MatrixResponse, OverviewResponse } from '../lib/types';
import splitsJson from '../data/splits.json';
import findingsJson from '../data/findings.json';
import type { FindingsFile } from '../lib/seo';
import { SplitMap } from '../components/SplitMap';
import { CrawlerCheck } from '../components/CrawlerCheck';
import { DataContext } from '../lib/hooks';
import { RouteContext } from '../lib/route';
import type { Client, ApiResult } from '../lib/api';

const cat = { key: 'test-cat', name_ko: '테스트 업종', name_en: 'Test' };
const surfaces = ['A', 'B', 'C', 'D', 'E', 'F'].map((n) => ({ model_id: `m-${n}`, name: `AI ${n}`, weight: 16 }));
const row = (name: string, rank: number, mentions: number[]) => ({
  id: `id-${name}`,
  slug: name,
  name,
  rank,
  cells: mentions.map((m, i) => ({ model_id: surfaces[i].model_id, trials: 10, mentions: m })),
  total: { trials: 60, mentions: mentions.reduce((a, b) => a + b, 0) },
});
const matrix = (rows: ReturnType<typeof row>[]): MatrixResponse => ({ meta: {}, category: cat, window: { from_week: '2026-11-29', to_week: '2026-12-20' }, surfaces, rows });
const citations = (byModel: { domain: string; responses: number[] }[]): CitationsResponse => ({
  meta: {},
  category: cat,
  week_start: '2026-12-20',
  weeks: ['2026-12-20'],
  answers: surfaces.map((s) => ({ model_id: s.model_id, asked: 8, answers: 8, cited_answers: 8 })),
  types: [],
  domains: byModel.map((d) => ({
    domain: d.domain,
    type: 'media',
    responses: d.responses.reduce((a, b) => a + b, 0),
    questions: 2,
    models: d.responses.filter((n) => n > 0).length,
    by_model: d.responses.map((n, i) => ({ model_id: surfaces[i].model_id, responses: n, questions: n ? 1 : 0, answers: 8 })),
    urls: [],
  })),
});

describe('딴소리 지도 계산(buildSplit)', () => {
  it('같은 1위 묶음을 꼽은 AI 수로 합의율을 세고, 공동 1위·0언급 AI를 처리한다', () => {
    // A: x / B: y / C: x·y 공동 / D: z / E: 언급 0 / F: w → 같은 1위 묶음이 5가지
    const m = matrix([row('x', 1, [9, 0, 9, 0, 0, 0]), row('y', 2, [0, 8, 9, 0, 0, 0]), row('z', 3, [0, 0, 0, 5, 0, 0]), row('w', 4, [0, 0, 0, 0, 0, 4])]);
    const c = citations([
      { domain: 'news.example', responses: [3, 0, 0, 0, 0, 0] },
      { domain: 'blog.example', responses: [0, 2, 9, 1, 0, 1] },
    ]);
    const s = buildSplit(cat, m, c, '2026-12-20');
    expect(s.counted).toBe(5); // E는 1위가 없어 제외
    expect(s.surfaces[0].tops).toEqual([{ name: 'x', mentions: 9 }]);
    expect(s.surfaces[2].tops.map((t) => t.name)).toEqual(['x', 'y']);
    expect(s.surfaces[4].tops).toEqual([]);
    expect(s.surfaces[0].sources[0]).toEqual({ domain: 'news.example', responses: 3, answers: 8 });
    expect(s.agreement).toBe(1);
    expect(s.agree_with).toBeNull();
    expect(s.distinct_leaders).toBe(4);
    expect(s.distinct_sets).toBe(5);
    expect(s.distinct_sources).toBe(2);
    expect(s.genrank_href).toBe('https://www.genrank.com/ko-kr/c/test-cat');
    expect(agreementLabel(s)).toBe('1/5');
    expect(splitHeadline(s)).toContain('AI 5곳이 모두 다른 1위');
    expect(splitReason(s)).toContain('출처가 2곳으로 갈렸습니다');
  });

  it('같은 1위 묶음이 둘 이상이면 합의 n/6과 합의 브랜드를 남긴다', () => {
    const m = matrix([row('x', 1, [9, 9, 9, 1, 0, 0]), row('y', 2, [1, 1, 1, 5, 0, 0])]);
    const s = buildSplit(cat, m, citations([{ domain: 'blog.example', responses: [4, 4, 4, 4, 0, 0] }]), '2026-12-20');
    expect(s.counted).toBe(4);
    expect(s.agreement).toBe(3);
    expect(s.agree_with).toEqual(['x']);
    expect(s.top_brand).toEqual({ name: 'x', ai: 3 });
    expect(agreementLabel(s)).toBe('3/4');
    expect(splitHeadline(s)).toContain('합의 3/4');
  });

  it('딴소리 큰 순으로: 합의 비율 낮은 업종 → 묶음·출처·브랜드 많은 순', () => {
    const a = { ...buildSplit(cat, matrix([row('x', 1, [9, 9, 9, 9, 9, 9])]), citations([]), '2026-12-20'), key: 'a' };
    const b = { ...buildSplit(cat, matrix([row('x', 1, [9, 1, 1, 1, 1, 1]), row('y', 2, [1, 9, 8, 7, 6, 5])]), citations([]), '2026-12-20'), key: 'b' };
    expect(sortSplits([a, b]).map((x) => x.key)).toEqual(['b', 'a']);
    expect(agreementLabel(a)).toBe('6/6');
  });
});

describe('커밋된 딴소리 지도 데이터', () => {
  const data = splitsJson as SplitsFile;
  it('16개 업종 × 6개 AI, 측정 주 2026-52주·방법론 7.2, 지어낸 수치 없음', () => {
    expect(data.meta.week_start).toBe('2026-12-20');
    expect(data.meta.methodology_version).toBe('7.2');
    expect(data.categories).toHaveLength(16);
    expect(data.categories[0].key).toBe('products-food-snacks');
    expect(data.categories[0].agreement).toBe(1);
    expect(data.categories[0].counted).toBe(6);
    expect(data.categories[0].distinct_leaders).toBeGreaterThanOrEqual(6);
    for (const c of data.categories) {
      expect(c.surfaces).toHaveLength(6);
      expect(c.counted).toBe(c.surfaces.filter((s) => s.tops.length > 0).length);
      expect(c.agreement).toBeGreaterThanOrEqual(1);
      expect(c.agreement).toBeLessThanOrEqual(c.counted);
      expect(c.genrank_href).toBe(`https://www.genrank.com/ko-kr/c/${c.key}`);
      expect(c.app_href).toBe(`/c/${c.key}?view=ai`);
      for (const s of c.surfaces) {
        if (s.tops.length) expect(s.tops.every((t) => t.mentions === s.top_mentions)).toBe(true);
      }
    }
    expect(data.categories.every((c) => c.distinct_sources >= 1)).toBe(true);
    // 합의율은 1/6부터 5/6까지 분포
    expect(Math.min(...data.categories.map((c) => c.agreement))).toBe(1);
    expect(Math.max(...data.categories.map((c) => c.agreement))).toBeGreaterThanOrEqual(5);
  });

  it('홈 첫 HTML: 딴소리 지도 카드(합의율·6곳 1위·갈린 이유)와 기존 발견 TOP 5·561개 업종 링크를 함께 담는다', () => {
    const snap = { meta: { generated_at: '2026-12-21T14:24:20Z', week_start: '2026-12-20', methodology_version: '7.2', note: '출처: GenRank.com API 응답 스냅샷' }, categories: [] } as Snapshot;
    const p = homePage(snap, findingsJson as FindingsFile, data);
    expect(p.title).toBe('Cite-Map — AI 6곳 딴소리 지도 (합의 vs 충돌)');
    expect(p.body).toContain('AI 6곳 딴소리 지도');
    expect(p.body).toContain('스낵 및 과자: AI 6곳이 모두 다른 1위를 꼽았습니다');
    expect(p.body).toContain('합의 1/6');
    expect(p.body).toContain('왜 갈렸나');
    expect(p.body).toContain('다른 충돌 업종 보기');
    expect(p.body).toContain('/?split=services-health-dental');
    expect(p.body).toContain('이번 주 발견 TOP 5');
    expect(p.body).toContain('측정 주: 2026-52주 (2026-12-20 기준)');
    expect(p.body).toContain('방법론 v7.2');
    expect(p.body).toContain('robots.txt Allow 패치');
    expect(p.body).toContain('매주 월요일 오전 9시 캘린더 알림(.ics');
    expect(p.description).toContain('딴소리 지도');
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('SplitMap 상호작용', () => {
  it('처음엔 스낵 및 과자(합의 1/6), 칩·「다른 충돌 업종 보기」로 다른 업종 카드가 열린다', () => {
    const data = splitsJson as SplitsFile;
    render(<SplitMap data={data} />);
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain('스낵 및 과자');
    expect(screen.getByLabelText('합의 1/6')).toBeTruthy();
    expect(screen.getAllByText(/GPT-6 Luna/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/newsis\.com/).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /다른 충돌 업종 보기/ }));
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain(data.categories[1].name_ko);

    fireEvent.click(screen.getByRole('button', { name: /^치과 / }));
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain('치과');
    expect(screen.getByRole('button', { name: /^치과 / }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getAllByText(/서울대학교치과병원/).length).toBeGreaterThan(0);
  });
});

describe('CrawlerCheck 첫 화면 점검', () => {
  function client(override: (path: string) => unknown): Client {
    return {
      mode: 'live',
      get: async <T,>(path: string): Promise<ApiResult<T>> => ({ data: override(path) as T }),
    };
  }
  const overview = {
    meta: {},
    entity: {
      id: 'e1',
      slug: '공임나라',
      name: '공임나라',
      website: 'gongim.com',
      site: { host: 'gongim.com', cited_answers: 8, reading: { read_at: '2026-12-21T05:16:43Z', status: 200, robots: 'found', crawlers: { gptbot: 'closed', ccbot: 'closed', yeti: 'open' }, sitemap: true, llms_txt: false }, links: null, cited_pages: null },
    },
    categories: [{ key: 'services-auto-repair', name_ko: '자동차 정비소', name_en: '', rank: 2 }],
    questions: [],
    sources: [],
    partial: [],
  } as unknown as OverviewResponse;

  it('브랜드 이름 → 검색 → overview → 닫힌 AI 크롤러와 robots.txt Allow 패치', async () => {
    const c = client((path) => {
      if (path === 'entities/search') return { meta: {}, entities: [{ id: 'e1', slug: '공임나라', name: '공임나라', website: 'gongim.com', categories: [{ key: 'services-auto-repair', name_ko: '자동차 정비소' }] }] };
      if (path === 'entities/e1/overview') return overview;
      throw new Error(`unexpected ${path}`);
    });
    render(
      <DataContext.Provider value={c}>
        <RouteContext.Provider value={{ route: { page: 'home' }, navigate: () => undefined }}>
          <CrawlerCheck />
        </RouteContext.Provider>
      </DataContext.Provider>,
    );
    const input = screen.getByLabelText('브랜드 이름 입력');
    fireEvent.change(input, { target: { value: '공임나라' } });
    fireEvent.click(screen.getByRole('button', { name: '차단 점검' }));
    expect(await screen.findByText(/AI 크롤러 2개가 막혀 있습니다/)).toBeTruthy();
    expect(screen.getByText('GPTBot')).toBeTruthy();
    expect(screen.getByText('CCBot')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'robots.txt Allow 패치 복사' })).toBeTruthy();
    const pre = screen.getByLabelText('robots.txt에 붙일 Allow 패치');
    expect(pre.textContent).toContain('User-agent: GPTBot\nAllow: /');
    expect(screen.getByRole('link', { name: /자동차 정비소 전체 점검 열기/ }).getAttribute('href')).toBe('/c/services-auto-repair?view=gap&me=e1');
  });
});
