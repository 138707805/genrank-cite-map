// GET /api/health → { ok: true, hasKey } — 키의 존재 여부만 알려 주고 값은 절대 노출하지 않는다.
import type { Env } from './genrank/[[path]]';

export function handleHealth(env: Env): Response {
  const hasKey = Boolean(env.GENRANK_API_KEY && env.GENRANK_API_KEY.trim());
  return new Response(JSON.stringify({ ok: true, hasKey }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export const onRequestGet = (ctx: { env: Env }): Response => handleHealth(ctx.env ?? {});
