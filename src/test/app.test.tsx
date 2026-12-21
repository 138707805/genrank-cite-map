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
  it('키가 없으면 배너·배지·푸터가 보이고 칩 클릭으로 4개 섹션이 렌더된다', async () => {
    const fetch = mockFetch('sample-nokey');
    render(<App />);
    const banner = await screen.findByRole('note');
    expect(banner.textContent).toContain('예시 데이터');
    const footer = screen.getByRole('contentinfo');
    expect(footer.textContent).toContain('출처: GenRank.com');
    expect(footer.textContent).toContain('예시 데이터 (API 미연결)');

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

  it('/api가 없으면(vite dev 단독) 샘플 모드로 동작한다', async () => {
    mockFetch('no-api');
    render(<App />);
    expect((await screen.findByRole('note')).textContent).toContain('GENRANK_API_KEY');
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
