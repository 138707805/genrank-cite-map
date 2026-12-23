// 「실행 → 다음 주 자동 대조」: 공략 출처를 측정 주와 함께 브라우저(localStorage)에 저장하고,
// 다음 측정 주가 들어오면 실제 GenRank.com overview 응답으로 내 브랜드 출처에 들어왔는지 판정한다.
// 캘린더 알림(.ics)은 매주 월요일 오전 9시(KST) 반복 일정으로 내려받는다.
import type { CitationsResponse, OverviewResponse } from './types';
import { categoryRank } from './diagnosis';

export interface WatchEntry {
  /** `${cat}:${meId}:${vsId}` */
  id: string;
  cat: string;
  catName: string;
  meId: string;
  meName: string;
  vsId: string;
  vsName: string;
  /** 저장할 때의 측정 주(week_start) */
  savedWeek: string;
  domains: string[];
  createdAt: string;
}

const KEY = 'citamap:watch:v1';
export const watchId = (cat: string, meId: string, vsId: string) => `${cat}:${meId}:${vsId}`;

function store(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function loadWatches(): WatchEntry[] {
  try {
    const raw = store()?.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as WatchEntry[]) : [];
    return Array.isArray(list) ? list.filter((e) => e && e.id && Array.isArray(e.domains)) : [];
  } catch {
    return [];
  }
}

function write(list: WatchEntry[]): void {
  try {
    store()?.setItem(KEY, JSON.stringify(list.slice(0, 40)));
  } catch {
    /* 저장 공간 없음: 화면 상태만 유지 */
  }
}

export function loadWatch(id: string): WatchEntry | null {
  return loadWatches().find((e) => e.id === id) ?? null;
}

/** 같은 업종·비교쌍의 이전 저장은 새 측정 주 저장으로 바꾼다 */
export function saveWatch(entry: WatchEntry): void {
  write([entry, ...loadWatches().filter((e) => e.id !== entry.id)]);
}

export function removeWatch(id: string): void {
  write(loadWatches().filter((e) => e.id !== id));
}

export type VerifyStatus = 'reflected' | 'not-yet' | 'waiting';

export interface VerifyRow {
  domain: string;
  status: VerifyStatus;
  /** 이번 주(또는 현재) 내 브랜드 상위 출처의 답변 수. 목록에 없으면 null */
  meAnswers: number | null;
  vsAnswers: number | null;
  /** 이번 주 카테고리 인용 순위(목록 밖이면 null) */
  citationRank: number | null;
}

/** 다음 주 대조: 현재 측정 주가 저장한 주보다 뒤면 내 브랜드 상위 출처에 들어왔는지로 판정 */
export function checkWatch(entry: WatchEntry, currentWeek: string | null, meOv: OverviewResponse | null, vsOv: OverviewResponse | null, citations: CitationsResponse | null): VerifyRow[] {
  const meMap = new Map((meOv?.sources ?? []).map((s) => [s.domain, s]));
  const vsMap = new Map((vsOv?.sources ?? []).map((s) => [s.domain, s]));
  const advanced = !!currentWeek && currentWeek > entry.savedWeek;
  return entry.domains.map((domain) => {
    const me = meMap.get(domain);
    const vs = vsMap.get(domain);
    return {
      domain,
      status: !advanced ? 'waiting' : me ? 'reflected' : 'not-yet',
      meAnswers: me ? me.answers : null,
      vsAnswers: vs ? vs.answers : null,
      citationRank: categoryRank(domain, citations),
    };
  });
}

export function verifySummary(rows: VerifyRow[]): string {
  const n = (s: VerifyStatus) => rows.filter((r) => r.status === s).length;
  if (rows.every((r) => r.status === 'waiting')) return `다음 측정 주에 ${rows.length}곳을 자동으로 대조합니다`;
  return `반영 ${n('reflected')}곳 · 아직 ${n('not-yet')}곳`;
}

// ── .ics 캘린더 알림 ──────────────────────────────────────────────

const icsEsc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (c) => `\\${c}`);
const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;

