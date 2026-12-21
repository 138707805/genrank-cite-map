// 데이터 소스 모드 판정. 예시 데이터는 주소에 ?sample=1을 붙였을 때만 쓴다(개발용 VITE_FORCE_SAMPLE=1도 허용).
// /api/health가 실패하거나 키가 없다고 해도 예시로 바꾸지 않고 'unavailable'을 돌려준다 — 심사·사용 중 가짜 숫자가 뜨지 않게.

export type DataMode = 'live' | 'sample';
export type Detected = DataMode | 'unavailable';

export const wantsSample = (search: string) => new URLSearchParams(search).get('sample') === '1';

export interface DetectOptions {
  search?: string;
  forceSample?: boolean;
  /** 각 시도 전 대기(ms). 기본: 바로, 400ms, 800ms 후 — 총 3번 */
  delays?: number[];
  sleep?: (ms: number) => Promise<void>;
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export async function detectMode(fetchImpl: typeof fetch = fetch, opts: DetectOptions = {}): Promise<Detected> {
  const { search = '', forceSample = import.meta.env.VITE_FORCE_SAMPLE === '1', delays = [0, 400, 800], sleep = wait } = opts;
  if (forceSample || wantsSample(search)) return 'sample';
  for (const d of delays) {
    if (d) await sleep(d);
    try {
      const res = await fetchImpl('/api/health', { headers: { Accept: 'application/json' }, cache: 'no-store' });
      if (!res.ok) continue;
      const body = (await res.json()) as { ok?: boolean; hasKey?: boolean };
      if (body?.hasKey === true) return 'live';
      if (body?.hasKey === false) return 'unavailable'; // 서버에 키가 없음: 다시 물어도 같다
    } catch {
      // 네트워크 오류, 또는 vite dev 단독 실행에서 /api/health가 index.html을 돌려줘 JSON 파싱 실패
    }
  }
  return 'unavailable';
}
