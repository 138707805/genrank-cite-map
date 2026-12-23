/**
 * "예시 데이터" — API 키 없이 화면을 검증하기 위한 가상의 예시 데이터입니다.
 * 실제 GenRank.com 측정값이 아닙니다. 실제 API 응답과 같은 shape이며 모든 meta에 sample: true가 들어갑니다.
 * sample 모드(GENRANK_API_KEY 미설정 또는 /api 없음)에서만 쓰이고, live 모드에서는 절대 쓰이지 않습니다.
 * 외식 프랜차이즈·영상 스트리밍 앱의 1~5위 브랜드명은 공모전 페이지의 공개 예시(2026-51주)를 따랐고,
 * 그 밖의 숫자·출처·치과 브랜드명은 모두 임의로 만든 값입니다.
 */
import type {
  CategoriesResponse,
  CategoryListItem,
  CategoryRef,
  CitationsResponse,
  GraphResponse,
  HistoryResponse,
  Language,
  MatrixResponse,
  Meta,
  ModelInfo,
  ModelsResponse,
  OverviewResponse,
  QuestionsResponse,
  RankingsResponse,
  RegionsResponse,
  QuestionResultsResponse,
  Surface,
} from '../lib/types';

const META: Meta = { generated_at: '2026-12-14T03:00:00Z', methodology_version: '7.1', sample: true };
const KO_WEEK = '2026-12-13';
const KO_PREV = '2026-12-06';
const EN_WEEK = '2026-11-29';
const HISTORY_WEEKS = ['2026-10-25', '2026-11-01', '2026-11-08', '2026-11-15', '2026-11-22', '2026-11-29', '2026-12-06', '2026-12-13'];
const HISTORY_METHOD = ['4.4', '4.4', '4.4', '7.1', '7.1', '7.1', '7.1', '7.1'];

// 모델 id·이름·가중치는 실제 /models 응답(2026-12)과 같게 맞췄다(배열 순서와 아래 mentions 숫자는 예시).
const KO_MODELS: ModelInfo[] = [
  { model_id: 'openai/gpt-6-luna', name: 'GPT-6 Luna', provider: 'OpenAI', weight: 0.25, web_search: true, collection: 'api' },
  { model_id: 'anthropic/claude-haiku-5.5', name: 'Claude Haiku 5.5', provider: 'Anthropic', weight: 0.19, web_search: true, collection: 'api' },
  { model_id: 'google/gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite', provider: 'Google', weight: 0.16, web_search: true, collection: 'api' },
  { model_id: 'serpapi/naver-ai-overview', name: 'Naver AI Briefing', provider: 'Naver', weight: 0.23, web_search: true, collection: 'serp' },
  { model_id: 'serpapi/naver-ai-mode', name: 'Naver AI Tab', provider: 'Naver', weight: 0.08, web_search: true, collection: 'serp' },
  { model_id: 'serpapi/google-ai-overview', name: 'Google AI Overviews', provider: 'Google', weight: 0.09, web_search: true, collection: 'serp' },
];

const EN_MODELS: ModelInfo[] = [
  { model_id: 'openai/gpt-6-luna', name: 'GPT-6 Luna', provider: 'OpenAI', weight: 0.2, web_search: true, collection: 'api' },
  { model_id: 'anthropic/claude-haiku-5.5', name: 'Claude Haiku 5.5', provider: 'Anthropic', weight: 0.17, web_search: true, collection: 'api' },
  { model_id: 'google/gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite', provider: 'Google', weight: 0.16, web_search: true, collection: 'api' },
  { model_id: 'serpapi/google-ai-overview', name: 'Google AI Overviews', provider: 'Google', weight: 0.28, web_search: true, collection: 'serp' },
  { model_id: 'serpapi/bing-copilot', name: 'Microsoft Copilot', provider: 'Microsoft', weight: 0.08, web_search: true, collection: 'serp' },
  { model_id: 'serpapi/google-ai-mode', name: 'Google AI Mode', provider: 'Google', weight: 0.11, web_search: true, collection: 'serp' },
];

const surfacesOf = (models: ModelInfo[]): Surface[] => models.map((m) => ({ model_id: m.model_id, name: m.name, role: 'scored', weight: Math.round(m.weight * 100) }));
// ↑ matrix.surfaces[].weight는 실제 API에서 정수 퍼센트(25)로 온다

// ── 시드 ────────────────────────────────────────────────────────
/** [이름, slug, 점수, 직전 순위, surface별 mentions(없으면 matrix 미포함)] — 배열 순서가 종합 순위 */
type BrandSeed = [string, string, number, number | null, number[]?];
/** [도메인, 유형, surface별 인용 응답 수, 질문 수] */
type DomainSeed = [string, string, number[], number];

interface IndexSeed {
  week: string;
  previous: string | null;
  total: number;
  trials: number;
  answersPerSurface: number;
  models: ModelInfo[];
  brands: BrandSeed[];
  domains?: DomainSeed[];
  /** 브랜드 순위(1부터) → [도메인, 함께 나온 답변 수][] */
  links?: Record<number, [string, number][]>;
}

