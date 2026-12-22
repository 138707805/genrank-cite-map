import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../App';
import { getSampleResponse } from '../data/sample';

const CAT = 'services-restaurant-brands';

/** live 응답 픽스처: 예시와 같은 shape이지만 sample 표시 없이, 측정 주·방법론 버전을 바꿔 응답 값이 그대로 쓰이는지 확인 */
function liveFixture(path: string, params: URLSearchParams): unknown {
  const data = getSampleResponse(path, Object.fromEntries(params)) as Record<string, unknown> | undefined;
  if (!data) return undefined;
  const copy = structuredClone(data);
  copy.meta = { generated_at: '2026-12-21T00:00:00Z', methodology_version: '9.2' };
  if ('week_start' in copy && params.get('language') === 'ko') copy.week_start = '2026-12-20';
  if ('methodology_version' in copy) copy.methodology_version = '9.2';
  return copy;
}

type Override = (path: string) => Response | undefined;

function mockFetch(mode: 'live' | 'sample-nokey' | 'no-api', override?: Override) {
  const fn = vi.fn(async (input: string | URL | Request) => {
    const url = new URL(String(input), 'http://localhost');
    if (url.pathname === '/api/health') {
      if (mode === 'no-api') return new Response('<!doctype html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
      return Response.json({ ok: true, hasKey: mode === 'live' });
    }
    const path = url.pathname.replace('/api/genrank/', '');
    const o = override?.(path);
    if (o) return o;
    const body = liveFixture(path, url.searchParams);
    return body ? Response.json(body) : Response.json({ error: 'Not found', code: 'NOT_FOUND' }, { status: 404 });
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('샘플 모드', () => {
  it('?sample=1이면 배너·배지·푸터가 보이고 칩 클릭으로 4개 섹션이 렌더된다', async () => {
    window.history.replaceState(null, '', '/?sample=1');
    const fetch = mockFetch('live');
    render(<App />);
    const banner = await screen.findByRole('note');
    expect(banner.textContent).toContain('예시 데이터');
    const footer = screen.getByRole('contentinfo');
    expect(footer.textContent).toContain('출처: GenRank.com');
    expect(footer.textContent).toContain('예시 데이터 (?sample=1)');

    fireEvent.click(screen.getByRole('button', { name: '외식 프랜차이즈' }));
    expect((await screen.findAllByText(/서비스별 1위가/)).length).toBeGreaterThan(0);
    expect(screen.getAllByText('예시 데이터').length).toBeGreaterThan(0);
    expect(footer.textContent).toContain('측정 주 2026-51주 (2026-12-13 기준)');
    expect(window.location.pathname).toBe(`/c/${CAT}`);
    expect((await screen.findAllByText(/이번 주 할 일 \d+개 중 0개 완료/)).length).toBe(2);

    fireEvent.click(screen.getByRole('tab', { name: '인용 출처' }));
    expect(await screen.findByText('주요 출처 Top 10')).toBeTruthy();
    expect(screen.getAllByText('blog.naver.com').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: '한·영 비교' }));
    expect(await screen.findByText('한국 vs 북미, AI 추천 온도차')).toBeTruthy();
    expect(screen.getAllByText('양쪽 모두 상위').length).toBeGreaterThan(0);
    expect(screen.getByText(/일본어 인덱스\(ja-jp\)/)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: '순위 변동' }));
    expect(await screen.findByText('상위 10 순위 변동')).toBeTruthy();
    expect(screen.getAllByText('NEW').length).toBeGreaterThan(0);
    expect(window.location.search).toContain('view=trend');

    // 샘플 모드에서는 프록시를 부르지 않는다
    expect(fetch.mock.calls.every(([u]) => !String(u).includes('/api/genrank/'))).toBe(true);
  });

  it('/api가 없거나 키가 없으면 예시로 바꾸지 않고 연결 실패·다시 시도를 보여 준다', async () => {
    for (const mode of ['no-api', 'sample-nokey'] as const) {
      const fetch = mockFetch(mode);
      render(<App />);
      const alert = await screen.findByRole('alert', {}, { timeout: 3000 });
      expect(alert.textContent).toContain('연결 실패');
      expect(screen.queryByRole('note')).toBeNull();
      expect(screen.queryByText('예시 데이터')).toBeNull();
      expect(fetch.mock.calls.every(([u]) => !String(u).includes('/api/genrank/'))).toBe(true);
      cleanup();
    }
  });

  it('연결 실패 후 다시 시도 버튼으로 live에 연결한다', async () => {
    let healthy = false;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request) => {
        const url = new URL(String(input), 'http://localhost');
        if (url.pathname === '/api/health') return healthy ? Response.json({ ok: true, hasKey: true }) : new Response('down', { status: 503 });
        const body = liveFixture(url.pathname.replace('/api/genrank/', ''), url.searchParams);
        return body ? Response.json(body) : Response.json({ code: 'NOT_FOUND' }, { status: 404 });
      }),
    );
    render(<App />);
    await screen.findByRole('alert', {}, { timeout: 3000 });
    healthy = true;
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByText('매주 월요일 출근 직후, 10초 안에')).toBeTruthy();
    expect(screen.queryByText('예시 데이터')).toBeNull();
  });
});

