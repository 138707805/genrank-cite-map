import { useEffect } from 'react';
import type { CategoriesResponse, OverviewResponse } from '../lib/types';
import { ApiError } from '../lib/api';
import { exactEntity, SEARCH_LIMIT, slugQuery, type EntitySearchResponse } from '../lib/entitySearch';
import { useAsync, useClient, type AsyncState } from '../lib/hooks';
import { grCategoryUrl } from '../lib/genrank';
import { siteReadiness } from '../lib/gap';
import { useDocumentMeta } from '../lib/meta';
import { fmt, typeMeta } from '../lib/palette';
import { categoryRoute, routeHref } from '../lib/route';
import { weekLabel } from '../lib/week';
import { SiteReadinessView } from './BrandGap';
import { AppLink, BrandName, GrLink } from './Links';
import { Card, Empty, ErrorView, Loading, StaleNotice } from './States';

/** /e/{slug}: 브랜드 주소. 카테고리 목록의 상위 3개(leaders)에서 먼저 찾고, 없으면 /entities/search(같은 slug 우선)로 찾아 overview를 부른다. */
export function EntityPage({ slug, categories, onFooter }: { slug: string; categories: AsyncState<CategoriesResponse>; onFooter?: (f: { week?: string; methodology?: string }) => void }) {
  const client = useClient();
  const leader = categories.data?.categories.flatMap((c) => c.leaders ?? []).find((l) => l.slug === slug);
  const listDone = categories.status === 'success' || categories.status === 'error';
  // /e Pages Function과 같은 질의(slugQuery·SEARCH_LIMIT)라 에지 캐시를 같이 쓴다
  const search = useAsync<EntitySearchResponse>(
    listDone && !leader ? (signal) => client.get('entities/search', { language: 'ko', q: slugQuery(slug), limit: SEARCH_LIMIT }, { signal }) : null,
    [client, slug, listDone, Boolean(leader)],
  );
  const hit = leader ?? (search.data ? exactEntity(search.data.entities, slug) : null);
  const ov = useAsync<OverviewResponse>(hit ? (signal) => client.get(`entities/${hit.id}/overview`, { language: 'ko' }, { signal }) : null, [client, hit?.id]);
  const name = ov.data?.entity.name ?? hit?.name ?? slug;
  const wk = ov.data?.meta.week_start;
  const mv = ov.data?.meta.methodology_version ?? undefined;
  useEffect(() => onFooter?.({ week: wk ? weekLabel(wk) : undefined, methodology: mv }), [wk, mv, onFooter]);
  useDocumentMeta(
    `${name} AI 추천 순위·인용 출처 — Cite-Map`,
    `${name}이(가) AI 추천에 오르는 카테고리와 순위, AI가 인용한 출처, 사이트의 AI 크롤러 접근 상태를 GenRank.com 데이터로 정리하고 카테고리별 격차 분석으로 이어집니다.`,
    routeHref({ page: 'entity', slug }),
  );

  if (!listDone || (!leader && (search.status === 'loading' || search.status === 'idle'))) return <Loading />;
  if (!hit && search.status === 'error' && !(search.error instanceof ApiError && search.error.status === 404))
    return <ErrorView error={search.error} onRetry={search.reload} />;
  if (!hit)
    return (
      <Empty>
        “{slug}”을(를) GenRank.com 브랜드 검색에서 찾지 못했습니다. 처음 화면의 “내 브랜드 이름 입력”에서 다른 표기(한글·영문)로 찾아보세요. <AppLink to={{ page: 'home' }}>처음으로</AppLink>
      </Empty>
    );

  const o = ov.data;
  return (
    <article className="space-y-8">
      <header className="border-b-2 border-ink-900 pb-3">
        <p className="text-sm text-ink-600">브랜드</p>
        <h2 className="font-serif text-3xl font-bold">{name}</h2>
        <p className="mt-1 text-sm">
          <BrandName name="GenRank.com 브랜드 페이지" slug={slug} />
          {o?.meta.week_start && <span className="text-ink-600"> · 측정 주 {weekLabel(o.meta.week_start)}</span>}
        </p>
        {o?.entity.description && <p className="mt-2 text-ink-800">{o.entity.description}</p>}
      </header>
      {ov.status === 'loading' && <Loading />}
      {ov.status === 'error' && <ErrorView error={ov.error} onRetry={ov.reload} />}
      <StaleNotice error={ov.staleBecause} />
      {o && (
        <>
          <Card title="순위에 오른 카테고리 — 격차 분석으로 이어서 보기">
            {o.categories.length === 0 ? (
              <Empty>순위에 오른 카테고리가 없습니다.</Empty>
            ) : (
              <ul className="divide-y divide-ink-200">
                {[...o.categories]
                  .sort((a, b) => a.rank / a.total - b.rank / b.total)
                  .slice(0, 12)
                  .map((c) => (
                    <li key={c.key} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2 text-sm">
                      <AppLink to={categoryRoute(c.key, { view: 'gap', me: o.entity.id })} className="min-w-0 flex-1 font-semibold underline decoration-ink-300 hover:text-accent-800">
                        {c.name_ko}
                      </AppLink>
                      <span className="tabular-nums">
                        {c.rank}위 / {fmt(c.total)}
                      </span>
                      <GrLink href={grCategoryUrl(c.key)} className="text-xs">
                        GenRank.com
                      </GrLink>
                    </li>
                  ))}
              </ul>
            )}
          </Card>
          <Card title="이 브랜드를 언급한 AI 답변이 인용한 출처 (최근 4주)">
            {o.sources.length === 0 ? (
              <Empty>저장된 출처가 없습니다.</Empty>
            ) : (
              <ol className="divide-y divide-ink-200 text-sm">
                {o.sources.map((s) => (
                  <li key={s.domain} className="flex flex-wrap justify-between gap-2 py-1.5">
                    <span className="break-all font-medium">
                      {s.domain} <span className="text-xs font-normal text-ink-600">{typeMeta(s.type).label}</span>
                    </span>
                    <span className="tabular-nums text-ink-700">
                      답변 {fmt(s.answers)}건 · 질문 {s.questions}개 · AI {s.surfaces}곳
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
          <Card title="사이트, AI가 읽을 수 있나">
            <SiteReadinessView r={siteReadiness(o.entity.site)} />
          </Card>
        </>
      )}
    </article>
  );
}