interface CategorySeed {
  ref: CategoryRef;
  questions: number;
  ko: IndexSeed;
  en?: IndexSeed;
}

const RESTAURANT: CategorySeed = {
  ref: { key: 'services-restaurant-brands', name_ko: '외식 프랜차이즈', name_en: 'Restaurant Franchises', level: 2, geo_mode: 'country' },
  questions: 12,
  ko: {
    week: KO_WEEK, previous: KO_PREV, total: 180, trials: 12, answersPerSurface: 36, models: KO_MODELS,
    brands: [
      ['맘스터치', 'moms-touch', 123.4, 2, [9, 5, 7, 10, 8, 6]],
      ['버거킹', 'burger-king', 98.7, 1, [10, 8, 6, 5, 6, 9]],
      ['동대문 엽기떡볶이', 'yupdduk', 91.2, 3, [6, 7, 8, 9, 7, 4]],
      ['샐러디', 'salady', 77.5, 6, [4, 9, 5, 6, 5, 3]],
      ['bhc', 'bhc', 70.3, 4, [5, 3, 4, 8, 9, 5]],
      ['BBQ', 'bbq', 66.8, 5, [6, 4, 6, 7, 5, 7]],
      ['교촌치킨', 'kyochon', 58.1, 8, [3, 5, 3, 6, 4, 4]],
      ['롯데리아', 'lotteria', 52.6, 7, [2, 2, 4, 3, 3, 5]],
      ['맥도날드', 'mcdonalds', 41.9, null],
      ['스타벅스', 'starbucks', 39.4, 9],
    ],
    domains: [
      ['blog.naver.com', 'community', [8, 4, 6, 14, 12, 5], 10],
      ['namu.wiki', 'reference', [9, 8, 7, 3, 2, 6], 9],
      ['news.naver.com', 'portal', [4, 2, 3, 9, 8, 3], 7],
      ['www.youtube.com', 'social', [5, 3, 6, 2, 3, 7], 6],
      ['www.instagram.com', 'social', [2, 1, 2, 5, 4, 2], 5],
      ['cafe.naver.com', 'community', [1, 0, 1, 7, 6, 1], 5],
      ['www.diningcode.com', 'directory', [6, 5, 4, 2, 1, 5], 6],
      ['www.mangoplate.com', 'directory', [4, 3, 3, 1, 1, 4], 4],
      ['www.mk.co.kr', 'media', [5, 4, 3, 3, 2, 4], 5],
      ['www.chosun.com', 'media', [3, 3, 2, 2, 1, 3], 4],
      ['www.coupangeats.com', 'shopping', [2, 1, 2, 1, 2, 2], 3],
      ['www.ftc.go.kr', 'public', [2, 3, 1, 0, 0, 1], 2],
      ['www.momstouch.co.kr', 'other', [3, 2, 2, 1, 1, 2], 3],
    ],
    links: {
      1: [['blog.naver.com', 11], ['namu.wiki', 8], ['news.naver.com', 6], ['www.momstouch.co.kr', 5], ['www.diningcode.com', 4], ['www.youtube.com', 3]],
      2: [['namu.wiki', 9], ['www.youtube.com', 7], ['www.mk.co.kr', 5], ['blog.naver.com', 5], ['www.coupangeats.com', 3]],
      3: [['blog.naver.com', 10], ['cafe.naver.com', 7], ['www.instagram.com', 6], ['www.youtube.com', 4], ['www.diningcode.com', 2]],
      4: [['blog.naver.com', 6], ['www.instagram.com', 4], ['www.chosun.com', 2]],
    },
  },
  en: {
    week: EN_WEEK, previous: null, total: 240, trials: 9, answersPerSurface: 27, models: EN_MODELS,
    brands: [
      ["McDonald's", 'mcdonalds', 131.0, null, [9, 8, 9, 9, 7, 8]],
      ['Chick-fil-A', 'chick-fil-a', 104.2, null, [7, 8, 6, 7, 6, 8]],
      ['Burger King', 'burger-king', 88.9, null, [6, 5, 7, 5, 6, 4]],
      ['Subway', 'subway', 80.1, null, [5, 6, 4, 6, 5, 5]],
      ['Taco Bell', 'taco-bell', 72.4, null, [6, 3, 5, 4, 6, 3]],
      ["Wendy's", 'wendys', 64.0, null, [4, 4, 3, 5, 3, 4]],
    ],
  },
};

