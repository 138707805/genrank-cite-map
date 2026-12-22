import { SampleBadge } from './States';
import { AppLink } from './Links';
import type { DataMode } from '../lib/sampleMode';
import { TAGLINE } from '../lib/seo';


export function Header({ mode, week }: { mode: DataMode | null; week?: string }) {
  return (
    <header className="border-b border-ink-900 bg-paper">
      <div className="mx-auto flex max-w-5xl flex-wrap items-end justify-between gap-x-4 gap-y-2 px-4 pb-3 pt-5">
        <div className="min-w-0">
          <p className="font-serif text-3xl font-bold tracking-tight text-ink-900">
            <AppLink to={{ page: 'home' }} className="no-underline hover:text-accent-800">
              Cite-Map
            </AppLink>
          </p>
          <h1 className="mt-1 max-w-2xl text-balance text-base text-ink-800">{TAGLINE}</h1>
        </div>
        {mode === 'live' && week && <span className="text-sm text-ink-700">측정 주 {week}</span>}
        {mode === 'sample' && <SampleBadge />}
      </div>
    </header>
  );
}
