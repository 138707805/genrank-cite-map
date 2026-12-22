// 이번 주 실행 노트: 격차 출처 + 인용 우선순위를 체크리스트로. 새 점수·임의 수치 없이 응답 숫자와 규칙 문장만 쓴다.
import type { SourceGap, SourceRow, SurfaceGap } from './gap';
import type { Priority } from './transform';
import type { CitationsResponse, MatrixResponse } from './types';
import { isGenRank, rankTargets } from './diagnosis';
import { serviceInfo, TYPE_ACTION, typeMeta } from './palette';
import { mentionRate } from './transform';
import { weekLabel } from './week';

export type NoteOrigin = 'gap' | 'priority' | 'manual';

export interface NoteItem {
  domain: string;
  type: string;
  origin: NoteOrigin[];
  /** 규칙 기반 이유 문장 */
  reasons: string[];
  /** 카테고리 1~3위 중 이 출처와 연결된 브랜드(graph, 최근 4주) */
  topBrands: string[];
  /** 이번 주 카테고리에서 이 출처를 인용한 AI 서비스 수·답변 수(citations). 목록 밖이면 null */
  models: number | null;
  responses: number | null;
  /** 브랜드 기준 최근 4주: 그 브랜드를 언급한 답변 중 이 출처를 인용한 답변 수(overview.sources) */
  vsAnswers: number | null;
  meAnswers: number | null;
  urls: { url: string; title: string }[];
  /** 유형별 일반 가이드 — GenRank.com 데이터가 아닌 Cite-Map 해석 */
  action: string;
}

export interface NotesInput {
  priorities: Priority[];
  gap: SourceGap | null;
  citations: CitationsResponse | null;
  meName: string | null;
  vsName: string | null;
  added?: string[];
  removed?: string[];
}

export const NOTE_LIMITS = { gap: 5, priority: 5 };

export function buildNotes(input: NotesInput, limits = NOTE_LIMITS): NoteItem[] {
  const { priorities, gap, citations, meName, vsName, added = [], removed = [] } = input;
  const cite = new Map((citations?.domains ?? []).map((d) => [d.domain, d]));
  const rows = new Map<string, SourceRow>();
  for (const r of [...(gap?.gap ?? []), ...(gap?.strength ?? []), ...(gap?.common ?? [])]) rows.set(r.domain, r);
  const items = new Map<string, NoteItem>();

  const get = (domain: string, type: string): NoteItem => {
    let it = items.get(domain);
    if (!it) {
      const c = cite.get(domain);
      const r = rows.get(domain);
      const t = c?.type ?? r?.type ?? type;
      it = {
        domain,
        type: t,
        origin: [],
        reasons: [],
        topBrands: [],
        models: c ? c.models : null,
        responses: c ? c.responses : null,
        vsAnswers: r?.vs?.answers ?? null,
        meAnswers: r?.me?.answers ?? null,
        urls: (c?.urls ?? []).slice(0, 3).map(({ url, title }) => ({ url, title })),
        action: TYPE_ACTION[t] ?? TYPE_ACTION.other,
      };
      items.set(domain, it);
    }
    return it;
  };

  // 격차 진단의 "우선 공략"과 같은 규칙·순서를 쓴다(두 화면이 다른 곳을 권하지 않게). 자체 사이트는 거기서 빠진다
  for (const { row: r } of gap ? rankTargets(gap, citations).ranked.slice(0, limits.gap) : []) {
    const it = get(r.domain, r.type);
    it.origin.push('gap');
    it.reasons.push(`${vsName ?? '경쟁 브랜드'}만 연결된 출처 — ${vsName ?? '경쟁 브랜드'} 언급 답변 ${r.vs!.answers}건이 인용(최근 4주), ${meName ?? '내 브랜드'} 상위 출처 목록에는 없음`);
  }
  for (const p of priorities.filter((x) => !isGenRank(x.domain)).slice(0, limits.priority)) {
    const it = get(p.domain, p.type);
    it.origin.push('priority');
    it.topBrands = p.brands;
    if (p.brands.length) it.reasons.push(`카테고리 상위 ${p.brands.join('·')}와 연결된 출처`);
    if (p.models > 0) it.reasons.push(`이번 주 AI ${p.models}곳이 인용`);
    if (rows.get(p.domain)?.me) it.reasons.push(`${meName ?? '내 브랜드'} 답변에서도 이미 인용됨 — 정보 최신화`);
  }
  for (const domain of added) {
    if (items.has(domain)) continue;
    const r = rows.get(domain);
    const it = get(domain, r?.type ?? cite.get(domain)?.type ?? 'other');
    it.origin.push('manual');
    it.reasons.push('격차 분석에서 직접 담음');
  }
  return [...items.values()].filter((it) => !removed.includes(it.domain));
}

