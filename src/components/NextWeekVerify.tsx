import { useEffect, useState } from 'react';
import type { CitationsResponse, OverviewResponse } from '../lib/types';
import { weekLabel } from '../lib/week';
import { checkWatch, downloadIcs, loadWatch, removeWatch, saveWatch, verifySummary, watchId, type WatchEntry } from '../lib/verify';

interface Props {
  cat: string;
  catName: string;
  me: { id: string; name: string };
  vs: { id: string; name: string };
  weekStart: string | null;
  /** 이번 주 우선 공략 3곳 (저장할 도메인) */
  picks: string[];
  meOv?: OverviewResponse;
  vsOv?: OverviewResponse;
  citations?: CitationsResponse;
}

/** 이번 주 공략 출처를 저장하고, 다음 측정 주에 실제 API 응답으로 반영 여부를 대조하는 카드 */
export function NextWeekVerify({ cat, catName, me, vs, weekStart, picks, meOv, vsOv, citations }: Props) {
  const id = watchId(cat, me.id, vs.id);
  const [watch, setWatch] = useState<WatchEntry | null>(() => loadWatch(id));
  const [msg, setMsg] = useState('');
  // 비교 브랜드가 바뀌면 그 쌍의 저장을 다시 읽는다
  useEffect(() => {
    setWatch(loadWatch(id));
    setMsg('');
  }, [id]);
  if (!weekStart) return <p className="text-sm text-ink-700">측정 주를 확인한 뒤 저장할 수 있습니다.</p>;

  const isCurrentSaved = watch?.savedWeek === weekStart;
  const advanced = !!watch && watch.savedWeek < weekStart;
  const rows = watch ? checkWatch(watch, weekStart, meOv ?? null, vsOv ?? null, citations ?? null) : [];

  const save = () => {
    const entry: WatchEntry = {
      id,
      cat,
      catName,
      meId: me.id,
      meName: me.name,
      vsId: vs.id,
      vsName: vs.name,
      savedWeek: weekStart,
      domains: picks,
      createdAt: new Date().toISOString(),
    };
    saveWatch(entry);
    setWatch(entry);
    setMsg(`공략 출처 ${picks.length}곳을 ${weekLabel(weekStart)} 측정 주와 함께 이 브라우저에 저장했습니다. 다음 측정 주가 들어오면 이 화면에서 반영 여부를 자동으로 대조합니다.`);
  };
  const drop = () => {
    removeWatch(id);
    setWatch(null);
    setMsg('저장한 대조를 지웠습니다.');
  };

  return (
    <div className="space-y-3 text-sm">
      <p className="text-ink-800">
        <strong>지금 실행한 공략 출처를 측정 주와 함께 저장해 두면, 다음 주 GenRank.com 측정이 들어왔을 때 실제 API 응답으로 “내 브랜드 상위 출처에 들어왔는지”를 자동으로 판정합니다.</strong>{' '}
        매주 월요일 오전 9시 캘린더 알림(.ics)도 함께 받을 수 있습니다.
      </p>

      {!watch && (
        <>
          {picks.length ? (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={save} className="min-h-11 bg-ink-900 px-4 text-sm font-semibold text-paper-light hover:bg-accent-800">
                이번 주 공략 출처 {picks.length}곳 저장하고 다음 주에 자동 대조
              </button>
              <span className="text-xs text-ink-600">저장 대상: {picks.join(', ')}</span>
            </div>
          ) : (
            <p className="border border-dashed border-ink-300 p-3 text-ink-700">이번 주에 저장할 우선 공략 출처가 없습니다. 아래 출처 역산표에서 직접 담은 출처도 같은 방식으로 대조할 수 있습니다.</p>
          )}
        </>
      )}

      {watch && (
        <div className="space-y-2 border border-ink-300 p-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-semibold">
              저장한 대조 — {weekLabel(watch.savedWeek)} {isCurrentSaved ? '기준' : '→ 이번 주 ' + weekLabel(weekStart)}{' '}
              <span className="font-normal text-ink-700">({watch.domains.length}곳)</span>
            </p>
            <span className="text-xs text-ink-600">마지막 저장 {watch.createdAt.slice(0, 10)}</span>
          </div>
          {advanced && (
            <p role="status" className="border border-accent-300 bg-accent-50 p-2 font-semibold text-accent-900">
              다음 주 자동 대조 결과 — {verifySummary(rows)}
            </p>
          )}
          <ul className="divide-y divide-ink-200 border-y border-ink-200">
            {rows.map((r) => (
              <li key={r.domain} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2">
                <span className="break-all font-semibold">{r.domain}</span>
                <span className="text-xs tabular-nums text-ink-700">
                  {r.status === 'waiting' ? (
                    '다음 측정 주에 대조 대기'
                  ) : r.status === 'reflected' ? (
                    <strong className="text-ink-900">반영됨 — {me.name} 상위 출처에 답변 {r.meAnswers}건{r.vsAnswers !== null ? ` (경쟁 ${r.vsAnswers}건)` : ''}</strong>
                  ) : (
                    <>
                      아직 — {me.name} 상위 10곳에 없음{r.vsAnswers !== null ? ` · ${vs.name} ${r.vsAnswers}건` : ''}
                    </>
                  )}
                  {r.citationRank !== null && ` · 카테고리 인용 ${r.citationRank}위`}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => downloadIcs(watch, window.location.origin)} className="min-h-11 border border-ink-900 px-3 text-sm font-semibold hover:bg-ink-900 hover:text-paper-light">
              매주 월요일 오전 9시 캘린더 알림 (.ics)
            </button>
            {!isCurrentSaved && picks.length > 0 && (
              <button type="button" onClick={save} className="min-h-11 border border-ink-400 px-3 text-sm hover:border-ink-900">
                이번 주 공략 {picks.length}곳으로 다시 저장
              </button>
            )}
            <button type="button" onClick={drop} className="min-h-11 px-2 text-xs text-ink-600 underline decoration-ink-300 hover:text-accent-800">
              저장한 대조 지우기
            </button>
          </div>
          <p className="text-xs text-ink-600">
            .ics 파일을 열면 매주 월요일 오전 9시(한국 시간)에 8주간 반복되는 일정이 캘린더에 추가됩니다. 일정을 누르면 이 비교 화면이 열립니다. 판정은 GenRank.com overview.sources(브랜드 기준 최근 4주, 상위 10곳) 응답 그대로이며, “아직”은 인용 0건이 아니라 상위 10곳 목록 밖이라는 뜻입니다.
          </p>
        </div>
      )}
      {msg && (
        <p role="status" aria-live="polite" className="text-sm text-ink-800">
          {msg}
        </p>
      )}
    </div>
  );
}
