import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { useClient, useAsync } from '../lib/hooks';
import { ApiError, type Client } from '../lib/api';
import { CopyButton } from './CopyButton';
import { AppLink, BrandName, Domain, GrLink } from './Links';
import { ErrorView, Loading, StaleNotice } from './States';
import { CrawlerCheck } from './CrawlerCheck';
import { useDocumentMeta } from '../lib/meta';
import { grCategoryUrl, grEntityUrl, grQuestionUrl } from '../lib/genrank';
import { HOME_DESCRIPTION, type RollCallSnapshot } from '../lib/seo';
import { regionRoute, useRouteApi } from '../lib/route';
import { weekLabel } from '../lib/week';
import {
  defaultCategory,
  filterRegions,
  nearestRegion,
  publishedLeaves,
  regionTitle,
  regionsFromApi,
  type RegionInfo,
} from '../lib/regions';
import {
  buildNationalContrast,
  buildRollCall,
  matchShop,
  rollcallReminderIcs,
  similarNames,
  type NationalContrast,
  type RollCall,
  type RollCallNamed,
} from '../lib/rollcall';
import type {
  CategoriesResponse,
  QuestionResultsResponse,
  QuestionsResponse,
  RegionsResponse,
} from '../lib/types';
import coordsJson from '../data/region-coords.json';
import snapshotJson from '../data/rollcall-snapshot.json';

/** 빌드 시점 실제 응답 스냅샷(평촌 치과) — 첫 화면 후크와 첫 HTML이 같은 숫자를 쓰도록 불러오기 전까지 내보인다 */
const SNAP = snapshotJson as unknown as RollCallSnapshot;

const COORDS = coordsJson as Record<string, unknown> & { _note?: string };
const coordOf = (slug: string): [number, number] | null => {
  const v = COORDS[slug];
  return Array.isArray(v) && typeof v[0] === 'number' && typeof v[1] === 'number' ? [v[0], v[1]] : null;
};

export const ROLLCALL_LEAD =
  '동네와 업종을 고르면, GenRank.com이 6개 AI에게 그 동네 이름으로 묻는 질문의 실제 답변에서 AI가 이름을 부른 가게와 AI가 쓴 문장·인용 출처를 보여 줍니다. 내 가게 이름을 넣으면 이번 주 불렸는지 바로 알려 줍니다.';
export const ROLLCALL_TAGLINE = '우리 동네 이름으로 AI에게 물으면, AI 6곳이 실제로 부르는 가게 — GenRank.com 데이터로.';
export const ROLLCALL_TITLE = '동네 호명부 — 우리 동네 이름으로 AI에게 물으면 AI가 부르는 가게';

const TYPE_LABEL: Record<string, string> = {
  directory: '목록·지도',
  portal: '포털',
  social: '소셜',
  community: '커뮤니티',
  media: '매체',
  shopping: '쇼핑',
  reference: '참고',
  public: '공공',
  other: '기타',
};

const FEATURED_REGION_SLUGS = ['gg-anyang', 'seoul-gangnam', 'gg-bundang', 'gg-ilsan', 'gg-dongtan', 'incheon-songdo', 'busan-haeundae', 'gg-suwon'];
const DEFAULT_REGION = 'gg-anyang';

/** 저장한 가게(「내 가게 불렸나」에서 저장 → 다음 주에 다시 확인) */
export interface SavedShop {
  id: string;
  regionSlug: string;
  regionLabel: string;
  cat: string;
  catName: string;
  shopName: string;
  week: string;
  savedAt: string;
}
/** 받침 유무에 맞는 조사: josa('가람치과','을','를') → '를' */
function josa(word: string, withFinal: string, withoutFinal: string): string {
  const c = word.charCodeAt(word.length - 1);
  const has = c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0;
  return has ? withFinal : withoutFinal;
}

const SAVED_KEY = 'citamap:homyeong:v1';

export function loadSavedShops(): SavedShop[] {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(SAVED_KEY);
    const list = raw ? (JSON.parse(raw) as SavedShop[]) : [];
    return Array.isArray(list) ? list.filter((x) => x && x.id && x.shopName) : [];
  } catch {
    return [];
  }
}

export function saveShop(entry: Omit<SavedShop, 'id' | 'savedAt'>): SavedShop {
  const item: SavedShop = { ...entry, id: `${entry.regionSlug}/${entry.cat}/${entry.shopName}`, savedAt: new Date().toISOString() };
  try {
    const rest = loadSavedShops().filter((x) => x.id !== item.id);
    localStorage.setItem(SAVED_KEY, JSON.stringify([item, ...rest].slice(0, 30)));
  } catch {
    /* 저장 공간 없음: 화면 상태만 유지 */
  }
  return item;
}

export function removeSavedShop(id: string): void {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(loadSavedShops().filter((x) => x.id !== id)));
  } catch {
    /* 무시 */
  }
}

