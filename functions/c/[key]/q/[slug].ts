// GET /c/{key}/q/{질문 slug}: 첫 HTML에 그 질문의 제목·설명·자기 주소 canonical·og와 요약을 넣는다.
// 질문 목록은 업종 화면이 부르는 것과 같은 API 경로(categories/{key}/questions?language=ko)라 에지 캐시를 같이 쓴다.
import { applyPage, categoryPage, notFoundPage, questionPage } from '../../../../src/lib/seo';
import { apiGet, findCategory, htmlResponse, SNAPSHOT, type ServerCtx } from '../../../../src/server/genrank';
import type { QuestionsResponse } from '../../../../src/lib/types';

const decode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

export async function renderQuestion(ctx: ServerCtx, key: string, rawSlug: string): Promise<Response> {
  const slug = decode(rawSlug);
  const cat = await findCategory(ctx, key);
  const unavailable = () => {
    // 일시 장애: 404로 단정하지 않는다. 업종을 알면 업종 메타를 넣은 앱 화면을 503으로.
    const snap = SNAPSHOT.categories.find((c) => c.key === key);
    return htmlResponse(ctx, 503, (t) => (snap ? applyPage(t, categoryPage(snap, SNAPSHOT)) : t), { 'Retry-After': '120' });
  };
  if (cat === 'unavailable') return unavailable();
  if (!cat) return htmlResponse(ctx, 404, (t) => applyPage(t, notFoundPage(`업종 “${key}”`)));

  const qs = await apiGet<QuestionsResponse>(ctx, `categories/${key}/questions`, { language: 'ko' });
  if (!qs.ok) return qs.status === 404 ? htmlResponse(ctx, 404, (t) => applyPage(t, notFoundPage('이 업종의 질문 목록'))) : unavailable();
  const q = qs.data.questions.find((x) => x.slug === slug);
  if (!q) return htmlResponse(ctx, 404, (t) => applyPage(t, notFoundPage(`질문 “${slug}”`)));
  return htmlResponse(ctx, 200, (t) => applyPage(t, questionPage(cat, q, qs.data.questions, qs.data.meta.week_start ?? null)));
}

export const onRequestGet = (ctx: ServerCtx & { params: { key: string; slug: string | string[] } }) =>
  renderQuestion(ctx, String(ctx.params.key), String(Array.isArray(ctx.params.slug) ? ctx.params.slug[0] : ctx.params.slug));