// ── 로컬 저장(이 브라우저에만) ─────────────────────────────────────

export interface NoteState {
  done: string[];
  added: string[];
  removed: string[];
  /** 홈 화면 "이어서 하기"용 */
  name?: string;
  total?: number;
}

const NOTE_PREFIX = 'citamap:notes:v1:';
export const noteKey = (cat: string, week: string) => `${NOTE_PREFIX}${cat}:${week}`;
const EMPTY: NoteState = { done: [], added: [], removed: [] };

function store(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function loadNoteState(cat: string, week: string): NoteState {
  try {
    const raw = store()?.getItem(noteKey(cat, week));
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as NoteState) } : { ...EMPTY };
  } catch {
    return { ...EMPTY };
  }
}

export function saveNoteState(cat: string, week: string, s: NoteState): void {
  try {
    store()?.setItem(noteKey(cat, week), JSON.stringify(s));
  } catch {
    /* 저장 공간 없음: 화면 상태만 유지 */
  }
}

export interface SavedNote {
  cat: string;
  week: string;
  name: string;
  done: number;
  total: number;
}

/** 저장된 실행 노트(카테고리별 가장 최근 주만) */
export function savedNotes(): SavedNote[] {
  const s = store();
  if (!s) return [];
  const latest = new Map<string, SavedNote>();
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i);
    if (!k?.startsWith(NOTE_PREFIX)) continue;
    const [cat, week] = k.slice(NOTE_PREFIX.length).split(':');
    const st = loadNoteState(cat, week);
    if (!st.total) continue;
    const prev = latest.get(cat);
    if (!prev || prev.week < week) latest.set(cat, { cat, week, name: st.name ?? cat, done: st.done.length, total: st.total });
  }
  return [...latest.values()].sort((a, b) => b.week.localeCompare(a.week) || a.name.localeCompare(b.name));
}

/** 카테고리별 마지막으로 본 측정 주. 새 주가 들어왔으면 이전 주를 돌려준다. */
export function updateSeenWeek(cat: string, week: string): string | null {
  const s = store();
  if (!s) return null;
  const key = `citamap:seen:v1:${cat}`;
  try {
    const prev = s.getItem(key);
    if (prev !== week) s.setItem(key, week);
    return prev && prev < week ? prev : null;
  } catch {
    return null;
  }
}

const pairKey = (cat: string) => `citamap:pair:v1:${cat}`;
export function loadPair(cat: string): { me: string | null; vs: string | null } {
  try {
    const raw = store()?.getItem(pairKey(cat));
    return raw ? (JSON.parse(raw) as { me: string | null; vs: string | null }) : { me: null, vs: null };
  } catch {
    return { me: null, vs: null };
  }
}
export function savePair(cat: string, me: string | null, vs: string | null): void {
  try {
    store()?.setItem(pairKey(cat), JSON.stringify({ me, vs }));
  } catch {
    /* 무시 */
  }
}

// ── 내보내기 ─────────────────────────────────────────────────────

export interface ExportContext {
  categoryKey: string;
  categoryName: string;
  week: string;
  methodology: string | null;
  meName: string | null;
  vsName: string | null;
  surfaceGaps: SurfaceGap[];
  gap: SourceGap | null;
  items: NoteItem[];
  done: string[];
}

const mdCell = (s: string | number | null | undefined) => String(s ?? '—').replace(/\|/g, '\\|').replace(/\n/g, ' ');

export function evidenceText(it: NoteItem, meName: string | null, vsName: string | null): string {
  const parts: string[] = [];
  if (it.topBrands.length) parts.push(`연결된 상위 브랜드 ${it.topBrands.length}곳`);
  if (it.models !== null) parts.push(`이번 주 인용 AI ${it.models}곳 · 인용 답변 ${it.responses}건`);
  if (it.vsAnswers !== null) parts.push(`${vsName ?? '경쟁'} 언급 답변 중 ${it.vsAnswers}건`);
  if (it.meAnswers !== null) parts.push(`${meName ?? '내 브랜드'} 언급 답변 중 ${it.meAnswers}건`);
  return parts.join(' · ');
}

