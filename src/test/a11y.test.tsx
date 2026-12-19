import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import App from '../App';

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '/?cat=services-restaurant-brands&view=ai');
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ok: true, hasKey: false })));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('탭 키보드·출처 우선순위', () => {
  it('←/→/Home/End로 탭을 옮기고 선택한 탭만 tabIndex 0', async () => {
    render(<App />);
    const first = await screen.findByRole('tab', { name: '① AI별 추천 지형' });
    expect(first.tabIndex).toBe(0);
    expect(screen.getByRole('tab', { name: '② 인용 출처 역산' }).tabIndex).toBe(-1);

    fireEvent.keyDown(first, { key: 'ArrowRight' });
    const second = screen.getByRole('tab', { name: '② 인용 출처 역산' });
    expect(second.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(second);
    expect(window.location.search).toContain('view=citations');

    fireEvent.keyDown(second, { key: 'End' });
    expect(screen.getByRole('tab', { name: '④ 주간 순위 변동' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' }); // 끝에서 처음으로 순환
    expect(screen.getByRole('tab', { name: '① AI별 추천 지형' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: '④ 주간 순위 변동' }).getAttribute('aria-selected')).toBe('true');
  });

  it('② 탭에 출처 우선순위·서비스별 출처 카드, 요약에 먼저 공략할 출처', async () => {
    render(<App />);
    expect(await screen.findByText(/먼저 공략할 출처: blog\.naver\.com/)).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: '② 인용 출처 역산' }));
    expect(await screen.findByText('그래서 어디부터 써야 할까? — 출처 우선순위')).toBeTruthy();
    expect(screen.getByText('AI 서비스별로 가장 많이 인용한 출처')).toBeTruthy();
    expect(screen.getByText(/GenRank\.com 데이터가 아닌 Cite-Map의 해석/)).toBeTruthy();
  });
});
