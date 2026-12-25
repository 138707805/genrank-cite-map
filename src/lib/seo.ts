// 검색·공유용 정적 HTML 조각(빌드 후 사전 렌더와 Pages Function이 같이 쓴다).
// 숫자는 스냅샷(GenRank.com API 응답) 그대로 쓰고, 측정 주·출처를 옆에 적는다.
import { grCategoryUrl, grEntityUrl, grQuestionUrl } from './genrank';
import { fmt } from './palette';
import { weekLabel } from './week';
import type { NationalContrast } from './rollcall';

export const SITE = 'https://genrank-cite-map.pages.dev';
export const BRAND = '동네 호명부';
/** 고정 사용자·순간: 동네 가게 사장님이 "손님이 AI에게 물었을 때 우리 가게가 불리는지" 확인하는 순간 */
export const POSITIONING = '동네 가게 사장님이 우리 동네 이름으로 AI에게 물었을 때 AI가 실제로 이름을 부른 가게와 내 가게가 불렸는지 5초 만에 확인하는 도구';
export const TAGLINE = '우리 동네 이름으로 AI에게 물으면, AI 6곳이 실제로 부르는 가게 — GenRank.com 데이터로.';
/** 첫 화면 맨 위 한 줄 소개 */
export const HOME_LEAD = '손님이 AI에게 “평촌 치과 추천해 줘”라고 물으면, AI 6곳은 실제로 이렇게 답합니다. 우리 동네에서 AI가 이름을 부른 가게와, 내 가게가 불렸는지 5초 만에 확인하세요.';
export const HOME_TITLE = '동네 호명부 — 우리 동네 이름으로 AI에게 물으면 AI가 부르는 가게';
export const HOME_DESCRIPTION = '동네 이름(평촌·강남·분당…)과 업종을 고르면 GenRank.com이 6개 AI(GPT·Claude·Gemini·네이버 AI·구글 AI)에게 실제로 물은 질문의 답변에서 AI가 이름을 부른 동네 가게와 그 문장·출처를 보여 줍니다. 내 가게가 불렸는지 확인하고 매주 월요일 9시 알림(.ics)까지. 출처: GenRank.com';

export interface SnapshotLeader {
  id: string;
  slug: string;
  name: string;
  score: number;
  rank: number;
}
export interface SnapshotCategory {
  key: string;
  name_ko: string;
  name_en: string;
  parent_key: string | null;
  questions: number;
  brands: number;
  leaders: SnapshotLeader[];
}
export interface Snapshot {
  meta: { generated_at: string; week_start: string | null; methodology_version: string | null; note: string };
  categories: SnapshotCategory[];
}

export const esc = (s: string | number) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const categoryTitle = (name: string) => `${name} AI 추천 데이터·인용 출처 — ${BRAND}`;

export interface PageParts {
  path: string;
  title: string;
  description: string;
  body: string;
  /** 404 등: 색인 제외, canonical 없음 */
  noindex?: boolean;
}

export function headTags(p: Pick<PageParts, 'path' | 'title' | 'description' | 'noindex'>): string {
  const url = `${SITE}${p.path}`;
  if (p.noindex) return [`<title>${esc(p.title)}</title>`, `<meta name="description" content="${esc(p.description)}" />`, `<meta name="robots" content="noindex" />`].join('\n    ');
  return [
    `<title>${esc(p.title)}</title>`,
    `<meta name="description" content="${esc(p.description)}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${BRAND}" />`,
    `<meta property="og:title" content="${esc(p.title)}" />`,
    `<meta property="og:description" content="${esc(p.description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${SITE}/og.png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${esc(p.title)}" />`,
    `<meta property="og:locale" content="ko_KR" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(p.title)}" />`,
    `<meta name="twitter:description" content="${esc(p.description)}" />`,
    `<meta name="twitter:image" content="${SITE}/og.png" />`,
  ].join('\n    ');
}

const HEAD = /<!-- seo:head -->[\s\S]*?<!-- \/seo:head -->/;
const BODY = /<!-- seo:body -->[\s\S]*?<!-- \/seo:body -->/;

