import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ApiError, ApiResult, Client } from './api';

export const DataContext = createContext<Client | null>(null);

export function useClient(): Client {
  const c = useContext(DataContext);
  if (!c) throw new Error('DataContext missing');
  return c;
}

export interface AsyncState<T> {
  status: 'idle' | 'loading' | 'success' | 'error';
  data?: T;
  error?: unknown;
  staleBecause?: ApiError;
  reload: () => void;
}

/** fn이 null이면 idle. deps가 바뀌면 이전 요청을 AbortController로 취소하고 다시 부른다. */
export function useAsync<T>(fn: ((signal: AbortSignal) => Promise<ApiResult<T>>) | null, deps: unknown[]): AsyncState<T> {
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<Omit<AsyncState<T>, 'reload'>>({ status: fn ? 'loading' : 'idle' });
  const reload = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    if (!fn) {
      setState({ status: 'idle' });
      return;
    }
    const ctrl = new AbortController();
    setState({ status: 'loading' });
    fn(ctrl.signal).then(
      (r) => !ctrl.signal.aborted && setState({ status: 'success', data: r.data, staleBecause: r.staleBecause }),
      (error) => !ctrl.signal.aborted && setState({ status: 'error', error }),
    );
    return () => ctrl.abort();
  }, [...deps, nonce]);

  return { ...state, reload };
}

export type View = 'ai' | 'citations' | 'compare' | 'trend';
const VIEWS: View[] = ['ai', 'citations', 'compare', 'trend'];

function readUrl(): { cat: string | null; view: View } {
  const p = new URLSearchParams(window.location.search);
  const cat = p.get('cat');
  const view = p.get('view') as View;
  return { cat: cat && /^[a-z0-9-]{1,80}$/.test(cat) ? cat : null, view: VIEWS.includes(view) ? view : 'ai' };
}

/** ?cat=&view= 를 URL과 동기화. 카테고리 변경은 pushState(뒤로가기 가능), 섹션 변경은 replaceState. */
export function useUrlState() {
  const [state, setState] = useState(readUrl);
  useEffect(() => {
    const onPop = () => setState(readUrl());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const update = useCallback((next: { cat?: string | null; view?: View }, push: boolean) => {
    const prev = readUrl(); // URL이 기준 상태
    const s = { cat: next.cat !== undefined ? next.cat : prev.cat, view: next.view ?? prev.view };
    const p = new URLSearchParams(window.location.search);
    p.delete('cat');
    p.delete('view');
    if (s.cat) {
      p.set('cat', s.cat);
      p.set('view', s.view);
    }
    const url = `${window.location.pathname}${p.toString() ? `?${p}` : ''}`;
    if (push) window.history.pushState(null, '', url);
    else window.history.replaceState(null, '', url);
    setState(s);
  }, []);
  return {
    ...state,
    selectCategory: (cat: string | null) => update({ cat, view: 'ai' }, true),
    selectView: (view: View) => update({ view }, false),
  };
}
