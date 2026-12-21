// Pages Function(서버)에서 GenRank.com API를 부를 때: 프록시 처리기를 그대로 거쳐 같은 에지 캐시·STALE 대체·검증을 쓴다.
// 브라우저 번들에서 import하지 않는다(키는 env에만 있다).
import { handleProxy, type EdgeCache, type Env } from '../../functions/api/genrank/[[path]]';

export type Got<T> = { ok: true; data: T; stale: boolean } | { ok: false; status: number };

export interface ServerCtx {
  request: Request;
  env: Env & { ASSETS: { fetch: (input: Request | string | URL) => Promise<Response> } };
  waitUntil?: (p: Promise<unknown>) => void;
  /** 테스트용 */
  fetch?: typeof fetch;
  cache?: EdgeCache;
}

export async function apiGet<T>(ctx: ServerCtx, path: string, params: Record<string, string | number>): Promise<Got<T>> {
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
  const req = new Request(`${new URL(ctx.request.url).origin}/api/genrank/${path}?${qs}`);
  try {
    const res = await handleProxy(req, ctx.env, { waitUntil: ctx.waitUntil, fetch: ctx.fetch, cache: ctx.cache });
    if (!res.ok) return { ok: false, status: res.status };
    return { ok: true, data: (await res.json()) as T, stale: res.headers.get('X-CiteMap-Stale') === '1' };
  } catch {
    return { ok: false, status: 503 };
  }
}

export async function appShell(ctx: ServerCtx): Promise<Response> {
  return ctx.env.ASSETS.fetch(new URL('/', ctx.request.url));
}

/** 앱 HTML에 페이지 내용을 넣어 status로 돌려준다 */
export async function htmlResponse(ctx: ServerCtx, status: number, render: (template: string) => string, extra: Record<string, string> = {}): Promise<Response> {
  const app = await appShell(ctx);
  if (!app.ok) return app;
  const headers = new Headers(app.headers);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Cache-Control', status === 200 ? 'public, max-age=600' : status === 404 ? 'public, max-age=300' : 'no-store');
  for (const [k, v] of Object.entries(extra)) headers.set(k, v);
  return new Response(render(await app.text()), { status, headers });
}

import snapshot from '../../data/categories-snapshot.json';
import type { Snapshot } from '../lib/seo';
import type { CategoriesResponse } from '../lib/types';

export const SNAPSHOT = snapshot as Snapshot;

/** 업종 확인: 커밋한 스냅샷 → 없으면 업종 목록 API(에지 24h 캐시, 키 하나라 호출 1회로 모든 업종을 확인) */
export async function findCategory(ctx: ServerCtx, key: string): Promise<{ key: string; name_ko: string } | null | 'unavailable'> {
  const snap = SNAPSHOT.categories.find((c) => c.key === key);
  if (snap) return snap;
  if (!/^[a-z0-9-]{1,80}$/.test(key)) return null;
  const list = await apiGet<CategoriesResponse>(ctx, 'categories', { language: 'ko' });
  if (!list.ok) return 'unavailable';
  return list.data.categories.find((c) => c.key === key) ?? null;
}
