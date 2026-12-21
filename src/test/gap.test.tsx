import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../App';

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ok: true, hasKey: false })));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('격차 진단(예시 데이터)', () => {
  it('기본 1위 vs 2위, 바꾸면 주소에 me·vs가 남고, 출처를 실행 노트에 담고 뺄 수 있다', async () => {
    window.history.replaceState(null, '', '/c/services-restaurant-brands?view=gap&sample=1');
    render(<App />);
    const me = (await screen.findByLabelText('내 브랜드')) as HTMLSelectElement;
    const vs = screen.getByLabelText('경쟁 브랜드') as HTMLSelectElement;
    expect(me.selectedOptions[0].textContent).toMatch(/^1위/);
    expect(vs.selectedOptions[0].textContent).toMatch(/^2위/);
    expect(await screen.findByText('AI 서비스별 언급 비교')).toBeTruthy();
    expect(screen.getAllByText(/mentions ÷ trials/).length).toBeGreaterThan(0);

    const vsId = vs.value;
    fireEvent.click(screen.getByRole('button', { name: '서로 바꾸기' }));
    expect(window.location.search).toContain(`me=${vsId}`);
    expect(((await screen.findByLabelText('내 브랜드')) as HTMLSelectElement).selectedOptions[0].textContent).toMatch(/^2위/);

    const add = (await screen.findAllByRole('button', { name: '실행 노트에 담기' }))[0];
    const before = Number(/할 일 (\d+)개/.exec(screen.getAllByText(/이번 주 할 일 \d+개 중/)[0].textContent!)![1]);
    fireEvent.click(add);
    expect(screen.getAllByText(new RegExp(`이번 주 할 일 ${before + 1}개 중`)).length).toBeGreaterThan(0);
    const pressed = screen.getAllByRole('button', { name: '실행 노트에 있음 · 빼기' });
    expect(pressed.every((b) => b.getAttribute('aria-pressed') === 'true')).toBe(true);

    fireEvent.click(screen.getByRole('tab', { name: '이번 주 할 일' }));
    const list = await screen.findByRole('list', { name: '이번 주 할 일 목록' });
    expect(within(list).getAllByText('격차 분석에서 직접 담음').length).toBe(1);
    expect(window.location.search).toContain('me=');
  });

  it('사이트 정보가 없는 브랜드는 "저장된 웹사이트 정보 없음"을 보여 준다', async () => {
    // 예시 데이터에서 3위는 site가 null
    window.history.replaceState(null, '', '/c/services-restaurant-brands?view=gap&sample=1');
    render(<App />);
    const me = (await screen.findByLabelText('내 브랜드')) as HTMLSelectElement;
    const third = [...me.options].find((o) => /^3위/.test(o.textContent!))!;
    fireEvent.change(me, { target: { value: third.value } });
    expect((await screen.findAllByText(/웹사이트 정보가 저장돼 있지 않습니다/)).length).toBeGreaterThan(0);
  });

  it('질문을 눌러도 주소의 me·vs가 유지된다', async () => {
    window.history.replaceState(null, '', '/c/services-restaurant-brands?view=gap&sample=1');
    render(<App />);
    const me = (await screen.findByLabelText('내 브랜드')) as HTMLSelectElement;
    fireEvent.click(screen.getByRole('button', { name: '서로 바꾸기' }));
    const pair = new URLSearchParams(window.location.search);
    expect(pair.get('me')).toBeTruthy();
    expect(me).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: '질문' }));
    const links = await screen.findAllByRole('link', { name: /\?|요|은/ });
    const q = links.find((a) => a.getAttribute('href')?.includes('/q/'))!;
    expect(q.getAttribute('href')).toContain(`me=${pair.get('me')}`);
    fireEvent.click(q);
    expect(window.location.pathname).toMatch(/^\/c\/services-restaurant-brands\/q\//);
    expect(new URLSearchParams(window.location.search).get('me')).toBe(pair.get('me'));
    expect(new URLSearchParams(window.location.search).get('vs')).toBe(pair.get('vs'));
    // 질문 주소에서는 문서 제목·canonical이 그 질문 것으로 바뀐다(R4)
    await waitFor(() => expect(document.title).toMatch(/ — .+ AI 답변·추천 브랜드 · Cite-Map$/));
    expect(document.title.startsWith(q.textContent!.trim().slice(0, 5))).toBe(true);
    expect(document.querySelector('link[rel="canonical"]')!.getAttribute('href')).toContain('/c/services-restaurant-brands/q/');
  });
});
