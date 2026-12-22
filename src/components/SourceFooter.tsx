import type { DataMode } from '../lib/sampleMode';

/** 하단 고정 출처 바. 측정 주·방법론 버전은 응답 값(week_start, methodology_version)으로만 채운다. */
export function SourceFooter({ mode, week, methodology }: { mode: DataMode | null; week?: string; methodology?: string }) {
  return (
    <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-300 bg-paper-light/95 backdrop-blur">
      <p className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-3 gap-y-0.5 px-4 py-2 text-xs text-ink-800 sm:text-sm">
        <span className="font-semibold">
          출처:{' '}
          <a href="https://www.genrank.com" target="_blank" rel="noopener noreferrer" className="underline decoration-accent-400 underline-offset-2">
            GenRank.com
          </a>
        </span>
        {mode === 'sample' && <span className="font-semibold text-amber-800">예시 데이터 (?sample=1)</span>}
        <span>측정 주 {week ?? '— (업종 선택 시 표시)'}</span>
        {methodology && <span>방법론 v{methodology}</span>}
      </p>
    </footer>
  );
}
