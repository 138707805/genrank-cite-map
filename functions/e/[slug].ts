// GET /e/{브랜드 slug}: 앱 HTML에 그 브랜드의 title·description·canonical·og와 정적 요약을 넣어 돌려준다(검색·공유용).
// 1) 커밋한 스냅샷(업종별 상위 3)에 있으면 API를 부르지 않는다.
// 2) 없으면 /entities/search(+overview)로 서버에서 찾는다 — 프록시와 같은 에지 캐시(6h)·STALE 대체를 거친다.
// 3) 검색이 성공했는데 없으면 404, 한도·장애로 확인을 못 하면 404로 단정하지 않고 503 + 앱 화면.
import { applyPage, entityLivePage, entityPage, notFoundPage } from '../../src/lib/seo';
import { exactEntity, SEARCH_LIMIT, slugQuery, type EntitySearchResponse } from '../../src/lib/entitySearch';
import { apiGet, htmlResponse, SNAPSHOT, type ServerCtx } from '../../src/server/genrank';
import type { OverviewResponse } from '../../src/lib/types';

const decode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

export async function renderEntity(ctx: ServerCtx, rawSlug: string): Promise<Response> {
  const slug = decode(rawSlug);
  const snap = entityPage(slug, SNAPSHOT);
  if (snap) return htmlResponse(ctx, 200, (t) => applyPage(t, snap));

  const q = slugQuery(slug);
  const found = q ? await apiGet<EntitySearchResponse>(ctx, 'entities/search', { language: 'ko', q, limit: SEARCH_LIMIT }) : null;
  if (found && !found.ok) return htmlResponse(ctx, found.status === 400 ? 404 : 503, (t) => t, found.status === 400 ? {} : { 'Retry-After': '120' });
  const e = found?.ok ? exactEntity(found.data.entities, slug) : null;
  if (!e) return htmlResponse(ctx, 404, (t) => applyPage(t, notFoundPage(`브랜드 “${slug}”`)));

  const ov = await apiGet<OverviewResponse>(ctx, `entities/${e.id}/overview`, { language: 'ko' });
  const page = ov.ok
    ? entityLivePage({ slug: e.slug, name: ov.data.entity.name, description: ov.data.entity.description }, ov.data.categories, ov.data.meta.week_start)
    : entityLivePage({ slug: e.slug, name: e.name }, e.categories, null);
  return htmlResponse(ctx, 200, (t) => applyPage(t, page));
}

export const onRequestGet = (ctx: ServerCtx & { params: { slug: string | string[] } }) =>
  renderEntity(ctx, String(Array.isArray(ctx.params.slug) ? ctx.params.slug[0] : ctx.params.slug));
