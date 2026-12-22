import { RULE, TARGET_COUNT, type Target, type Targets } from '../lib/diagnosis';
import { grCategoryUrl } from '../lib/genrank';
import { fmt, TYPE_STEPS, typeMeta } from '../lib/palette';
import type { BrandOption } from './BrandGap';
import { shortUrl } from './CitationMap';
import { CopyButton } from './CopyButton';
import { BrandName, Domain, GrLink } from './Links';

interface Props {
  cat: string;
  targets: Targets;
  me: BrandOption;
  vs: BrandOption;
  noteDomains: Set<string>;
  done: Set<string>;
  onToggleNote: (domain: string, include: boolean) => void;
  onToggleDone: (domain: string) => void;
  brief: () => string;
}

/** 경쟁 브랜드에만 인용된 출처 중 규칙(RULE)으로 고른 3곳: 근거 숫자 → 할 일 → 담기·완료 */
export function PriorityTargets({ cat, targets, me, vs, noteDomains, done, onToggleNote, onToggleDone, brief }: Props) {
  const { picks, tied, ranked, median, excluded, reference } = targets;
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-700">
        <strong>고르는 규칙</strong> — {RULE}
        {median !== null && ` 이번 후보 ${ranked.length}곳의 답변 수 중앙값은 ${median}건입니다.`} 조건과 기준은 Cite-Map이 정했고, GenRank.com 점수가 아닙니다.
      </p>

      {ranked.length === 0 && (
        <p className="border border-dashed border-ink-300 p-4 text-sm text-ink-700">
          공략 후보가 없습니다. {vs.name} 상위 출처가 모두 {me.name} 목록에도 있거나 {vs.name} 자체 사이트입니다.
        </p>
      )}
      {picks.length > 0 && (
        <ol aria-label="우선 공략 출처" className="divide-y divide-ink-300 border-y border-ink-300">
          {picks.map((t) => (
            <Item key={t.row.domain} t={t} cat={cat} vs={vs} inNotes={noteDomains.has(t.row.domain)} done={done.has(t.row.domain)} onToggleNote={onToggleNote} onToggleDone={onToggleDone} />
          ))}
        </ol>
      )}
      {tied.length > 0 && (
        <p className="border border-dashed border-ink-400 p-3 text-sm text-ink-800">
          나머지 {TARGET_COUNT - picks.length}자리는 비워 뒀습니다. 다음 {tied.length}곳은 비교한 숫자가 모두 같아(답변 {fmt(tied[0].row.vs!.answers)}건 · 질문 {tied[0].row.vs!.questions}개 · AI {tied[0].row.vs!.surfaces}곳) 순서를 정하지 않았습니다:{' '}
          <span className="break-all font-semibold">{tied.map((t) => t.row.domain).join(', ')}</span>
        </p>
      )}
      {tied.length === 0 && ranked.length > 0 && ranked.length < TARGET_COUNT && <p className="text-sm text-ink-700">이번 주 후보는 {ranked.length}곳뿐이라 있는 만큼만 보여 줍니다.</p>}
      {reference.length > 0 && (
        <div className="border border-dashed border-ink-400 p-3 text-sm text-ink-800">
          <p className="font-semibold">타 브랜드 공식(참고) — 공략 대상에서 뺀 곳 {reference.length}곳</p>
          <ul className="mt-1 space-y-0.5 text-xs">
            {reference.map((r) => (
              <li key={r.domain} className="break-all">
                <Domain name={r.domain} /> <span className="text-ink-600">{typeMeta(r.type).label} · {vs.name} 답변 {fmt(r.vs?.answers ?? 0)}건 인용 · 다른 브랜드·기관의 공식 사이트로 보여 글을 올릴 곳이 아닙니다</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-ink-600">도메인 규칙(학교·공공 도메인, 병원·대학 이름이 든 도메인)으로 판별한 Cite-Map 해석입니다. 이 사이트들이 답하는 질문을 내 공식 사이트 FAQ에서 똑같이 답하는 편이 낫습니다.</p>
        </div>
      )}
      {excluded.length > 0 && <p className="break-all text-xs text-ink-600">후보에서 뺀 곳(자체 사이트로 보이거나 GenRank.com): {excluded.join(', ')}</p>}

      {ranked.length > 0 && (
        <div>
          <CopyButton text={brief} label="공략 브리프 복사 (Markdown)" done="브리프를 복사했습니다. 문서나 메신저에 붙여 넣으세요." />
          <p className="mt-1 text-xs text-ink-600">근거 숫자, 대표 페이지 주소, 출처 유형별 할 일, 내 사이트 FAQ 점검 항목과 완료 표시가 들어갑니다.</p>
        </div>
      )}
    </div>
  );
}

function Item({ t, cat, vs, inNotes, done, onToggleNote, onToggleDone }: { t: Target; cat: string; vs: BrandOption; inNotes: boolean; done: boolean; onToggleNote: Props['onToggleNote']; onToggleDone: Props['onToggleDone'] }) {
  const { domain, type, citation } = t.row;
  const url = citation?.urls[0];
  return (
    <li className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3 gap-y-3 py-4 md:grid-cols-[2.75rem_minmax(0,1fr)_minmax(0,1fr)] md:gap-x-6">
      <p className="font-serif text-4xl font-bold leading-none tabular-nums text-accent-700">
        {t.shared && <span className="block text-xs">공동</span>}
        {t.place}
        <span className="sr-only">순위</span>
      </p>
      <div className="min-w-0 text-sm">
        <h4 id={`target-${t.row.domain}`} className="text-base font-bold">
          <Domain name={domain} /> <span className="text-xs font-normal text-ink-600">{typeMeta(type).label}</span>
        </h4>
        <p className="mt-1 text-ink-700">왜 여기인가: 조건 4개 중 {t.met}개 충족</p>
        <ul className="mt-1 space-y-0.5 tabular-nums">
          {t.checks.map((c, i) => (
            <li key={i} className={c.ok ? 'font-semibold' : 'text-ink-600'}>
              <span aria-hidden className="mr-1.5 inline-block w-3">
                {c.ok ? '●' : '○'}
              </span>
              {'①②③④'[i]} {c.label}
              <span className="sr-only">{c.ok ? ' 충족' : c.ok === null ? '' : ' 미충족'}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-ink-700">
          {url ? (
            <>
              대표 페이지:{' '}
              <a href={url.url} target="_blank" rel="noopener noreferrer" className="break-all underline decoration-ink-300 hover:text-accent-800">
                {url.title || shortUrl(url.url)}
              </a>{' '}
              ({url.responses}회)
            </>
          ) : (
            <>
              대표 페이지 주소는 이번 주 카테고리 인용 목록에 없습니다.{' '}
              <a href={`https://${domain}`} target="_blank" rel="noopener noreferrer" className="break-all underline decoration-ink-300 hover:text-accent-800">
                {domain} 열기
              </a>
            </>
          )}
        </p>
        <p className="mt-1 text-xs text-ink-700">
          숫자 원본: <BrandName name={`GenRank.com ${vs.name}`} slug={vs.slug} /> · <GrLink href={grCategoryUrl(cat)}>카테고리</GrLink>
        </p>
      </div>
      <div className="col-start-2 min-w-0 text-sm md:col-start-3">
        <p className="font-semibold">
          할 일 <span className="text-xs font-normal text-ink-600">({typeMeta(type).label} 출처용 일반 가이드, Cite-Map 해석)</span>
        </p>
        <ol className="mt-1 list-decimal space-y-1 pl-5">
          {(TYPE_STEPS[type] ?? TYPE_STEPS.other).map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" onClick={() => onToggleNote(domain, !inNotes)} aria-pressed={inNotes} aria-describedby={`target-${domain}`} className={`min-h-11 border px-3 text-xs font-semibold ${inNotes ? 'border-ink-900 bg-ink-900 text-paper-light' : 'border-ink-400 hover:border-accent-600'}`}>
            {inNotes ? '실행 노트에 있음 · 빼기' : '실행 노트에 담기'}
          </button>
          {inNotes && (
            <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={done} onChange={() => onToggleDone(domain)} className="h-5 w-5 accent-accent-700" />
              이번 주에 했음<span className="sr-only">: {domain}</span>
            </label>
          )}
        </div>
      </div>
    </li>
  );
}