/** 빌드된 index.html의 표시(marker) 사이를 이 페이지 내용으로 바꾼다 */
export function applyPage(template: string, p: PageParts): string {
  if (!HEAD.test(template) || !BODY.test(template)) throw new Error('index.html에 seo:head / seo:body 표시가 없습니다');
  return template.replace(HEAD, () => `<!-- seo:head -->\n    ${headTags(p)}\n    <!-- /seo:head -->`).replace(BODY, () => `<!-- seo:body -->${p.body}<!-- /seo:body -->`);
}

const A = 'underline decoration-ink-300 underline-offset-2';
const gr = (href: string, text: string) => `<a class="${A}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
const app = (href: string, text: string) => `<a class="${A}" href="${esc(href)}">${esc(text)}</a>`;

function sourceLine(s: Snapshot): string {
  const m = s.meta;
  return `<p class="mt-6 border-t border-ink-300 pt-2 text-sm text-ink-700">출처: ${gr('https://www.genrank.com', 'GenRank.com')} API 응답 스냅샷 · 측정 주 ${esc(weekLabel(m.week_start))}${
    m.methodology_version ? ` · 방법론 v${esc(m.methodology_version)}` : ''
  } · 스냅샷 생성 ${esc(m.generated_at.slice(0, 10))}. 실시간 값은 분석 화면에서 다시 불러옵니다.</p>`;
}

const wrap = (inner: string) => `<div class="mx-auto max-w-5xl px-4 py-6 text-ink-900" data-prerender>${inner}</div>`;

export function categoryPage(c: SnapshotCategory, s: Snapshot): PageParts {
  const week = weekLabel(s.meta.week_start);
  const parent = c.parent_key ? s.categories.find((x) => x.key === c.parent_key) : undefined;
  const children = s.categories.filter((x) => x.parent_key === c.key).slice(0, 12);
  const top = c.leaders.slice(0, 3);
  const description = `${c.name_ko}: GenRank.com이 AI 서비스에 묻는 질문 ${c.questions}개, 순위에 오른 브랜드 ${c.brands}개.${
    top.length ? ` 상위 ${top.map((l) => l.name).join('·')} — 측정 주 ${s.meta.week_start ?? '정보 없음'} 스냅샷.` : ''
  } AI가 인용한 출처와 경쟁 브랜드 격차를 이번 주 할 일 체크리스트로 정리합니다.`;
  const body = wrap(
    [
      `<p class="text-sm text-ink-600">${app('/', BRAND)}${parent ? ` · ${app(`/c/${parent.key}`, parent.name_ko)}` : ''}</p>`,
      `<h1 class="mt-2 font-serif text-3xl font-bold">${esc(c.name_ko)} AI 추천 순위·인용 출처</h1>`,
      `<p class="mt-2">${esc(TAGLINE)}</p>`,
      `<p class="mt-2 text-sm text-ink-700">GenRank.com 측정 질문 ${c.questions}개 · 순위에 오른 브랜드 ${fmt(c.brands)}개 · 측정 주 ${esc(week)} · ${gr(grCategoryUrl(c.key), 'GenRank.com 카테고리 페이지')}</p>`,
      top.length
        ? `<h2 class="mt-6 border-b-2 border-ink-900 pb-1 font-serif text-xl font-bold">상위 ${top.length}개 브랜드 — GenRank.com 점수, 측정 주 ${esc(week)} 스냅샷</h2><ol class="divide-y divide-ink-200">${top
            .map((l) => `<li class="py-2">${l.rank}위 ${gr(grEntityUrl(l.slug), l.name)} — 점수 ${fmt(l.score)} · ${app(`/e/${encodeURIComponent(l.slug)}`, '이 브랜드 분석')}</li>`)
            .join('')}</ol>`
        : '',
      `<p class="mt-6 font-semibold">${app(`/c/${c.key}`, '실시간 분석 열기 — 이번 주 할 일·1위 vs 2위 격차 진단')}</p>`,
      children.length ? `<h2 class="mt-6 font-serif text-lg font-bold">하위 업종</h2><ul>${children.map((x) => `<li>${app(`/c/${x.key}`, x.name_ko)}</li>`).join('')}</ul>` : '',
      sourceLine(s),
    ].join(''),
  );
  return { path: `/c/${c.key}`, title: categoryTitle(c.name_ko), description, body };
}

export interface RegionSnapshot {
  id: string;
  slug: string;
  name_ko: string;
  parent: string | null;
  aliases: string[];
  leaves: { key: string; published: boolean; weeks_measured?: number | null }[];
}
export interface RegionsSnapshot {
  meta: { generated_at: string; note: string; count: number };
  regions: RegionSnapshot[];
}
export interface RollCallSnapshot {
  meta: { generated_at: string; note: string; source: string };
  region: { slug: string; name_ko: string; alias: string; parent: string | null };
  category: { key: string; name_ko: string };
  question: { slug: string; text: string };
  week_start: string;
  methodology_version: string | null;
  window: { from: string; to: string } | null;
  answered: number;
  stats: { namedThisWeek: number; named4w: number; unanimous: number; atLeast2: number; citations: number; citingAnswers: number };
  top: { name: string; slug: string; modelCount: number; mentions4w: number; quote: { modelName: string; text: string } | null }[];
  sources: { domain: string; answers: number; type: string | null }[];
  /** 같은 업종의 전국 질문(동네 이름 없이) 답변 너머 — 첫 화면 후크용 */
  national?: NationalContrast;
}

const rollcallHtml = (r: RollCallSnapshot): string => {
  const path = `/r/${r.region.slug}/${r.category.key}`;
  const top = r.top
    .slice(0, 5)
    .map(
      (x, i) =>
        `<li class="py-2"><strong>${String(i + 1).padStart(2, '0')} ${esc(x.name)}</strong> — 이번 주 ${x.modelCount}/${r.answered} AI · 4주 ${x.mentions4w}회 · ${gr(grEntityUrl(x.slug), 'GenRank.com 원문')}${
          x.quote ? `<br><span class="text-sm text-ink-800">“${esc(x.quote.text)}” — ${esc(x.quote.modelName)}의 실제 답변 문장</span>` : ''
        }</li>`,
    )
    .join('');
  return (
    `<section id="example" class="mt-6 border-y-2 border-ink-900 py-4">` +
    `<p class="text-xs font-semibold text-accent-800">이번 주 실제 GenRank.com 응답 · 측정 주 ${esc(weekLabel(r.week_start))}${r.methodology_version ? ` · 방법론 v${esc(r.methodology_version)}` : ''} · 응답 ${r.answered}개</p>` +
    (r.national
      ? `<div class="mt-2 border-y border-ink-300 py-3">` +
        (r.national.silent.length
          ? `<p class="font-serif text-xl font-bold">동네 이름을 빼면 — 전국 질문 “${esc(r.national.questionText)}”에 AI ${r.national.answered}곳 중 ${r.national.silent.length}곳은 가게 이름을 하나도 대지 않았습니다: ${esc(r.national.silent[0].modelName)} “${esc(r.national.silent[0].snippet)}”</p>`
          : `<p class="font-serif text-xl font-bold">동네 이름을 빼면 — 전국 질문 “${esc(r.national.questionText)}”에 AI ${r.national.answered}곳은 전국 가게 ${r.national.namedCount}곳만 부릅니다</p>`) +
        `<p class="font-serif text-xl font-bold">동네 이름을 넣으면 — “${esc(r.question.text)}”에 AI ${r.answered}곳이 ${r.stats.namedThisWeek}곳을 부릅니다</p>` +
        `<p class="text-xs text-ink-600">전국 질문 측정 주 ${esc(weekLabel(r.national.weekStart))} · 출처: ${gr(grQuestionUrl(r.national.questionSlug), 'GenRank.com 전국 질문 원문')}</p>` +
        `</div>`
      : '') +
    `<h2 class="mt-1 font-serif text-2xl font-bold">“${esc(r.question.text)}”</h2>` +
    `<p class="mt-2">${r.window ? `${esc(r.window.from)}~${esc(r.window.to)} 4주 사이` : '최근 4주 사이'} 이 질문의 AI 답변에 이름이 오른 ${esc(r.category.name_ko)}는 <strong>${r.stats.named4w}곳</strong>. 이번 주 ${r.answered}개 AI가 이름을 부른 곳은 <strong>${r.stats.namedThisWeek}곳</strong>, 그중 <strong>${r.stats.atLeast2}곳</strong>은 AI 2곳 이상이 함께 불렀고, ${r.answered}곳 모두가 부른 곳은 <strong>${r.stats.unanimous}곳</strong>입니다. — ${gr(grQuestionUrl(r.question.slug), 'GenRank.com 질문 원문')} · ${gr(grCategoryUrl(r.category.key), '카테고리 원문')}</p>` +
    `<h3 class="mt-3 font-serif text-lg font-bold">AI가 이름을 부른 ${esc(r.category.name_ko)} — 이번 주 ${r.answered}개 AI 답변에서, 많이 부른 순</h3>` +
    `<ol class="mt-1 divide-y divide-ink-200 border-y border-ink-300 text-sm">${top}</ol>` +
    `<p class="mt-2 text-sm">AI가 이 답을 쓸 때 읽은 곳: ${r.sources
      .slice(0, 5)
      .map((x) => `${esc(x.domain)} (답변 ${x.answers}개)`)
      .join(' · ')} — ${gr(grQuestionUrl(r.question.slug), 'GenRank.com 질문 원문에서 인용 출처 보기')}</p>` +
    `<p class="mt-2 font-semibold">${app(path, '실시간으로 열기 — 내 가게 이름이 불렸는지 확인')} · ${gr(grQuestionUrl(r.question.slug), 'GenRank.com 질문 페이지')}</p>` +
    `<p class="mt-1 text-xs text-ink-600">${esc(r.meta.note)}</p>` +
    `</section>`
  );
};

export function homePage(s: Snapshot, regions?: RegionsSnapshot, rollcall?: RollCallSnapshot): PageParts {
  const busiest = [...s.categories].sort((a, b) => b.questions - a.questions || a.name_ko.localeCompare(b.name_ko));
  const regionCatNames = new Map(s.categories.map((c) => [c.key, c.name_ko]));
  const regionHtml = regions?.regions?.length
    ? `<section aria-labelledby="regions"><h2 id="regions" class="mt-8 border-b-2 border-ink-900 pb-1 font-serif text-2xl font-bold">AI에게 동네 이름으로 묻는 동네 ${regions.regions.length}곳</h2>` +
      `<ul class="mt-2 columns-1 sm:columns-2">${regions.regions
        .map((r) => {
          const alias = r.aliases[0] ?? r.name_ko;
          const title = alias !== r.name_ko ? `${alias} (${r.name_ko})` : r.name_ko;
          const pubLeaves = r.leaves.filter((l) => l.published);
          const sample = pubLeaves.slice(0, 3).map((l) => regionCatNames.get(l.key) ?? l.key).join('·');
          return `<li class="py-1">${app(`/r/${r.slug}`, title)} <span class="text-xs text-ink-600">— ${esc(alias)}에서 AI가 부르는 가게: ${esc(sample)} 등 업종 ${pubLeaves.length}개</span></li>`;
        })
        .join('')}</ul>` +
      `<p class="mt-1 text-xs text-ink-600">${esc(regions.meta.note)}</p></section>`
    : '';
  const body = wrap(
    [
      `<h1 class="font-serif text-3xl font-bold leading-tight">우리 동네 이름으로 AI에게 물으면, AI가 부르는 가게 — 동네 호명부</h1>`,
      `<p class="mt-2 text-base text-ink-800">${esc(HOME_LEAD)}</p>`,
      `<p class="mt-1 text-sm font-semibold text-ink-800">${esc(POSITIONING)}.</p>`,
      rollcall ? rollcallHtml(rollcall) : '',
      `<section aria-labelledby="how-first"><h2 id="how-first" class="mt-8 font-serif text-xl font-bold">첫 화면에서 바로 하는 것</h2>` +
        `<ol class="mt-2 space-y-1 text-sm"><li><strong>1.</strong> 동네(평촌·강남…)와 업종(치과·카페…)을 고릅니다.</li>` +
        `<li><strong>2.</strong> GenRank.com이 그 동네·업종으로 6개 AI에게 실제로 물은 질문(“평촌 치과 추천해 줘”)의 답변에서 AI가 이름을 부른 동네 가게와 AI가 쓴 문장·인용 출처를 봅니다.</li>` +
        `<li><strong>3.</strong> 내 가게 이름을 넣어 이번 주 불렸는지 확인하고, 매주 월요일 9시 확인 알림(.ics)을 받습니다.</li></ol>` +
        `<p class="mt-2 text-sm">동네 이름 없이 물으면 AI는 “어느 지역인지 알려 달라”고 되묻거나 큰 병원·브랜드만 부릅니다. 동네 이름을 넣어야 그 동네 가게를 부릅니다.</p></section>`,
      regionHtml,
      `<details class="mt-8"><summary class="cursor-pointer font-serif text-xl font-bold">업종 ${s.categories.length}개 — 업종별 AI 추천 데이터·인용 출처</summary><ul class="mt-2 columns-1 sm:columns-2 text-sm">${busiest
        .slice(0, 80)
        .map((c) => `<li class="py-1">${app(`/c/${c.key}`, c.name_ko)} <span class="text-xs text-ink-600">질문 ${c.questions}</span> · ${gr(grCategoryUrl(c.key), 'GenRank.com')}</li>`)
        .join('')}</ul></details>`,
      sourceLine(s),
    ].join(''),
  );
  return { path: '/', title: HOME_TITLE, description: HOME_DESCRIPTION, body };
}

/** /r/{slug}: 동네 하나의 첫 HTML (발표된 업종 목록 + 실시간 화면으로 가는 링크) */
export function regionPage(r: RegionSnapshot, s: Snapshot): PageParts {
  const alias = r.aliases[0] ?? r.name_ko;
  const title = alias !== r.name_ko ? `${alias} (${r.name_ko})` : r.name_ko;
  const names = new Map(s.categories.map((c) => [c.key, c.name_ko]));
  const pub = r.leaves.filter((l) => l.published);
  const sample = pub.slice(0, 3).map((l) => names.get(l.key) ?? l.key).join('·');
  const otherAliases = r.aliases.slice(1, 4).join('·');
  const description = `${alias}(${r.name_ko}) AI 추천 — “${alias} 치과 추천해 줘”처럼 동네 이름으로 AI 6곳에 물었을 때 실제로 이름을 부른 ${alias} 가게와 AI가 쓴 문장·인용 출처를 GenRank.com 응답으로 봅니다. ${alias} 발표 업종 ${pub.length}개(${sample} 등)${otherAliases ? ` · AI가 아는 동네 이름 ${alias}·${otherAliases}` : ''}. 내 가게가 불렸는지 확인·매주 월요일 9시 알림(.ics). 측정 주·출처: GenRank.com`;
  const body = wrap(
    [
      `<p class="text-sm text-ink-600">${app('/', BRAND)} · 동네</p>`,
      `<h1 class="mt-2 font-serif text-3xl font-bold">${esc(alias)}에서 AI가 부르는 가게</h1>`,
      `<p class="mt-2">${esc(title)}${r.parent ? ` · ${esc(r.parent)}` : ''} — AI가 아는 동네 이름: ${esc(r.aliases.join(', ') || r.name_ko)}</p>`,
      `<p class="mt-2 text-sm text-ink-700">${esc(description)}</p>`,
      `<h2 class="mt-6 border-b-2 border-ink-900 pb-1 font-serif text-xl font-bold">이 동네에서 AI에게 묻는 업종 ${pub.length}개</h2>`,
      `<ul class="mt-2 columns-1 sm:columns-2">${pub
        .map((l) => `<li class="py-1">${app(`/r/${r.slug}/${l.key}`, `${alias} ${names.get(l.key) ?? l.key}`)} <span class="text-xs text-ink-600">${names.get(l.key) ?? l.key} 호명부</span></li>`)
        .join('')}</ul>`,
      `<p class="mt-4 font-semibold">${app(`/r/${r.slug}`, '실시간으로 열기 — 내 가게 이름이 불렸는지 확인')}</p>`,
      sourceLine(s),
    ].join(''),
  );
  return { path: `/r/${r.slug}`, title: `${alias} AI 추천 — ${alias}에서 AI가 부르는 가게 · ${BRAND}`, description, body };
}

/** /r/{동네}/{업종}: 동네×업종 첫 HTML. 실시간 값은 화면에서 GenRank.com API로 불러온다 */
export function pairPage(r: RegionSnapshot, leafKey: string, catName: string, s: Snapshot): PageParts {
  const alias = r.aliases[0] ?? r.name_ko;
  const title = alias !== r.name_ko ? `${alias} (${r.name_ko})` : r.name_ko;
  const path = `/r/${r.slug}/${leafKey}`;
  const week = weekLabel(s.meta.week_start);
  const description = `“${alias} ${catName} 추천해 줘”를 AI 6곳에 물은 GenRank.com 이번 주 응답(측정 주 ${week})에서 AI가 실제로 이름을 부른 ${alias} ${catName} 가게, AI가 쓴 문장, 인용 출처를 봅니다. ${alias}(${r.name_ko}) ${catName} 호명부 — 내 가게가 불렸는지 확인하고 매주 월요일 9시 알림(.ics). 출처: GenRank.com`;
  const siblings = r.leaves.filter((l) => l.published && l.key !== leafKey);
  const names = new Map(s.categories.map((c) => [c.key, c.name_ko]));
  const body = wrap(
    [
      `<p class="text-sm text-ink-600">${app('/', BRAND)} · ${app(`/r/${r.slug}`, alias)}</p>`,
      `<h1 class="mt-2 font-serif text-3xl font-bold">${esc(alias)} ${esc(catName)} — AI가 부르는 가게</h1>`,
      `<p class="mt-2">${esc(title)}${r.parent ? ` · ${esc(r.parent)}` : ''}에서 AI에게 “${esc(alias)} ${esc(catName)} 추천해 줘”라고 물었을 때, AI 6곳의 실제 답변에 이름이 오른 ${esc(catName)} 가게를 모읍니다.</p>`,
      `<p class="mt-2 text-sm text-ink-700">AI가 아는 동네 이름: ${esc(r.aliases.join(', ') || r.name_ko)} · 업종: ${esc(catName)}</p>`,
      `<p class="mt-2 text-sm text-ink-700">${esc(description)}</p>`,
      `<p class="mt-6 font-semibold">${app(path, `실시간으로 열기 — ${alias} ${catName} 호명부, 내 가게 이름이 불렸는지 확인`)}</p>`,
      siblings.length
        ? `<h2 class="mt-6 border-b-2 border-ink-900 pb-1 font-serif text-xl font-bold">${esc(alias)}의 다른 업종</h2><ul class="mt-2 columns-1 sm:columns-2">${siblings
            .map((l) => `<li class="py-1">${app(`/r/${r.slug}/${l.key}`, `${alias} ${names.get(l.key) ?? l.key}`)}</li>`)
            .join('')}</ul>`
        : '',
      sourceLine(s),
    ].join(''),
  );
  return { path, title: `${alias} ${catName} — AI가 부르는 가게 · ${BRAND}`, description, body };
}

/** /e/{slug}: 스냅샷의 카테고리 상위 3에 든 브랜드만 정적 내용을 만든다 */
export function entityPage(slug: string, s: Snapshot): PageParts | null {
  const hits = s.categories.flatMap((c) => c.leaders.filter((l) => l.slug === slug).map((l) => ({ c, l })));
  if (!hits.length) return null;
  const name = hits[0].l.name;
  const week = weekLabel(s.meta.week_start);
  hits.sort((a, b) => a.l.rank - b.l.rank || b.c.questions - a.c.questions);
  const description = `${name}: ${hits
    .slice(0, 3)
    .map(({ c, l }) => `${c.name_ko} ${l.rank}위`)
    .join(', ')} — GenRank.com 측정 주 ${s.meta.week_start ?? '정보 없음'} 스냅샷. AI가 인용한 출처, 사이트의 AI 크롤러 접근 상태, 경쟁 브랜드와의 출처 격차를 봅니다.`;
  const body = wrap(
    [
      `<p class="text-sm text-ink-600">${app('/', BRAND)} · 브랜드</p>`,
      `<h1 class="mt-2 font-serif text-3xl font-bold">${esc(name)} AI 추천 순위·인용 출처</h1>`,
      `<p class="mt-2 text-sm">${gr(grEntityUrl(slug), 'GenRank.com 브랜드 페이지')}</p>`,
      `<h2 class="mt-6 border-b-2 border-ink-900 pb-1 font-serif text-xl font-bold">상위 3위 안에 든 업종 — 측정 주 ${esc(week)} 스냅샷</h2>`,
      `<ul class="divide-y divide-ink-200">${hits
        .map(({ c, l }) => `<li class="py-2">${app(`/c/${c.key}`, c.name_ko)} ${l.rank}위 — 점수 ${fmt(l.score)} · ${gr(grCategoryUrl(c.key), 'GenRank.com')}</li>`)
        .join('')}</ul>`,
      sourceLine(s),
    ].join(''),
  );
  return { path: `/e/${encodeURIComponent(slug)}`, title: categoryTitle(name), description, body };
}

export function sitemap(paths: string[], lastmod: string): string {
  const day = lastmod.slice(0, 10);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths
    .map((p) => `  <url><loc>${esc(SITE + p)}</loc><lastmod>${day}</lastmod></url>`)
    .join('\n')}\n</urlset>\n`;
}

