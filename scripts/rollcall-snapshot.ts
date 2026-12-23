// 홈 첫 HTML에 넣을 「오늘의 동네 호명부」 실제 응답 스냅샷을 만든다.
// 사용: GENRANK_API_KEY=... npx vite-node scripts/rollcall-snapshot.ts
// GenRank.com API v2(지역 질문 → 질문 결과)를 그대로 불러 buildRollCall로 세어 src/data/rollcall-snapshot.json에 저장한다.
// (홈 화면은 열릴 때 같은 응답을 프록시로 다시 불러온다. 이 파일은 첫 HTML과 SEO용이다.)
import { writeFileSync } from 'node:fs';
import { buildNationalContrast, buildRollCall } from '../src/lib/rollcall';
import type { QuestionResultsResponse, QuestionsResponse, RegionsResponse } from '../src/lib/types';

const KEY = process.env.GENRANK_API_KEY;
if (!KEY) throw new Error('GENRANK_API_KEY가 필요합니다');
const BASE = 'https://www.genrank.com/api/v2';
const get = async <T,>(path: string): Promise<T> => {
  const res = await fetch(`${BASE}/${path}`, { headers: { Authorization: `Bearer ${KEY}`, Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${path} → ${res.status}`);
  return (await res.json()) as T;
};

const REGION_SLUG = 'gg-anyang';
const CAT_KEY = 'services-health-dental';

const regions = await get<RegionsResponse>('regions?language=ko');
const region = regions.regions.find((r) => r.slug === REGION_SLUG);
if (!region) throw new Error(`지역 없음: ${REGION_SLUG}`);
const qs = await get<QuestionsResponse>(`categories/${CAT_KEY}/questions?language=ko&limit=20&region_id=${region.id}`);
const q = qs.questions.find((x) => x.status === 'active') ?? qs.questions[0];
if (!q) throw new Error('질문 없음');
const results = await get<QuestionResultsResponse>(`questions/${encodeURIComponent(q.slug)}/results?language=ko&region_id=${region.id}`);
const roll = buildRollCall(results);

// 같은 업종의 전국 질문(동네 이름 없이) — 첫 화면 후크 「동네 이름을 빼면」의 근거
const nqs = await get<QuestionsResponse>(`categories/${CAT_KEY}/questions?language=ko&limit=20`);
const nq = nqs.questions.find((x) => x.status === 'active') ?? nqs.questions[0];
if (!nq) throw new Error('전국 질문 없음');
const nresults = await get<QuestionResultsResponse>(`questions/${encodeURIComponent(nq.slug)}/results?language=ko`);
const national = buildNationalContrast(nresults);

const out = {
  meta: {
    generated_at: new Date().toISOString(),
    note: '빌드 시점에 GenRank.com API v2에서 받은 실제 응답으로 만든 정적 첫 화면 스냅샷입니다. 화면에서는 이번 주 값을 다시 불러옵니다.',
    source: `https://www.genrank.com/api/v2/questions/${q.slug}/results?language=ko`,
  },
  region: { slug: region.slug, name_ko: region.name_ko, alias: region.aliases?.[0] ?? region.name_ko, parent: null as string | null },
  category: { key: CAT_KEY, name_ko: qs.category?.name_ko ?? CAT_KEY },
  question: { slug: roll.questionSlug, text: roll.questionText },
  week_start: roll.weekStart,
  methodology_version: roll.methodologyVersion,
  window: roll.window,
  answered: roll.answered,
  stats: roll.stats,
  top: roll.named.slice(0, 8).map((x) => ({ name: x.name, slug: x.slug, modelCount: x.modelCount, mentions4w: x.mentions4w, quote: x.quote ? { modelName: x.quote.modelName, text: x.quote.text } : null })),
  sources: roll.sources.slice(0, 6),
  national,
};
writeFileSync('src/data/rollcall-snapshot.json', `${JSON.stringify(out, null, 1)}\n`);
console.log(`저장: src/data/rollcall-snapshot.json — “${out.question.text}” · ${out.stats.named4w}곳 · 이번 주 ${out.stats.namedThisWeek}곳 · ${out.answered}곳 모두 ${out.stats.unanimous}곳 · 전국 “${national.questionText}” ${national.answered}곳 중 ${national.silent.length}곳 이름 0곳`);
