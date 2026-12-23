// 「동네 호명부」 계산 — GenRank.com의 지역 질문 응답(/questions/{slug}/results) 하나에서
// "우리 동네 이름으로 AI에게 물었을 때 AI가 실제로 부른 가게"를 만든다.
// 모든 숫자는 API 응답 그대로에서 세고, 지어낸 값은 없다.
import type { QuestionResultsResponse } from './types';

export interface RollCallNamed {
  id: string;
  slug: string;
  name: string;
  /** 이번 주 답변(6개 AI) 중 이 가게를 이름으로 부른 AI의 model_id */
  modelIds: string[];
  modelCount: number;
  /** 4주(window) cells_4w의 mentions 합 */
  mentions4w: number;
  /** 이름을 부른 모델들의 4주 시도 수 합 */
  trials4w: number;
  /** 4주 평균 순위(mean_rank 평균, 없으면 null) */
  meanRank4w: number | null;
  /** AI가 실제로 쓴 문장에서 이 가게 이름 주변 */
  quote: { modelName: string; text: string; hit: [number, number] } | null;
}

export interface RollCallSource {
  domain: string;
  /** 이 도메인을 인용한 답변 수(답변당 한 번) */
  answers: number;
  /** 인용된 횟수(같은 답변에서 여러 번 인용하면 그만큼) */
  citations: number;
  type: string | null;
}

export interface RollCallResponseLine {
  modelId: string;
  modelName: string;
  status: string;
  entityCount: number;
  citationCount: number;
  text: string;
}

export interface RollCall {
  weekStart: string;
  methodologyVersion: string | null;
  questionText: string;
  questionSlug: string;
  models: { id: string; name: string }[];
  answered: number;
  named: RollCallNamed[];
  stats: { namedThisWeek: number; named4w: number; unanimous: number; atLeast2: number; citations: number; citingAnswers: number };
  sources: RollCallSource[];
  responses: RollCallResponseLine[];
  window: { from: string; to: string } | null;
}

const SPACE = /\s+/g;