export const entitySlugs = (s: Snapshot) => [...new Set(s.categories.flatMap((c) => c.leaders.map((l) => l.slug)))];

// ── Pages Function이 API 응답(에지 캐시)으로 만드는 페이지 ─────────────────────

const liveSource = (week: string | null | undefined) =>
  `<p class="mt-6 border-t border-ink-300 pt-2 text-sm text-ink-700">출처: ${gr('https://www.genrank.com', 'GenRank.com')} API 응답 · 측정 주 ${esc(weekLabel(week ?? null))}. 실시간 값은 분석 화면에서 다시 불러옵니다.</p>`;

export interface QuestionInfo {
  slug: string;
  text: string;
  intent?: string | null;
}

export const questionTitle = (text: string, categoryName: string) => `${text} — ${categoryName} AI 답변·추천 브랜드 · ${BRAND}`;

/** /c/{key}/q/{slug}: 질문 하나의 주소 */
export function questionPage(cat: { key: string; name_ko: string }, q: QuestionInfo, all: QuestionInfo[], week: string | null | undefined): PageParts {
  const path = `/c/${cat.key}/q/${encodeURIComponent(q.slug)}`;
  const description = `GenRank.com이 AI 서비스에 매주 묻는 ${cat.name_ko} 질문 “${q.text}”. AI 답변에 오른 브랜드와 인용 출처, 1·2위 브랜드의 격차와 이번 주 할 일을 ${BRAND}에서 봅니다.${
    week ? ` 측정 주 ${week}.` : ''
  }`;
  const others = all.filter((x) => x.slug !== q.slug).slice(0, 12);
  const body = wrap(
    [
      `<p class="text-sm text-ink-600">${app('/', BRAND)} · ${app(`/c/${cat.key}`, cat.name_ko)} · 질문</p>`,
      `<h1 class="mt-2 font-serif text-3xl font-bold">${esc(q.text)}</h1>`,
      `<p class="mt-2">${esc(cat.name_ko)} 업종에서 GenRank.com이 AI 서비스에 반복해 묻는 질문입니다. 답변에 나온 브랜드와 출처를 세어 순위와 인용 출처를 만듭니다.</p>`,
      `<p class="mt-2 text-sm">${gr(grQuestionUrl(q.slug), 'GenRank.com 질문 페이지')} · ${gr(grCategoryUrl(cat.key), 'GenRank.com 카테고리 페이지')}</p>`,
      `<p class="mt-6 font-semibold">${app(`/c/${cat.key}?view=gap`, `${cat.name_ko} 격차 진단·이번 주 할 일 열기`)}</p>`,
      others.length
        ? `<h2 class="mt-6 border-b-2 border-ink-900 pb-1 font-serif text-xl font-bold">${esc(cat.name_ko)}의 다른 질문</h2><ul class="divide-y divide-ink-200">${others
            .map((x) => `<li class="py-2">${app(`/c/${cat.key}/q/${encodeURIComponent(x.slug)}`, x.text)}</li>`)
            .join('')}</ul>`
        : '',
      liveSource(week),
    ].join(''),
  );
  return { path, title: questionTitle(q.text, cat.name_ko), description, body };
}

