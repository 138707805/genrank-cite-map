// 검색·공유용 정적 HTML 조각(빌드 후 사전 렌더와 Pages Function이 같이 쓴다).
// 숫자는 스냅샷(GenRank.com API 응답) 그대로 쓰고, 측정 주·출처를 옆에 적는다.
import { grCategoryUrl, grEntityUrl, grQuestionUrl } from './genrank';
import { fmt } from './palette';
import { weekLabel } from './week';
import { agreementLabel, splitHeadline, splitReason, type SplitCategory, type SplitsFile } from './splits';

export const SITE = 'https://genrank-cite-map.pages.dev';
/** 고정 사용자·순간: 매주 월요일 출근 직후 동네 병원·매장 담당자가 10초 만에 확인하는 순간 */
export const POSITIONING = '매주 월요일 출근 직후, 1인 창업자·동네 병원/매장 담당자가 AI 6곳의 딴소리와 막힌 크롤러·보완할 출처 1곳을 10초 안에 확인하고 캘린더 알림까지 챙기는 도구';
export const TAGLINE = '한국어 AI 6곳이 같은 질문에 서로 다른 1위를 꼽는 곳과 그 이유를 GenRank.com 실제 데이터로 그립니다.';
/** 첫 화면 맨 위 한 줄 소개 */
export const HOME_LEAD = '한국어 AI 6곳에 같은 질문을 매주 묻고, 1위가 갈리는 업종과 갈린 이유(인용 출처 차이), 이번 주에 고칠 1곳을 10초 안에 보여 줍니다.';
export const HOME_TITLE = 'Cite-Map — AI 6곳 딴소리 지도 (합의 vs 충돌)';
export const HOME_DESCRIPTION = `AI 6곳 딴소리 지도 — 같은 질문에 한국어 AI 6곳이 서로 다른 1위를 꼽는 업종과 갈린 이유(인용 출처 차이)를 GenRank.com 실제 데이터로 보여 줍니다. 이번 주에 고칠 출처 1곳, robots.txt AI 크롤러 차단 점검, 다음 주 자동 대조와 매주 월요일 9시 캘린더 알림(.ics)까지.`;

export interface FindingLink {
  label: string;
  href: string;
}
export interface Finding {
  id: string;
  kind: string;
  headline: string;
  stat: string;
  detail: string;
  cite: string;
  genrank: FindingLink[];
  app: FindingLink[];
}
export interface FindingsFile {
  meta: { week_start: string | null; methodology_version: string | null; generated_at: string; scope_categories: string[]; scope_note: string; note: string };
  findings: Finding[];
}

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

export const categoryTitle = (name: string) => `${name} AI 추천 순위·인용 출처 — Cite-Map`;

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
    `<meta property="og:site_name" content="Cite-Map" />`,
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
      `<p class="text-sm text-ink-600">${app('/', 'Cite-Map')}${parent ? ` · ${app(`/c/${parent.key}`, parent.name_ko)}` : ''}</p>`,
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

