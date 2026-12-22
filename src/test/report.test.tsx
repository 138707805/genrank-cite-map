import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../App';
import { getSampleResponse } from '../data/sample';

const CAT = 'services-health-dental';
const writeText = vi.fn(async (_: string) => undefined);

beforeEach(() => {
  localStorage.clear();
  writeText.mockClear();
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ok: true, hasKey: false })));
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const open = async (path: string) => {
  window.history.replaceState(null, '', path);
  render(<App />);
  return screen.findByRole('list', { name: '우선 공략 출처' });
};
const copied = () => writeText.mock.calls[writeText.mock.calls.length - 1][0];

describe('격차 진단: 우선 공략·복사·인쇄(예시 데이터)', () => {
  it('주소에 두 브랜드가 채워지고, 공유 주소를 열면 같은 비교가 나온다', async () => {
    await open(`/c/${CAT}?view=gap&sample=1`);
    const p = new URLSearchParams(window.location.search);
    expect([p.get('view'), !!p.get('me'), !!p.get('vs')]).toEqual(['gap', true, true]);
    fireEvent.click(screen.getByRole('button', { name: '서로 바꾸기' }));
    fireEvent.click(await screen.findByRole('button', { name: '이 비교 주소 복사' }));
    expect(await screen.findByText('두 브랜드가 담긴 주소를 복사했습니다.')).toBeTruthy();
    const u = new URL(copied());
    expect([u.searchParams.get('me'), u.searchParams.get('vs'), u.searchParams.get('sample')]).toEqual([p.get('vs'), p.get('me'), '1']);
    cleanup();
    localStorage.clear();
    await open(u.pathname + u.search);
    expect((screen.getByLabelText('내 브랜드') as HTMLSelectElement).value).toBe(p.get('vs'));
  });

  it('완료 체크는 이번 주 할 일과 같은 저장소를 쓰고 브리프에도 반영된다', async () => {
    const list = await open(`/c/${CAT}?view=gap&sample=1`);
    const items = within(list).getAllByRole('listitem').filter((li) => li.parentElement === list);
    expect(items).toHaveLength(3);
    const domain = within(items[0]).getByRole('heading').textContent!.split(' ')[0];
    fireEvent.click(within(items[0]).getByRole('checkbox'));
    const key = Object.keys(localStorage).find((k) => k.startsWith(`citamap:notes:v1:${CAT}:`))!;
    expect(JSON.parse(localStorage.getItem(key)!).done).toEqual([domain]);
    fireEvent.click(screen.getByRole('button', { name: '공략 브리프 복사 (Markdown)' }));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(copied()).toContain(`- [x] **${domain}** 공략 완료`);
    expect(copied()).toContain('출처: 예시 데이터(가상 숫자)');

    fireEvent.click(screen.getByRole('tab', { name: '이번 주 할 일' }));
    const notes = await screen.findByRole('list', { name: '이번 주 할 일 목록' });
    expect((within(notes).getAllByRole('checkbox')[0] as HTMLInputElement).checked).toBe(true);
  });

  it('내 사이트에 닫힌 AI 크롤러가 있으면 robots.txt 줄을 복사할 수 있고, 다 열려 있으면 없다', async () => {
    await open(`/c/${CAT}?view=gap&sample=1`);
    expect(screen.getByText(/고칠 줄이 없습니다/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'robots.txt 줄 복사' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '서로 바꾸기' })); // 예시 2위는 GPTBot·ClaudeBot·Google-Extended가 닫힘
    fireEvent.click(await screen.findByRole('button', { name: 'robots.txt 줄 복사' }));
    expect(await screen.findByText(/robots\.txt에 붙여 넣으세요/)).toBeTruthy();
    expect(copied().match(/^User-agent: .+$/gm)).toEqual(['User-agent: ClaudeBot', 'User-agent: Google-Extended', 'User-agent: GPTBot']);
    expect(screen.getByText(/AI가 실제로 수집하거나 순위가 오른다고 보장하지 않습니다/)).toBeTruthy();
  });

  it('클립보드가 막혀 있으면 실패를 알리고, 인쇄 버튼은 print()를 부른다', async () => {
    const print = vi.fn();
    vi.stubGlobal('print', print);
    await open(`/c/${CAT}?view=gap&sample=1`);
    writeText.mockRejectedValueOnce(new Error('denied'));
    fireEvent.click(screen.getByRole('button', { name: '이 비교 주소 복사' }));
    expect(await screen.findByText(/주소창의 주소를 복사해 주세요/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '인쇄 / PDF 저장' }));
    expect(print).toHaveBeenCalledTimes(1);
    const report = screen.getByRole('article', { name: '인쇄용 진단 리포트' });
    for (const t of ['예시 데이터(실제 측정값 아님)', '요약', 'AI 서비스별 언급', '이번 주 우선 공략', '출처 쏠림', '방법론 v7.1', '이 화면 다시 열기: http']) expect(report.textContent).toContain(t);
  });
});

describe('격차 진단: 일부만 받았을 때(live)', () => {
  const live = (fail: (path: string) => boolean) =>
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request) => {
        const url = new URL(String(input), 'http://localhost');
        if (url.pathname === '/api/health') return Response.json({ ok: true, hasKey: true });
        const path = url.pathname.replace('/api/genrank/', '');
        if (fail(path)) return Response.json({ error: 'Unavailable', code: 'UNAVAILABLE' }, { status: 503 });
        const body = getSampleResponse(path, Object.fromEntries(url.searchParams)) as object | undefined;
        return body ? Response.json({ ...body, meta: { generated_at: '', methodology_version: '7.1' } }) : Response.json({ code: 'NOT_FOUND' }, { status: 404 });
      }),
    );
  const ids = (getSampleResponse(`categories/${CAT}/rankings`, { language: 'ko', limit: 20 }) as { rankings: { id: string }[] }).rankings.map((r) => r.id);

  it('내 브랜드 출처를 못 받으면 경쟁 출처를 "격차"로 세지 않고, 다시 시도를 보여 준다', async () => {
    window.history.replaceState(null, '', `/c/${CAT}?view=gap`);
    live((p) => p === `entities/${ids[0]}/overview`);
    render(<App />);
    expect(await screen.findByText(/한쪽만으로 추정하지 않습니다/, {}, { timeout: 3000 })).toBeTruthy();
    expect(screen.queryByRole('list', { name: '우선 공략 출처' })).toBeNull();
    expect(screen.queryByText(/만 \(격차\)/)).toBeNull();
    expect(screen.getAllByRole('button', { name: '잠시 후 다시 시도' }).length).toBeGreaterThan(0);
  });

  it('matrix·citations 오류를 "데이터 없음"이나 "목록 밖"으로 바꿔 말하지 않는다', async () => {
    window.history.replaceState(null, '', `/c/${CAT}?view=gap`);
    live((p) => p.endsWith('/matrix') || p.endsWith('/citations'));
    render(<App />);
    expect(await screen.findByRole('list', { name: '우선 공략 출처' }, { timeout: 3000 })).toBeTruthy();
    expect(screen.queryByText(/데이터\(matrix\)가 없습니다/)).toBeNull();
    expect(screen.getAllByText(/이번 주 카테고리 인용 확인 못 함/).length).toBe(3);
    expect(screen.queryByText(/상위 \d+곳 밖/)).toBeNull();
    expect(screen.getAllByText('불러오지 못함').length).toBeGreaterThan(0);
  });
});