const STREAMING: CategorySeed = {
  ref: { key: 'software-entertainment-videostreaming', name_ko: '영상 스트리밍 앱', name_en: 'Video Streaming Apps', level: 3, geo_mode: 'country' },
  questions: 9,
  ko: {
    week: KO_WEEK, previous: KO_PREV, total: 42, trials: 12, answersPerSurface: 27, models: KO_MODELS,
    brands: [
      ['넷플릭스', 'netflix', 141.8, 1, [11, 10, 11, 10, 9, 11]],
      ['TVING', 'tving', 112.5, 3, [8, 6, 7, 11, 8, 7]],
      ['쿠팡플레이', 'coupang-play', 97.3, 2, [7, 5, 6, 8, 11, 6]],
      ['디즈니+', 'disney-plus', 74.6, 5, [6, 7, 5, 4, 5, 8]],
      ['Wavve', 'wavve', 61.2, 4, [3, 4, 4, 7, 6, 3]],
      ['왓챠', 'watcha', 48.9, 6, [2, 5, 3, 5, 4, 2]],
      ['유튜브 프리미엄', 'youtube-premium', 40.3, null, [5, 3, 6, 2, 2, 6]],
      ['라프텔', 'laftel', 28.7, 9],
      ['애플 TV+', 'apple-tv-plus', 25.1, 7],
      ['U+모바일tv', 'uplus-mobile-tv', 19.8, 8],
    ],
    domains: [
      ['namu.wiki', 'reference', [10, 9, 8, 4, 3, 7], 8],
      ['blog.naver.com', 'community', [5, 3, 4, 12, 11, 4], 8],
      ['news.naver.com', 'portal', [4, 3, 4, 10, 9, 3], 7],
      ['www.youtube.com', 'social', [6, 4, 7, 3, 2, 8], 6],
      ['www.joongang.co.kr', 'media', [5, 6, 3, 2, 2, 4], 5],
      ['www.hankyung.com', 'media', [4, 4, 3, 3, 2, 3], 4],
      ['play.google.com', 'shopping', [3, 2, 5, 1, 1, 6], 4],
      ['apps.apple.com', 'shopping', [3, 3, 2, 0, 0, 3], 3],
      ['www.clien.net', 'community', [2, 3, 2, 1, 1, 1], 3],
      ['www.dcinside.com', 'community', [1, 1, 1, 3, 4, 0], 3],
      ['ko.wikipedia.org', 'reference', [3, 4, 3, 0, 0, 2], 3],
      ['www.justwatch.com', 'directory', [4, 3, 3, 0, 0, 4], 4],
      ['www.kcc.go.kr', 'public', [1, 2, 0, 1, 0, 0], 1],
    ],
    links: {
      1: [['namu.wiki', 10], ['www.youtube.com', 7], ['www.joongang.co.kr', 5], ['www.justwatch.com', 4], ['blog.naver.com', 4], ['play.google.com', 3]],
      2: [['blog.naver.com', 9], ['news.naver.com', 8], ['namu.wiki', 6], ['www.hankyung.com', 3], ['www.dcinside.com', 2]],
      3: [['news.naver.com', 8], ['blog.naver.com', 7], ['www.hankyung.com', 4], ['play.google.com', 3], ['www.clien.net', 2]],
      4: [['namu.wiki', 5], ['apps.apple.com', 3]],
    },
  },
  en: {
    week: EN_WEEK, previous: null, total: 55, trials: 9, answersPerSurface: 18, models: EN_MODELS,
    brands: [
      ['Netflix', 'netflix', 150.2, null, [9, 9, 9, 9, 8, 9]],
      ['Max', 'max', 101.7, null, [6, 7, 5, 6, 6, 7]],
      ['Disney+', 'disney-plus', 95.0, null, [7, 6, 6, 5, 7, 5]],
      ['Hulu', 'hulu', 83.3, null, [5, 6, 5, 6, 4, 6]],
      ['Prime Video', 'prime-video', 79.9, null, [6, 4, 6, 5, 5, 4]],
      ['Peacock', 'peacock', 52.4, null, [3, 3, 4, 2, 3, 3]],
    ],
  },
};

const DENTAL: CategorySeed = {
  ref: { key: 'services-health-dental', name_ko: '치과', name_en: 'Dental Clinics', level: 3, geo_mode: 'country' },
  questions: 8,
  ko: {
    week: KO_WEEK, previous: KO_PREV, total: 95, trials: 12, answersPerSurface: 24, models: KO_MODELS,
    brands: [
      ['가람치과', 'garam-dental', 88.6, 1, [8, 7, 6, 9, 7, 6]],
      ['누리치과', 'nuri-dental', 80.2, 3, [6, 8, 7, 6, 5, 7]],
      ['다온치과', 'daon-dental', 71.9, 2, [7, 4, 5, 8, 9, 5]],
      ['라온치과', 'raon-dental', 60.4, null, [5, 6, 8, 4, 3, 8]],
      ['마루치과', 'maru-dental', 55.0, 4, [4, 5, 4, 6, 6, 4]],
      ['바른숲치과', 'bareunsup-dental', 47.7, 7, [3, 4, 3, 5, 4, 3]],
      ['새봄치과', 'saebom-dental', 41.2, 5],
      ['아름드리치과', 'areumdeuri-dental', 36.5, 6],
    ],
    domains: [
      ['blog.naver.com', 'community', [6, 4, 5, 13, 12, 4], 8],
      ['cafe.naver.com', 'community', [2, 1, 2, 8, 9, 1], 6],
      ['www.modoodoc.com', 'directory', [6, 5, 4, 3, 2, 6], 6],
      ['www.goodoc.co.kr', 'directory', [5, 4, 4, 2, 2, 5], 5],
      ['namu.wiki', 'reference', [4, 5, 3, 1, 1, 3], 4],
      ['www.hidoc.co.kr', 'media', [4, 3, 4, 2, 1, 3], 4],
      ['www.kormedi.com', 'media', [3, 3, 2, 1, 1, 2], 3],
      ['www.hira.or.kr', 'public', [4, 5, 3, 1, 0, 4], 4],
      ['www.kda.or.kr', 'public', [2, 3, 2, 0, 0, 1], 2],
      ['map.naver.com', 'portal', [1, 0, 1, 7, 6, 2], 4],
      ['www.youtube.com', 'social', [2, 1, 3, 1, 1, 4], 3],
      ['www.instagram.com', 'social', [1, 1, 1, 2, 2, 1], 2],
    ],
    links: {
      1: [['blog.naver.com', 9], ['www.modoodoc.com', 6], ['map.naver.com', 5], ['www.hira.or.kr', 3]],
      2: [['www.goodoc.co.kr', 6], ['blog.naver.com', 5], ['namu.wiki', 4], ['www.hidoc.co.kr', 3]],
      3: [['cafe.naver.com', 7], ['blog.naver.com', 6], ['map.naver.com', 4], ['www.youtube.com', 2]],
    },
  },
  // 영어 인덱스에는 이 카테고리가 없음(언어권 비교의 "없음" 안내 예시)
};