export function homePage(s: Snapshot, findingsFile?: FindingsFile, splitsFile?: SplitsFile): PageParts {
  const busiest = [...s.categories].sort((a, b) => b.questions - a.questions || a.name_ko.localeCompare(b.name_ko));
  const f = findingsFile?.findings ?? [];
  const fw = findingsFile?.meta.week_start ?? s.meta.week_start;
  const fm = findingsFile?.meta.methodology_version ?? s.meta.methodology_version;
  const grLinks = [...new Map(f.flatMap((x) => x.genrank).map((l) => [l.href, l])).values()];
  const findingsHtml = f.length
    ? `<section aria-labelledby="findings"><h2 id="findings" class="mt-8 border-b-2 border-ink-900 pb-1 font-serif text-2xl font-bold">이번 주 발견 TOP ${f.length} — 실제 GenRank.com 응답에서 계산</h2>` +
      `<p class="mt-2 text-sm text-ink-700">측정 주: ${esc(weekLabel(fw))}${fm ? ` · 방법론 v${esc(fm)}` : ''} · ${esc(findingsFile!.meta.scope_note)}</p>` +
      `<ol class="mt-4 space-y-5">${f
        .map(
          (x, i) =>
            `<li class="border-t border-ink-300 pt-3"><p class="text-xs font-semibold text-accent-800">발견 ${i + 1} · 측정 주 ${esc(weekLabel(fw))}</p>` +
            `<h3 class="mt-1 font-serif text-xl font-bold leading-snug">${esc(x.headline)}</h3>` +
            `<p class="mt-1 font-semibold tabular-nums">${esc(x.stat)}</p>` +
            `<p class="mt-1 text-sm text-ink-800">${esc(x.detail)}</p>` +
            `<p class="mt-1 text-xs text-ink-600">근거: ${esc(x.cite)} · 출처: ${gr('https://www.genrank.com', 'GenRank.com')}</p>` +
            `<p class="mt-1 text-sm">원본 데이터: ${x.genrank.map((l) => gr(l.href, l.label)).join(' · ')}${x.genrank.length && x.app.length ? ' — ' : ''}${x.app.map((l) => app(l.href, l.label)).join(' · ')}</p></li>`,
        )
        .join('')}</ol>` +
      (grLinks.length
        ? `<p class="mt-3 text-xs text-ink-700">이 발견들에 쓴 GenRank.com 데이터 페이지: ${grLinks.map((l) => gr(l.href, l.label)).join(' · ')}</p>`
        : '') +
      '</section>'
    : '';
  const body = wrap(
    [
      `<h1 class="font-serif text-3xl font-bold leading-tight">같은 질문, AI 6곳의 1위가 갈리는 곳 — 딴소리 지도</h1>`,
      `<p class="mt-2 text-base text-ink-800">${esc(HOME_LEAD)}</p>`,
      splitsFile ? splitMapHtml(splitsFile) : '',
      `<section aria-labelledby="first-actions" class="mt-8"><h2 id="first-actions" class="font-serif text-xl font-bold">첫 화면 바로 쓰기</h2>` +
        `<h3 class="mt-3 font-serif text-lg font-bold">① 30초 점검 — 내 사이트, AI 크롤러가 들어올 수 있나</h3>` +
        `<p class="mt-1 text-sm">브랜드 이름을 넣으면 GenRank.com이 판독한 robots.txt에서 닫힌 AI 크롤러를 찾고, 붙일 Allow 줄(robots.txt Allow 패치)을 바로 만들어 복사하게 합니다. 이미 차단 사례: 공임나라(자동차 정비소 2위)는 robots.txt가 AI 크롤러 7개를 막고 있습니다.</p>` +
        `<h3 class="mt-3 font-serif text-lg font-bold">② 다음 주 자동 대조 — 이번 주에 고칠 1곳을 북마크하면 다음 주에 자동으로 대조합니다</h3>` +
        `<p class="mt-1 text-sm">격차 진단에서 우선 공략 3곳을 저장하면 측정 주와 함께 이 브라우저에 북마크되고, 다음 측정 주가 들어오면 실제 GenRank.com 응답으로 반영 여부를 판정합니다. 매주 월요일 오전 9시 캘린더 알림(.ics, 8주 반복)도 받습니다.</p></section>`,
      `<p class="mt-2 text-sm font-semibold text-ink-800">${esc(POSITIONING)}.</p>`,
      findingsHtml,
      `<h2 class="mt-8 border-b-2 border-ink-900 pb-1 font-serif text-xl font-bold">업종 ${s.categories.length}개 (질문 많은 순)</h2>`,
      `<ul class="columns-1 sm:columns-2">${busiest.map((c) => `<li class="py-1">${app(`/c/${c.key}`, c.name_ko)} <span class="text-xs text-ink-600">질문 ${c.questions}</span> · ${gr(grCategoryUrl(c.key), 'GenRank.com')}</span></li>`).join('')}</ul>`,
      sourceLine(s),
    ].join(''),
  );
  return { path: '/', title: HOME_TITLE, description: HOME_DESCRIPTION, body };
}

