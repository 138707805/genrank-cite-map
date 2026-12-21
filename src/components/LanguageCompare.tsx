import { BrandName } from './Links';
import type { CategoriesResponse, Language, MatrixResponse, RankingRow, RankingsResponse } from '../lib/types';
import { ApiError, type ApiResult, type Client } from '../lib/api';
import { buildSurfaceRankings, compareIndices, normalizeName } from '../lib/transform';
import { useAsync, useClient } from '../lib/hooks';
import { serviceInfo } from '../lib/palette';
import { weekLabel } from '../lib/week';
import { Card, Empty, ErrorView, Loading } from './States';

/** 비교할 인덱스. API v2의 language enum은 ko/en뿐이다. ja가 열리면 여기에 추가한다(현재는 호출하지 않음). */
export const LANGUAGES: { code: Language; label: string; cadence: string }[] = [
  { code: 'ko', label: '한국어', cadence: '주간' },
  { code: 'en', label: '영어/북미', cadence: '월간' },
  // { code: 'ja', label: '일본어', cadence: '월간' },
];

interface EnData {
  key: string;
  rankings: RankingsResponse;
  matrix: MatrixResponse | null;
}

/** 같은 키로 en rankings 시도 → 404면 en 카테고리 검색으로 이름이 같은 키를 찾는다. 없으면 null. */
export async function loadEnglish(client: Client, ko: RankingsResponse, signal: AbortSignal): Promise<ApiResult<EnData | null>> {
  const is404 = (e: unknown) => e instanceof ApiError && e.status === 404;
  let key = ko.category.key;
  let rankings: RankingsResponse;
  try {
    rankings = (await client.get<RankingsResponse>(`categories/${key}/rankings`, { language: 'en', limit: 10 }, { signal })).data;
  } catch (e) {
    if (!is404(e)) throw e;
    const name = ko.category.name_en || ko.category.name_ko;
    const found = (await client.get<CategoriesResponse>('categories', { language: 'en', q: name, limit: 20 }, { signal })).data.categories.find(
      (c) => normalizeName(c.name_en) === normalizeName(name),
    );
    if (!found) return { data: null };
    key = found.key;
    rankings = (await client.get<RankingsResponse>(`categories/${key}/rankings`, { language: 'en', limit: 10 }, { signal })).data;
  }
  let matrix: MatrixResponse | null = null;
  try {
    matrix = (await client.get<MatrixResponse>(`categories/${key}/matrix`, { language: 'en', limit: 50 }, { signal })).data;
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw e;
    // matrix가 없어도 순위 비교는 보여 준다
  }
  return { data: { key, rankings, matrix } };
}

/** ③ 언어권 온도차: ko(주간) vs en(월간) Top 5. 섹션을 처음 열 때만 en을 호출한다. */
export function LanguageCompare({ ko }: { ko: RankingsResponse }) {
  const client = useClient();
  const en = useAsync<EnData | null>((signal) => loadEnglish(client, ko, signal), [client, ko.category.key]);

  return (
    <div className="space-y-4">
      {en.status === 'loading' && <Loading label="영어 인덱스 불러오는 중" />}
      {en.status === 'error' && <ErrorView error={en.error} onRetry={en.reload} />}
      {en.status === 'success' && !en.data && <Empty>영어 인덱스에 같은 카테고리가 없습니다. (언어별 인덱스는 카테고리 체계가 따로 운영됩니다.) 한국어 순위는 다른 섹션에서 그대로 볼 수 있습니다.</Empty>}
      {en.status === 'success' && en.data && <CompareView ko={ko} en={en.data} />}
      <p className="border-t border-ink-300 pt-2 text-xs text-ink-700">
        일본어 인덱스(ja-jp)는 GenRank.com 사이트에 별도 운영되지만 API v2 문서의 language 값은 ko/en만 지원합니다. API가 ja를 열면 이 비교에 추가할 수 있도록 설계했습니다.
      </p>
    </div>
  );
}

