// 홈 인기 업종 캐시 예열.
// 이유: 업종 하나를 처음 열면 GenRank.com API를 4~6번 부른다. 심사·방문자가 몰리는 인기 업종을 미리 열어 두면
// 에지 캐시(6시간)와 이 브라우저 캐시가 차서 첫 화면이 빨라지고 분당 한도(일요일 10회)에 덜 걸린다.
// Pages에는 cron이 없고, 예약 워크플로는 일요일 하루 한도(100회)를 혼자 써 버릴 수 있어 "홈을 연 브라우저가 한가할 때 순차로"만 한다.
// 호출 상한: 브라우저 세션당 1번 × 상위 3개 업종 × 4개 경로 = 12회. 에지에 신선한 저장본이 있으면 업스트림 호출은 0회.
import type { Client, Params } from './api';

/** 업종 화면(CategoryView)이 첫 화면에 부르는 핵심 데이터. 캐시 키가 같아야 하므로 둘이 이 값을 같이 쓴다. */
export const CORE: Record<'rankings' | 'matrix' | 'citations' | 'graph', Params> = {
  rankings: { limit: 20 },
  matrix: { limit: 50 },
  citations: { limit: 30, urls: 3 },
  graph: { nodes: 30, min_answers: 2, domains: 15 },
};

const FLAG = 'citamap:warmed:v1';

export async function warmCategories(client: Client, keys: string[], signal: AbortSignal, gapMs = 1500): Promise<number> {
  let calls = 0;
  for (const key of keys) {
    for (const [sub, params] of Object.entries(CORE)) {
      if (signal.aborted) return calls;
      try {
        calls++;
        const r = await client.get(`categories/${key}/${sub}`, { language: 'ko', ...params }, { signal });
        if (r.staleBecause) return calls; // 한도·장애 신호면 더 부르지 않는다
      } catch {
        return calls;
      }
      await new Promise((res) => setTimeout(res, gapMs));
    }
  }
  return calls;
}

/** 세션당 한 번, 데이터 절약 모드가 아니고 live일 때만 */
export function shouldWarm(client: Client): boolean {
  if (client.mode !== 'live') return false;
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return false;
  try {
    return !sessionStorage.getItem(FLAG);
  } catch {
    return false;
  }
}

export function markWarmed() {
  try {
    sessionStorage.setItem(FLAG, '1');
  } catch {
    /* 저장 불가: 다음 홈 방문에서 다시 예열될 수 있음(에지 HIT라 업스트림 부담 없음) */
  }
}