/** 저장한 측정 주의 월요일(week_start + 1일) 오전 9시 KST. 이미 지났으면 다음 월요일 */
export function nextMondayNine(weekStart: string, now: Date): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(weekStart);
  const base = m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + 1, 0, 0, 0)) : new Date(now.getTime());
  // 09:00 KST = 00:00 UTC
  base.setUTCHours(0, 0, 0, 0);
  while (base.getTime() <= now.getTime()) base.setUTCDate(base.getUTCDate() + 7);
  return base;
}

/** 매주 월요일 오전 9시(KST) 반복 일정 8회. 월요일 09:00 KST = 월요일 00:00 UTC */
export function watchIcs(entry: WatchEntry, origin: string, now: Date = new Date()): string {
  const start = nextMondayNine(entry.savedWeek, now);
  const end = new Date(start.getTime() + 10 * 60_000);
  const url = `${origin}/c/${entry.cat}?view=gap&me=${encodeURIComponent(entry.meId)}&vs=${encodeURIComponent(entry.vsId)}`;
  const title = `Cite-Map 다음 주 대조 — ${entry.meName} vs ${entry.vsName} (${entry.catName})`;
  const desc = `지난주에 저장한 공략 출처 ${entry.domains.length}곳이 이번 주 GenRank.com AI 답변에 반영됐는지 확인합니다.\\n${entry.domains.join(', ')}\\n${url}`;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Cite-Map//Next Week Verify//KO',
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
    `UID:cite-map-watch-${encodeURIComponent(entry.id)}@genrank-cite-map.pages.dev`,
    `DTSTAMP:${stamp(now)}`,
    'DTSTART;TZID=Asia/Seoul:' + `${start.getUTCFullYear()}${pad(start.getUTCMonth() + 1)}${pad(start.getUTCDate())}T090000`,
    'DTEND;TZID=Asia/Seoul:' + `${end.getUTCFullYear()}${pad(end.getUTCMonth() + 1)}${pad(end.getUTCDate())}T091000`,
    'RRULE:FREQ=WEEKLY;COUNT=8',
    `SUMMARY:${icsEsc(title)}`,
    `DESCRIPTION:${icsEsc(desc)}`,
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

export function downloadIcs(entry: WatchEntry, origin: string): void {
  const blob = new Blob([watchIcs(entry, origin)], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `cite-map-verify-${entry.cat}-${entry.savedWeek}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** 다가오는 월요일 오전 9시 KST(월요일 00:00 UTC). 이미 지난 날이면 다음 주 */
export function nextMondayNineFrom(now: Date): Date {
  const d = new Date(now.getTime());
  d.setUTCHours(0, 0, 0, 0);
  while (d.getUTCDay() !== 1 || d.getTime() <= now.getTime()) d.setUTCDate(d.getUTCDate() + 1);
  return d;
}

/** 저장한 대조가 없어도 받을 수 있는 「매주 월요일 9시」 주간 확인 .ics (8주 반복) */
export function weeklyReminderIcs(origin: string, now: Date = new Date()): string {
  const start = nextMondayNineFrom(now);
  const end = new Date(start.getTime() + 10 * 60_000);
  const url = `${origin}/`;
  const title = '동네 호명부 주간 확인 — 우리 동네에서 AI가 부르는 가게';
  const desc = `매주 월요일 오전 9시, 우리 동네 이름으로 AI에게 물었을 때 AI가 이름을 부른 가게를 확인합니다.\\n${url}`;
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
    'UID:cite-map-weekly@genrank-cite-map.pages.dev',
    `DTSTAMP:${stamp(now)}`,
    'DTSTART;TZID=Asia/Seoul:' + `${start.getUTCFullYear()}${pad(start.getUTCMonth() + 1)}${pad(start.getUTCDate())}T090000`,
    'DTEND;TZID=Asia/Seoul:' + `${end.getUTCFullYear()}${pad(end.getUTCMonth() + 1)}${pad(end.getUTCDate())}T091000`,
    'RRULE:FREQ=WEEKLY;COUNT=8',
    `SUMMARY:${icsEsc(title)}`,
    `DESCRIPTION:${icsEsc(desc)}`,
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

export function downloadWeeklyReminder(origin: string): void {
  const blob = new Blob([weeklyReminderIcs(origin)], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'cite-map-weekly-reminder.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