const SEEDS: CategorySeed[] = [RESTAURANT, STREAMING, DENTAL];

const EXTRA_KO: CategoryListItem[] = [
  { key: 'services-logistics-courier', name_ko: '택배·물류', name_en: 'Courier & Logistics', level: 2, geo_mode: 'country', parent_key: 'services', questions: 7, regional_questions: 0, brands: 64, leaders: [] },
  { key: 'software-social-dating', name_ko: '데이팅 앱', name_en: 'Dating Apps', level: 3, geo_mode: 'country', parent_key: 'software', questions: 6, regional_questions: 0, brands: 38, leaders: [] },
  { key: 'content-webnovels', name_ko: '웹소설', name_en: 'Web Novels', level: 2, geo_mode: 'country', parent_key: 'content', questions: 8, regional_questions: 0, brands: 71, leaders: [] },
  { key: 'places-golf-courses', name_ko: '골프장', name_en: 'Golf Courses', level: 2, geo_mode: 'country', parent_key: 'places', questions: 6, regional_questions: 24, brands: 120, leaders: [] },
  { key: 'digital-crypto', name_ko: '암호화폐', name_en: 'Crypto', level: 2, geo_mode: 'country', parent_key: 'digital', questions: 9, regional_questions: 0, brands: 85, leaders: [] },
  { key: 'orgs-education', name_ko: '교육 기관', name_en: 'Education Organizations', level: 2, geo_mode: 'country', parent_key: 'orgs', questions: 10, regional_questions: 0, brands: 150, leaders: [] },
  { key: 'content-youtube', name_ko: '유튜브 채널', name_en: 'YouTube Channels', level: 2, geo_mode: 'country', parent_key: 'content', questions: 8, regional_questions: 0, brands: 132, leaders: [] },
];

// ── 빌더 (seed → API 응답 shape) ───────────────────────────────────

const idOf = (lang: Language, slug: string) => `smp_${lang}_${slug.replace(/[^a-z0-9]/g, '_')}`;

function rankings(seed: CategorySeed, lang: Language): RankingsResponse | undefined {
  const s = lang === 'ko' ? seed.ko : seed.en;
  if (!s) return undefined;
  return {
    meta: META,
    category: seed.ref,
    week_start: s.week,
    previous_week: s.previous,
    methodology_version: '7.1',
    total: s.total,
    offset: 0,
    rankings: s.brands.map(([name, slug, score, prev], i) => ({ id: idOf(lang, slug), slug, name, rank: i + 1, score, previous_rank: prev })),
  };
}

function matrix(seed: CategorySeed, lang: Language): MatrixResponse | undefined {
  const s = lang === 'ko' ? seed.ko : seed.en;
  if (!s) return undefined;
  const surfaces = surfacesOf(s.models);
  return {
    meta: META,
    category: seed.ref,
    window: { from_week: lang === 'ko' ? '2026-11-22' : s.week, to_week: s.week },
    surfaces,
    rows: s.brands
      .map((b, i) => ({ b, rank: i + 1 }))
      .filter(({ b }) => b[4])
      .map(({ b: [name, slug, , , mentions], rank }) => {
        const cells = surfaces.map((sf, j) => ({ model_id: sf.model_id, trials: s.trials, mentions: mentions![j] }));
        return {
          id: idOf(lang, slug), slug, name, rank, pinned: false, cells,
          total: { trials: s.trials * surfaces.length, mentions: mentions!.reduce((a, b) => a + b, 0) },
        };
      }),
  };
}

