// GET /c/{key}: 사전 렌더한 업종(dist/c/{key}.html)은 그대로 정적 파일로 넘기고,
// 없는 업종은 홈 HTML(200)이 아니라 실제 404를 돌려준다. 일시 장애로 확인이 안 되면 404로 단정하지 않고 503 + 앱 화면.
import { applyPage, notFoundPage } from '../../src/lib/seo';
import { appShell, findCategory, htmlResponse, SNAPSHOT, type ServerCtx } from '../../src/server/genrank';

export async function renderCategory(ctx: ServerCtx & { next: () => Promise<Response> }, key: string): Promise<Response> {
  if (key.endsWith('.html') || SNAPSHOT.categories.some((c) => c.key === key)) return ctx.next();
  const found = await findCategory(ctx, key);
  if (found === 'unavailable') return htmlResponse(ctx, 503, (t) => t, { 'Retry-After': '120' });
  if (!found) return htmlResponse(ctx, 404, (t) => applyPage(t, notFoundPage(`업종 “${key}”`)));
  return appShell(ctx); // 스냅샷 이후 새로 생긴 업종: 앱이 화면에서 그린다
}

export const onRequestGet = (ctx: ServerCtx & { next: () => Promise<Response>; params: { key: string } }) => renderCategory(ctx, String(ctx.params.key));
