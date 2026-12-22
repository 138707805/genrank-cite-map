// 측정 주(week_start = 일요일 00:00 KST 시작) → "2026-51주 (2026-12-13 기준)"
// 주차 번호는 그 측정 주(일~토)의 월요일이 속한 ISO 8601 주차를 쓴다.
// (2026-12-13 일요일 → 월요일 2026-12-14 → ISO 2026-W51)

export function isoWeekOfMeasurement(weekStart: string): { year: number; week: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(weekStart);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + 1)); // 다음 날(월요일)
  if (Number.isNaN(d.getTime())) return null;
  const day = d.getUTCDay() || 7; // 월=1 … 일=7
  d.setUTCDate(d.getUTCDate() + 4 - day); // 같은 ISO 주의 목요일
  const year = d.getUTCFullYear();
  const week = Math.ceil(((d.getTime() - Date.UTC(year, 0, 1)) / 86_400_000 + 1) / 7);
  return { year, week };
}

export function weekLabel(weekStart: string | null | undefined): string {
  if (!weekStart) return '측정 주 정보 없음';
  const w = isoWeekOfMeasurement(weekStart);
  if (!w) return weekStart;
  return `${w.year}-${String(w.week).padStart(2, '0')}주 (${weekStart} 기준)`;
}

/** 데이터 묶음마다 붙이는 출처 표기 한 줄. 예시 데이터는 측정값이 아니라고 적는다 */
export function sourceLine(week: string | null | undefined, methodology: string | null | undefined, sample = false): string {
  return `출처: ${sample ? '예시 데이터(가상 숫자)' : 'GenRank.com API 응답'} · 측정 주 ${weekLabel(week)} · 방법론 ${methodology ? `v${methodology}` : '정보 없음'}`;
}

export function shortWeek(weekStart: string): string {
  const w = isoWeekOfMeasurement(weekStart);
  return w ? `${w.week}주` : weekStart;
}