function downloadText(filename: string, text: string, type: string) {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ── 첫 화면 후크: 동네 이름을 빼면 vs 넣으면 ───────────────────────────────
interface NationalState {
  status: 'idle' | 'loading' | 'success' | 'error';
  data?: NationalContrast;
  message?: string;
}
type NationalStateWithRun = NationalState & { run: () => void };

/** 같은 업종의 전국 질문(동네 이름 없이) 답변 — 첫 화면 후크와 「동네 이름을 빼면」 비교가 같이 쓴다.
 *  화면을 열면 바로 불러온다(에지·브라우저 6시간 캐시). 실패하면 버튼으로 다시 시도. */
function useNationalContrast(client: Client, catKey: string | null): NationalStateWithRun {
  const [state, setState] = useState<NationalState>({ status: 'idle' });
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (!catKey) {
      setState({ status: 'idle' });
      return;
    }
    const ctrl = new AbortController();
    setState({ status: 'loading' });
    (async () => {
      try {
        const qs = await client.get<QuestionsResponse>('categories/' + catKey + '/questions', { language: 'ko', limit: 20 }, { signal: ctrl.signal });
        const q = qs.data.questions.find((x) => x.status === 'active') ?? qs.data.questions[0];
        if (!q) {
          if (!ctrl.signal.aborted) setState({ status: 'error', message: '이 업종에는 전국 질문이 없습니다.' });
          return;
        }
        const r = await client.get<QuestionResultsResponse>('questions/' + encodeURIComponent(q.slug) + '/results', { language: 'ko' }, { signal: ctrl.signal });
        if (!ctrl.signal.aborted) setState({ status: 'success', data: buildNationalContrast(r.data) });
      } catch (e) {
        if (ctrl.signal.aborted) return;
        setState({ status: 'error', message: e instanceof ApiError ? `GenRank.com API 오류 (${e.status || '연결 실패'})` : '불러오지 못했습니다.' });
      }
    })();
    return () => ctrl.abort();
  }, [client, catKey, nonce]);
  const run = useCallback(() => setNonce((n) => n + 1), []);
  return { ...state, run };
}

interface HookLocal {
  catName: string;
  questionText: string;
  questionSlug: string;
  answered: number;
  namedThisWeek: number;
}

/** 첫 화면 맨 위 후크 — 동네 이름을 뺀 전국 질문 답변과 동네 이름을 넣은 답변을 숫자로 나란히 */
function RollCallHook({ local, national }: { local: HookLocal | null; national: NationalContrast | null }) {
  if (!local && !national) return null;
  const silent = national?.silent ?? [];
  return (
    <div data-testid="rollcall-hook" className="border-y-2 border-ink-900 bg-paper-light">
      <div className="grid divide-y divide-ink-300 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
        <div className="p-4 sm:p-5">
          <p className="text-xs font-semibold tracking-wide text-ink-600">
            동네 이름을 빼면{national ? ` — 전국 질문 “${national.questionText}”` : ' — 같은 업종 전국 질문'}
          </p>
          {national ? (
            silent.length > 0 ? (
              <>
                <p className="mt-1 text-balance font-serif text-xl font-bold leading-snug sm:text-2xl">
                  AI {national.answered}곳 중 <span className="text-accent-800">{silent.length}곳</span>은 가게 이름을 하나도 대지 않았습니다
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink-700">
                  {silent[0].modelName}: “{silent[0].snippet}”
                </p>
              </>
            ) : (
              <p className="mt-1 text-balance font-serif text-xl font-bold leading-snug sm:text-2xl">
                AI {national.answered}곳은 전국 가게 {national.namedCount}곳만 부릅니다
              </p>
            )
          ) : (
            <p className="mt-1 font-serif text-xl font-bold leading-snug text-ink-500 sm:text-2xl">불러오는 중…</p>
          )}
          {national?.questionSlug && (
            <p className="mt-1 text-xs">
              <GrLink href={grQuestionUrl(national.questionSlug)}>GenRank.com 전국 질문 원문</GrLink>
            </p>
          )}
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-semibold tracking-wide text-accent-800">
            동네 이름을 넣으면{local ? ` — “${local.questionText}”` : ''}
          </p>
          {local ? (
            <>
              <p className="mt-1 text-balance font-serif text-xl font-bold leading-snug sm:text-2xl">
                AI {local.answered}곳이 <span className="text-accent-800">{local.namedThisWeek}곳</span>을 부릅니다
              </p>
              <p className="mt-1 text-sm leading-relaxed text-ink-700">내 가게 이름을 넣으면 이번 주 불렸는지 5초 만에 확인합니다.</p>
            </>
          ) : (
            <p className="mt-1 font-serif text-xl font-bold leading-snug text-ink-500 sm:text-2xl">불러오는 중…</p>
          )}
          {local?.questionSlug && (
            <p className="mt-1 text-xs">
              <GrLink href={grQuestionUrl(local.questionSlug)}>GenRank.com 질문 원문</GrLink>
            </p>
          )}
        </div>
      </div>
      <p className="border-t border-ink-300 px-4 py-2 text-xs text-ink-600 sm:px-5">
        측정 주 {weekLabel(national?.weekStart)} · 출처: GenRank.com — 화면에 보이는 숫자는 이 화면이 불러온 이번 주 API 응답에서 셉니다.
      </p>
    </div>
  );
}

