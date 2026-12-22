import { useEffect, useRef, useState } from 'react';
import type { MatrixResponse } from '../lib/types';
import { evidenceText, exportCsvRows, notesMarkdown, toCsv, type ExportContext } from '../lib/notes';
import { RULE } from '../lib/diagnosis';
import { typeMeta } from '../lib/palette';
import type { Route } from '../lib/route';
import { weekLabel } from '../lib/week';
import { shortUrl } from './CitationMap';
import { AppLink } from './Links';
import { Card, Empty, Loading } from './States';

interface Props {
  ctx: ExportContext;
  matrix?: MatrixResponse;
  sourcesLoading: boolean;
  /** 두 브랜드 overview 중 하나라도 실패: 격차 출처 없이 카테고리 우선순위만으로 만든 목록 */
  gapUnavailable?: boolean;
  /** 지난 방문 이후 새 측정 주가 들어왔을 때 이전 주 */
  newWeekFrom: string | null;
  gapRoute: Route;
  onToggleDone: (domain: string) => void;
  onRemove: (domain: string) => void;
  onResetRemoved: () => void;
  removedCount: number;
}

/** 이번 주 실행 노트: 제안된 할 일 체크리스트 + 진행률 + 내보내기(Markdown·CSV) */
export function ActionNotes({ ctx, matrix, sourcesLoading, gapUnavailable, newWeekFrom, gapRoute, onToggleDone, onRemove, onResetRemoved, removedCount }: Props) {
  const done = new Set(ctx.done);
  const doneCount = ctx.items.filter((i) => done.has(i.domain)).length;
  const [msg, setMsg] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const say = (m: string) => {
    setMsg(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(''), 4000);
  };

  const copyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(notesMarkdown(ctx));
      say('Markdown을 복사했습니다. 메모·메신저에 붙여 넣으세요.');
    } catch {
      say('복사하지 못했습니다. 브라우저의 클립보드 권한을 확인해 주세요.');
    }
  };
  const downloadCsv = () => {
    const blob = new Blob([toCsv(exportCsvRows(ctx, matrix ?? null))], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `cite-map-${ctx.categoryKey}-${ctx.week}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    say('CSV 파일을 내려받았습니다.');
  };

  return (
    <div className="space-y-6">
      {newWeekFrom && (
        <p role="status" className="border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950">
          새 측정 주가 반영됐습니다: {weekLabel(newWeekFrom)} → <strong>{weekLabel(ctx.week)}</strong>. 실행 노트를 새 주 데이터로 다시 만들었습니다(지난 주 체크 기록은 그 주에 남아 있습니다).
        </p>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-ink-900 pb-3">
        <div className="min-w-0">
          <p className="font-serif text-3xl font-bold tabular-nums leading-none">
            {doneCount}
            <span className="text-ink-500">/{ctx.items.length}</span>
          </p>
          <p className="mt-1 text-sm text-ink-700">
            이번 주 할 일 {ctx.items.length}개 중 {doneCount}개 완료 · {weekLabel(ctx.week)} 기준
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void copyMarkdown()} disabled={!ctx.items.length} className="min-h-11 border border-ink-900 px-3 text-sm font-semibold hover:bg-ink-900 hover:text-paper-light disabled:opacity-50">
            Markdown 복사
          </button>
          <button type="button" onClick={downloadCsv} className="min-h-11 border border-ink-900 px-3 text-sm font-semibold hover:bg-ink-900 hover:text-paper-light">
            CSV 다운로드
          </button>
        </div>
      </div>
      <div className="h-1.5 w-full bg-ink-200" role="progressbar" aria-label="실행 노트 진행률" aria-valuemin={0} aria-valuemax={ctx.items.length} aria-valuenow={doneCount}>
        <div className="h-1.5 bg-accent-700" style={{ width: `${ctx.items.length ? (doneCount / ctx.items.length) * 100 : 0}%` }} />
      </div>
      <p role="status" aria-live="polite" className="min-h-5 text-sm text-ink-700">
        {msg}
      </p>

      <p className="text-sm text-ink-700">
        {ctx.meName && ctx.vsName ? (
          <>
            비교 기준: 내 브랜드 <strong>{ctx.meName}</strong> vs 경쟁 <strong>{ctx.vsName}</strong> ·{' '}
          </>
        ) : null}
        <AppLink to={gapRoute}>브랜드 바꾸기·출처 격차 자세히 보기</AppLink>
      </p>

      {sourcesLoading && <Loading label="브랜드 출처 불러오는 중" />}
      {gapUnavailable && !sourcesLoading && (
        <p role="note" className="border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950">
          브랜드별 출처(GenRank.com overview)를 불러오지 못해 경쟁 브랜드만 인용된 출처는 빠져 있습니다. 아래 목록은 카테고리 인용 출처만으로 만들었습니다. 격차 진단 화면에서 다시 시도할 수 있습니다.
        </p>
      )}

      {ctx.items.length === 0 && !sourcesLoading ? (
        <Empty>이번 주 이 카테고리에서 제안할 출처가 없습니다. 인용 출처 데이터가 비어 있거나 두 브랜드의 출처가 같습니다.</Empty>
      ) : (
        <ol aria-label="이번 주 할 일 목록" className="divide-y divide-ink-300 border-y border-ink-300">
          {ctx.items.map((it, i) => {
            const checked = done.has(it.domain);
            const id = `note-${i}`;
            return (
              <li key={it.domain} className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-2 py-4">
                <div className="flex min-h-11 items-start justify-center pt-1">
                  <input id={id} type="checkbox" checked={checked} onChange={() => onToggleDone(it.domain)} className="h-6 w-6 accent-accent-700" />
                </div>
                <div className="min-w-0">
                  <label htmlFor={id} className={`flex min-h-11 flex-wrap items-baseline gap-x-2 ${checked ? 'text-ink-500 line-through' : ''}`}>
                    <span className="break-all text-base font-bold">{it.domain}</span>
                    <span className="text-xs text-ink-600 no-underline">{typeMeta(it.type).label}</span>
                  </label>
                  <ul className="mt-1 space-y-0.5 text-sm text-ink-800">
                    {it.reasons.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                  {evidenceText(it, ctx.meName, ctx.vsName) && <p className="mt-1 text-xs tabular-nums text-ink-600">근거: {evidenceText(it, ctx.meName, ctx.vsName)}</p>}
                  <p className="mt-2 text-sm">
                    <span className="font-semibold">할 일</span> <span className="text-xs text-ink-600">(Cite-Map 해석)</span> {it.action}
                  </p>
                  {it.urls.length > 0 && (
                    <ul className="mt-1 space-y-0.5 text-xs">
                      {it.urls.map((u) => (
                        <li key={u.url}>
                          대표 페이지:{' '}
                          <a href={u.url} target="_blank" rel="noopener noreferrer" className="break-all underline decoration-ink-300 hover:text-accent-800">
                            {u.title || shortUrl(u.url)}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                  <button type="button" onClick={() => onRemove(it.domain)} className="mt-2 min-h-11 text-xs text-ink-600 underline decoration-ink-300 hover:text-accent-800">
                    이 할 일 빼기<span className="sr-only">: {it.domain}</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {removedCount > 0 && (
        <button type="button" onClick={onResetRemoved} className="min-h-11 text-sm underline decoration-ink-300">
          뺀 할 일 {removedCount}개 되살리기
        </button>
      )}

      <Card title="이 목록은 어떻게 만들었나">
        <ul className="list-disc space-y-1 pl-5 text-sm text-ink-800">
          <li>경쟁 브랜드 답변에서만 인용된 출처(브랜드 기준 최근 4주, GenRank.com overview.sources) 상위 5곳. 순서는 격차 진단의 우선 공략 3곳과 같은 규칙입니다. {RULE} 경쟁 브랜드의 자체 사이트(웹사이트 주소나 영문 이름이 도메인에 들어간 곳)와 genrank.com은 뺍니다.</li>
          <li>카테고리 1~3위와 연결되고 이번 주 많이 인용된 출처(graph·citations, 새 점수 없이 응답 숫자로만 정렬) 상위 5곳</li>
          <li>격차 화면에서 직접 담은 출처. 체크 표시는 이 브라우저에만 저장되며, 다음 주 새 측정이 들어오면 새 목록이 만들어집니다.</li>
          <li>“할 일” 문장은 출처 유형별 일반 가이드로, GenRank.com 데이터가 아닌 Cite-Map의 해석입니다. 실행해도 순위가 오른다는 보장은 아닙니다.</li>
        </ul>
      </Card>
    </div>
  );
}