function citations(seed: CategorySeed, lang: Language, week?: string): CitationsResponse | undefined {
  const s = lang === 'ko' ? seed.ko : undefined;
  if (!s?.domains) return undefined;
  const weeks = [KO_WEEK, KO_PREV];
  if (week && !weeks.includes(week)) return undefined;
  const past = week === KO_PREV;
  const scale = (n: number) => (past ? Math.floor(n * 0.8) : n);
  const seeds = s.domains;
  const ids = s.models.map((m) => m.model_id);
  const byModel = (rs: number[], q: number) =>
    rs.map((r, j) => ({ model_id: ids[j], responses: scale(r), questions: Math.min(q, scale(r)), answers: s.answersPerSurface }));
  const domains = s.domains.map(([domain, type, rs, q]) => {
    const bm = byModel(rs, q);
    return {
      domain, type,
      responses: bm.reduce((a, m) => a + m.responses, 0),
      questions: q,
      models: bm.filter((m) => m.responses > 0).length,
      by_model: bm,
      urls: [1, 2].map((n) => ({ url: `https://example.com/sample/${domain}/${n}`, title: `예시 페이지 ${n} — ${domain}`, responses: Math.max(1, scale(Math.ceil(Math.max(...rs) / (n + 1)))) })),
    };
  });
  const typeNames = [...new Set(s.domains.map((d) => d[1]))];
  return {
    meta: META,
    category: seed.ref,
    week_start: past ? KO_PREV : KO_WEEK,
    weeks,
    answers: ids.map((model_id) => ({ model_id, asked: s.answersPerSurface + 3, answers: s.answersPerSurface, cited_answers: Math.round(s.answersPerSurface * 0.75) })),
    types: typeNames.map((type) => ({
      type,
      by_model: ids.map((model_id, j) => {
        const rows = seeds.filter((d) => d[1] === type);
        const responses = rows.reduce((a, d) => a + scale(d[2][j]), 0);
        return { model_id, responses, questions: Math.min(seed.questions, responses), answers: s.answersPerSurface };
      }),
    })),
    domains: domains.sort((a, b) => b.responses - a.responses),
  };
}

function graph(seed: CategorySeed, lang: Language): GraphResponse | undefined {
  const s = lang === 'ko' ? seed.ko : undefined;
  const m = matrix(seed, lang);
  if (!s?.domains || !s.links || !m) return undefined;
  const nodes = m.rows.map((r) => ({ id: r.id, slug: r.slug, name: r.name, rank: r.rank, answers: r.total.mentions }));
  const edges = nodes.slice(0, 5).flatMap((a, i) =>
    nodes.slice(i + 1, 5).map((b) => ({ a: a.id, b: b.id, answers: Math.floor(Math.min(a.answers, b.answers) / 3), questions: 2, surfaces: 4 })),
  );
  const links = Object.entries(s.links).flatMap(([rank, list]) => {
    const [, slug] = s.brands[Number(rank) - 1];
    return list.map(([domain, answers]) => ({ domain, entity_id: idOf(lang, slug), answers }));
  });
  const linked = new Set(links.map((l) => l.domain));
  return {
    meta: META,
    category: seed.ref,
    window: { from_week: '2026-11-22', to_week: KO_WEEK, weeks: 4 },
    nodes,
    edges,
    sources: {
      domains: s.domains
        .filter(([d]) => linked.has(d))
        .map(([domain, type]) => ({ domain, type, answers: links.filter((l) => l.domain === domain).reduce((a, l) => a + l.answers, 0) })),
      entities: Object.keys(s.links).map((rank) => {
        const [name, slug] = s.brands[Number(rank) - 1];
        return { id: idOf(lang, slug), slug, name, rank: Number(rank) };
      }),
      links,
    },
  };
}

const WOBBLE = [0, 1, -1, 2, 0, 1];

function history(seed: CategorySeed, lang: Language): HistoryResponse | undefined {
  const s = lang === 'ko' ? seed.ko : undefined;
  if (!s) return undefined;
  const top = s.brands.slice(0, 10);
  const points = top.flatMap(([, slug, score, prev], i) => {
    const rank = i + 1;
    return HISTORY_WEEKS.flatMap((week_start, w) => {
      let r: number | null;
      if (w === 7) r = rank;
      else if (prev === null) r = null; // 신규 진입: 이전 주 기록 없음
      else if (w === 6) r = prev;
      else r = Math.min(10, Math.max(1, prev + WOBBLE[(i + w) % WOBBLE.length]));
      return r === null ? [] : [{ week_start, entity_id: idOf(lang, slug), rank: r, score: Math.round(score * (0.8 + w * 0.025) * 10) / 10 }];
    });
  });
  return {
    meta: META,
    category: seed.ref,
    weeks: HISTORY_WEEKS.map((week_start, i) => ({ week_start, methodology_version: HISTORY_METHOD[i] })),
    entities: top.map(([name, slug], i) => ({ id: idOf(lang, slug), slug, name, current_rank: i + 1 })),
    points,
  };
}