function CompareView({ ko, en }: { ko: RankingsResponse; en: EnData }) {
  const cmp = compareIndices(ko.rankings, en.rankings.rankings, 5);
  const commonKo = new Set(cmp.common.map((c) => c.ko.id));
  const commonEn = new Set(cmp.common.map((c) => c.en.id));
  const enLeaders = en.matrix ? buildSurfaceRankings(en.matrix, 1).filter((s) => s.leaders.length) : [];

  const column = (lang: (typeof LANGUAGES)[number], r: RankingsResponse, common: Set<string>, onlyLabel: string) => (
    <Card title={`${lang.label} (${lang.code} · ${lang.cadence}) Top 5`}>
      <p className="mb-2 text-xs text-ink-600">
        측정 주 {weekLabel(r.week_start)}
        {r.methodology_version && <> · 방법론 v{r.methodology_version}</>}
      </p>
      <ol className="space-y-2">
        {[...r.rankings]
          .sort((a, b) => a.rank - b.rank)
          .slice(0, 5)
          .map((row: RankingRow) => (
            <li key={row.id} className={`flex flex-wrap items-center gap-2 border-b border-ink-200 py-2 text-sm ${common.has(row.id) ? 'bg-accent-50' : ''}`}>
              <span className="font-bold text-ink-500">{row.rank}</span>
              {lang.code === 'ko' ? <BrandName name={row.name} slug={row.slug} className="font-medium" /> : <span className="font-medium">{row.name}</span>}
              <span className={`ml-auto rounded-full px-2 py-0.5 text-xs ${common.has(row.id) ? 'bg-accent-700 text-white' : 'bg-amber-100 text-amber-900'}`}>
                {common.has(row.id) ? '양쪽 모두 상위' : onlyLabel}
              </span>
            </li>
          ))}
      </ol>
    </Card>
  );

  return (
    <>
      <Card title="한국 vs 북미, AI 추천 온도차">
        <p className="text-base">
          양쪽 모두 상위 <strong>{cmp.common.length}개</strong> · 한국 단독 <strong>{cmp.koOnly.length}개</strong> · 북미 단독 <strong>{cmp.enOnly.length}개</strong>{' '}
          <span className="text-sm text-ink-600">(Top 5 기준, 공통 {cmp.common.length}/5)</span>
        </p>
        {cmp.common.length > 0 && <p className="mt-1 text-sm text-ink-700">공통: {cmp.common.map((c) => (c.ko.name === c.en.name ? c.ko.name : `${c.ko.name}(${c.en.name})`)).join(', ')}</p>}
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        {column(LANGUAGES[0], ko, commonKo, '한국에서만 상위')}
        {column(LANGUAGES[1], en.rankings, commonEn, '북미에서만 상위')}
      </div>
      {enLeaders.length > 0 && (
        <Card title="영어 인덱스의 AI 서비스별 1위 (언급 기준)">
          <ul className="flex flex-wrap gap-2 text-sm">
            {enLeaders.map((s, i) => (
              <li key={s.surface.model_id} className="rounded-full border border-ink-200 bg-ink-50 px-3 py-1">
                {serviceInfo(s.surface, i).label} {s.leaders.length > 1 ? '공동 1위' : '1위'} <strong>{s.leaders.map((e) => e.name).join(' · ')}</strong> ({s.leaders[0].mentions}/
                {s.leaders[0].trials})
              </li>
            ))}
          </ul>
        </Card>
      )}
      <p className="text-xs text-ink-600">같은 브랜드 판정: slug 일치, 이름(대소문자·공백·문장부호 무시) 일치, 또는 Cite-Map이 정리한 한·영 브랜드명 대응표(예: 넷플릭스 = Netflix) 일치. 두 인덱스는 브랜드 id를 공유하지 않습니다. 두 인덱스는 측정 주기·패널이 달라 점수는 비교하지 않고 순위 포함 여부만 비교합니다.</p>
    </>
  );
}