export function RollCallPage({ regionSlug, cat, onFooter }: { regionSlug?: string | null; cat?: string | null; onFooter?: (f: { week?: string; methodology?: string }) => void }) {
  const client = useClient();
  const { navigate } = useRouteApi();
  const regionsState = useAsync<RegionsResponse>((signal) => client.get('regions', { language: 'ko' }, { signal }), [client]);
  // 업종 이름표: 이미 불러 둔 카테고리 목록(없으면 직접)
  const catState = useAsync<CategoriesResponse>((signal) => client.get('categories', { language: 'ko' }, { signal }), [client]);

  const regions = useMemo(() => (regionsState.data ? regionsFromApi(regionsState.data) : []), [regionsState.data]);
  const region: RegionInfo | null = useMemo(() => {
    if (!regions.length) return null;
    return regions.find((r) => r.slug === regionSlug) ?? regions.find((r) => r.slug === DEFAULT_REGION) ?? regions[0];
  }, [regions, regionSlug]);

  const catNames = useMemo(() => new Map((catState.data?.categories ?? []).map((c) => [c.key, c.name_ko])), [catState.data]);
  const leaves = region ? publishedLeaves(region) : [];
  const catKey = cat && leaves.some((l) => l.key === cat) ? cat : region ? defaultCategory(region) : null;
  const catName = catKey ? catNames.get(catKey) ?? catKey : '';

  // 주소에 없던 동네·업종이 정해지면 주소를 맞춰 둔다(지역 주소일 때만 — 홈은 / 그대로)
  useEffect(() => {
    if (!region || !catKey) return;
    if (regionSlug && (region.slug !== regionSlug || catKey !== cat)) navigate(regionRoute(region.slug, catKey), 'replace');
  }, [region, catKey, regionSlug, cat, navigate]);

  const qState = useAsync<QuestionsResponse>(
    region && catKey ? (signal) => client.get('categories/' + catKey + '/questions', { language: 'ko', region_id: region.id, limit: 20 }, { signal }) : null,
    [client, region?.id, catKey],
  );
  const question = useMemo(() => {
    const qs = qState.data?.questions ?? [];
    return qs.find((q) => q.status === 'active') ?? qs[0] ?? null;
  }, [qState.data]);
  const rState = useAsync<QuestionResultsResponse>(
    question && region ? (signal) => client.get('questions/' + encodeURIComponent(question.slug) + '/results', { language: 'ko', region_id: region.id }, { signal }) : null,
    [client, question?.slug, region?.id],
  );
  const roll = useMemo(() => (rState.data ? buildRollCall(rState.data) : null), [rState.data]);
  // 같은 업종의 전국 질문(동네 이름 없이) 답변 — 첫 화면 후크와 「동네 이름을 빼면」 비교가 같이 쓴다
  const national = useNationalContrast(client, catKey);

  useEffect(() => {
    if (roll) onFooter?.({ week: weekLabel(roll.weekStart), methodology: roll.methodologyVersion ?? undefined });
  }, [roll, onFooter]);

  const isHome = !regionSlug;
  const path = isHome || !region || !catKey ? '/' : `/r/${region.slug}/${catKey}`;
  const pairDesc =
    region && catName
      ? `${roll?.questionText ? `“${roll.questionText}”` : `“${regionTitle(region)} ${catName} 추천해 줘”`}를 AI 6곳에 물은 GenRank.com 이번 주 응답${roll ? `(측정 주 ${weekLabel(roll.weekStart)})` : ''}에서 AI가 실제로 이름을 부른 ${regionTitle(region)} ${catName} 가게, AI가 쓴 문장, 인용 출처를 봅니다. 내 가게가 불렸는지 확인하고 매주 월요일 9시 알림(.ics). 출처: GenRank.com`
      : HOME_DESCRIPTION;
  const title = isHome
    ? roll?.questionText
      ? `${roll.questionText} — 우리 동네에서 AI가 부르는 가게 · 동네 호명부`
      : ROLLCALL_TITLE
    : region && catName
      ? roll?.questionText
        ? `${roll.questionText} — AI가 부른 ${regionTitle(region)} ${catName} · 동네 호명부`
        : `${regionTitle(region)} ${catName} — 동네 호명부`
      : ROLLCALL_TITLE;
  useDocumentMeta(title, isHome ? HOME_DESCRIPTION : pairDesc, path);

  const pickRegion = (slug: string) => {
    const next = regions.find((r) => r.slug === slug);
    if (!next) return;
    const keep = catKey && publishedLeaves(next).some((l) => l.key === catKey) ? catKey : defaultCategory(next);
    navigate(regionRoute(next.slug, keep), 'push');
  };
  const pickCategory = (key: string) => {
    if (region) navigate(regionRoute(region.slug, key), 'push');
  };

  if (regionsState.status === 'loading' || catState.status === 'loading') return <Loading label="동네 목록 불러오는 중" />;
  if (regionsState.status === 'error') return <ErrorView error={regionsState.error} onRetry={regionsState.reload} />;
  if (!region) return <p className="text-ink-700">아직 동네 자료가 없습니다.</p>;

  // 첫 화면 후크 숫자: 화면이 불러온 응답(없으면 같은 쌍일 때만 빌드 스냅샷)
  const snapPair = region.slug === SNAP.region.slug && catKey === SNAP.category.key;
  const hookLocal: HookLocal | null = roll
    ? { catName: catName || catKey || '', questionText: roll.questionText, questionSlug: roll.questionSlug, answered: roll.answered, namedThisWeek: roll.stats.namedThisWeek }
    : snapPair
      ? { catName: SNAP.category.name_ko, questionText: SNAP.question.text, questionSlug: SNAP.question.slug, answered: SNAP.answered, namedThisWeek: SNAP.stats.namedThisWeek }
      : null;
  const hookNational: NationalContrast | null = national.data ?? (snapPair ? SNAP.national ?? null : null);

  return (
    <div className="space-y-10">
      <section aria-labelledby="rollcall-title" className="space-y-5">
        <h2 id="rollcall-title" className="sr-only">
          우리 동네 AI 호명 확인
        </h2>
        <RollCallHook local={hookLocal} national={hookNational} />
        {/* 모바일에서는 후크가 같은 말을 하므로 접어 둔다(첫 화면에 동네·업종 선택이 빨리 들어오도록) */}
        <p className="hidden max-w-3xl text-sm leading-relaxed text-ink-700 sm:block">{ROLLCALL_LEAD}</p>

        <RegionCategoryPickers regions={regions} region={region} catKey={catKey} leaves={leaves} catNames={catNames} onRegion={pickRegion} onCategory={pickCategory} />

        {qState.status === 'loading' && <Loading label="이 동네 질문 찾는 중" shape="table" />}
        {qState.status === 'error' && <ErrorView error={qState.error} onRetry={qState.reload} />}
        {qState.status === 'success' && !question && (
          <div className="border border-dashed border-ink-300 p-4 text-sm text-ink-700">
            <p>
              <strong>{regionTitle(region)} · {catName || catKey}</strong> — 이 동네·업종은 아직 GenRank.com이 AI에게 묻는 질문이 없습니다. 다른 업종이나 다른 동네를 골라 주세요.
            </p>
          </div>
        )}
        {question && rState.status === 'loading' && <Loading label="AI가 한 답 불러오는 중" shape="table" />}
        {question && rState.status === 'error' && <ErrorView error={rState.error} onRetry={rState.reload} />}
        {question && rState.status === 'success' && !roll && (
          <div className="border border-dashed border-ink-300 p-4 text-sm text-ink-700">
            <p>“{question.text}”에 대한 이번 주 AI 답변 데이터가 아직 없습니다(발표 전일 수 있습니다).</p>
          </div>
        )}
        {roll && (
          <RollCallBody
            roll={roll}
            region={region}
            catKey={catKey!}
            catName={catName || catKey!}
            staleBecause={rState.staleBecause}
            national={national}
          />
        )}
      </section>

      {regions.length > 0 && (
        <section aria-labelledby="other-regions" className="space-y-3">
          <h2 id="other-regions" className="border-b-2 border-ink-900 pb-1 font-serif text-xl font-bold">
            다른 동네에서 보기
          </h2>
          <p className="text-sm text-ink-700">
            GenRank.com이 지역 질문을 하고 AI 답변을 모으는 동네는 시군구 {regions.length}곳입니다. 동네 이름(별칭)으로 찾아보세요.
          </p>
          <RegionList regions={regions} current={region.slug} />
        </section>
      )}

      <details className="border-t-2 border-ink-900 pt-3">
        <summary className="cursor-pointer font-serif text-lg font-bold">내 사이트가 AI 크롤러에 막혀 있나 (robots.txt 점검)</summary>
        <p className="mt-2 text-sm text-ink-700">
          AI가 이름을 부르려면 먼저 내 사이트를 읽을 수 있어야 합니다. 가게(브랜드) 이름을 넣으면 GenRank.com이 판독한 robots.txt에서 닫힌 AI 크롤러를 찾고 Allow 패치를 복사하게 해 줍니다.
        </p>
        <div className="mt-3">
          <CrawlerCheck />
        </div>
      </details>

      <section aria-labelledby="how" className="space-y-3">
        <h2 id="how" className="border-b-2 border-ink-900 pb-1 font-serif text-xl font-bold">
          동네 호명부가 하는 일
        </h2>
        <ol className="space-y-2 text-sm leading-relaxed text-ink-800">
          <li>
            <strong>1. 동네 이름으로 묻습니다</strong> — GenRank.com은 “평촌 치과 추천해 줘”처럼 <em>동네 이름</em>이 붙은 질문을 6개 AI(GPT·Claude·Gemini·네이버 AI 브리핑·네이버 AI탭·구글 AI 개요)에 매주 묻습니다. 전국 질문에 AI가 “어느 지역인지 알려달라”고 되묻는 것과 다릅니다.
          </li>
          <li>
            <strong>2. AI가 실제로 한 답에서 이름을 셉니다</strong> — 이번 주 6개 답변에 나온 가게 이름, 4주간 이름이 오른 횟수, AI가 실제로 쓴 문장, 답에 인용된 출처를 그대로 보여 줍니다.
          </li>
          <li>
            <strong>3. 내 가게가 불렸는지 확인합니다</strong> — 가게 이름을 넣으면 이번 주 이름이 불렸는지 알려 주고, 다음 주 월요일 9시에 다시 확인하는 캘린더 알림(.ics)을 받을 수 있습니다.
          </li>
        </ol>
        {catKey && (
          <p className="text-sm">
            이 업종 전체의 순위·인용 출처·격차 데이터는{' '}
            <AppLink to={{ page: 'category', cat: catKey, view: 'notes', me: null, vs: null, q: null }} className="font-semibold underline decoration-ink-300 underline-offset-2 hover:text-accent-800">
              /c/{catKey} — {catName} 업종 자료
            </AppLink>
            에서 더 볼 수 있습니다.
          </p>
        )}
      </section>
    </div>
  );
}

