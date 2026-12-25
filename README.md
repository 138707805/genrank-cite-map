# 동네 호명부 — 우리 동네 이름으로 AI에게 물으면, AI 6곳이 실제로 부르는 가게 · GenRank 2027 개발 트랙 0037

[![라이브](https://img.shields.io/badge/%EB%9D%BC%EC%9D%B4%EB%B8%8C-genrank--cite--map.pages.dev-9a3412)](https://genrank-cite-map.pages.dev) [![CI](https://github.com/138707805/genrank-cite-map/actions/workflows/ci.yml/badge.svg)](https://github.com/138707805/genrank-cite-map/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-374151)](LICENSE) [![Data: GenRank.com API v2](https://img.shields.io/badge/data-GenRank.com%20API%20v2-374151)](https://www.genrank.com/api/v2/docs.md)

> **동네 이름을 빼면 — AI 6곳 중 2곳은 가게 이름을 하나도 대지 않았습니다.** GPT-6 Luna: “어느 지역에서 찾으세요? 시·구나 동네를 알려주시면 가까운 곳으로 추려볼게요.” (전국 질문 “사랑니 발치 잘하는 치과 추천해 줘”)
> **동네 이름을 넣으면 — “평촌 치과 추천해 줘”에 AI 6곳이 25곳을 부릅니다.** (2026-52주 · GenRank.com API 응답)

**동네 이름(평촌·강남·분당…)과 업종(치과·카페…)을 고르면, GenRank.com이 6개 AI에게 매주 묻는 그 동네 질문(“평촌 치과 추천해 줘”)의 실제 답변에서 AI가 이름을 부른 동네 가게와 AI가 쓴 문장·인용 출처를 보여 줍니다. 내 가게 이름을 넣어 이번 주 불렸는지 5초 만에 확인하고, 매주 월요일 9시에 다시 확인하는 캘린더 알림(.ics)까지 받습니다.**

- **쓰는 사람과 순간**: 동네 가게(병원·미용실·카페·학원…) 사장님이 “손님이 요즘 AI에게 우리 동네를 묻는다는데, 우리 가게도 불리나?”를 확인하는 순간 — 첫 화면 하나로 확인합니다.
- **왜 GenRank.com 데이터가 꼭 필요한가**: 이 동네·업종으로 6개 AI(GPT·Claude·Gemini·네이버 AI 브리핑·네이버 AI탭·구글 AI 개요)가 실제로 한 **답변 원문**(`/questions/{slug}/results`)과 **4주 언급 수**(`cells_4w`)는 GenRank.com API v2에만 있고, 일반 AI에 물어보는 것만으로는 “6곳이 각각 뭘 불렀나”를 알 수 없습니다.
- **AI가 아는 동네 이름은 행정구역이 아닙니다**: “안양시 동안구”에게 AI는 “평촌”이라고 묻습니다. 그 이름은 `/regions` 응답의 `aliases`(평촌·안양·범계·인덕원) 그대로 씁니다.

**실행 3줄** — Node.js 20+ · `npm ci` · `npm run dev` (또는 라이브 <https://genrank-cite-map.pages.dev>) · `npm run build` = 정적 사전 렌더 **3,395파일**(홈 1 + 동네 67 + 동네×업종 2,759 + 업종 561 + sitemap 4,784 URL) · **테스트 14 files · 141 tests passed** · GitHub Actions CI success
**시연 영상 (89.6초 · 1920×1080 · H.264/AAC · 12.6MB)** — <https://github.com/138707805/genrank-cite-map/raw/main/docs/homyeongbu-demo.mp4> (저장소 `docs/homyeongbu-demo.mp4`). 장면: 제목 0:00 → 후크와 휴대폰 화면 0:09 → 동네·업종·질문·통계·원문 링크 0:23 → 가게 명부와 실제 문장 0:34 → 내 가게 확인 0:44 → 인용 출처 0:57 → 전국 비교 1:04 → 강남 카페 1:11 → 마무리 1:23. v1.0.0(`cite-map-demo.mp4`, ‘딴소리 지도’ 시절)은 더 이상 쓰지 않습니다.

## API 프록시 경로 — 전체 (전부 GET · 브라우저는 `/api/genrank/*`만 호출, API 키는 Cloudflare Pages Secret `GENRANK_API_KEY`에만)

| 프록시 경로 | 쓰는 곳 |
| --- | --- |
| `/api/health` | 연결 확인 (`{"ok":true,"hasKey":true}`) |
| `/api/genrank/regions?language=ko` | 동네 67곳·별칭·발표된 업종(`regions`) |
| `/api/genrank/categories?language=ko` | 업종 이름표·스냅샷 |
| `/api/genrank/categories/{key}/questions?language=ko&limit=20&region_id=…` | 이 동네·업종의 질문(“평촌 치과 추천해 줘”) |
| `/api/genrank/questions/{slug}/results?language=ko&region_id=…` | **핵심**: 이번 주 6개 AI 답변 원문·불린 가게·인용·4주 `cells_4w` |
| `/api/genrank/categories/{key}/questions?language=ko` | 「동네 이름을 빼면」 전국 질문 — 첫 화면 후크·비교 절이 화면을 열 때 바로 부름(오류 시 다시 시도 버튼) |
| `/api/genrank/models?language=ko` | AI 6곳 이름 |
| `/api/genrank/entities/search?language=ko&q=…&limit=10` · `/api/genrank/entities/{id}/overview` | 접어 둔 「내 사이트가 AI 크롤러에 막혀 있나」 robots.txt 점검 |
| `/api/genrank/categories/{key}/rankings` · `matrix` · `citations` · `graph` · `history` | 업종 자료(`/c/{key}`)의 순위·AI별 언급·인용 출처·격차·추세 |

- 첫 진입 호출: `regions`·`categories`(24시간 캐시) + `categories/{key}/questions?region_id` + `questions/{slug}/results`(둘 다 에지·브라우저 6시간 캐시) + 후크·비교 절용 전국 질문 `categories/{key}/questions`(region_id 없이) + `questions/{slug}/results`.
- 프록시(`functions/api/genrank/[[path]].ts` → `handleProxy` L124)는 경로·쿼리 화이트리스트(`region_id`는 `categories/{key}/questions`·`questions/{slug}/results`에서만), `language`는 `ko|en`만, GET 외 405, 비허용 경로 404, 키 없음 503. `ETag`·`Retry-After`·`X-RateLimit-*`·`X-Quota-*`·`X-GenRank-Stale`을 전달하고 키·Authorization 값은 로그·응답·에러 메시지에 넣지 않습니다.
- 업스트림 Base URL: `https://www.genrank.com/api/v2` (Bearer 인증, 서버에서만) · 측정 주는 일요일 00:00 KST 시작 · 지역 질문은 `region_id`로 스코프 · 응답 형태: [`docs/GENRANK_API_NOTES.md`](docs/GENRANK_API_NOTES.md) · 설계: [`docs/SPEC.md`](docs/SPEC.md).

## 빈 결과 · 느린 응답 · 오류 처리 — 코드 파일·함수 위치

| 상황 | 화면에 나오는 것 | 파일 · 함수 (줄) |
| --- | --- | --- |
| 이 동네·업종에 질문이 없음(발표 전 업종) | “이 동네·업종은 아직 GenRank.com이 AI에게 묻는 질문이 없습니다. 다른 업종이나 다른 동네를 골라 주세요.” | `src/components/RollCall.tsx` `RollCallPage` L343 |
| 이번 주 답변 데이터가 아직 없음 | “…”에 대한 이번 주 AI 답변 데이터가 아직 없습니다(발표 전일 수 있습니다). | `src/components/RollCall.tsx` `RollCallPage` L351 |
| 이번 주 이름이 나온 가게 0곳 | “이번 주 답변에서 이름이 나온 가게가 없습니다.” | `src/components/RollCall.tsx` `RollCallBody` L654 |
| 인용 출처 0곳 | “이번 주 답변에는 인용 출처가 없습니다 — AI가 자기 지식으로 답했습니다.” | `src/components/RollCall.tsx` `RollCallBody` L791 |
| 동네 이름 검색 0건 | ““q”에 맞는 동네가 없습니다.” | `src/components/RollCall.tsx` `RegionCategoryPickers` L538 · `RegionList` L572 |
| 전국 질문이 없는 업종 | “이 업종에는 전국 질문이 없습니다.” + 다시 시도 버튼 | `src/components/RollCall.tsx` `useNationalContrast` L155 · `NationalCompare` L882 |
| 로딩이 1.5초 초과 | “응답이 평소보다 늦습니다(1.5초 이상)…” 배너(`role=status`, `aria-live=polite`) | `src/components/States.tsx` `Loading` L30 · L33 `setTimeout(1500)` · L64 |
| 429 · 5xx · 타임아웃 · 한도 초과 | 원인별 안내(`errorMessage`) + `Retry-After` 카운트다운 + 「잠시 후 다시 시도」 버튼. 예시 데이터로 바꾸지 않음 | `src/components/States.tsx` `errorMessage` L91 · `ErrorView` L104 |
| 서버 에지 저장본이 대신 응답 | “**잠시 전 데이터** — … 최신 응답 대신 이전에 저장한 GenRank.com 응답을 표시합니다.” | `functions/api/genrank/[[path]].ts` `handleProxy` L124 (10초 타임아웃 L12·L183, STALE 7일 L18·L169) |
| 브라우저 저장본이 대신 응답 | 같은 “잠시 전 데이터” 문구. 429·5xx·네트워크 오류일 때만 | `src/lib/api.ts` `createLiveClient` L51 (네트워크 L69 · 서버 STALE L80 · 429/5xx L96) |
| 위치 권한 꺼짐 · 실패 | “위치 권한이 꺼져 있습니다. 위에서 동네를 골라 주세요.” 외 3가지 안내 | `src/components/RollCall.tsx` `RegionCategoryPickers` L443·L457·L459 |
| 없는 업종·질문·브랜드 / 확인 불가 | 404 + `noindex` / 503 + 앱 화면 + `Retry-After: 120`(일시 장애를 404로 단정하지 않음) | `functions/c/[key].ts` L9-10 · `functions/c/[key]/q/[slug].ts` L21 · `functions/e/[slug].ts` L25-27 |
| 화면을 그리다 오류 | “화면을 그리는 중 문제가 생겼습니다.” + 「처음으로」 | `src/components/States.tsx` `ErrorBoundary` L137 |

- 이 처리는 테스트로 고정: `src/test/app.test.tsx`(연결 실패·다시 시도, 429·503, 401, “잠시 전 데이터”), `src/test/proxy.test.ts`(화이트리스트·타임아웃 503·STALE·304·429 전달), `src/test/functions.test.ts`(404/503), `src/test/rollcall.test.ts`(호명부 계산). `npm test` → **14 files · 141 tests passed**.
- 키가 없거나 `/api/health`가 실패하면 예시로 바꿔치지 않고 “연결 실패 · 다시 시도”를 보여 줍니다. 예시 데이터는 주소에 `?sample=1`을 붙였을 때만(개발·테스트용, “예시 데이터” 배지·배너) 쓰입니다.

**한눈에 보는 특징**
- **데이터 옆 GenRank.com 원문 링크** — 후크 좌우 칸, 한 줄 통계 옆, 가게 명부 줄마다(이름↗ + `GenRank.com 원문↗`), 내 가게 결과 옆, 인용 출처 아래마다 GenRank.com 원문 페이지 링크(`↗`, 새 탭)가 있고, 같은 링크가 사전 렌더 첫 HTML에도 들어 있습니다(「원문 링크」 표).
- **동네별 meta description 2,826장** — `/r/{동네}` 67장 + `/r/{동네}/{업종}` 2,759장마다 동네 이름·별칭·발표 업종·질문·측정 주가 들어간 `<meta name="description">`과 같은 문장이 본문 첫 문단에 들어갑니다.
- **390px 모바일 실측 검증** — 문서 폭 390px · 가로 넘침 0 · 콘솔 오류 0 · 첫 화면(844px) 안에 동네·업종 드롭다운(y 639~683px, 715~759px) · 터치 44px 이상 · 후크 y 165~581px(「화면 구성」).
- **시연 영상 v2.0.1** — 현재 화면을 녹화한 89.6초 1080p 영상에 휴대폰(390px) 화면을 넣고 자막 오타를 고쳤습니다(위 주소).

---

**실제 화면 (1440×900 · 390×844, 2026-12-25 라이브 실측: 가로 넘침 0 · 모바일 문서 폭 390px · 콘솔 오류 0)** — 종이톤(`#f6f1e6`) 바탕, 먹색(`#1f1b17`) 글자, 벽돌색(`#8a3519`) 강조 하나, 명조 제목(Noto Serif KR), 카드 격자 대신 굵은 구분선과 번호 매긴 명부, 터치 대상 44px 이상. 공유 그림 `public/og.png`(1200×630)도 「동네 호명부」 문구로 갱신했습니다.

| 데스크톱 1440px — 첫 화면 | 모바일 390px — 같은 화면 |
| --- | --- |
| ![동네 호명부 첫 화면: 후크, 동네·업종 선택, “평촌 치과 추천해 줘”, 통계](docs/screenshots/iter4-home-desktop-1440.png) | ![모바일 390px 첫 화면 — 후크와 동네·업종 선택](docs/screenshots/iter4-home-mobile-390.png) |
| ![AI가 부른 가게 명부와 내 가게 이름 확인 결과, 인용 출처](docs/screenshots/iter4-shopcheck-desktop-1440.png) | ![모바일 390px 내 가게 이름 확인 결과와 인용 출처](docs/screenshots/iter4-shopcheck-mobile-390.png) |
| ![전국 질문과 이 동네 질문 비교](docs/screenshots/iter4-national-desktop-1440.png) | |

### 화면 구성 — 글로 보는 배치 (스크린샷을 못 읽는 환경에서도 보이도록)

색: 종이톤 `#f6f1e6`, 먹색 글자 `#1f1b17`, 강조는 벽돌색 `#8a3519` 하나. 제목은 명조(`Noto Serif KR` → `Nanum Myeongjo` → `Batang` → serif), 본문은 산세리프, 16px, 한국어 낱말 단위 줄바꿈(`word-break: keep-all`). 카드 격자 대신 **2px 굵은 구분선과 번호 매긴 명부(01·02·03…)** 로 나눕니다.

- **데스크톱 1440×900**: 머리글(측정 주 `2026-52주 (2026-12-20 기준)`) → **후크 2칸**(실측 y=141~374px; 왼쪽 「동네 이름을 빼면」 `AI 6곳 중 2곳은 가게 이름을 하나도 대지 않았습니다` + GPT-6 Luna의 실제 문장, 오른쪽 「동네 이름을 넣으면」 `AI 6곳이 25곳을 부릅니다`) → 동네·업종 드롭다운(`평촌 (안양시 동안구)` · `치과`) → 빠른 동네 칩 8개(강남·일산·분당·수원·평촌·송도·해운대·동탄) → 「내 위치로 동네 찾기」 → 질문 제목 `“평촌 치과 추천해 줘”` + 측정 주·방법론 v7.2·원문 링크 → 한 줄 통계 `4주 사이 44곳 · 이번 주 25곳 · 2곳 이상 4곳 · 모두 1곳`(실측 bottom 878px) → 2칸 본문(왼쪽 3: **번호 매긴 가게 명부** `01 평촌이생각치과의원↗ GenRank.com 원문↗` + `이번 주 6/6 AI · 4주 23회 · 평균 2.1위` + AI의 실제 답변 문장 / 오른쪽 2: 「내 가게 이름이 불렸나?」 → 「AI가 이 답을 쓸 때 읽은 곳」 → 「이 질문으로 바로 해 볼 것」: 질문 복사 · ChatGPT에서 물어보기 · 매주 월요일 9시 알림 .ics).
- **아래 절**: 「동네 이름을 빼면 AI는 뭐라고 답할까?」 비교 → 「다른 동네에서 보기」 67곳 → 접어 둔 robots.txt 점검 → 「동네 호명부가 하는 일」 → 하단 고정 바(`출처: GenRank.com · 측정 주 2026-52주 (2026-12-20 기준) · 방법론 v7.2`).
- **모바일 390×844** (문서 폭 390px · 가로 넘침 0): 후크가 세로로 쌓임(실측 y=165~581px, 높이 416px) → 같은 말을 되풀이하는 리드 문단은 `display:none`으로 접음 → **동네 드롭다운 y=639~683px · 업종 드롭다운 y=715~759px로 844px 접힘선 안** → 드롭다운·칩·버튼 **44px 이상**(select 실측 44px · 빠른 동네 칩 44px) · 칩 8개 `flex-wrap` · 「동네 검색」 `<details>` 접힘 → 가게 명부가 번호 → 이름↗ → `GenRank.com 원문↗` → 통계 순으로 한 줄씩 쌓이고, 오른쪽 상자들이 아래 한 칸으로 내려갑니다. 하단 고정 바(`출처: GenRank.com`)는 화면 아래에 붙어 있습니다.

---

## 이렇게 씁니다

1. **동네·업종 고르기** — 시군구 67곳을 별칭과 함께(예: “평촌 (안양시 동안구)”), 빠른 동네 칩·동네 이름 검색(“평촌”, “범계”, “강남”, “송도”)·「내 위치로 동네 찾기」. 업종은 그 동네에서 **발표된 업종만**(평촌 34개, 강남 54개).
2. **AI가 이름을 부른 가게** — 이번 주 6개 AI 답변에서 많이 부른 순. 줄마다 `6/6 AI`, 4주 언급(`cells_4w` mentions 합), 4주 평균 순위(`mean_rank` 평균), **AI가 실제로 쓴 문장**(답변 원문에서 이름 주변을 그대로 떼고 이름에 표시). 이름은 GenRank.com 브랜드 페이지로 연결됩니다.
3. **내 가게 이름이 불렸나?** — 띄어쓰기를 무시하고 이번 주 불린 이름과 비교합니다. 불렸으면 AI 몇 곳이 불렀는지·4주 언급·평균 순위, 없으면 “나오지 않았습니다”와 비슷한 이름 후보. 「이 이름 저장 — 다음 주에 다시 확인」과 「매주 월요일 9시 알림 (.ics)」을 누를 수 있습니다.
4. **AI가 이 답을 쓸 때 읽은 곳** — 6개 답변의 인용을 도메인별로 묶어 인용 횟수·답변 수·유형(목록·지도 / 포털 / 기타…).
5. **동네 이름을 빼면 AI는 뭐라고 답할까?** — 같은 업종의 전국 질문 응답을 화면을 열 때 불러와, 이름을 하나도 말하지 않은 AI의 실제 문장과 이 동네 답변을 나란히 셉니다.
6. **동네 목록 · 점검 · 업종 자료** — 「다른 동네에서 보기」 67곳, `/r/{동네}`의 업종 목록. 접어 둔 「내 사이트가 AI 크롤러에 막혀 있나」는 `entity.site.reading.crawlers`를 읽어 닫힌 AI 크롤러와 붙일 `robots.txt Allow` 패치를 복사합니다(공임나라 사례: AI 크롤러 7개 닫힘). `/c/{key}`에는 업종별 순위 변동·AI별 언급·인용 출처·격차 진단(1위 vs 경쟁 브랜드)·이번 주 할 일·질문·한·영 비교가 남아 있고, 호명부 아래에서 이어집니다.

### GenRank.com 원본 페이지로 연결

**데이터가 보이는 자리마다** 그 데이터가 나온 GenRank.com 원문 페이지 링크(새 탭, `↗`, 스크린리더에 “GenRank.com에서 보기, 새 탭”)를 붙였습니다.

| 데이터가 보이는 곳 | 화면에 보이는 링크 | 주소 |
| --- | --- | --- |
| 첫 화면 후크 — 전국 질문 / 동네 질문 | `GenRank.com 전국 질문 원문↗` · `GenRank.com 질문 원문↗` | `https://www.genrank.com/ko-kr/q/{질문 slug}` |
| 질문 제목 옆 · 한 줄 통계 옆 | `질문 페이지↗` · `카테고리↗` · `질문 원문↗` · `카테고리 원문↗` | `…/q/{slug}` · `…/c/{key}` |
| 가게 명부 줄마다 | 이름↗ + `GenRank.com 원문↗` | `https://www.genrank.com/ko-kr/e/{encodeURIComponent(slug)}` |
| 내 가게 결과 · 인용 출처 아래 · 전국 비교 절 | `GenRank.com 브랜드 원문↗` · `질문 원문↗` · `질문 페이지↗` | `…/e/{slug}` · `…/q/{전국 질문 slug}` |
| 사전 렌더 첫 HTML(`dist/index.html`)의 같은 자리 | 같은 링크가 그대로 들어갑니다 | 홈 스냅샷 가게 줄마다 `GenRank.com 원문` |

원문 주소 형식: 브랜드 `https://www.genrank.com/ko-kr/e/{slug}` · 질문 `…/q/{slug}` · 업종 `…/c/{key}`. 측정 주(`week_start` → “2026-52주 (2026-12-20 기준)”)와 방법론 버전은 질문 제목 옆·목록 아래·하단 고정 바에 적고, 하단 바에 **`출처: GenRank.com`**을 고정합니다.

### 이번 주 실제 숫자 (2026-52주 · 2026-12-20 기준 · 방법론 v7.2 · 화면에서 불러온 GenRank.com 응답)

| 질문 | 4주 사이 이름이 오른 곳 | 이번 주 6개 AI가 부른 곳 | 2곳 이상이 부른 곳 | 6곳 모두가 부른 곳 |
| --- | --- | --- | --- | --- |
| “평촌 치과 추천해 줘” | 44곳 | 25곳 | 4곳 | 1곳 — 평촌이생각치과의원 (이번 주 6/6 AI · 4주 23회) |
| “평촌 카페 추천해 줘” | 85곳 | 31곳 | 6곳 | 0곳 |

- **AI가 이 답을 쓸 때 읽은 곳** — “평촌 치과 추천해 줘” 6개 답변 중 5개가 총 29곳을 인용: `m.place.naver.com` 7회 · `map.naver.com` 7회(둘 다 목록·지도) · `medi-hi.com` 2회(답변 2개) · `blog.naver.com` 2회 · `dentalweb.co.kr` 2회 … “평촌 카페 추천해 줘”는 `blog.naver.com` 7회(답변 2개) · `diningcode.com` 5회 · `m.place.naver.com` 5회 · `map.naver.com` 5회.
- **동네 이름을 빼면** — 전국 질문 “사랑니 발치 잘하는 치과 추천해 줘”에 6개 AI 중 2곳(Gemini 3.5 Flash-Lite, GPT-6 Luna)이 가게 이름을 하나도 말하지 않았습니다. GPT는 “어느 지역에서 찾으세요? 시·구나 동네를 알려주시면 가까운 곳으로 추려볼게요.”라고 되물었고, 나머지 4곳이 말한 31곳은 전국에 흩어져 있습니다. 동네 이름을 넣은 “평촌 치과 추천해 줘”에는 6개 AI가 이 동네 기준 25곳을 불렀습니다.

## 주소 구조와 검색 노출

| 주소 | 내용 | 첫 HTML |
| --- | --- | --- |
| `/` | 동네 호명부 첫 화면(기본 평촌·치과) | 정적 사전 렌더(실제 응답 스냅샷 “평촌 치과 추천해 줘” + 동네 67곳 링크) |
| `/r/{동네}` | 동네 페이지(예: `/r/gg-anyang`) | `dist/r/{slug}.html` 67개 — 동네 이름·별칭·발표된 업종별 호명부 링크 |
| `/r/{동네}/{업종}` | 동네×업종 호명부(예: `/r/gg-anyang/services-health-dental`) | `dist/r/{slug}/{cat}.html` 2,759개 — 제목·설명·본문, 실시간 값은 화면에서 API로 |
| `/c/{key}?view=notes\|gap\|citations\|ai\|questions\|trend\|compare&me=&vs=` | 업종 자료(순위·AI별 언급·격차 진단·이번 주 할 일…) | `dist/c/{key}.html` 561개. 없는 업종은 Pages Function이 404 |
| `/c/{key}/q/{질문 slug}` | 질문 상세 | Pages Function이 질문 목록 API(에지 캐시)로 제목·canonical·og |
| `/e/{브랜드 slug}` | 브랜드 | 스냅샷 상위 3은 스냅샷, 그 밖은 `/entities/search`+overview로 제목·설명 |
| 그 밖의 주소 | — | `dist/404.html`(404, `noindex`) |

- `dist/sitemap.xml` **4,784 URL**(홈 + 동네 67 + 동네×업종 2,759 + 업종 561 + 브랜드 1,396) · `public/robots.txt`(`/api/` 제외) · `public/og.png`(1200×630). 빌드 결과 파일 3,395개(Cloudflare Pages 한도 20,000개 안, 넘으면 빌드 실패).
- 페이지마다 `<title>`, `description`, `canonical`, `og:title/description/url/image/locale`, `twitter:card`; 화면이 바뀌면 `useDocumentMeta`가 같은 값으로 갱신합니다.
- **동네별 meta description 2,826장** — `/r/{동네}` 67장은 동네 이름·별칭·발표 업종이 들어간 설명(“평촌(안양시 동안구) AI 추천 — … 발표 업종 34개 … AI가 아는 동네 이름 평촌·안양·범계·인덕원”), `/r/{동네}/{업종}` 2,759장은 질문·측정 주·동네가 들어간 설명(“평촌 치과 추천해 줘”를 AI 6곳에 물은 GenRank.com 이번 주 응답(측정 주 2026-52주 (2026-12-20 기준))에서 … 평촌(안양시 동안구) 치과 호명부 …)이 **첫 HTML `<meta name="description">`과 본문 첫 문단에 같이** 들어갑니다. 홈 67곳 목록에도 동네별 설명이 붙습니다. 테스트: `src/test/seo.test.ts`.
- 일시 장애(429·5xx·타임아웃)로 업종·질문·브랜드를 확인하지 못하면 404로 단정하지 않고 **503 + 앱 화면**(`Retry-After: 120`).

## 스냅샷 (첫 HTML·정적 표용, 실제 API 응답)

| 파일 | 만드는 법 | 내용 |
| --- | --- | --- |
| `data/regions-snapshot.json` | `GET /regions?language=ko` (+ 시군구 대표 좌표: OpenStreetMap Nominatim, ODbL) | 시군구 67곳의 id·slug·이름·상위 시도·별칭·발표 업종·좌표. 67개 동네 HTML·동네×업종 2,759 HTML의 원천 |
| `data/categories-snapshot.json` | `npm run snapshot` | 질문 있는 업종 561개의 key·이름·질문/브랜드 수·상위 3 |
| `src/data/rollcall-snapshot.json` | `GENRANK_API_KEY=… npx vite-node scripts/rollcall-snapshot.ts` | 홈 첫 HTML용 “평촌 치과 추천해 줘” 실제 응답 요약(질문·숫자·상위 8곳 문장·출처). 화면은 열릴 때 같은 응답을 프록시로 다시 부릅니다 |
| `src/data/region-coords.json` | 위 좌표 표에서 추출 | 내 위치(위도·경도) → 가장 가까운 시군구 계산용 67쌍 |

## 실행 방법 (누구나 내려받아 실행)

Node.js 20 이상이 필요합니다. 로컬에서 실제 API까지 쓰려면 `.dev.vars`에 `GENRANK_API_KEY=…`를 넣고 `npx wrangler pages dev dist`.

```bash
npm install
npm run dev        # 프런트엔드 개발 서버 — /api가 없으므로 http://localhost:5173/?sample=1 로 "예시 데이터" 확인
npm test           # vitest 14 files · 141 tests
npm run build      # tsc --noEmit && vite build && vite-node scripts/prerender.ts (사전 렌더 3,395파일)
```

배포: Cloudflare Pages `genrank-cite-map`(GitHub 연동 `main`), 빌드 `npm run build`, 출력 `dist`, Secret `GENRANK_API_KEY`. 프리뷰 배포는 별도 브랜치로 올려 확인합니다.

## 프로젝트 구조

```
functions/
  api/health.ts · api/genrank/[[path]].ts        연결 확인 · GenRank API v2 프록시(GET 전용, 화이트리스트, 에지 캐시·STALE)
  c/[key].ts · c/[key]/q/[slug].ts · e/[slug].ts 업종·질문·브랜드 첫 HTML(404/503 처리)
scripts/
  prerender.ts · rollcall-snapshot.ts · snapshot.ts · make-og.py
src/
  App.tsx                       라우팅(홈·/r/…·/c/…·/e/…)·업종 자료 화면
  components/RollCall.tsx       동네 호명부(후크, 동네·업종 선택, 명부·문장, 내 가게 확인, 출처, 전국 비교, .ics)
  components/States.tsx         로딩·느린 응답 배너·오류·빈 결과·저장본 안내·오류 경계
  components/CrawlerCheck.tsx   robots.txt AI 크롤러 점검
  components/…                  업종 자료 화면(격차 진단·인용 출처·질문·순위 변동·한·영 비교·인쇄 리포트…)
  lib/rollcall.ts · regions.ts  호명부 계산·인용문 떼기·이름 맞추기·주간 .ics · 시군구 목록·별칭·가까운 동네
  lib/api.ts · hooks.ts         프록시 호출 클라이언트(429·5xx·네트워크 오류 시 저장본 대체)
  lib/seo.ts · route.ts · …     사전 렌더 HTML·라우트·캐시
data/regions-snapshot.json · data/categories-snapshot.json · src/data/rollcall-snapshot.json · src/data/region-coords.json
docs/SPEC.md · docs/GENRANK_API_NOTES.md · docs/SUBMISSION.md · docs/screenshots/
```

## 테스트

- `src/test/rollcall.test.ts` — 호명부 계산(줄 세우기·통계·인용 횟수/답변 수), 인용문 떼기, 전국 질문 비교(`buildNationalContrast`·`leadingQuote`), 이름 맞추기, 동네 도우미, 주간 `.ics`
- `src/test/app.test.tsx` — 홈(동네·업종 바꾸기, 내 가게 확인, 주소 변경), 연결 실패·다시 시도, 429·503·401 안내, “잠시 전 데이터”
- `src/test/seo.test.ts` · `verify.test.ts` — 사전 렌더 HTML(홈 스냅샷·동네 페이지·동네별 meta 설명), sitemap, `.ics`
- `src/test/proxy.test.ts` · `functions.test.ts` — 프록시 화이트리스트·에지 캐시·STALE·404/503, 첫 HTML의 404/503
- 그 밖에 격차 진단·우선 공략·리포트·접근성·변환 테스트 — 총 **14 files · 141 tests**

## 변경 이력 (요약)

- **6차 보완 (2026-12-26)**: README를 짧게 다시 짜고 API 경로·오류 처리 표를 위로 올림, 시연 영상 v2.0.1(자막 오타 수정, 휴대폰 화면 추가), AI 도구를 쓴 범위를 자세히 적음. 화면 코드는 그대로.
- **Iteration 4 (2026-12-25) — 5차 보완**: 데이터 옆 GenRank.com 원문 링크, 동네별 meta description 2,826장, 새 `og.png`, `/r/…`의 옛 업종 찾기 줄 숨김, 새 시연 영상 v2.0.0(89.6초). 검증: typecheck · 141 tests · build 3,395파일 · 프로덕션 Playwright 47/47 PASS(콘솔 오류 0, 가로 넘침 0).
- **Iteration 3 (2026-12-24) — 「동네 호명부」로 개념 전환**: 「AI 6곳 딴소리 지도」(정적 `splits.json` 비교)를 버리고 **지역 질문 → 실제 AI 답변 원문·불린 가게·문장·인용·내 가게 확인**으로 바꿨습니다. 화면 숫자는 화면이 부른 API 응답에서 계산(`src/lib/rollcall.ts` `buildRollCall`), `SplitMap`·`splits.ts`·`findings.ts`·`BrandSearch` 제거, 첫 화면 후크 `RollCallHook`, 기기 위치·주간 `.ics`·이름 저장, `/r/…` 2,759개 정적 HTML.

## 쓰는 AI 도구와 남의 자료

- AI 도구: **Claude·Claude Code(Anthropic)** — 화면 코드, 호명부 계산, 사전 렌더, 프록시, 테스트, README·제출 문구 초안, 시연 영상 자막 교정과 휴대폰 화면 합성. **피클(AI 비서)** — 개발 진행 관리와 재제출 준비. **speech** — 시연 영상 합성 음성. 공개와 제출은 저장소 소유자의 승인을 받아 했습니다.
- 오픈소스: Vite, React, TypeScript, Tailwind CSS, Vitest (MIT/ISC). `og.png` 글꼴: Noto Serif KR (SIL OFL 1.1). 시군구 대표 좌표: OpenStreetMap Nominatim (ODbL 1.0) — `data/regions-snapshot.json`의 `meta.note`에 출처 표기.
- 데이터: GenRank.com 공식 API v2만 사용(스크래핑 없음). 숫자는 모두 응답 값 그대로이며 지어낸 수치가 없습니다(예시 데이터 `?sample=1`은 가상 값임을 화면에 표시).
- 라이선스: MIT ([LICENSE](LICENSE))