describe('live 모드', () => {
  it('matrix·citations·graph 응답으로 화면을 그리고 푸터는 응답 값을 쓴다', async () => {
    window.history.replaceState(null, '', `/?cat=${CAT}&view=ai`);
    const fetch = mockFetch('live');
    render(<App />);
    expect((await screen.findAllByText(/서비스별 1위가/)).length).toBeGreaterThan(0);
    expect(screen.queryByRole('note')).toBeNull();
    expect(screen.queryByText('예시 데이터')).toBeNull();

    const chatgpt = screen.getByRole('heading', { name: /ChatGPT/ }).closest('section')!;
    expect(within(chatgpt).getAllByRole('listitem')).toHaveLength(5);
    expect(chatgpt.textContent).toContain('버거킹');
    expect(chatgpt.textContent).toContain('10/12 · 83.3%');

    const footer = screen.getByRole('contentinfo');
    expect(footer.textContent).toContain('측정 주 2026-52주 (2026-12-20 기준)');
    expect(footer.textContent).toContain('방법론 v9.2');

    fireEvent.click(screen.getByRole('tab', { name: '인용 출처' }));
    expect(await screen.findByText('맘스터치의 출처 (6개 도메인)')).toBeTruthy();
    expect(screen.getAllByText('www.momstouch.co.kr').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: '2위 버거킹' })).toBeTruthy();
    expect(window.location.pathname + window.location.search).toBe(`/c/${CAT}?view=citations`);

    const calls = fetch.mock.calls.map(([u]) => String(u));
    expect(calls.some((u) => u.startsWith(`/api/genrank/categories/${CAT}/matrix?`))).toBe(true);
    expect(calls.some((u) => u.includes('language=en'))).toBe(false); // en은 ③을 열 때만
  });

  it('429·503이면 오류 안내를 보여 주고 샘플로 바꾸지 않는다', async () => {
    window.history.replaceState(null, '', `/?cat=${CAT}&view=ai`);
    mockFetch('live', (path) => {
      if (path.endsWith('/matrix')) return Response.json({ error: 'Too many requests', code: 'RATE_LIMITED' }, { status: 429, headers: { 'Retry-After': '30' } });
      if (path.endsWith('/citations')) return Response.json({ error: 'Unavailable', code: 'UNAVAILABLE' }, { status: 503 });
      return undefined;
    });
    render(<App />);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('분당 한도');
    expect(alert.textContent).toContain('30초 후');
    expect(screen.queryByText('예시 데이터')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: '인용 출처' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('잠시 응답하지 않습니다'));
    expect(screen.getByRole('button', { name: '잠시 후 다시 시도' })).toBeTruthy();
  });

  it('401이면 키 확인 안내', async () => {
    window.history.replaceState(null, '', `/?cat=${CAT}&view=trend`);
    mockFetch('live', (path) => (path.endsWith('/rankings') ? Response.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, { status: 401 }) : undefined));
    render(<App />);
    expect((await screen.findByRole('alert')).textContent).toContain('GENRANK_API_KEY를 확인');
  });
});

