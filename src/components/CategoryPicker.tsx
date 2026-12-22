import { useId, useMemo, useState } from 'react';
import popular from '../data/popular.json';
import type { CategoriesResponse, CategoryListItem } from '../lib/types';
import { useClient } from '../lib/hooks';
import { weekLabel } from '../lib/week';
import { errorMessage } from './States';

export const SUGGESTED = [
  { key: 'services-restaurant-brands', label: '외식 프랜차이즈' },
  { key: 'software-entertainment-videostreaming', label: '영상 스트리밍 앱' },
  { key: 'services-health-dental', label: '치과' },
];

const matches = (c: CategoryListItem, q: string) => [c.key, c.name_ko, c.name_en].some((v) => v?.toLowerCase().includes(q));

export function CategoryPicker({
  categories,
  onSelect,
  compact = false,
}: {
  categories: CategoryListItem[];
  onSelect: (key: string) => void;
  /** 업종 화면: 검색창만 작게 */
  compact?: boolean;
}) {
  const client = useClient();
  const inputId = useId();
  const [query, setQuery] = useState('');
  const [remote, setRemote] = useState<{ q: string; items: CategoryListItem[] } | null>(null);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const q = query.trim().toLowerCase();

  const results = useMemo(() => {
    if (!q) return [];
    const local = categories.filter((c) => matches(c, q));
    return local.length ? local : remote?.q === q ? remote.items : [];
  }, [categories, q, remote]);

  // 목록에 없을 때만 서버 검색(q) 1회
  const searchRemote = async () => {
    setRemoteError(null);
    try {
      const r = await client.get<CategoriesResponse>('categories', { language: 'ko', q: query.trim(), limit: 20 });
      setRemote({ q, items: r.data.categories });
    } catch (e) {
      setRemoteError(errorMessage(e));
    }
  };

  const pick = (key: string) => {
    setQuery('');
    onSelect(key);
  };

  // 예시 모드에는 추천 3개 업종만 들어 있다
  const chips = [...SUGGESTED, ...(client.mode === 'live' ? popular.categories.map((c) => ({ key: c.key, label: c.name_ko })) : [])];

  return (
    <div className="space-y-3 print:hidden">
      {!compact && (
        <div>
          <p className="mb-2 text-sm font-semibold text-ink-800">브랜드가 없어도 업종을 누르면 1위와 2위를 비교해 보여 줍니다</p>
          <div className="flex flex-wrap gap-2">
            {chips.map((s) => (
              <button key={s.key} type="button" onClick={() => pick(s.key)} className="min-h-11 border border-ink-400 bg-paper-light px-3 text-sm font-medium text-ink-900 hover:border-ink-900">
                {s.label}
              </button>
            ))}
          </div>
          {client.mode === 'live' && (
            <p className="mt-1 text-xs text-ink-600">
              앞 3개는 GenRank.com 공모전 페이지·API 문서의 예시 업종, 나머지는 질문·브랜드 수가 많은 업종입니다. 출처: GenRank.com API 응답 스냅샷 · 측정 주 {weekLabel(popular.week)}
            </p>
          )}
        </div>
      )}
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (results[0]) pick(results[0].key);
          else if (q.length >= 1) void searchRemote();
        }}
      >
        <label htmlFor={inputId} className="mb-1 block text-sm font-semibold text-ink-800">
          {compact ? '다른 업종 찾기' : '업종 이름으로 찾기'}
        </label>
        <input
          id={inputId}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="예: 치킨, 스트리밍, 치과"
          autoComplete="off"
          className="min-h-11 w-full border-0 border-b-2 border-ink-900 bg-paper-light px-3 text-base focus:border-accent-700 focus:outline-none"
        />
      </form>

      {q && (
        <div aria-live="polite">
          {results.length > 0 ? (
            <ul className="divide-y divide-ink-200 border border-ink-300 bg-paper-light" aria-label="검색 결과">
              {results.slice(0, 8).map((c) => (
                <li key={c.key}>
                  <button type="button" onClick={() => pick(c.key)} className="flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-accent-50 focus:bg-accent-50">
                    <span className="min-w-0">
                      <span className="font-medium">{c.name_ko}</span> <span className="break-all text-xs text-ink-600">{c.key}</span>
                    </span>
                    {c.brands !== undefined && <span className="shrink-0 text-xs text-ink-600">브랜드 {c.brands}개</span>}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="border border-dashed border-ink-400 bg-paper-light p-3 text-sm text-ink-700">
              <p>목록에서 "{query.trim()}"와 일치하는 업종을 찾지 못했습니다.</p>
              {remote?.q !== q && (
                <button type="button" onClick={() => void searchRemote()} className="mt-2 min-h-11 border border-accent-700 px-3 font-medium text-accent-800 hover:bg-accent-50">
                  GenRank.com 카테고리에서 검색
                </button>
              )}
              {remoteError && <p className="mt-2 text-rose-800">{remoteError}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