/** 「AI 6곳 딴소리 지도」 정적 HTML — 첫 카드 + 업종 칩 + 나머지 업종 <details> */
function splitMapHtml(sf: SplitsFile): string {
  const list = sf.categories;
  if (!list.length) return '';
  const week = weekLabel(sf.meta.week_start);
  const meth = sf.meta.methodology_version ? ` · 방법론 v${esc(sf.meta.methodology_version)}` : '';
  const card = (c: SplitCategory, primary: boolean) => {
    const rows = c.surfaces
      .map((x, i) => {
        const tops = x.tops.length
          ? `${x.tops.map((t) => `${esc(t.name)} <span class="text-xs text-ink-600">${t.mentions}회</span>`).join(' · ')}${x.tops.length > 1 ? ' (공동 1위)' : ''}`
          : '<span class="text-ink-600">이번 주 1위 없음 — 브랜드 언급·인용 0건</span>';
        const src = x.sources.length ? `<span class="font-semibold">${esc(x.sources[0].domain)}</span> ${x.sources[0].responses}건` : '인용 출처 없음';
        return `<li class="py-1">${i + 1}. <strong>${esc(x.name)}</strong> → ${tops} <span class="text-xs text-ink-600">| 인용 출처</span> ${src}</li>`;
      })
      .join('');
    const tag = primary ? 'h2' : 'h3';
    return (
      `<${tag} class="mt-2 font-serif text-xl font-bold">${esc(splitHeadline(c))}</${tag}>` +
      `<p class="mt-1 font-semibold">합의 ${esc(agreementLabel(c))} — 같은 1위를 꼽은 AI ${c.agreement}곳 (데이터 있는 AI ${c.counted}곳 기준) · 서로 다른 1위 ${c.distinct_leaders}곳 · 1위를 가른 인용 출처 ${c.distinct_sources}곳 · 서로 다른 1위 묶음 ${c.distinct_sets}가지</p>` +
      `<ol class="mt-2 text-sm">${rows}</ol>` +
      `<p class="mt-2 text-sm"><strong>왜 갈렸나</strong> — ${esc(splitReason(c))}</p>` +
      `<p class="mt-1 text-xs text-ink-600">측정 주 ${esc(week)}${meth} · matrix ${esc(c.window_from ?? '')}~${esc(c.window_to ?? '')} · 출처: GenRank.com API v2 응답</p>` +
      `<p class="mt-1 text-sm">${app(c.app_href, '이 업종 AI별 언급 비교')} · ${gr(c.genrank_href, `${c.name_ko} 원본 데이터`)}</p>`
    );
  };
  const first = list[0];
  const chips = list
    .map((c, i) => `<a class="${i === 0 ? 'font-semibold' : ''}" href="/?split=${esc(c.key)}">${esc(c.name_ko)} ${esc(agreementLabel(c))}</a>`)
    .join(' · ');
  const rest = list
    .slice(1)
    .map((c) => `<details class="mt-3 border-t border-ink-300 pt-2"><summary class="cursor-pointer font-semibold">${esc(c.name_ko)} — 합의 ${esc(agreementLabel(c))} (${esc(splitHeadline(c))})</summary>${card(c, false)}</details>`)
    .join('');
  return (
    `<section aria-labelledby="splitmap-title" id="splitmap" class="mt-4 border-2 border-ink-900 bg-paper-light p-4">` +
    `<p class="text-xs font-semibold text-accent-800">AI 6곳 딴소리 지도 · 측정 주 ${esc(week)}${meth}</p>` +
    card(first, true) +
    `<p class="mt-3 text-sm"><strong>다른 충돌 업종 보기</strong> — 업종 칩: ${chips}</p>` +
    `<p class="mt-1 text-xs text-ink-600">합의율 n/counted = 데이터가 있는 AI 중 같은 1위 묶음(공동 1위 포함)을 꼽은 최대 AI 수. 업종을 누르면 그 업종의 6곳 합의율과 갈린 이유가 열립니다(JavaScript). 아래에는 같은 내용을 업종별로 모두 적어 두었습니다.</p>` +
    rest +
    '</section>'
  );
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
      `<p class="text-sm text-ink-600">${app('/', 'Cite-Map')} · 브랜드</p>`,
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

export const questionTitle = (text: string, categoryName: string) => `${text} — ${categoryName} AI 답변·추천 브랜드 · Cite-Map`;

/** /c/{key}/q/{slug}: 질문 하나의 주소 */
export function questionPage(cat: { key: string; name_ko: string }, q: QuestionInfo, all: QuestionInfo[], week: string | null | undefined): PageParts {
  const path = `/c/${cat.key}/q/${encodeURIComponent(q.slug)}`;
  const description = `GenRank.com이 AI 서비스에 매주 묻는 ${cat.name_ko} 질문 “${q.text}”. AI 답변에 오른 브랜드와 인용 출처, 1·2위 브랜드의 격차와 이번 주 할 일을 Cite-Map에서 봅니다.${
    week ? ` 측정 주 ${week}.` : ''
  }`;
  const others = all.filter((x) => x.slug !== q.slug).slice(0, 12);
  const body = wrap(
    [
      `<p class="text-sm text-ink-600">${app('/', 'Cite-Map')} · ${app(`/c/${cat.key}`, cat.name_ko)} · 질문</p>`,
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
      `<p class="text-sm text-ink-600">${app('/', 'Cite-Map')} · 브랜드</p>`,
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
    title: '찾을 수 없는 주소 — Cite-Map',
    description: `${what}을(를) 찾지 못했습니다.`,
    noindex: true,
    body: wrap(
      `<h1 class="font-serif text-3xl font-bold">${esc(what)}을(를) 찾지 못했습니다</h1><p class="mt-2">주소가 바뀌었거나 GenRank.com 데이터에 없는 항목입니다.</p><p class="mt-4 font-semibold">${app('/', '처음으로 — 내 브랜드·업종 찾기')}</p>`,
    ),
  };
}