/** 답변 원문에서 마크다운 장식·링크 주소를 걷어 낸 글 */
export function normalizeAnswer(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
    .replace(/\*\*|__|`/g, '')
    .replace(/\[강조 표시 시작\]|\[강조 표시 끝\]/g, '')
    // 구글 AI 개요 원문에 붙는 인용 앵커 토큰(예: _VeEma8OJE8CQwbkPyq-92A4_23)은 걷어 낸다
    .replace(/\s*_[A-Za-z0-9_-]{8,}\s*/g, ' ')
    .replace(/\s+([,.)])/g, '$1')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const SUFFIXES = ['치과의원', '치과병원', '한의원', '의원', '병원', '약국', '학원', '센터', '본점', '지점', '호점', '점'];

/** 답변에 실제로 적히는 이름 변형을 만든다: "안양연합치과의원" → "안양연합치과", "연세메인치과의원 안양" → "연세메인치과의원"/"연세메인치과" */
export function nameVariants(name: string): string[] {
  const out = new Set<string>();
  const add = (s: string) => {
    const t = s.trim();
    if (t.length >= 3) out.add(t);
  };
  add(name);
  add(name.replace(SPACE, ''));
  const parts = name.split(SPACE).filter(Boolean);
  if (parts.length > 1) {
    add(parts.slice(0, -1).join(''));
    add(parts.slice(0, -1).join(' '));
    add(parts[0]);
  }
  for (const base of [name.replace(SPACE, ''), ...parts.map((p) => p.replace(SPACE, ''))]) {
    for (const suf of SUFFIXES) {
      if (base.endsWith(suf) && base.length - suf.length >= 3) add(base.slice(0, base.length - suf.length));
    }
  }
  return [...out].sort((a, b) => b.length - a.length);
}

function findAllHits(text: string, name: string): { start: number; end: number }[] {
  const lower = text.toLowerCase();
  const hits: { start: number; end: number }[] = [];
  const seen = new Set<number>();
  for (const v of nameVariants(name)) {
    const needle = v.toLowerCase();
    let from = 0;
    for (;;) {
      const i = lower.indexOf(needle, from);
      if (i < 0) break;
      if (!seen.has(i)) {
        seen.add(i);
        hits.push({ start: i, end: i + v.length });
      }
      from = i + needle.length;
    }
  }
  return hits.sort((a, b) => a.start - b.start);
}

const isSentenceEnd = (text: string, i: number) => (text[i] === '.' || text[i] === '?' || text[i] === '!') && (i + 1 >= text.length || /\s/.test(text[i + 1]));

/** 제목 줄만 있는 이름("### 평촌이생각치과의원")이면 다음 줄의 설명을 이어 붙인다 */
function extendAfterHeading(text: string, from: number, nameLen: number): string {
  let i = from;
  let extra = '';
  for (let count = 0; count < 3 && i < text.length && extra.length < 70; count++) {
    while (i < text.length && (text[i] === '\n' || text[i] === ' ')) i++;
    let j = text.indexOf('\n', i);
    if (j < 0) j = text.length;
    const line = text.slice(i, j).replace(/^[#>*\-\s]+/, '').trim();
    i = j;
    if (!line || line.length <= nameLen + 2) continue;
    extra = extra ? `${extra} ${line}` : line;
    if (isSentenceEnd(extra, extra.length - 1)) break;
  }
  return extra;
}

/** AI 답변 원문에서 이 가게 이름이 나온 문장 하나를 떼어 낸다 */
export function quoteFor(rawText: string, name: string): { text: string; hit: [number, number] } | null {
  const text = normalizeAnswer(rawText);
  const hits = findAllHits(text, name);
  if (!hits.length) return null;
  let fallback: { text: string; hit: [number, number] } | null = null;

  for (const hit of hits) {
    let start = Math.max(0, hit.start - 100);
    let cutStart = start > 0;
    for (let i = hit.start - 1; i >= start; i--) {
      if (text[i] === '\n' || isSentenceEnd(text, i)) {
        start = i + 1;
        cutStart = false;
        break;
      }
    }
    let end = Math.min(text.length, hit.end + 120);
    let cutEnd = end < text.length;
    for (let i = hit.end; i < end; i++) {
      if (text[i] === '\n') {
        end = i;
        cutEnd = false;
        break;
      }
      if (isSentenceEnd(text, i)) {
        end = i + 1;
        cutEnd = false;
        break;
      }
    }
    if (end - start > 170) {
      start = Math.max(start, hit.start - 55);
      end = Math.min(end, hit.end + 95);
      cutStart = start > 0;
      cutEnd = end < text.length;
    }
    while (start < hit.start && /\s/.test(text[start])) start++;
    while (end > hit.end && /\s/.test(text[end - 1])) end--;
    const rawBody = text.slice(start, end).trim();
    // 제목·목록 기호("#", "*", "- ")는 뗀다
    const body = rawBody.replace(/^[#>*\-]+\s*/, '');
    const drop = rawBody.length - body.length;
    const hStart = Math.max(0, hit.start - start - drop);
    const hitLen = hit.end - hit.start;
    let out = `${cutStart ? '…' : ''}${body}${cutEnd ? '…' : ''}`;
    let hitOut: [number, number] = [hStart, hStart + hitLen];
    const hasSentence = /[.?!](\s|$)|[.?!]…/.test(body) && body.length > hitLen + 8;

    if (!hasSentence) {
      // 제목·목록 줄뿐이면 다음 줄 설명을 이어 붙인다
      const extra = extendAfterHeading(text, end, hitLen);
      if (extra) {
        out = `${out} — ${extra.length > 110 ? `${extra.slice(0, 110)}…` : extra}`;
      } else if (body.length <= hitLen + 3) {
        // 이름만 있는 줄이고 이어 붙일 말도 없으면 다음 이름 자리를 본다
        if (!fallback) fallback = { text: out, hit: hitOut };
        continue;
      }
    }
    if (out.length >= 24) return { text: out, hit: hitOut };
    if (!fallback) fallback = { text: out, hit: hitOut };
  }
  return fallback;
}

/** /questions/{slug}/results 응답 하나를 동네 호명부로 */
export function buildRollCall(data: QuestionResultsResponse): RollCall {
  const modelName = new Map<string, string>();
  for (const m of data.models ?? []) modelName.set(m.model_id, m.name);
  for (const r of data.responses ?? []) if (!modelName.has(r.model_id)) modelName.set(r.model_id, r.model_id.split('/').pop() ?? r.model_id);

  const names = new Map<string, { slug: string; name: string }>();
  for (const e of data.entities ?? []) names.set(e.id, { slug: e.slug, name: e.name });
  for (const r of data.responses ?? []) for (const e of r.entities ?? []) if (!names.has(e.id)) names.set(e.id, { slug: e.slug, name: e.name });

  const thisWeek = new Map<string, Set<string>>();
  const quotes = new Map<string, RollCallNamed['quote']>();
  const responses: RollCallResponseLine[] = [];

  for (const r of data.responses ?? []) {
    const mName = modelName.get(r.model_id) ?? r.model_id;
    responses.push({
      modelId: r.model_id,
      modelName: mName,
      status: r.status ?? 'ok',
      entityCount: r.entities?.length ?? 0,
      citationCount: r.citations?.length ?? 0,
      text: normalizeAnswer(r.response_text ?? ''),
    });
    if (r.status && r.status !== 'ok') continue;
    for (const e of r.entities ?? []) {
      if (!thisWeek.has(e.id)) thisWeek.set(e.id, new Set());
      thisWeek.get(e.id)!.add(r.model_id);
      if (!quotes.has(e.id)) {
        const q = quoteFor(r.response_text ?? '', names.get(e.id)?.name ?? e.name);
        if (q) quotes.set(e.id, { modelName: mName, ...q });
      }
    }
  }

  // 4주 cells_4w
  const agg = new Map<string, { mentions: number; trials: number; rankSum: number; rankN: number }>();
  for (const c of data.cells_4w?.cells ?? []) {
    const a = agg.get(c.entity_id) ?? { mentions: 0, trials: 0, rankSum: 0, rankN: 0 };
    if (c.mentions > 0) {
      a.mentions += c.mentions;
      a.trials += c.trials ?? 0;
      if (typeof c.mean_rank === 'number') {
        a.rankSum += c.mean_rank;
        a.rankN += 1;
      }
    }
    agg.set(c.entity_id, a);
  }
  // 이번 주 응답에 없어도 4주 언급이 있는 가게는 호명부에 남긴다
  for (const e of data.entities ?? []) {
    if (!agg.has(e.id) && !thisWeek.has(e.id)) agg.set(e.id, { mentions: 0, trials: 0, rankSum: 0, rankN: 0 });
  }

  const ids = new Set<string>([...thisWeek.keys(), ...agg.keys(), ...names.keys()]);
  const named: RollCallNamed[] = [];
  for (const id of ids) {
    const a = agg.get(id) ?? { mentions: 0, trials: 0, rankSum: 0, rankN: 0 };
    const models = [...(thisWeek.get(id) ?? [])];
    if (!models.length && a.mentions <= 0) continue;
    const nm = names.get(id);
    if (!nm) continue;
    named.push({
      id,
      slug: nm.slug,
      name: nm.name,
      modelIds: models,
      modelCount: models.length,
      mentions4w: a.mentions,
      trials4w: a.trials,
      meanRank4w: a.rankN ? Math.round((a.rankSum / a.rankN) * 10) / 10 : null,
      quote: quotes.get(id) ?? null,
    });
  }
  named.sort((x, y) => y.modelCount - x.modelCount || y.mentions4w - x.mentions4w || x.name.localeCompare(y.name, 'ko'));

  // 인용 출처: 답변 수(답변당 도메인 한 번)와 인용 횟수를 같이 센다
  const src = new Map<string, { answers: number; citations: number; type: string | null }>();
  let citations = 0;
  let citingAnswers = 0;
  for (const r of data.responses ?? []) {
    const doms = new Set<string>();
    for (const c of r.citations ?? []) {
      citations += 1;
      if (!c.domain) continue;
      doms.add(c.domain);
      const cur = src.get(c.domain) ?? { answers: 0, citations: 0, type: null };
      cur.citations += 1;
      if (!cur.type && c.type && c.type !== 'other') cur.type = c.type;
      if (!cur.type && c.type) cur.type = c.type;
      src.set(c.domain, cur);
    }
    if (doms.size) citingAnswers += 1;
    for (const d of doms) src.get(d)!.answers += 1;
  }
  const sources: RollCallSource[] = [...src.entries()]
    .map(([domain, v]) => ({ domain, answers: v.answers, citations: v.citations, type: v.type }))
    .sort((a, b) => b.citations - a.citations || b.answers - a.answers || a.domain.localeCompare(b.domain));

  const answered = responses.filter((r) => r.status === 'ok').length;
  const stats = {
    namedThisWeek: named.filter((x) => x.modelCount > 0).length,
    named4w: named.filter((x) => x.mentions4w > 0).length,
    unanimous: answered > 0 ? named.filter((x) => x.modelCount === answered).length : 0,
    atLeast2: named.filter((x) => x.modelCount >= 2).length,
    citations,
    citingAnswers,
  };

  return {
    weekStart: data.week_start,
    methodologyVersion: data.methodology_version ?? data.meta?.methodology_version ?? null,
    questionText: data.question?.text ?? '',
    questionSlug: data.question?.slug ?? '',
    models: [...modelName.entries()].map(([id, name]) => ({ id, name })),
    answered,
    named,
    stats,
    sources,
    responses,
    window: data.cells_4w ? { from: data.cells_4w.from_week, to: data.cells_4w.to_week } : null,
  };
}

const norm = (s: string) => s.replace(SPACE, '').toLowerCase();

/** "내 가게 이름이 불렸나?" — 적은 이름이 호명부에 있는지 */
export function matchShop(named: RollCallNamed[], query: string): RollCallNamed[] {
  const q = norm(query);
  if (q.length < 2) return [];
  return named.filter((x) => norm(x.name).includes(q));
}

/** 맞는 이름이 없을 때 "혹시 이 가게?" 후보: 글자 2개 이상이 겹치는 가게 */
export function similarNames(named: RollCallNamed[], query: string, limit = 3): RollCallNamed[] {
  const q = norm(query);
  if (q.length < 2) return [];
  const scored: { x: RollCallNamed; score: number }[] = [];
  for (const x of named) {
    const n = norm(x.name);
    let score = 0;
    for (let i = 0; i < q.length - 1; i++) {
      const gram = q.slice(i, i + 2);
      if (n.includes(gram)) score += 1;
    }
    if (n.startsWith(q.slice(0, 2)) || q.startsWith(n.slice(0, 2))) score += 1;
    if (score >= 2) scored.push({ x, score });
  }
  return scored.sort((a, b) => b.score - a.score || b.x.modelCount - a.x.modelCount).slice(0, limit).map((s) => s.x);
}

// ── 「동네 이름을 빼면」(같은 업종의 전국 질문) 비교 — 첫 화면 후크의 근거 ─────────
export interface NationalSilent {
  modelId: string;
  modelName: string;
  /** 그 AI가 실제로 쓴 답변 첫머리(되묻는 문장 포함) */
  snippet: string;
}

export interface NationalContrast {
  questionText: string;
  questionSlug: string;
  weekStart: string;
  answered: number;
  /** 이번 주 답변에서 가게 이름을 하나도 대지 않은 AI (지역을 되묻거나 고르는 기준만 말한 답변) */
  silent: NationalSilent[];
  /** 이름을 말한 AI들이 부른 서로 다른 가게 수 */
  namedCount: number;
}

/** 답변 첫머리 1~2문장(최대 limit자) — "어느 지역에서 찾으세요?" 같은 되묻는 문장을 그대로 쓰려고 */
export function leadingQuote(text: string, limit = 80): string {
  const t = normalizeAnswer(text).replace(/\s*\n+\s*/g, ' ').trim();
  if (!t) return '';
  if (t.length <= limit) return t;
  const head = t.slice(0, limit + 1);
  const end = Math.max(head.lastIndexOf('? '), head.lastIndexOf('. '), head.lastIndexOf('! '));
  if (end >= 8) return t.slice(0, end + 1).trim();
  const sp = head.lastIndexOf(' ');
  return `${(sp > 12 ? t.slice(0, sp) : t.slice(0, limit)).trim()}…`;
}

/** /questions/{slug}/results(전국 질문) 응답 하나를 「동네 이름을 빼면」 비교로 */
export function buildNationalContrast(data: QuestionResultsResponse): NationalContrast {
  const modelName = new Map<string, string>();
  for (const m of data.models ?? []) modelName.set(m.model_id, m.name);
  for (const r of data.responses ?? []) if (!modelName.has(r.model_id)) modelName.set(r.model_id, r.model_id.split('/').pop() ?? r.model_id);

  const ids = new Set<string>();
  const silent: NationalSilent[] = [];
  let answered = 0;
  for (const r of data.responses ?? []) {
    if (r.status && r.status !== 'ok') continue;
    answered += 1;
    const ents = r.entities ?? [];
    for (const e of ents) ids.add(e.id ?? e.name);
    if (!ents.length) {
      silent.push({ modelId: r.model_id, modelName: modelName.get(r.model_id) ?? r.model_id, snippet: leadingQuote(r.response_text ?? '') });
    }
  }
  // 되묻는 말(?)이 들어간 답변을 앞에 — 후크에 "어느 지역에서 찾으세요?" 같은 문장을 쓰려고
  silent.sort((a, b) => Number(b.snippet.includes('?')) - Number(a.snippet.includes('?')));
  return {
    questionText: data.question?.text ?? '',
    questionSlug: data.question?.slug ?? '',
    weekStart: data.week_start,
    answered,
    silent,
    namedCount: ids.size,
  };
}

// ── 「매주 월요일 9시」 알림 .ics (그 동네·업종의 호명부를 다시 여는 일정) ────────────
const icsEsc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (c) => `\\${c}`);
const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;

/** 다가오는 월요일 오전 9시 KST(월요일 00:00 UTC). 이미 지났으면 다음 주 */
export function nextMondayNineFrom(now: Date): Date {
  const d = new Date(now.getTime());
  d.setUTCHours(0, 0, 0, 0);
  while (d.getUTCDay() !== 1 || d.getTime() <= now.getTime()) d.setUTCDate(d.getUTCDate() + 1);
  return d;
}

export function rollcallReminderIcs(origin: string, path: string, title: string, description: string, now: Date = new Date()): string {
  const start = nextMondayNineFrom(now);
  const end = new Date(start.getTime() + 10 * 60_000);
  const url = `${origin}${path}`;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Dongne-Homyeongbu//Weekly Rollcall//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Seoul',
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0900',
    'TZOFFSETTO:+0900',
    'TZNAME:KST',
    'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',
    `UID:dongne-homyeongbu-${encodeURIComponent(path)}@genrank-cite-map.pages.dev`,
    `DTSTAMP:${stamp(now)}`,
    'DTSTART;TZID=Asia/Seoul:' + `${start.getUTCFullYear()}${pad(start.getUTCMonth() + 1)}${pad(start.getUTCDate())}T090000`,
    'DTEND;TZID=Asia/Seoul:' + `${end.getUTCFullYear()}${pad(end.getUTCMonth() + 1)}${pad(end.getUTCDate())}T091000`,
    'RRULE:FREQ=WEEKLY;COUNT=8',
    `SUMMARY:${icsEsc(title)}`,
    `DESCRIPTION:${icsEsc(`${description}\n${url}`)}`,
    `URL:${url}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT0M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsEsc(title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