export interface EntityCategoryInfo {
  key: string;
  name_ko: string;
  rank?: number;
  total?: number;
}

/** /e/{slug}: 스냅샷 상위 3 밖 브랜드. 검색·overview 응답으로 만든다 */
export function entityLivePage(e: { slug: string; name: string; description?: string | null }, cats: EntityCategoryInfo[], week: string | null | undefined): PageParts {
  const ranked = [...cats].sort((a, b) => (a.rank && a.total && b.rank && b.total ? a.rank / a.total - b.rank / b.total : 0)).slice(0, 12);
  const label = (c: EntityCategoryInfo) => (c.rank ? `${c.name_ko} ${c.rank}위${c.total ? `/${fmt(c.total)}` : ''}` : c.name_ko);
  const description = `${e.name}: ${ranked.length ? ranked.slice(0, 3).map(label).join(', ') : '아직 순위에 오른 업종 없음'} — GenRank.com${
    week ? ` 측정 주 ${week}` : ''
  }. AI가 인용한 출처, 사이트의 AI 크롤러 접근 상태, 경쟁 브랜드와의 출처 격차를 봅니다.`;
  const body = wrap(
    [
      `<p class="text-sm text-ink-600">${app('/', BRAND)} · 브랜드</p>`,
      `<h1 class="mt-2 font-serif text-3xl font-bold">${esc(e.name)} AI 추천 순위·인용 출처</h1>`,
      e.description ? `<p class="mt-2">${esc(e.description)}</p>` : '',
      `<p class="mt-2 text-sm">${gr(grEntityUrl(e.slug), 'GenRank.com 브랜드 페이지')}</p>`,
      ranked.length
        ? `<h2 class="mt-6 border-b-2 border-ink-900 pb-1 font-serif text-xl font-bold">순위에 오른 업종</h2><ul class="divide-y divide-ink-200">${ranked
            .map((c) => `<li class="py-2">${app(`/c/${c.key}?view=gap`, label(c))} · ${gr(grCategoryUrl(c.key), 'GenRank.com')}</li>`)
            .join('')}</ul>`
        : '',
      liveSource(week),
    ].join(''),
  );
  return { path: `/e/${encodeURIComponent(e.slug)}`, title: categoryTitle(e.name), description, body };
}

export function notFoundPage(what: string): PageParts {
  return {
    path: '/404',
    title: `찾을 수 없는 주소 — ${BRAND}`,
    description: `${what}을(를) 찾지 못했습니다.`,
    noindex: true,
    body: wrap(
      `<h1 class="font-serif text-3xl font-bold">${esc(what)}을(를) 찾지 못했습니다</h1><p class="mt-2">주소가 바뀌었거나 GenRank.com 데이터에 없는 항목입니다.</p><p class="mt-4 font-semibold">${app('/', '처음으로 — 내 브랜드·업종 찾기')}</p>`,
    ),
  };
}