describe('첫 화면 "내 브랜드 이름 입력"', () => {
  const search = (items: unknown[]) => (path: string) =>
    path === 'entities/search' ? Response.json({ meta: {}, entities: items }) : undefined;
  const outside = {
    id: 'outside-1',
    slug: '동네버거',
    name: '동네버거',
    type: 'restaurant',
    categories: [{ key: CAT, name_ko: '외식 프랜차이즈', name_en: 'Restaurant brands' }],
    score_summary: { inclusion_rate_4w: 0.05, trials_4w: 100, mentions_4w: 5, questions: 2 },
    match: { kind: 'exact', score: 1 },
  };
  const sameName = { ...outside, id: 'other-2', slug: '동네버거-tv', type: 'tv show', categories: [], score_summary: null, match: { kind: 'name', score: 0.9 } };

  it('Enter로 검색, 동명 브랜드는 업종으로 구분, 고르면 주 업종 격차 진단(me 유지, vs 자동)', async () => {
    const fetch = mockFetch('live', (path) => {
      const s = search([sameName, outside])(path);
      if (s) return s;
      if (path === 'entities/outside-1/overview') {
        const base = liveFixture(`entities/${getFirstOverviewId()}/overview`, new URLSearchParams('language=ko')) as Record<string, unknown>;
        return Response.json({ ...base, entity: { id: 'outside-1', slug: '동네버거', name: '동네버거', site: null }, categories: [{ key: CAT, name_ko: '외식 프랜차이즈', name_en: '', rank: 77, total: 300, score: 1 }] });
      }
      return undefined;
    });
    render(<App />);
    const input = await screen.findByLabelText('내 브랜드 이름 입력');
    fireEvent.change(input, { target: { value: '동네버거' } });
    fireEvent.submit(input.closest('form')!);
    const results = await screen.findByRole('list', { name: '“동네버거” 브랜드 검색 결과' });
    const rows = within(results).getAllByRole('listitem');
    expect(rows[0].textContent).toContain('외식 프랜차이즈'); // 순위 업종이 있는 브랜드가 앞
    expect(rows[1].textContent).toContain('아직 순위에 오른 업종 없음 · tv show');
    expect(fetch.mock.calls.filter(([u]) => String(u).startsWith('/api/genrank/entities/search?')).map(([u]) => String(u))).toEqual([
      '/api/genrank/entities/search?language=ko&limit=20&q=%EB%8F%99%EB%84%A4%EB%B2%84%EA%B1%B0',
    ]);

    fireEvent.click(within(rows[0]).getByRole('link', { name: /동네버거/ }));
    expect(window.location.pathname).toBe(`/c/${CAT}`);
    expect(window.location.search).toBe('?view=gap&me=outside-1');
    const me = (await screen.findByLabelText('내 브랜드', {}, { timeout: 3000 })) as HTMLSelectElement;
    await waitFor(() => expect(me.selectedOptions[0].textContent).toBe('77위 동네버거'));
    expect((screen.getByLabelText('경쟁 브랜드') as HTMLSelectElement).selectedOptions[0].textContent).toMatch(/^1위/);
  });

  it('빈 결과·오류 안내', async () => {
    mockFetch('live', (path) => (path === 'entities/search' ? Response.json({ error: 'busy', code: 'RATE_LIMITED' }, { status: 429 }) : undefined));
    render(<App />);
    const input = await screen.findByLabelText('내 브랜드 이름 입력');
    fireEvent.change(input, { target: { value: '없는브랜드' } });
    fireEvent.click(screen.getByRole('button', { name: '찾기' }));
    expect((await screen.findByRole('alert')).textContent).toContain('분당 한도');
    cleanup();
    mockFetch('live', search([]));
    render(<App />);
    const again = await screen.findByLabelText('내 브랜드 이름 입력');
    fireEvent.change(again, { target: { value: '없는브랜드' } });
    fireEvent.click(screen.getByRole('button', { name: '찾기' }));
    expect(await screen.findByText(/찾지 못했습니다/)).toBeTruthy();
  });
});

/** 예시 데이터에 들어 있는 overview 하나의 id(모양 재사용용) */
function getFirstOverviewId(): string {
  const r = getSampleResponse(`categories/${CAT}/rankings`, { language: 'ko', limit: 20 }) as { rankings: { id: string }[] };
  return r.rankings[0].id;
}

describe('브랜드 주소·서버 저장본', () => {
  it('/e/{slug}: 상위 3 밖 브랜드도 검색(같은 slug)→overview로 보여 준다', async () => {
    window.history.replaceState(null, '', `/e/${encodeURIComponent('동네-버거')}`);
    const fetch = mockFetch('live', (path) => {
      if (path === 'entities/search')
        return Response.json({ meta: {}, entities: [{ id: 'nb-1', slug: '동네-버거', name: '동네 버거', categories: [] }, { id: 'x', slug: '동네', name: '동네', categories: [] }] });
      if (path === 'entities/nb-1/overview') {
        const base = liveFixture(`entities/${getFirstOverviewId()}/overview`, new URLSearchParams('language=ko')) as Record<string, unknown>;
        return Response.json({ ...base, entity: { id: 'nb-1', slug: '동네-버거', name: '동네 버거', site: null } });
      }
      return undefined;
    });
    render(<App />);
    expect(await screen.findByRole('heading', { name: '동네 버거' })).toBeTruthy();
    expect(document.title).toBe('동네 버거 AI 추천 순위·인용 출처 — Cite-Map');
    expect(fetch.mock.calls.some(([u]) => String(u).includes('/api/genrank/entities/search?language=ko&limit=10&q=%EB%8F%99%EB%84%A4+%EB%B2%84%EA%B1%B0'))).toBe(true);
  });

  it('/e/{slug}: 검색에 없으면 "찾지 못했습니다"', async () => {
    window.history.replaceState(null, '', '/e/none-zzz');
    mockFetch('live', (path) => (path === 'entities/search' ? Response.json({ meta: {}, entities: [] }) : undefined));
    render(<App />);
    expect(await screen.findByText(/GenRank.com 브랜드 검색에서 찾지 못했습니다/)).toBeTruthy();
  });

  it('서버가 X-CiteMap-Stale로 저장본을 주면 "잠시 전 데이터"를 알리고 숫자는 그대로 쓴다', async () => {
    window.history.replaceState(null, '', `/c/${CAT}?view=ai`);
    mockFetch('live', (path) => {
      if (!path.endsWith('/rankings')) return undefined;
      const body = liveFixture(path, new URLSearchParams('language=ko&limit=20'));
      return Response.json(body, { headers: { 'X-CiteMap-Stale': '1', 'X-CiteMap-Cache': 'STALE' } });
    });
    render(<App />);
    const notice = await screen.findByText('잠시 전 데이터');
    expect(notice.parentElement!.textContent).toContain('호출 한도');
    expect(localStorage.getItem(Object.keys(localStorage).find((k) => k.includes('/rankings')) ?? 'none')).toBeNull();
  });
});
