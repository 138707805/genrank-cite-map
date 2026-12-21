import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import App from '../App';

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '/?cat=services-restaurant-brands&view=ai&sample=1');
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ok: true, hasKey: false })));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('탭 키보드·실행 노트', () => {
  it('←/→/Home/End로 탭을 옮기고 선택한 탭만 tabIndex 0', async () => {
    render(<App />);
    const first = await screen.findByRole('tab', { name: 'AI별 언급' });
    expect(first.tabIndex).toBe(0);
    expect(screen.getByRole('tab', { name: '인용 출처' }).tabIndex).toBe(-1);

    fireEvent.keyDown(first, { key: 'ArrowLeft' });
    const second = screen.getByRole('tab', { name: '인용 출처' });
    expect(second.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(second);
    expect(window.location.search).toContain('view=citations');

    fireEvent.keyDown(second, { key: 'End' });
    expect(screen.getByRole('tab', { name: '한·영 비교' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' }); // 끝에서 처음으로 순환
    expect(screen.getByRole('tab', { name: '이번 주 할 일' }).getAttribute('aria-selected')).toBe('true');
    expect(window.location.search).toBe('');
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: '한·영 비교' }).getAttribute('aria-selected')).toBe('true');
  });

  it('실행 노트: 근거·Cite-Map 해석이 붙은 체크리스트, 체크하면 진행률이 바뀌고 저장된다', async () => {
    window.history.replaceState(null, '', '/c/services-restaurant-brands?sample=1');
    render(<App />);
    const list = await screen.findByRole('list', { name: '이번 주 할 일 목록' });
    const boxes = await within(list).findAllByRole('checkbox');
    expect(boxes.length).toBeGreaterThan(0);
    expect(within(list).getAllByText(/Cite-Map 해석/).length).toBe(boxes.length);
    fireEvent.click(boxes[0]);
    expect((await screen.findAllByText(new RegExp(`이번 주 할 일 ${boxes.length}개 중 1개 완료`))).length).toBeGreaterThan(0);
    const saved = Object.keys(localStorage).find((k) => k.startsWith('citamap:notes:v1:services-restaurant-brands:'));
    expect(saved && JSON.parse(localStorage.getItem(saved)!).done).toHaveLength(1);
  });

  it('인용 출처 탭에 출처 우선순위·서비스별 출처 카드', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('tab', { name: '인용 출처' }));
    expect(await screen.findByText('그래서 어디부터 써야 할까? — 출처 우선순위')).toBeTruthy();
    expect(screen.getByText('AI 서비스별로 가장 많이 인용한 출처')).toBeTruthy();
    expect(screen.getByText(/GenRank\.com 데이터가 아닌 Cite-Map의 해석/)).toBeTruthy();
  });
});
