import { useEffect } from 'react';
import type { CategoryQuestion, MatrixResponse, OverviewQuestion, OverviewResponse, QuestionsResponse } from '../lib/types';
import type { AsyncState } from '../lib/hooks';
import { grQuestionUrl } from '../lib/genrank';
import { pct, serviceInfo } from '../lib/palette';
import { categoryRoute } from '../lib/route';
import { useClient } from '../lib/hooks';
import { AppLink, GrLink } from './Links';
import { Card, Empty, ErrorView, Loading, StaleNotice } from './States';

interface Props {
  cat: string;
  selected: string | null;
  /** 질문을 눌러도 비교 브랜드 선택(me·vs)을 주소에 유지 */
  pair?: { me: string | null; vs: string | null };
  state: AsyncState<QuestionsResponse>;
  me?: OverviewResponse;
  vs?: OverviewResponse;
  matrix?: MatrixResponse;
}

const rate = (q?: OverviewQuestion) => (q?.inclusion_rate_4w == null ? null : Math.round(q.inclusion_rate_4w * 1000) / 10);

/** AI가 이 업종에 묻는 질문. 질문마다 GenRank.com 질문 페이지와 이 앱의 질문 주소를 준다. */
export function Questions({ cat, selected, pair, state, me, vs, matrix }: Props) {
  const { mode } = useClient();
  // 질문 목록 API가 없거나 실패하면 두 브랜드 overview의 질문(상위 10)으로 대신한다
  const fallback: CategoryQuestion[] = [...new Map([...(me?.questions ?? []), ...(vs?.questions ?? [])].map((q) => [q.slug, { slug: q.slug, text: q.text }])).values()];
  const list: CategoryQuestion[] | null = state.status === 'success' ? state.data!.questions : state.status === 'error' && fallback.length ? fallback : null;

  useEffect(() => {
    if (selected) document.getElementById(`q-${selected}`)?.scrollIntoView?.({ block: 'center' });
  }, [selected, list?.length]);

  if (state.status === 'loading' || state.status === 'idle') return <Loading />;
  if (!list) return state.status === 'error' ? <ErrorView error={state.error} onRetry={state.reload} /> : null;
  if (!list.length) return <Empty>이 카테고리에 등록된 질문이 없습니다.</Empty>;

  return (
    <div className="space-y-4">
      <StaleNotice error={state.staleBecause} />
      {state.status === 'error' && <p className="text-sm text-amber-900">질문 목록을 불러오지 못해, 두 브랜드가 언급된 질문(브랜드별 상위 10개)만 보여 줍니다.</p>}
      <p className="text-sm text-ink-700">
        GenRank.com은 이 질문들을 AI 서비스에 반복해 묻고 답변에 나온 브랜드와 출처를 셉니다. 질문을 누르면 {me && vs ? `${me.entity.name}·${vs.entity.name}의 최근 4주 결과` : '세부 결과'}를 볼 수 있습니다.
      </p>
      <ol className="divide-y divide-ink-300 border-y border-ink-300">
        {list.map((q, i) => {
          const on = q.slug === selected;
          const mq = me?.questions.find((x) => x.slug === q.slug);
          const vq = vs?.questions.find((x) => x.slug === q.slug);
          return (
            <li key={q.slug} id={`q-${q.slug}`} className={`py-3 ${on ? 'bg-paper-dark px-3' : ''}`}>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-serif text-sm font-bold text-ink-500">{i + 1}</span>
                <AppLink to={categoryRoute(cat, { view: 'questions', q: q.slug, me: pair?.me, vs: pair?.vs })} className={`min-w-0 flex-1 text-base font-semibold underline decoration-ink-300 hover:text-accent-800 ${on ? 'text-accent-800' : ''}`}>
                  {q.text}
                </AppLink>
                {mode === 'live' && (
                  <GrLink href={grQuestionUrl(q.slug)} className="text-xs">
                    GenRank.com 질문 페이지
                  </GrLink>
                )}
              </div>
              {q.intent && <p className="mt-0.5 pl-6 text-xs text-ink-600">의도: {q.intent}</p>}
              {on && (
                <div className="mt-3 space-y-3 pl-6">
                  {[me && { name: me.entity.name, q: mq }, vs && { name: vs.entity.name, q: vq }].map(
                    (b) =>
                      b && (
                        <div key={b.name} className="text-sm">
                          <p className="font-semibold">
                            {b.name}:{' '}
                            {b.q ? (
                              <span className="font-normal">
                                최근 4주 포함률 {pct(rate(b.q))}
                                {b.q.mean_rank !== null && ` · 평균 순위 ${b.q.mean_rank}위`}
                              </span>
                            ) : (
                              <span className="font-normal text-ink-600">이 질문의 브랜드 상위 질문 목록에 없음</span>
                            )}
                          </p>
                          {b.q && (
                            <ul className="mt-1 grid grid-cols-1 gap-x-4 text-xs sm:grid-cols-2">
                              {b.q.models.map((m, j) => {
                                const sf = matrix?.surfaces.find((s) => s.model_id === m.model_id);
                                return (
                                  <li key={m.model_id} className="flex justify-between gap-2 border-b border-ink-200 py-0.5">
                                    <span>{serviceInfo(sf ?? { model_id: m.model_id }, j).label}</span>
                                    <span className="tabular-nums">
                                      언급 {m.mentions}/{m.trials}
                                      {m.mean_rank !== null && ` · 평균 ${m.mean_rank}위`}
                                    </span>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>
                      ),
                  )}
                  {!me && !vs && <p className="text-sm text-ink-600">브랜드별 결과를 불러오는 중이거나 비교 브랜드가 없습니다.</p>}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <Card title="숫자 읽는 법">
        <p className="text-sm text-ink-800">포함률 = 최근 4주 그 질문의 답변 중 브랜드가 언급된 비율(overview.questions[].inclusion_rate_4w × 100). 언급 = 서비스별 mentions/trials. 브랜드마다 상위 10개 질문만 제공됩니다.</p>
      </Card>
    </div>
  );
}