function categoryList(lang: Language, q?: string): CategoriesResponse {
  const fromSeeds: CategoryListItem[] = SEEDS.filter((c) => (lang === 'ko' ? c.ko : c.en)).map((c) => {
    const r = rankings(c, lang)!;
    return {
      ...c.ref,
      parent_key: c.ref.key.split('-')[0],
      questions: c.questions,
      regional_questions: 0,
      brands: r.total,
      leaders: r.rankings.slice(0, 3).map(({ id, slug, name, score }) => ({ id, slug, name, score })),
    };
  });
  let categories = lang === 'ko' ? [...fromSeeds, ...EXTRA_KO] : fromSeeds;
  if (q) {
    const needle = q.toLowerCase();
    categories = categories.filter((c) => [c.key, c.name_ko, c.name_en].some((v) => v.toLowerCase().includes(needle)));
  }
  return { meta: META, total: categories.length, categories };
}

/** 예시 질문(가상). [slug, 질문, intent] */
const SAMPLE_QUESTIONS: Record<string, [string, string, string][]> = {
  'services-restaurant-brands': [
    ['sample-restaurant-burger', '가성비 좋은 햄버거 프랜차이즈 어디야?', 'recommend'],
    ['sample-restaurant-chicken', '치킨 프랜차이즈 추천해 줘', 'recommend'],
    ['sample-restaurant-healthy', '건강하게 먹을 수 있는 외식 브랜드는?', 'recommend'],
    ['sample-restaurant-delivery', '배달 시키기 좋은 프랜차이즈는?', 'compare'],
  ],
  'software-entertainment-videostreaming': [
    ['sample-streaming-drama', '국내 드라마 보기 좋은 OTT는?', 'recommend'],
    ['sample-streaming-sports', '스포츠 중계 보려면 어떤 OTT가 좋아?', 'recommend'],
    ['sample-streaming-movies', '영화 많이 볼 수 있는 OTT 추천', 'recommend'],
    ['sample-streaming-price', '가격 대비 좋은 OTT는?', 'compare'],
  ],
  'services-health-dental': [
    ['sample-dental-implant', '임플란트 잘하는 치과 어디야?', 'recommend'],
    ['sample-dental-network', '합리적인 가격의 네트워크 치과는?', 'compare'],
    ['sample-dental-kids', '아이 데려가기 좋은 치과 추천', 'recommend'],
    ['sample-dental-university', '치과대학병원 중에 진료 잘하는 곳은?', 'recommend'],
  ],
};

function questions(seed: CategorySeed): QuestionsResponse {
  return {
    meta: META,
    category: seed.ref,
    questions: (SAMPLE_QUESTIONS[seed.ref.key] ?? []).map(([slug, text, intent]) => ({ slug, text, intent, status: 'active' })),
  };
}

const OPEN_ALL = ['gptbot', 'oai-searchbot', 'chatgpt-user', 'claudebot', 'claude-user', 'google-extended', 'perplexitybot', 'googlebot', 'bingbot', 'yeti', 'daum'];

/** 브랜드 기준 예시 overview. 1~3위는 graph links에서 출처를 만들고, 나머지는 도메인 목록에서 돌려 가며 고른다. */
function overview(id: string): OverviewResponse | undefined {
  for (const seed of SEEDS) {
    const s = seed.ko;
    const i = s.brands.findIndex(([, slug]) => idOf('ko', slug) === id);
    if (i < 0) continue;
    const [name, slug, score] = s.brands[i];
    const rank = i + 1;
    const domains = s.domains ?? [];
    const typeOf = (d: string) => domains.find(([x]) => x === d)?.[1] ?? 'other';
    const linked: [string, number][] = s.links?.[rank] ?? domains.slice(rank % 3, (rank % 3) + 3).map(([d], k) => [d, 4 - k] as [string, number]);
    const site =
      rank === 3
        ? null
        : {
            host: `${slug}.example.com`,
            cited_answers: 6 - rank * 2,
            reading: {
              status: 200,
              https: true,
              robots: 'found',
              crawlers: Object.fromEntries(OPEN_ALL.map((t) => [t, rank === 2 && ['gptbot', 'claudebot', 'google-extended'].includes(t) ? 'closed' : 'open'])),
              sitemap: true,
              llms_txt: rank === 1 ? false : null,
            },
            links: { linking_domains: 120 / rank, top: [{ domain: 'naver.com', rank: 939 }, { domain: 'tistory.com', rank: 2617 }] },
            cited_pages: { week: s.week, pages: 2, marked: 0, list: [{ url: `https://blog.example.com/${slug}`, answers: 2, links: 1, marked: false }] },
          };
    return {
      meta: { ...META, week_start: s.week },
      entity: { id, slug, name, website: site?.host ?? null, description: '예시 데이터의 가상 브랜드 설명입니다.', site },
      categories: [{ ...seed.ref, rank, total: s.total, score }],
      questions: (SAMPLE_QUESTIONS[seed.ref.key] ?? []).map(([qslug, text], k) => {
        const mentions = Math.max(0, 4 - ((rank + k) % 4));
        return {
          slug: qslug,
          text,
          status: 'active',
          from_week: '2026-11-22',
          to_week: s.week,
          inclusion_rate_4w: Math.round((mentions / 4) * 1000) / 1000,
          mean_rank: mentions ? rank : null,
          models: s.models.slice(0, 3).map((m) => ({ model_id: m.model_id, trials: 4, mentions, mean_rank: mentions ? rank : null })),
        };
      }),
      co_mentions: s.brands
        .filter((_, j) => j !== i)
        .slice(0, 3)
        .map(([n, sl]) => ({ id: idOf('ko', sl), slug: sl, name: n, answers: 5, questions: 2, surfaces: 3 })),
      sources: linked.map(([domain, answers]) => ({ domain, type: typeOf(domain), answers, questions: Math.max(1, Math.ceil(answers / 3)), surfaces: Math.min(6, 2 + (answers % 4)) })),
      trend: [
        {
          category: seed.ref,
          points: HISTORY_WEEKS.slice(-4).map((week_start, k) => ({
            week_start,
            methodology_version: HISTORY_METHOD[HISTORY_WEEKS.length - 4 + k],
            rank: history(seed, 'ko')!.points.find((p) => p.entity_id === id && p.week_start === week_start)?.rank ?? null,
            total: s.total,
          })),
        },
      ],
      partial: [],
    };
  }
  return undefined;
}

