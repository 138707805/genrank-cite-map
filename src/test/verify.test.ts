import { beforeEach, describe, expect, it } from 'vitest';
import { checkWatch, loadWatch, loadWatches, nextMondayNine, nextMondayNineFrom, removeWatch, saveWatch, verifySummary, watchIcs, watchId, weeklyReminderIcs, type WatchEntry } from '../lib/verify';
import { otherOrgSite } from '../lib/gap';
import { homePage } from '../lib/seo';
import type { OverviewResponse } from '../lib/types';
import findings from '../data/findings.json';
import type { FindingsFile, Snapshot } from '../lib/seo';

const entry: WatchEntry = {
  id: 'services-health-dental:me:vs',
  cat: 'services-health-dental',
  catName: '치과',
  meId: 'me',
  meName: '유디치과',
  vsId: 'vs',
  vsName: '서울대학교치과병원',
  savedWeek: '2026-12-20',
  domains: ['goodhosrank.com', 'unni.app'],
  createdAt: '2026-12-23T00:00:00.000Z',
};
const ov = (sources: [string, number][]) => ({ entity: { id: 'x', slug: 'x', name: 'x' }, sources: sources.map(([domain, answers]) => ({ domain, type: 'directory', answers, questions: 1, surfaces: 2 })) }) as unknown as OverviewResponse;

describe('다음 주 자동 대조', () => {
  beforeEach(() => localStorage.clear());

  it('측정 주가 그대로면 대기, 다음 주가 되면 내 상위 출처 포함 여부로 반영/아직 판정', () => {
    const same = checkWatch(entry, '2026-12-20', ov([['goodhosrank.com', 3]]), ov([['goodhosrank.com', 10]]), null);
    expect(same.map((r) => r.status)).toEqual(['waiting', 'waiting']);
    const next = checkWatch(entry, '2026-12-27', ov([['goodhosrank.com', 4]]), ov([['unni.app', 5]]), null);
    expect(next.map((r) => [r.domain, r.status, r.meAnswers, r.vsAnswers])).toEqual([
      ['goodhosrank.com', 'reflected', 4, null],
      ['unni.app', 'not-yet', null, 5],
    ]);
    expect(verifySummary(next)).toBe('반영 1곳 · 아직 1곳');
    expect(verifySummary(same)).toContain('다음 측정 주에 2곳');
  });

  it('같은 업종·비교쌍은 하나만 유지하고 지우면 사라진다', () => {
    saveWatch(entry);
    saveWatch({ ...entry, savedWeek: '2026-12-27' });
    expect(loadWatches()).toHaveLength(1);
    expect(loadWatch(entry.id)?.savedWeek).toBe('2026-12-27');
    removeWatch(watchId('services-health-dental', 'me', 'vs'));
    expect(loadWatches()).toEqual([]);
  });

  it('.ics: 매주 월요일 09:00 KST(00:00 UTC) 반복 8회, 제목·주소·알람 포함', () => {
    const now = new Date('2026-12-23T00:00:00Z');
    // 저장 주(2026-12-20 일)의 월요일은 이미 지났으므로 다음 월요일 2026-12-28
    expect(nextMondayNine('2026-12-20', now).toISOString()).toBe('2026-12-28T00:00:00.000Z');
    const ics = watchIcs(entry, 'https://genrank-cite-map.pages.dev', now);
    expect(ics).toContain('DTSTART;TZID=Asia/Seoul:20261228T090000');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;COUNT=8');
    expect(ics).toContain('SUMMARY:Cite-Map 다음 주 대조 — 유디치과 vs 서울대학교치과병원 (치과)');
    expect(ics).toContain('URL:https://genrank-cite-map.pages.dev/c/services-health-dental?view=gap&me=me&vs=vs');
    expect(ics).toContain('BEGIN:VALARM');
    expect(ics).toContain('goodhosrank.com\\, unni.app');
  });

  it('저장 없이도 받는 매주 월요일 9시 주간 .ics: 다음 월요일 09:00 KST·8주 반복·홈 주소', () => {
    const now = new Date('2026-12-23T01:00:00+09:00');
    expect(nextMondayNineFrom(now).toISOString()).toBe('2026-12-28T00:00:00.000Z');
    expect(nextMondayNineFrom(new Date('2026-12-28T00:00:00Z')).toISOString()).toBe('2027-01-04T00:00:00.000Z');
    const ics = weeklyReminderIcs('https://genrank-cite-map.pages.dev', now);
    expect(ics).toContain('DTSTART;TZID=Asia/Seoul:20261228T090000');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;COUNT=8');
    expect(ics).toContain('SUMMARY:Cite-Map 주간 확인 — AI 6곳 딴소리 지도');
    expect(ics).toContain('URL:https://genrank-cite-map.pages.dev/');
    expect(ics).toContain('BEGIN:VALARM');
  });
});

describe('타 브랜드 공식(참고) 판별', () => {
  it('병원·대학·공공 공식 도메인은 참고로, 글을 올릴 수 있는 매체·디렉터리는 후보로', () => {
    expect(otherOrgSite('dental.severance.healthcare', 'other')).toBe(true);
    expect(otherOrgSite('kuh.ac.kr', 'public')).toBe(true);
    expect(otherOrgSite('goodhosrank.com', 'directory')).toBe(false);
    expect(otherOrgSite('82cook.com', 'community')).toBe(false);
    expect(otherOrgSite('seoulface21.com', 'other')).toBe(false);
  });
});

describe('첫 HTML의 이번 주 발견 TOP 5', () => {
  it('실제 응답에서 계산한 발견과 측정 주·GenRank.com 데이터별 원본 링크·Cite-Map 연결을 담는다', () => {
    expect(findings.findings).toHaveLength(5);
    expect(findings.meta.week_start).toBe('2026-12-20');
    const snap = { meta: { generated_at: '2026-12-21T14:24:20Z', week_start: '2026-12-20', methodology_version: '7.2', note: '출처: GenRank.com API 응답 스냅샷' }, categories: [] } as Snapshot;
    const p = homePage(snap, findings as FindingsFile);
    expect(p.body).toContain('이번 주 발견 TOP 5');
    expect(p.body).toContain('측정 주: 2026-52주 (2026-12-20 기준)');
    expect(p.body).toContain('방법론 v7.2');
    for (const f of findings.findings) {
      expect(p.body).toContain(f.stat.replace(/&/g, '&amp;'));
      for (const l of f.genrank) expect(p.body).toContain(`href="${l.href.replace(/&/g, '&amp;')}"`);
    }
    expect(p.body).toMatch(/https:\/\/www\.genrank\.com\/ko-kr\/c\//);
    expect(p.body).toContain('https://www.genrank.com/ko-kr/e/');
  });
});
