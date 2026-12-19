import { SampleBadge } from './States';
import type { DataMode } from '../lib/sampleMode';

export function Header({ mode, week }: { mode: DataMode | null; week?: string }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight text-indigo-800">Cite-Map</h1>
          <p className="text-sm text-slate-700">AI 출처 역산기 — GenRank.com 데이터로 AI 추천의 이유를 거꾸로 찾습니다</p>
        </div>
        {mode === 'live' && week && <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-900">측정 주 {week}</span>}
        {mode === 'sample' && <SampleBadge />}
      </div>
    </header>
  );
}