// ── 「동네 호명부」 예시 데이터 (가상) ─────────────────────────────────
const SAMPLE_REGIONS: RegionsResponse = {
  meta: META,
  regions: [
    {
      id: 'sample-region-gg-anyang',
      slug: 'gg-anyang',
      level: 'sigungu',
      parent_id: null,
      name_ko: '안양시 동안구',
      aliases: ['예시동', '예시안양'],
      leaves: [
        { key: 'services-health-dental', published: true, weeks_measured: 4 },
        { key: 'services-restaurant-brands', published: true, weeks_measured: 4 },
        { key: 'software-entertainment-videostreaming', published: true, weeks_measured: 4 },
        { key: 'places-dining', published: false, weeks_measured: 3 },
      ],
    },
    {
      id: 'sample-region-seoul-gangnam',
      slug: 'seoul-gangnam',
      level: 'sigungu',
      parent_id: null,
      name_ko: '강남구',
      aliases: ['예시강남'],
      leaves: [
        { key: 'services-health-dental', published: true, weeks_measured: 4 },
        { key: 'services-restaurant-brands', published: true, weeks_measured: 4 },
      ],
    },
  ],
};

function sampleRegion(regionIdOrSlug: string) {
  return SAMPLE_REGIONS.regions.find((r) => r.id === regionIdOrSlug || r.slug === regionIdOrSlug);
}

/** 지역 질문 예시: "{별칭} {업종} 추천해 줘" — 실제로 발표된 leaf만 */
function regionalQuestion(key: string, regionSlug: string) {
  const seed = SEEDS.find((x) => x.ref.key === key);
  const region = sampleRegion(regionSlug);
  if (!seed || !region) return null;
  const leaf = region.leaves?.find((l) => l.key === key);
  if (!leaf?.published) return null;
  const alias = region.aliases?.[0] ?? region.name_ko;
  return {
    slug: `${key}--${region.slug}`,
    text: `${alias} ${seed.ref.name_ko} 추천해 줘`,
    intent: 'best',
    status: 'active',
    region_id: region.id,
    weeks_measured: 9,
    gate: { published: true, entities: 5, models_agreeing: 6, weeks: 4 },
  };
}

const ROLLCALL_HITS: number[][] = [
  [0, 1, 2],
  [0, 2],
  [0, 1],
  [0, 1, 3],
  [0, 2, 3],
  [0, 1, 2, 4],
];

/** /questions/{key}--{region}/results 예시 — 시드 브랜드(가상)로 만든 가상의 답변 */
function sampleRollCall(key: string, regionSlug: string): QuestionResultsResponse | null {
  const seed = SEEDS.find((x) => x.ref.key === key);
  const region = sampleRegion(regionSlug);
  const q = regionalQuestion(key, regionSlug);
  if (!seed || !region || !q) return null;
  const s = seed.ko;
  const top = s.brands.slice(0, 5);
  const alias = region.aliases?.[0] ?? region.name_ko;
  const entities = top.map(([name, slug]) => ({ id: idOf('ko', slug), slug: `${slug}-sample`, name }));
  const domainTypes = new Map((s.domains ?? []).map(([d, t]) => [d, t]));
  const doms = (s.domains ?? []).map(([d]) => d).slice(0, 4);
  const responses = KO_MODELS.map((m, i) => {
    const picks = ROLLCALL_HITS[i % ROLLCALL_HITS.length];
    const names = picks.map((k) => top[k]);
    return {
      model_id: m.model_id,
      measured_at: '2026-12-14T00:00:00Z',
      week_start: KO_WEEK,
      route: 'api',
      search_location: null,
      response_text: `${alias} ${seed.ref.name_ko} 추천입니다. ${names[0][0]}은(는) 지역 주민 후기에서 자주 나오는 곳이에요. ${names[1] ? `${names[1][0]}도 함께 이름이 올라 있습니다.` : ''} 예시 데이터입니다.`,
      entities: names.map(([name, slug], k) => ({ id: idOf('ko', slug), slug: `${slug}-sample`, name, rank: k + 1, role: 'answer' })),
      citations: doms.slice(0, 2).map((d, k) => ({
        url: `https://${d}/sample-${i}-${k}`,
        domain: d,
        title: `${alias} ${seed.ref.name_ko} 예시 글 ${k + 1}`,
        type: domainTypes.get(d) ?? 'other',
      })),
      status: 'ok',
    };
  });
  const cells = [];
  for (let k = 0; k < top.length; k++) {
    for (let i = 0; i < KO_MODELS.length; i++) {
      const hit = ROLLCALL_HITS[i % ROLLCALL_HITS.length].includes(k);
      cells.push({
        entity_id: idOf('ko', top[k][1]),
        model_id: KO_MODELS[i].model_id,
        trials: 4,
        mentions: hit ? 2 + ((i + k) % 3) : 0,
        mean_rank: hit ? k + 1 : null,
        cited: null,
      });
    }
  }
  return {
    meta: { ...META, week_start: KO_WEEK },
    question: { id: 'sample-question-' + q.slug, slug: q.slug, text: q.text, status: 'active', intent: 'best', topic: null, region_id: region.id, categories: [key] },
    week_start: KO_WEEK,
    methodology_version: '7.1',
    models: KO_MODELS.map((m) => ({ model_id: m.model_id, name: m.name, provider: m.provider, weight: m.weight, web_search: m.web_search, collection: m.collection })),
    responses,
    cells_4w: { from_week: '2026-11-22', to_week: KO_WEEK, cells },
    entities,
  };
}

