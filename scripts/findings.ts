// "이번 주 발견 TOP 5" 데이터를 실제 GenRank.com API 응답으로만 계산해 src/data/findings.json에 저장한다.
//   npx vite-node scripts/findings.ts [-- --base https://genrank-cite-map.pages.dev/api/genrank] [--fresh]
// 응답은 .scratch/findings-cache/에 캐시해 다시 돌려도 호출하지 않는다(--fresh면 새로 받음). 지어낸 수치는 쓰지 않는다.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type {
  CitationsResponse,
  EntitySite,
  MatrixResponse,
  OverviewResponse,
  RankingsResponse,
} from '../src/lib/types';
import { typeMeta } from '../src/lib/palette';
import { grCategoryUrl, grEntityUrl } from '../src/lib/genrank';
import { weekLabel } from '../src/lib/week';
import { agreementLabel, buildSplit, sortSplits, type SplitsFile } from '../src/lib/splits';

const args = process.argv.slice(2);
const opt = (k: string) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : undefined;
};
const BASE = opt('--base') ?? 'https://genrank-cite-map.pages.dev/api/genrank';
const OUT = opt('--out') ?? 'src/data/findings.json';
const SPLITS_OUT = opt('--splits-out') ?? 'src/data/splits.json';
const CACHE_DIR = '.scratch/findings-cache';
const FRESH = args.includes('--fresh');

// 홈·업종 화면에서 다루는 "동네 매장·병원·1인 창업" 중심 업종 + 인기 소비재 업종
export const SCOPE_KEYS = [
  'services-health-dental',
  'services-health-implant',
  'services-health-orthodontics',
  'services-health-oriental',
  'services-pets-vets',
  'services-beauty-hair',
  'services-beauty-nails',
  'services-beauty-skincare',
  'services-beauty-spa',
  'services-auto-repair',
  'services-home-cleaning',
  'services-restaurant-brands',
  'products-food-coffee',
  'products-baby-dolls',
  'products-food-snacks',
  'software-ecommerce',
];

// robots.txt에서 닫힌 AI 크롤러만 센다(src/lib/gap.ts CRAWLERS의 ai=true 토큰과 같은 목록)
const AI_CRAWLERS: Record<string, string> = {
  gptbot: 'GPTBot',
  'oai-searchbot': 'OAI-SearchBot',
  'chatgpt-user': 'ChatGPT-User',
  claudebot: 'ClaudeBot',
  'claude-searchbot': 'Claude-SearchBot',
  'claude-user': 'Claude-User',
  'google-extended': 'Google-Extended',
  perplexitybot: 'PerplexityBot',
  'perplexity-user': 'Perplexity-User',
  'applebot-extended': 'Applebot-Extended',
  'meta-externalagent': 'Meta-ExternalAgent',
  bytespider: 'Bytespider',
  amazonbot: 'Amazonbot',
  ccbot: 'CCBot',
};

interface Finding {
  id: string;
  kind: 'disagreement' | 'score-gap' | 'blocked-crawler' | 'blind-spot' | 'riser';
  headline: string;
  stat: string;
  detail: string;
  /** 이 발견의 근거로 쓴 화면들 */
  cite: string;
  genrank: { label: string; href: string }[];
  app: { label: string; href: string }[];
}

interface FindingsFile {
  meta: {
    week_start: string | null;
    methodology_version: string | null;
    generated_at: string;
    scope_categories: string[];
    scope_note: string;
    note: string;
  };
  findings: Finding[];
}

async function get<T>(path: string): Promise<T> {
  mkdirSync(CACHE_DIR, { recursive: true });
  const file = join(CACHE_DIR, `${path.replace(/[/?&=]/g, '_')}.json`);
  if (!FRESH && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')) as T;
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await fetch(`${BASE}/${path}`);
    if (r.status === 429) {
      const wait = Number(r.headers.get('Retry-After') ?? '10');
      console.warn(`${path}: 429, ${wait}s 대기`);
      await new Promise((res) => setTimeout(res, Math.min(wait, 60) * 1000));
      continue;
    }
    if (!r.ok) throw new Error(`${path}: HTTP ${r.status} ${await r.text()}`);
    const body = (await r.json()) as T;
    writeFileSync(file, JSON.stringify(body));
    // 분당 한도(30회)를 넘지 않게 호출 사이 간격
    await new Promise((res) => setTimeout(res, 1600));
    return body;
  }
  throw new Error(`${path}: 429가 계속됩니다`);
}

