import { Fragment } from 'react';
import type { SourceGap, SourceRow } from '../lib/gap';
import { fmt, typeMeta } from '../lib/palette';
import type { OverviewSource } from '../lib/types';
import type { BrandOption } from './BrandGap';
import { shortUrl } from './CitationMap';
import { Domain } from './Links';

interface Props {
  sg: SourceGap;
  me: BrandOption;
  vs: BrandOption;
  /** 이번 주 카테고리 인용: 못 불러왔으면 null(목록 밖과 구분) */
  citedList: number | null;
  surfaceTotal: number;
  noteDomains: Set<string>;
  onToggleNote: (domain: string, include: boolean) => void;
}

/** 1:1 출처 역산표: 같은 출처를 한 줄에 놓고 두 브랜드(최근 4주)와 카테고리(이번 주)를 나란히 */
export function SourceLedger({ sg, me, vs, citedList, surfaceTotal, noteDomains, onToggleNote }: Props) {
  const all = [...sg.gap, ...sg.common, ...sg.strength];
  const max = Math.max(1, ...all.flatMap((r) => [r.me?.answers ?? 0, r.vs?.answers ?? 0]));
  const groups: [string, SourceRow[], string][] = [
    [`${vs.name}만 (격차)`, sg.gap, `${vs.name}에만 있는 출처가 없습니다.`],
    ['공통', sg.common, '두 브랜드 목록에 함께 있는 출처가 없습니다.'],
    [`${me.name}만 (강점)`, sg.strength, `${me.name}에만 있는 출처가 없습니다.`],
  ];
  return (
    <table className="w-full table-fixed border-collapse text-sm">
      <caption className="sr-only">
        {me.name}와 {vs.name}의 출처 비교. 브랜드 숫자는 최근 4주, 카테고리 숫자는 이번 주
      </caption>
      <thead>
        <tr className="border-b border-ink-900 text-left align-bottom text-xs text-ink-700">
          <th scope="col" className="w-[36%] py-2 pr-2 font-semibold">
            출처
          </th>
          <th scope="col" className="py-2 pr-2 font-semibold">
            <span aria-hidden className="mr-1 inline-block h-2 w-3 bg-ink-800" />
            <span className="break-words">{me.name}</span>
            <span className="block font-normal text-ink-600">최근 4주</span>
          </th>
          <th scope="col" className="py-2 pr-2 font-semibold">
            <span aria-hidden className="mr-1 inline-block h-2 w-3 bg-accent-500" />
            <span className="break-words">{vs.name}</span>
            <span className="block font-normal text-ink-600">최근 4주</span>
          </th>
          <th scope="col" className="w-[21%] py-2 font-semibold">
            카테고리 전체
            <span className="block font-normal text-ink-600">이번 주</span>
          </th>
        </tr>
      </thead>
      {groups.map(([title, rows, empty]) => (
        <tbody key={title}>
          <tr>
            <th scope="rowgroup" colSpan={4} className="border-b border-ink-300 pb-1 pt-5 text-left text-sm font-bold">
              {title} <span className="font-normal text-ink-600">{rows.length}곳</span>
            </th>
          </tr>
          {rows.length === 0 && (
            <tr>
              <td colSpan={4} className="py-2 text-ink-600">
                {empty}
              </td>
            </tr>
          )}
          {rows.map((r) => {
            const inNotes = noteDomains.has(r.domain);
            const urls = r.citation?.urls.slice(0, 3) ?? [];
            return (
              <Fragment key={r.domain}>
                <tr className="align-top">
                  <th scope="row" className="pr-2 pt-3 text-left font-semibold">
                    <span id={`source-${r.domain}`}>
                      <Domain name={r.domain} />
                    </span>
                    <span className="block text-xs font-normal text-ink-600">{typeMeta(r.type).label}</span>
                    {r.owner && (
                      <span className="mt-0.5 inline-block border border-ink-400 px-1 text-xs font-normal text-ink-700">
                        {r.owner === 'other' ? '타 브랜드 공식(참고)' : `${r.owner === 'vs' ? vs.name : me.name} 자체 사이트로 보임`}
                      </span>
                    )}
                  </th>
                  <SourceCell s={r.me} max={max} color="bg-ink-800" />
                  <SourceCell s={r.vs} max={max} color="bg-accent-500" />
                  <td className="pt-3 tabular-nums">
                    {r.citation ? (
                      <>
                        답변 {fmt(r.citation.responses)}건
                        <span className="block text-xs text-ink-600">
                          AI {r.citation.models}
                          {surfaceTotal ? `/${surfaceTotal}` : ''}곳
                        </span>
                      </>
                    ) : (
                      <span className="text-xs text-ink-600">{citedList === null ? '불러오지 못함' : `상위 ${citedList}곳 밖`}</span>
                    )}
                  </td>
                </tr>
                <tr className="border-b border-ink-200">
                  <td colSpan={4} className="pb-3 pt-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                      <ul className="min-w-0 flex-1 basis-40 space-y-0.5 text-xs">
                        {urls.map((u) => (
                          <li key={u.url}>
                            <a href={u.url} target="_blank" rel="noopener noreferrer" className="break-all underline decoration-ink-300 hover:text-accent-800">
                              {u.title || shortUrl(u.url)}
                            </a>{' '}
                            <span className="text-ink-600">({u.responses}회)</span>
                          </li>
                        ))}
                      </ul>
                      <button type="button" onClick={() => onToggleNote(r.domain, !inNotes)} aria-pressed={inNotes} aria-describedby={`source-${r.domain}`} className={`min-h-11 px-2 text-xs font-semibold underline underline-offset-4 ${inNotes ? 'text-ink-900 decoration-ink-900' : 'text-accent-800 decoration-accent-300 hover:decoration-accent-700'}`}>
                        {inNotes ? '실행 노트에 있음 · 빼기' : '실행 노트에 담기'}
                      </button>
                    </div>
                  </td>
                </tr>
              </Fragment>
            );
          })}
        </tbody>
      ))}
    </table>
  );
}

function SourceCell({ s, max, color }: { s?: OverviewSource; max: number; color: string }) {
  if (!s) return <td className="pr-2 pt-3 text-xs text-ink-600">목록에 없음</td>;
  return (
    <td className="pr-2 pt-3 tabular-nums">
      <span className="font-semibold">답변 {fmt(s.answers)}건</span>
      <span aria-hidden className="my-1 block h-1.5 bg-ink-200">
        <span className={`block h-1.5 ${color}`} style={{ width: `${(s.answers / max) * 100}%` }} />
      </span>
      <span className="block text-xs text-ink-600">
        <span className="mr-2 whitespace-nowrap">질문 {s.questions}개</span><span className="whitespace-nowrap">AI {s.surfaces}곳</span>
      </span>
    </td>
  );
}
