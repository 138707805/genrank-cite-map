// GET /e/{브랜드 slug}: 앱 HTML에 그 브랜드의 title·description·og와 정적 요약을 넣어 돌려준다(검색·공유용).
// 데이터는 저장소에 커밋한 카테고리 스냅샷(GenRank.com API 응답)만 쓰고, 여기서 API를 부르지 않는다.
import snapshot from '../../data/categories-snapshot.json';
import { applyPage, entityPage, type Snapshot } from '../../src/lib/seo';

interface Env {
  ASSETS: { fetch: (input: Request | string | URL) => Promise<Response> };
}

const decode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

export async function renderEntity(request: Request, env: Env, rawSlug: string): Promise<Response> {
  const app = await env.ASSETS.fetch(new URL('/', request.url));
  const page = entityPage(decode(rawSlug), snapshot as Snapshot);
  // 스냅샷에 없는 브랜드: 앱이 화면에서 찾아 보여 준다(기본 메타 유지)
  if (!page || !app.ok) return app;
  const headers = new Headers(app.headers);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Cache-Control', 'public, max-age=600');
  return new Response(applyPage(await app.text(), page), { status: 200, headers });
}

export const onRequestGet = (ctx: { request: Request; env: Env; params: { slug: string | string[] } }) =>
  renderEntity(ctx.request, ctx.env, String(Array.isArray(ctx.params.slug) ? ctx.params.slug[0] : ctx.params.slug));