const fmt = (n: number) => n.toLocaleString('ko-KR');

async function main() {
  const snapshot = JSON.parse(readFileSync('data/categories-snapshot.json', 'utf8')) as {
    meta: { week_start: string | null; methodology_version: string | null };
    categories: { key: string; name_ko: string; questions: number; brands: number; leaders: { id: string; slug: string; name: string; score: number; rank: number }[] }[];
  };
  const catMap = new Map(snapshot.categories.map((c) => [c.key, c]));
  const scope = SCOPE_KEYS.map((k) => catMap.get(k)).filter((c): c is NonNullable<typeof c> => !!c);
  if (scope.length < SCOPE_KEYS.length) throw new Error(`스냅샷에 없는 업종: ${SCOPE_KEYS.filter((k) => !catMap.has(k)).join(', ')}`);

  const weekRef = snapshot.meta.week_start ?? null;
  let methodology = snapshot.meta.methodology_version ?? null;

  interface Row {
    cat: (typeof scope)[number];
    rankings: RankingsResponse;
    matrix: MatrixResponse;
    citations: CitationsResponse;
    overviews: OverviewResponse[];
  }
  const rows: Row[] = [];
  for (const c of scope) {
    const rankings = await get<RankingsResponse>(`categories/${c.key}/rankings?language=ko&limit=20`);
    const matrix = await get<MatrixResponse>(`categories/${c.key}/matrix?language=ko&limit=20`);
    const citations = await get<CitationsResponse>(`categories/${c.key}/citations?language=ko&limit=20&urls=3`);
    if (rankings.week_start && rankings.week_start !== weekRef) throw new Error(`${c.key}: 측정 주 불일치 ${rankings.week_start} vs ${weekRef}`);
    methodology = rankings.methodology_version ?? methodology;
    const top3 = rankings.rankings.slice(0, 3);
    const overviews: OverviewResponse[] = [];
    for (const r of top3) overviews.push(await get<OverviewResponse>(`entities/${r.id}/overview?language=ko`));
    rows.push({ cat: c, rankings, matrix, citations, overviews });
    console.log(`수집 ${c.name_ko} (${c.key}) — 상위 3 브랜드 overview ${overviews.length}건`);
  }

  const findings: Finding[] = [];

  // ① AI 서비스별 1위가 가장 많이 갈린 업종 (matrix: 서비스별 mentions 최대 브랜드)
  const disag = rows
    .map((r) => {
      const winners = new Map<string, string[]>();
      const surfaceNames: string[] = [];
      r.matrix.surfaces.forEach((s, i) => {
        surfaceNames.push(s.name);
        const cells = r.matrix.rows.map((row) => {
          const cell = row.cells.find((x) => x.model_id === s.model_id) ?? row.cells[i];
          return { name: row.name, mentions: cell?.mentions ?? 0, trials: cell?.trials ?? 0 };
        });
        const max = Math.max(...cells.map((c) => c.mentions));
        if (max <= 0) return;
        const tops = cells.filter((c) => c.mentions === max).map((c) => c.name);
        winners.set(s.model_id, tops);
      });
      // 서비스별 1위 묶음을 비교해 "몇 곳이 서로 다른 1위를 꼽았나"로 센다(공동 1위는 한 묶음)
      const sets = [...winners.values()].map((v) => [...v].sort().join('|'));
      const distinctSets = new Set(sets).size;
      const noCommon = (() => {
        const lists = [...winners.values()];
        if (lists.length < 2) return 0;
        const common = lists[0].filter((b) => lists.every((l) => l.includes(b)));
        return common.length ? 0 : 1;
      })();
      return { r, winners, surfaceNames, distinctSets, counted: winners.size, noCommon };
    })
    .filter((x) => x.counted >= 4)
    .sort((a, b) => b.distinctSets - a.distinctSets || b.noCommon - a.noCommon || b.counted - a.counted || a.r.cat.key.localeCompare(b.r.cat.key))[0];
  if (disag) {
    const { r } = disag;
    const lines = r.matrix.surfaces.map((s) => {
      const w = disag.winners.get(s.model_id);
      return w ? `${s.name} → ${w.length > 3 ? `${w.slice(0, 3).join('·')} 등 ${w.length}개(공동 1위)` : w.join('·')}` : null;
    });
    findings.push({
      id: 'disagreement',
      kind: 'disagreement',
      headline: `${r.cat.name_ko}: AI ${disag.counted}곳 중 ${disag.distinctSets}곳이 서로 다른 브랜드를 1위로 꼽음`,
      stat: lines.filter(Boolean).slice(0, 3).join(' / '),
      detail: `같은 업종·같은 주 질문인데 AI 서비스마다 가장 많이 언급한 브랜드가 다릅니다. ${lines.filter(Boolean).join(' / ')} (각 서비스 mentions 최대, 공동 1위는 한 묶음으로 셈).`,
      cite: `GenRank.com ${r.cat.name_ko} matrix(${r.matrix.window ? `${r.matrix.window.from_week}~${r.matrix.window.to_week}` : weekRef ?? ''})`,
      genrank: [{ label: `${r.cat.name_ko} 카테고리`, href: grCategoryUrl(r.cat.key) }],
      app: [{ label: `${r.cat.name_ko} AI별 언급 비교`, href: `/c/${r.cat.key}?view=ai` }],
    });
  }

  // ② 1·2위 점수 격차 (스냅샷 561개 업종 전체)
  const gapRank = snapshot.categories
    .filter((c) => c.leaders.length >= 2 && c.leaders[1].score > 0)
    .map((c) => ({ c, a: c.leaders[0], b: c.leaders[1], gap: c.leaders[0].score - c.leaders[1].score, ratio: c.leaders[0].score / c.leaders[1].score }))
    .sort((x, y) => y.gap - x.gap)[0];
  if (gapRank) {
    const { c, a, b, gap, ratio } = gapRank;
    findings.push({
      id: 'score-gap',
      kind: 'score-gap',
      headline: `1·2위 점수 격차가 가장 큰 업종 — ${c.name_ko}`,
      stat: `${a.name} ${a.score.toFixed(1)}점 vs ${b.name} ${b.score.toFixed(1)}점 · 격차 ${gap.toFixed(1)}점 (${ratio.toFixed(1)}배)`,
      detail: `측정 대상 업종 ${snapshot.categories.length}개 중 1위와 2위의 GenRank.com 점수 차이가 가장 큽니다. 1위가 같은 업종 AI 답변에서 압도적으로 먼저 언급된다는 뜻이며, 2위 이하 브랜드에게는 이 업종의 격차가 가장 크게 벌어져 있습니다.`,
      cite: `GenRank.com categories 스냅샷 leaders 점수 (측정 주 ${weekRef ?? ''})`,
      genrank: [
        { label: `${c.name_ko} 카테고리`, href: grCategoryUrl(c.key) },
        { label: `${a.name} 브랜드`, href: grEntityUrl(a.slug) },
      ],
      app: [{ label: `${c.name_ko} 격차 진단`, href: `/c/${c.key}?view=gap` }],
    });
  }

  // ③ 상위 3위 안인데 AI 크롤러를 robots.txt로 막아 둔 브랜드
  const siteOf = (o: OverviewResponse): EntitySite | null => o.entity.site ?? null;
  const crawlersOf = (s: EntitySite | null) => (s?.reading?.crawlers ?? {}) as Record<string, string>;
  const closedAi = (s: EntitySite | null) => Object.entries(crawlersOf(s)).filter(([t, v]) => AI_CRAWLERS[t] && v === 'closed').map(([t]) => AI_CRAWLERS[t]);
  const allBrands = rows.flatMap((r) => r.overviews.map((o) => ({ r, o })));
  const withSite = allBrands.filter(({ o }) => !!siteOf(o));
  const blocked = allBrands
    .map(({ r, o }) => ({ r, o, closed: closedAi(siteOf(o)) }))
    .filter((x) => x.closed.length > 0)
    .sort((a, b) => b.closed.length - a.closed.length);
  if (blocked.length) {
    const top = blocked[0];
    const rank = top.o.categories.find((c) => c.key === top.r.cat.key)?.rank ?? top.o.categories[0]?.rank ?? 0;
    findings.push({
      id: 'blocked-crawler',
      kind: 'blocked-crawler',
      headline: `${top.o.entity.name}: ${top.r.cat.name_ko} ${rank}위인데 AI 크롤러 ${top.closed.length}개를 막아 둠`,
      stat: `robots.txt 닫힘: ${top.closed.slice(0, 6).join(', ')}${top.closed.length > 6 ? ` 외 ${top.closed.length - 6}개` : ''}`,
      detail: `질문·브랜드가 많은 16개 업종의 상위 3위 안 브랜드 ${allBrands.length}곳 중 사이트 판독 정보가 있는 ${withSite.length}곳을 보니, ${blocked.length}곳이 robots.txt에서 AI 크롤러를 하나 이상 닫고 있었습니다. ${top.o.entity.name}(${top.r.cat.name_ko} ${rank}위)은 AI 크롤러 ${top.closed.length}개를 막고 있습니다(GenRank.com entity.site 판독, 판독 결과는 실제 수집 여부와 다를 수 있음).`,
      cite: `GenRank.com entity.site.reading.crawlers (측정 주 ${weekRef ?? ''})`,
      genrank: [
        { label: `${top.o.entity.name} 브랜드`, href: grEntityUrl(top.o.entity.slug) },
        { label: `${top.r.cat.name_ko} 카테고리`, href: grCategoryUrl(top.r.cat.key) },
      ],
      app: [
        { label: `${top.r.cat.name_ko} 사이트 진단`, href: `/c/${top.r.cat.key}?view=gap` },
        { label: `${top.o.entity.name} 브랜드`, href: `/e/${encodeURIComponent(top.o.entity.slug)}` },
      ],
    });
  }

  // ④ 1위만 인용하고 2위 상위 목록에는 없는 출처(사각지대)
  const bareHost = (h: string) => h.toLowerCase().replace(/^www\./, '');
  const blind = rows
    .map((r) => {
      const [first, second] = r.overviews;
      if (!first || !second) return null;
      const secondDomains = new Set((second.sources ?? []).map((s) => bareHost(s.domain)));
      const own = new Set(
        [first.entity.website, first.entity.site?.host, second.entity.website, second.entity.site?.host]
          .filter((x): x is string => !!x)
          .map((x) => bareHost(x).replace(/^https?:\/\//, '').replace(/\/.*$/, '')),
      );
      const candidates = (first.sources ?? [])
        .filter((s) => !secondDomains.has(bareHost(s.domain)))
        .filter((s) => !/(^|\.)genrank\.com$/.test(s.domain))
        // 글을 올릴 수 있는 유형만(다른 업체 공식 사이트·공공기관은 제외)
        .filter((s) => ['portal', 'social', 'community', 'directory', 'media', 'reference'].includes(s.type))
        .filter((s) => ![...own].some((h) => h && bareHost(s.domain).endsWith(h)))
        .sort((a, b) => b.answers - a.answers)[0];
      if (!candidates) return null;
      return { r, first, second, s: candidates };
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
    .sort((a, b) => b.s.answers - a.s.answers || a.r.cat.key.localeCompare(b.r.cat.key))[0];
  if (blind) {
    const { r, first, second, s } = blind;
    findings.push({
      id: 'blind-spot',
      kind: 'blind-spot',
      headline: `1위만 읽는 출처: ${s.domain} — ${r.cat.name_ko}`,
      stat: `${first.entity.name} 언급 답변 ${fmt(s.answers)}건이 인용 · ${second.entity.name} 상위 출처 10곳에는 없음`,
      detail: `브랜드 기준 최근 4주 출처(GenRank.com overview.sources)를 1위와 2위로 나란히 본 결과입니다. ${s.domain}(${typeMeta(s.type).label})은 ${first.entity.name}을(를) 언급한 답변 중 ${fmt(s.answers)}건(질문 ${s.questions}개, AI ${s.surfaces}곳)에서 인용됐지만 ${second.entity.name}의 상위 10곳 목록에는 없습니다. 목록에 없다는 것이 인용 0건을 뜻하진 않습니다(브랜드마다 상위 10곳만 제공).`,
      cite: `GenRank.com /entities/{id}/overview 소스 (최근 4주)`,
      genrank: [
        { label: `${r.cat.name_ko} 카테고리`, href: grCategoryUrl(r.cat.key) },
        { label: `${first.entity.name} 브랜드`, href: grEntityUrl(first.entity.slug) },
        { label: `${second.entity.name} 브랜드`, href: grEntityUrl(second.entity.slug) },
      ],
      app: [{ label: `${r.cat.name_ko} 격차 진단`, href: `/c/${r.cat.key}?view=gap&me=${second.entity.id}&vs=${first.entity.id}` }],
    });
  }

  // ⑤ 이번 주에 가장 많이 오른 브랜드(rankings.previous_rank 대비)
  const riser = rows
    .flatMap((r) => r.rankings.rankings.map((x) => ({ r, x, delta: x.previous_rank ? x.previous_rank - x.rank : 0 })))
    .filter((x) => x.delta > 0 && x.x.previous_rank && x.x.previous_rank <= 20)
    .sort((a, b) => b.delta - a.delta || a.x.rank - b.x.rank || a.r.cat.key.localeCompare(b.r.cat.key))[0];
  if (riser) {
    findings.push({
      id: 'riser',
      kind: 'riser',
      headline: `${riser.r.cat.name_ko}: ${riser.x.name} ${riser.x.previous_rank}위 → ${riser.x.rank}위 (${riser.delta}계단 상승)`,
      stat: `이번 주 ${riser.x.rank}위 · 점수 ${riser.x.score.toFixed(1)} · 지난주 ${riser.x.previous_rank}위`,
      detail: `측정 주가 ${weekRef}로 넘어가며 상위 20위 안에서 순위가 가장 크게 오른 브랜드입니다(GenRank.com rankings.previous_rank 기준, 16개 업종 상위 20위 비교).`,
      cite: `GenRank.com rankings.previous_rank (측정 주 ${weekRef ?? ''})`,
      genrank: [
        { label: `${riser.r.cat.name_ko} 카테고리`, href: grCategoryUrl(riser.r.cat.key) },
        { label: `${riser.x.name} 브랜드`, href: grEntityUrl(riser.x.slug) },
      ],
      app: [{ label: `${riser.r.cat.name_ko} 순위 변동`, href: `/c/${riser.r.cat.key}?view=trend` }],
    });
  }

  const file: FindingsFile = {
    meta: {
      week_start: weekRef,
      methodology_version: methodology,
      generated_at: new Date().toISOString(),
      scope_categories: rows.map((r) => r.cat.key),
      scope_note: `업종 ${rows.length}개의 업종별 rankings·matrix·citations와 상위 3위 브랜드 ${allBrands.length}곳의 overview, 그리고 561개 업종 스냅샷 점수로 계산`,
      note: '출처: GenRank.com API v2 응답 스냅샷 (지어낸 수치 없음)',
    },
    findings,
  };
  writeFileSync(OUT, `${JSON.stringify(file, null, 2)}\n`);
  console.log(`발견 ${findings.length}건 → ${OUT} (${weekLabel(weekRef)})`);
  for (const f of findings) console.log(`- [${f.kind}] ${f.headline} | ${f.stat}`);

  // 「AI 6곳 딴소리 지도」: 같은 16개 업종의 matrix·citations 응답만으로 6곳 합의율과 갈린 이유(인용 출처)를 계산
  const splits: SplitsFile = {
    meta: {
      week_start: weekRef,
      methodology_version: methodology,
      generated_at: new Date().toISOString(),
      scope_categories: rows.map((r) => r.cat.key),
      scope_note: `업종 ${rows.length}개의 matrix(6개 AI 서비스별 브랜드 언급)와 citations(AI별 인용 출처) 응답으로 계산`,
      note: '출처: GenRank.com API v2 응답 스냅샷 (지어낸 수치 없음)',
    },
    categories: sortSplits(rows.map((r) => buildSplit({ key: r.cat.key, name_ko: r.cat.name_ko }, r.matrix, r.citations, r.rankings.week_start ?? weekRef))),
  };
  writeFileSync(SPLITS_OUT, `${JSON.stringify(splits, null, 2)}\n`);
  console.log(`딴소리 지도 ${splits.categories.length}개 업종 → ${SPLITS_OUT}`);
  for (const c of splits.categories) console.log(`- ${c.name_ko}: 합의 ${agreementLabel(c)} · 다른 1위 ${c.distinct_leaders}곳 · 다른 1위 묶음 ${c.distinct_sets} · 1위 인용 출처 ${c.distinct_sources}곳`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