export function notesMarkdown(c: ExportContext): string {
  const done = new Set(c.done);
  const meAhead = c.surfaceGaps.filter((g) => g.ahead === 'me').map((g) => serviceInfo(g.surface).label);
  const vsAhead = c.surfaceGaps.filter((g) => g.ahead === 'vs').map((g) => serviceInfo(g.surface).label);
  const lines = [
    `# ${c.categoryName} — 이번 주 실행 노트 (${weekLabel(c.week)})`,
    '',
    c.meName && c.vsName ? `- 비교: 내 브랜드 **${c.meName}** vs 경쟁 **${c.vsName}**` : '- 비교 브랜드 없음',
    `- 진행: ${c.items.filter((i) => done.has(i.domain)).length}/${c.items.length} 완료`,
  ];
  if (c.surfaceGaps.length && c.meName && c.vsName) {
    lines.push(`- AI 서비스별 언급: ${c.meName} 앞섬 ${meAhead.join('·') || '없음'} / ${c.vsName} 앞섬 ${vsAhead.join('·') || '없음'}`);
  }
  if (c.gap) lines.push(`- 출처 격차(브랜드 기준 최근 4주): ${c.vsName}만 ${c.gap.gap.length}곳 · ${c.meName}만 ${c.gap.strength.length}곳 · 공통 ${c.gap.common.length}곳`);
  lines.push('', '## 체크리스트', '');
  for (const it of c.items) {
    lines.push(`- [${done.has(it.domain) ? 'x' : ' '}] **${it.domain}** (${typeMeta(it.type).label}) — ${it.reasons.join('; ')}`);
    const ev = evidenceText(it, c.meName, c.vsName);
    if (ev) lines.push(`  - 근거: ${ev}`);
    lines.push(`  - 할 일(Cite-Map 해석): ${it.action}`);
    for (const u of it.urls) lines.push(`  - 대표 페이지: ${u.url}`);
  }
  if (c.gap && (c.gap.gap.length || c.gap.strength.length)) {
    lines.push('', `## 출처 격차 (브랜드 기준 최근 4주, 답변 수)`, '', `| 구분 | 출처 | 유형 | ${mdCell(c.vsName)} | ${mdCell(c.meName)} |`, '| --- | --- | --- | ---: | ---: |');
    const add = (label: string, rows: SourceRow[]) =>
      rows.forEach((r) => lines.push(`| ${label} | ${mdCell(r.domain)} | ${typeMeta(r.type).label} | ${mdCell(r.vs?.answers)} | ${mdCell(r.me?.answers)} |`));
    add('경쟁만', c.gap.gap);
    add('내 브랜드만', c.gap.strength);
    add('공통', c.gap.common);
  }
  lines.push(
    '',
    '---',
    `출처: GenRank.com — https://www.genrank.com/ko-kr/c/${c.categoryKey} · 측정 주 ${weekLabel(c.week)}${c.methodology ? ` · 방법론 v${c.methodology}` : ''} · Cite-Map으로 정리`,
  );
  return lines.join('\n');
}

type Cell = string | number | null | undefined;

/** 스프레드시트 수식 실행 방지: = + - @ 탭 CR 로 시작하는 문자열 앞에 ' */
export function csvCell(v: Cell): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return `"${s.replace(/"/g, '""')}"`;
}

export const toCsv = (rows: Cell[][]) => '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';

export function exportCsvRows(c: ExportContext, matrix: MatrixResponse | null): Cell[][] {
  const rows: Cell[][] = [[`${c.categoryName} (${c.categoryKey}) · 측정 주 ${weekLabel(c.week)} · 출처: GenRank.com`], []];
  if (matrix?.rows.length) {
    rows.push(['표 1. 브랜드 × AI 서비스 언급(matrix)'], ['브랜드', '종합 순위', 'AI 서비스', '측정 모델', 'mentions', 'trials', '언급률(%)=mentions÷trials×100']);
    for (const r of matrix.rows) {
      matrix.surfaces.forEach((s, i) => {
        const cell = r.cells.find((x) => x.model_id === s.model_id) ?? r.cells[i];
        const sv = serviceInfo(s, i);
        rows.push([r.name, r.rank, sv.label, s.name, cell?.mentions ?? null, cell?.trials ?? null, cell ? mentionRate(cell.mentions, cell.trials) : null]);
      });
    }
    rows.push([]);
  }
  if (c.gap) {
    rows.push(
      ['표 2. 출처 격차(브랜드 기준 최근 4주: overview.sources / 카테고리 기준 이번 주: citations)'],
      ['구분', '출처', '유형', `${c.vsName} answers`, `${c.vsName} questions`, `${c.vsName} surfaces`, `${c.meName} answers`, `${c.meName} questions`, `${c.meName} surfaces`, '이번 주 카테고리 인용 답변', '이번 주 인용 AI 수'],
    );
    const add = (label: string, list: SourceRow[]) =>
      list.forEach((r) =>
        rows.push([label, r.domain, typeMeta(r.type).label, r.vs?.answers, r.vs?.questions, r.vs?.surfaces, r.me?.answers, r.me?.questions, r.me?.surfaces, r.citation?.responses, r.citation?.models]),
      );
    add('경쟁만(격차)', c.gap.gap);
    add('내 브랜드만(강점)', c.gap.strength);
    add('공통', c.gap.common);
  }
  return rows;
}
