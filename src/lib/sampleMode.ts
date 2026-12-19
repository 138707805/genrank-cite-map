// 데이터 소스 모드 판정: /api/health 1회 → hasKey:true면 live, 그 외(키 없음·/api 없음·오류)는 sample

export type DataMode = 'live' | 'sample';

export async function detectMode(fetchImpl: typeof fetch = fetch, forceSample = import.meta.env.VITE_FORCE_SAMPLE === '1'): Promise<DataMode> {
  if (forceSample) return 'sample';
  try {
    const res = await fetchImpl('/api/health', { headers: { Accept: 'application/json' } });
    if (!res.ok) return 'sample';
    const body = (await res.json()) as { ok?: boolean; hasKey?: boolean };
    return body?.hasKey === true ? 'live' : 'sample';
  } catch {
    // vite dev 단독 실행 시 /api/health가 index.html을 돌려줘 JSON 파싱이 실패한다
    return 'sample';
  }
}
