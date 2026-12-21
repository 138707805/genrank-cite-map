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