function RegionCategoryPickers({
  regions,
  region,
  catKey,
  leaves,
  catNames,
  onRegion,
  onCategory,
}: {
  regions: RegionInfo[];
  region: RegionInfo;
  catKey: string | null;
  leaves: RegionInfo['leaves'];
  catNames: Map<string, string>;
  onRegion: (slug: string) => void;
  onCategory: (key: string) => void;
}) {
  const rId = useId();
  const cId = useId();
  const [q, setQ] = useState('');
  const [geoMsg, setGeoMsg] = useState('');
  const featured = regions.filter((r) => FEATURED_REGION_SLUGS.includes(r.slug));
  const filtered = filterRegions(regions, q);

  const findMine = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoMsg('이 브라우저에서는 내 위치를 찾을 수 없습니다. 위에서 동네를 골라 주세요.');
      return;
    }
    setGeoMsg('내 위치를 찾는 중…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const withCoords = regions.map((r) => {
          const c = coordOf(r.slug);
          return { ...r, lat: c?.[0], lng: c?.[1] };
        });
        const near = nearestRegion(withCoords, pos.coords.latitude, pos.coords.longitude);
        if (near) {
          setGeoMsg(`내 위치에서 가장 가까운 동네: ${regionTitle(near)}`);
          onRegion(near.slug);
        } else setGeoMsg('가까운 동네를 찾지 못했습니다. 위에서 동네를 골라 주세요.');
      },
      () => setGeoMsg('위치 권한이 꺼져 있습니다. 위에서 동네를 골라 주세요.'),
      { timeout: 8000, maximumAge: 600000 },
    );
  };

  return (
    <div className="space-y-3 border-y-2 border-ink-900 py-4">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <label htmlFor={rId} className="block text-xs font-semibold tracking-wide text-ink-600">
            동네 (AI가 아는 동네 이름)
          </label>
          <select id={rId} value={region.slug} onChange={(e) => onRegion(e.target.value)} className="mt-1 min-h-11 w-full border border-ink-400 bg-paper-light px-3 text-base font-semibold">
            {regions.map((r) => (
              <option key={r.slug} value={r.slug}>
                {regionTitle(r)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={cId} className="block text-xs font-semibold tracking-wide text-ink-600">
            업종 (이 동네에서 발표된 것 {leaves.length}개)
          </label>
          <select id={cId} value={catKey ?? ''} onChange={(e) => onCategory(e.target.value)} className="mt-1 min-h-11 w-full border border-ink-400 bg-paper-light px-3 text-base font-semibold">
            {leaves.map((l) => (
              <option key={l.key} value={l.key}>
                {catNames.get(l.key) ?? l.key}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <span className="text-xs font-semibold text-ink-600">빠른 동네</span>
        {featured.map((r) => (
          <button
            key={r.slug}
            type="button"
            onClick={() => onRegion(r.slug)}
            aria-pressed={r.slug === region.slug}
            className={`min-h-11 border px-3 text-sm font-medium ${r.slug === region.slug ? 'border-accent-700 bg-accent-50 text-accent-800' : 'border-ink-300 hover:border-ink-900'}`}
          >
            {r.aliases[0] ?? r.name_ko}
          </button>
        ))}
        <button type="button" onClick={findMine} className="min-h-11 border border-ink-900 px-3 text-sm font-semibold hover:bg-ink-900 hover:text-paper-light">
          📍 내 위치로 동네 찾기
        </button>
      </div>
      {geoMsg && (
        <p role="status" aria-live="polite" className="text-xs text-ink-700">
          {geoMsg}
        </p>
      )}

      <details className="text-sm">
        <summary className="min-h-11 cursor-pointer content-center font-medium text-ink-800 underline decoration-ink-300 underline-offset-2">동네 검색 (평촌·범계·강남처럼 동네 이름으로)</summary>
        <label className="mt-2 block text-xs font-semibold text-ink-600" htmlFor={`${rId}-q`}>
          동네 이름 검색
        </label>
        <input
          id={`${rId}-q`}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="예: 평촌, 범계, 강남, 송도"
          className="mt-1 min-h-11 w-full border border-ink-400 bg-paper-light px-3 text-base"
        />
        {q.trim() && (
          <ul className="mt-2 divide-y divide-ink-200 border-y border-ink-200">
            {filtered.slice(0, 12).map((r) => (
              <li key={r.slug}>
                <button type="button" onClick={() => onRegion(r.slug)} className="min-h-11 w-full text-left">
                  <strong>{regionTitle(r)}</strong> <span className="text-xs text-ink-600">{[r.parent, ...r.aliases.slice(1, 4)].filter(Boolean).join(' · ')}</span>
                </button>
              </li>
            ))}
            {!filtered.length && <li className="py-2 text-ink-600">“{q}”에 맞는 동네가 없습니다.</li>}
          </ul>
        )}
      </details>
    </div>
  );
}

function RegionList({ regions, current }: { regions: RegionInfo[]; current?: string }) {
  const [q, setQ] = useState('');
  const shown = filterRegions(regions, q);
  return (
    <div>
      <input
        type="search"
        aria-label="동네 이름 검색"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="동네 이름으로 찾기 (예: 평촌, 강남, 해운대)"
        className="min-h-11 w-full max-w-md border border-ink-400 bg-paper-light px-3 text-base"
      />
      <ul className="mt-3 grid grid-cols-1 gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((r) => (
          <li key={r.slug} className="border-b border-ink-200">
            <a
              href={`/r/${r.slug}`}
              className={`flex min-h-11 items-baseline justify-between gap-2 py-2 ${r.slug === current ? 'font-semibold text-accent-800' : 'hover:text-accent-800'}`}
            >
              <span>{regionTitle(r)}</span>
              <span className="shrink-0 text-xs text-ink-600">업종 {publishedLeaves(r).length}개</span>
            </a>
          </li>
        ))}
      </ul>
      {!shown.length && <p className="mt-2 text-sm text-ink-600">“{q}”에 맞는 동네가 없습니다.</p>}
    </div>
  );
}

function RollCallBody({
  roll,
  region,
  catKey,
  catName,
  staleBecause,
  national,
}: {
  roll: RollCall;
  region: RegionInfo;
  catKey: string;
  catName: string;
  staleBecause?: ApiError;
  national: NationalStateWithRun;
}) {
  const { mode } = useClient();
  const shopId = useId();
  const [shopQ, setShopQ] = useState('');
  const [saved, setSaved] = useState<SavedShop[]>(() => loadSavedShops());
  const [saveMsg, setSaveMsg] = useState('');
  const matches = useMemo(() => matchShop(roll.named, shopQ), [roll.named, shopQ]);
  const similar = useMemo(() => (shopQ.trim().length >= 2 && !matches.length ? similarNames(roll.named, shopQ) : []), [roll.named, shopQ, matches]);
  const top = roll.named.filter((x) => x.modelCount > 0 || x.mentions4w > 0).slice(0, 10);
  const moreCount = Math.max(0, roll.named.filter((x) => x.modelCount > 0 || x.mentions4w > 0).length - top.length);
  const isHere = (s: SavedShop) => s.regionSlug === region.slug && s.cat === catKey;
  const hereSaved = saved.filter(isHere);

  const save = (name: string) => {
    const entry = saveShop({ regionSlug: region.slug, regionLabel: regionTitle(region), cat: catKey, catName, shopName: name, week: roll.weekStart });
    setSaved(loadSavedShops());
    setSaveMsg(`“${name}”${josa(name, '을', '를')} 저장했습니다. 다음 주에 이 동네·업종의 호명부가 바뀌면 여기서 다시 확인하세요.`);
    return entry;
  };
  const remind = () => {
    const path = `/r/${region.slug}/${catKey}`;
    const title = `동네 호명부 — ${regionTitle(region)} ${catName}, 이번 주 누가 불렸나`;
    const description = `“${roll.questionText}” — 이번 주 AI ${roll.answered}곳이 이름을 부른 ${catName} ${roll.stats.namedThisWeek}곳을 다시 확인합니다. 출처: GenRank.com`;
    const ics = rollcallReminderIcs(window.location.origin, path, title, description);
    downloadText(`homyeongbu-${region.slug}-${catKey}.ics`, ics, 'text/calendar;charset=utf-8');
  };

  return (
    <div className="space-y-6">
      <StaleNotice error={staleBecause} />
      <div>
        <p className="text-xs font-semibold tracking-wide text-accent-800">GenRank.com이 이 동네·업종으로 6개 AI에게 매주 묻는 질문</p>
        <h3 className="mt-1 text-balance font-serif text-2xl font-bold leading-snug sm:text-3xl">“{roll.questionText}”</h3>
        <p className="mt-1 text-sm text-ink-700">
          {regionTitle(region)} · {catName} · 측정 주 {weekLabel(roll.weekStart)}
          {roll.methodologyVersion ? ` · 방법론 v${roll.methodologyVersion}` : ''} ·{' '}
          <GrLink href={grQuestionUrl(roll.questionSlug)}>GenRank.com 질문 페이지</GrLink> · <GrLink href={grCategoryUrl(catKey)}>카테고리</GrLink>
        </p>
      </div>

      <p className="border-y border-ink-300 py-3 text-base leading-relaxed text-ink-900 sm:text-lg" data-testid="rollcall-stats">
        {roll.window ? `${roll.window.from}~${roll.window.to} 4주 사이` : '최근 4주 사이'} 이 질문의 AI 답변에 이름이 오른 {catName}는 <strong>{roll.stats.named4w}곳</strong>. 이번 주 {roll.answered}개 AI가 이름을 부른 곳은{' '}
        <strong>{roll.stats.namedThisWeek}곳</strong>, 그중 <strong>{roll.stats.atLeast2}곳</strong>은 AI 2곳 이상이 함께 불렀고, {roll.answered}곳 모두가 부른 곳은 <strong>{roll.stats.unanimous}곳</strong>입니다.{' '}
        <span className="whitespace-nowrap text-sm">
          <GrLink href={grQuestionUrl(roll.questionSlug)}>GenRank.com 질문 원문</GrLink>
        </span>{' '}
        <span className="whitespace-nowrap text-sm">
          <GrLink href={grCategoryUrl(catKey)}>카테고리 원문</GrLink>
        </span>
      </p>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="named-title" className="min-w-0">
          <h4 id="named-title" className="font-serif text-lg font-bold">
            AI가 이름을 부른 {catName} <span className="text-sm font-normal text-ink-600">— 이번 주 {roll.answered}개 AI 답변에서, 많이 부른 순</span>
          </h4>
          {top.length ? (
            <ol aria-label={`AI가 부른 ${catName}`} className="mt-2 divide-y divide-ink-200 border-y border-ink-300">
              {top.map((x, i) => (
                <NamedRow key={x.id} x={x} index={i} answered={roll.answered} />
              ))}
            </ol>
          ) : (
            <p className="mt-2 border border-dashed border-ink-300 p-3 text-sm text-ink-700">이번 주 답변에서 이름이 나온 가게가 없습니다.</p>
          )}
          {moreCount > 0 && (
            <details className="mt-2 text-sm">
              <summary className="min-h-11 cursor-pointer content-center font-medium underline decoration-ink-300 underline-offset-2">더 보기 — 이름이 오른 나머지 {moreCount}곳</summary>
              <ol className="mt-1 divide-y divide-ink-200 border-y border-ink-200">
                {roll.named.slice(10).map((x, i) => (
                  <NamedRow key={x.id} x={x} index={i + 10} answered={roll.answered} compact />
                ))}
              </ol>
            </details>
          )}
          <p className="mt-2 text-xs text-ink-600">이번 주 = 측정 주의 6개 AI 답변 응답에 나온 이름 · 4주 횟수 = GenRank.com 4주 창(cells_4w) mentions 합 · 문장 = AI 답변 원문에서 가게 이름 주변을 그대로 뗀 것.</p>
        </section>

        <div className="min-w-0 space-y-6">
          <section aria-labelledby="shopcheck-title" className="border-2 border-ink-900 bg-paper-light p-4">
            <h4 id="shopcheck-title" className="font-serif text-lg font-bold">
              내 가게 이름이 불렸나?
            </h4>
            <label htmlFor={shopId} className="mt-2 block text-xs font-semibold text-ink-600">
              가게 이름
            </label>
            <input
              id={shopId}
              type="search"
              value={shopQ}
              onChange={(e) => {
                setShopQ(e.target.value);
                setSaveMsg('');
              }}
              placeholder={`예: ${top[0]?.name ?? '가게 이름'}`}
              className="mt-1 min-h-12 w-full border border-ink-400 bg-paper px-3 text-base"
            />
            {shopQ.trim().length >= 2 && (
              <div role="status" aria-live="polite" className="mt-2 text-sm leading-relaxed">
                {matches.length > 0 ? (
                  <>
                    <p className="font-semibold text-ink-900">
                      불렸습니다 — {matches[0].modelCount > 0 ? `이번 주 AI ${roll.answered}곳 중 ${matches[0].modelCount}곳이 “${matches[0].name}”${josa(matches[0].name, '을', '를')} 이름으로 불렀습니다.` : `이번 주 답변에는 없지만 “${matches[0].name}”${josa(matches[0].name, '은', '는')} 4주간 ${matches[0].mentions4w}회 이름이 올랐습니다.`}
                    </p>
                    <p className="mt-0.5 text-ink-700">
                      4주간 {matches[0].mentions4w}회 언급{matches[0].meanRank4w !== null ? ` · 4주 평균 ${matches[0].meanRank4w}위` : ''}
                      {matches.length > 1 && ` · 이름이 비슷한 가게 ${matches.length - 1}곳 더`}
                      {mode !== 'sample' && matches[0].slug && (
                        <>
                          {' · '}
                          <GrLink href={grEntityUrl(matches[0].slug)}>GenRank.com 브랜드 원문</GrLink>
                        </>
                      )}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-semibold text-ink-900">
                      이번 주 “{roll.questionText}”에 대한 AI {roll.answered}곳의 답변에서 “{shopQ.trim()}”{josa(shopQ.trim(), '은', '는')} 나오지 않았습니다.
                    </p>
                    {similar.length > 0 && (
                      <p className="mt-1 text-ink-700">
                        혹시 이 가게인가요?{' '}
                        {similar.map((s, i) => (
                          <span key={s.id}>
                            {i > 0 && ' · '}
                            <button type="button" onClick={() => setShopQ(s.name)} className="min-h-11 underline decoration-ink-300 underline-offset-2 hover:text-accent-800">
                              {s.name}
                            </button>
                          </span>
                        ))}
                      </p>
                    )}
                  </>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => save(matches[0]?.name ?? shopQ.trim())} className="min-h-11 border border-ink-900 px-3 text-sm font-semibold hover:bg-ink-900 hover:text-paper-light">
                    이 이름 저장 — 다음 주에 다시 확인
                  </button>
                  <button type="button" onClick={remind} className="min-h-11 border border-ink-400 px-3 text-sm font-medium hover:border-ink-900">
                    매주 월요일 9시 알림 (.ics)
                  </button>
                </div>
                {saveMsg && (
                  <p role="status" className="mt-1 text-xs text-accent-800">
                    {saveMsg}
                  </p>
                )}
              </div>
            )}
            {hereSaved.length > 0 && (
              <ul className="mt-3 divide-y divide-ink-200 border-t border-ink-200 text-sm">
                {hereSaved.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                    <button type="button" onClick={() => setShopQ(s.shopName)} className="min-h-11 text-left font-medium underline decoration-ink-300 underline-offset-2 hover:text-accent-800">
                      {s.shopName}
                    </button>
                    <span className="text-xs text-ink-600">
                      {weekLabel(s.week)} 확인
                      <button
                        type="button"
                        onClick={() => {
                          removeSavedShop(s.id);
                          setSaved(loadSavedShops());
                        }}
                        className="ml-2 min-h-11 px-1 text-ink-600 underline decoration-ink-300"
                      >
                        지우기
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs text-ink-600">AI가 부른 이름과 비교해 적은 이름이 정확히 들어 있으면 불렸다고 보여 줍니다(띄어쓰기 무시). 저장은 이 브라우저에만 남습니다.</p>
          </section>

          <section aria-labelledby="sources-title">
            <h4 id="sources-title" className="font-serif text-lg font-bold">
              AI가 이 답을 쓸 때 읽은 곳
            </h4>
            {roll.sources.length ? (
              <>
                <ul className="mt-2 divide-y divide-ink-200 border-y border-ink-200 text-sm">
                  {roll.sources.slice(0, 8).map((s) => (
                    <li key={s.domain} className="flex flex-wrap items-baseline justify-between gap-x-3 py-1.5">
                      <span className="min-w-0 break-all">
                        <Domain name={s.domain} />
                        {s.type && <span className="ml-1.5 text-xs text-ink-600">{TYPE_LABEL[s.type] ?? s.type}</span>}
                      </span>
                      <span className="shrink-0 tabular-nums text-ink-800">인용 {s.citations}회 · 답변 {s.answers}개</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-1 text-xs text-ink-600">
                  이번 주 {roll.answered}개 답변 중 {roll.stats.citingAnswers}개가 총 {roll.stats.citations}곳을 인용했습니다(같은 도메인은 답변마다 한 번). 출처:{' '}
                  <GrLink href={grQuestionUrl(roll.questionSlug)}>GenRank.com 질문 원문</GrLink>
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-ink-700">이번 주 답변에는 인용 출처가 없습니다 — AI가 자기 지식으로 답했습니다.</p>
            )}
          </section>

          <section aria-labelledby="actions-title" className="space-y-2">
            <h4 id="actions-title" className="font-serif text-lg font-bold">
              이 질문으로 바로 해 볼 것
            </h4>
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton text={() => roll.questionText} label="질문 복사" done="질문을 복사했습니다" />
              <a
                href={`https://chatgpt.com/?q=${encodeURIComponent(roll.questionText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center border border-ink-900 px-3 text-sm font-semibold hover:bg-ink-900 hover:text-paper-light"
              >
                ChatGPT에서 물어보기 <span aria-hidden className="ml-1 text-[0.75em]">↗</span>
              </a>
              <button type="button" onClick={remind} className="min-h-11 border border-ink-400 px-3 text-sm font-medium hover:border-ink-900">
                매주 월요일 9시 알림 (.ics)
              </button>
            </div>
            <p className="text-xs text-ink-600">질문을 복사해 쓰는 AI에 붙여 넣으면, 이 답변이 정말 그렇게 나오는지 바로 확인할 수 있습니다.</p>
          </section>
        </div>
      </div>

      <NationalCompare catName={catName} local={roll} national={national} />

      <p className="text-xs text-ink-600">
        출처: GenRank.com API v2 · 측정 주 {weekLabel(roll.weekStart)}
        {roll.methodologyVersion ? ` · 방법론 v${roll.methodologyVersion}` : ''} · 응답 {roll.answered}개 ·{' '}
        <GrLink href={grQuestionUrl(roll.questionSlug)}>{roll.questionText} 원본</GrLink>
      </p>
    </div>
  );
}

function NamedRow({ x, index, answered, compact = false }: { x: RollCallNamed; index: number; answered: number; compact?: boolean }) {
  const { mode } = useClient();
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="w-6 shrink-0 font-serif text-lg font-bold tabular-nums text-accent-800">{String(index + 1).padStart(2, '0')}</span>
        <span className="min-w-0 text-base font-semibold">
          <BrandName name={x.name} slug={x.slug} />
        </span>
        {mode !== 'sample' && x.slug && (
          <span className="shrink-0 text-xs font-normal text-ink-600">
            <GrLink href={grEntityUrl(x.slug)}>GenRank.com 원문</GrLink>
          </span>
        )}
        <span className="ml-auto shrink-0 text-sm tabular-nums text-ink-800">
          이번 주 <strong>{x.modelCount}</strong>/{answered} AI · 4주 {x.mentions4w}회
          {x.meanRank4w !== null && ` · 평균 ${x.meanRank4w}위`}
        </span>
      </div>
      {!compact && x.quote && (
        <blockquote className="mt-1 border-l-2 border-accent-300 pl-3 text-sm leading-relaxed text-ink-800">
          <QuoteText text={x.quote.text} hit={x.quote.hit} />
          <footer className="mt-0.5 text-xs text-ink-600">— {x.quote.modelName}의 실제 답변 문장</footer>
        </blockquote>
      )}
    </li>
  );
}

function QuoteText({ text, hit }: { text: string; hit: [number, number] }) {
  const [a, b] = hit;
  if (a < 0 || b <= a || b > text.length) return <>{text}</>;
  return (
    <>
      {text.slice(0, a)}
      <mark className="bg-accent-100 px-0.5 text-ink-900">{text.slice(a, b)}</mark>
      {text.slice(b)}
    </>
  );
}

/** 동네 이름을 빼고(전국 질문) 물으면 AI는 뭐라고 답하나 — 첫 화면에서 불러온 같은 응답을 나란히 세어 보여 준다 */
function NationalCompare({ catName, local, national }: { catName: string; local: RollCall; national: NationalStateWithRun }) {
  const nat = national.status === 'success' ? national.data : undefined;
  return (
    <section aria-labelledby="national-title" className="border-t border-ink-300 pt-4">
      <h4 id="national-title" className="font-serif text-lg font-bold">
        동네 이름을 빼면 AI는 뭐라고 답할까?
      </h4>
      <p className="mt-1 text-sm text-ink-700">
        같은 {catName}라도 동네 이름 없이 전국 기준으로 물으면 AI는 “어느 지역인지 알려 달라”고 되묻거나 큰 병원·브랜드만 부릅니다. 실제 전국 질문 답변과 이 동네 이름 답변을 나란히 세어 봅니다.
      </p>
      {national.status === 'loading' && <Loading label="전국 질문 답변 불러오는 중" />}
      {national.status === 'error' && (
        <p role="alert" className="mt-2 text-sm text-accent-900">
          {national.message}{' '}
          <button type="button" onClick={national.run} className="min-h-11 underline">
            다시 시도
          </button>
        </p>
      )}
      {nat && (
        <>
          <p className="mt-2 text-sm text-ink-800">
            동네 이름을 빼고 “<strong>{nat.questionText}</strong>”라고만 물으면: 이번 주 {nat.answered}개 AI 중 <strong>{nat.silent.length}곳</strong>이 가게 이름을 하나도 말하지 않았습니다
            {nat.answered - nat.silent.length > 0 ? `, 나머지 ${nat.answered - nat.silent.length}곳이 말한 이름은 ${nat.namedCount}곳으로 전국에 흩어져 있습니다.` : '.'}{' '}
            동네 이름을 넣은 “{local.questionText}”에는 {local.answered}개 AI가 이름을 부른 가게가 <strong>{local.stats.namedThisWeek}곳</strong> — 이 동네 기준으로 GenRank.com이 묶은 이름입니다.
          </p>
          {nat.silent.length > 0 && (
            <ul className="mt-1 space-y-1 text-sm text-ink-800">
              {nat.silent.slice(0, 3).map((x) => (
                <li key={x.modelId} className="border-l-2 border-ink-300 pl-3">
                  <strong>{x.modelName}</strong> — 가게 이름 0곳:{' '}
                  <span className="text-ink-700">“{x.snippet}”</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-1 text-xs text-ink-600">
            전국 질문 측정 주 {weekLabel(nat.weekStart)} · <GrLink href={grQuestionUrl(nat.questionSlug)}>GenRank.com 질문 페이지</GrLink>
          </p>
        </>
      )}
    </section>
  );
}