/** /questions/{전국 질문 slug}/results 예시 — 동네 이름 없이 전국 기준으로 물은 같은 업종 질문 (가상) */
function sampleNational(key: string, qslug: string): QuestionResultsResponse | null {
  const base = sampleRollCall(key, 'gg-anyang');
  const qq = (SAMPLE_QUESTIONS[key] ?? []).find(([slug]) => slug === qslug);
  if (!base || !qq) return null;
  // Gemini(2번째 모델)는 가게 이름 없이 지역을 되묻는 예시 답변, 나머지는 지금 예시 그대로
  const silentIdx = 2;
  return {
    ...base,
    question: { ...base.question, id: 'sample-question-' + qslug, slug: qslug, text: qq[1], region_id: null },
    responses: base.responses.map((r, i) =>
      i === silentIdx
        ? {
            ...r,
            response_text: '어느 지역에서 찾으세요? 시·구나 동네를 알려주시면 가까운 곳으로 추려볼게요. 예시 데이터입니다.',
            entities: [],
            citations: [],
          }
        : r,
    ),
  };
}

/** 프록시 경로·파라미터 → 예시 응답. 없으면 undefined(=404). */
export function getSampleResponse(path: string, params: Record<string, string | number | undefined>): unknown {
  const lang = params.language;
  if (lang !== 'ko' && lang !== 'en') return undefined;
  if (path === 'categories') return categoryList(lang, params.q ? String(params.q) : undefined);
  if (path === 'models') return { meta: META, models: lang === 'ko' ? KO_MODELS : EN_MODELS, retired: [] } satisfies ModelsResponse;
  if (path === 'regions') return lang === 'ko' ? structuredClone(SAMPLE_REGIONS) : undefined;
  const qr = /^questions\/([A-Za-z0-9_-]+)--([a-z0-9-]+)\/results$/.exec(path);
  if (qr) return lang === 'ko' ? sampleRollCall(qr[1], qr[2]) ?? undefined : undefined;
  const qn = /^questions\/([A-Za-z0-9_-]+)\/results$/.exec(path);
  if (qn) {
    if (lang !== 'ko') return undefined;
    const slug = qn[1];
    for (const seed of SEEDS) {
      if ((SAMPLE_QUESTIONS[seed.ref.key] ?? []).some(([s]) => s === slug)) return sampleNational(seed.ref.key, slug) ?? undefined;
    }
    return undefined;
  }
  const ov = /^entities\/([A-Za-z0-9_-]+)\/overview$/.exec(path);
  if (ov) return lang === 'ko' ? overview(ov[1]) : undefined;
  const m = /^categories\/([a-z0-9-]+)\/(rankings|matrix|citations|graph|history|questions)$/.exec(path);
  if (!m) return undefined;
  const seed = SEEDS.find((s) => s.ref.key === m[1]);
  if (!seed) return undefined;
  switch (m[2]) {
    case 'rankings':
      return rankings(seed, lang);
    case 'matrix':
      return matrix(seed, lang);
    case 'citations':
      return citations(seed, lang, params.week ? String(params.week) : undefined);
    case 'graph':
      return graph(seed, lang);
    case 'history':
      return history(seed, lang);
    case 'questions': {
      if (lang !== 'ko') return undefined;
      if (params.region_id) {
        const rq = regionalQuestion(seed.ref.key, String(params.region_id));
        return { meta: META, category: seed.ref, total: rq ? 1 : 0, questions: rq ? [rq] : [] } satisfies QuestionsResponse;
      }
      return questions(seed);
    }
  }
  return undefined;
}

export const SAMPLE_WEEK = KO_WEEK;
