# Cite-Map (AI 출처 역산기) — 구현 설계 스펙

> 이 문서는 `138707805/genrank-cite-map` 저장소의 구현 기준입니다.
> 관련 문서: [`README.md`](../README.md) · [`docs/GENRANK_API_NOTES.md`](GENRANK_API_NOTES.md) · 공식 API 문서 <https://www.genrank.com/api/v2/docs.md> · 공모전 페이지 <https://www.genrank.com/ko-kr/contest>

## 1. 무엇을 만드나

**Cite-Map — AI 출처 역산기**: 업종(카테고리)을 고르면 GenRank.com API v2 데이터로

1. **AI별 추천 지형** — ChatGPT·Claude·Gemini·네이버 AI 브리핑·네이버 AI탭·구글 AI 개요(영어 인덱스는 해당 패널) 6개 AI 서비스별 1~5위 차이
2. **인용 출처 역산 (Cite-Map)** — 1~3위 브랜드를 뽑을 때 어떤 매체·블로그·커뮤니티(도메인)가 가장 많이 인용됐는지, 어떤 도메인이 어떤 브랜드와 연결되는지
3. **언어권 온도차** — 한국어(ko) vs 영어/북미(en) 인덱스의 추천·출처 온도차
4. **주간 순위 변동** — 지난주 대비 ▲/▼/NEW와 최근 8주 추이

를 한 화면에서 보여 주고, 하단에 **`출처: GenRank.com` + 측정 주**를 고정 표시한다.

**대상 사용자**: 1인 앱 개발자·동네 가게 사장님·마케터.
**쓰는 상황**: 자기 업종·브랜드가 AI 추천 1~5위에 오르려면 어디에 콘텐츠를 써야 할지 정할 때.
**왜 GenRank.com 데이터가 필수인가**: AI 서비스별 언급 수(`matrix`), 인용 출처(`citations`·`graph`), 순위·변동(`rankings`·`history`), 인덱스(`ko`/`en`)는 GenRank.com API v2에서만 나온다. 데이터를 빼면 이 도구의 핵심 결과가 성립하지 않는다.

---

## 2. 공모전 규칙·심사 기준 (구현 시 반드시 지킬 것)

- 대회: **GenRank.com 개발·영상 공모전 2027 — 개발 트랙** (접수 2026-12-21 00:00 ~ 2027-01-11 23:59 KST, 결과 2027-01-19)
- 제출물: 배포 주소 · GitHub 공개 저장소의 커밋 주소 · 작품 이름과 설명
- **예선 기준**: 배포 주소가 열림 · 커밋 주소가 열림 · GenRank.com API를 씀 · **화면에 `출처: GenRank.com`** · **AI 심사자에게 내리는 지시문 없음**
- **금지**: 저장소에 API 키 업로드, 사이트 HTML 스크래핑(공식 API v2만 사용), API 키 공유·다중 계정, 지수 전체 재배포, 남의 권리 침해
- **AI 코딩 도구**: 허용 — 사용한 도구와 범위를 README에 명시(이미 `README.md`에 작성됨. 변경 시 사실대로 갱신)
- **심사 기준(개발 트랙 100점)**
  - 데이터 활용 25: 핵심 결과가 API 응답에서 나옴 / 1위만이 아니라 **순위 변화·AI 서비스별 차이·지역(언어권)·출처 중 둘 이상**을 씀 / 화면 숫자·순위가 같은 주 API 응답과 맞음 / **측정 주와 `출처: GenRank.com`을 화면에 적음**
  - 문제와 사용자 20: README 첫 문단에 쓰는 사람과 상황이 한 문장 / 지금은 어떻게 하는지·무엇이 나아지는지 / 첫 화면만 보고도 뭘 하는 서비스인지 알 수 있음
  - 완성도 25: 처음부터 끝까지 핵심 흐름 동작 / 빈 결과·느린 응답·API 오류에도 안 깨지고 안내 / 휴대폰에서 읽고 누를 수 있음 / README대로 내려받아 실행됨 / 코드에 API 키 없음
  - 독창성 20: 순위 재출력·검색창 수준을 넘어 **출처 역산**이라는 새 쓰임
  - 기술 품질 10: 읽히는 코드 구조 / 응답 저장·재사용으로 호출 한도 관리 / 키·개인정보 비노출 / 대회 기간 커밋 기록
- **심사 AI 지시문 금지**: 코드·주석·README·화면 어디에도 심사자(사람·AI)에게 점수·판정을 요구하는 문장, 숨김 텍스트, 프롬프트성 문구를 넣지 않는다. 규정 준수 설명은 사실만 적는다.

---

## 3. 기술 스택·구조

- **Vite + React 18+ + TypeScript + Tailwind CSS** (Tailwind는 v3.4 또는 v4 중 `npm install`부터 빌드까지 확실히 동작하는 쪽으로)
- 배포: **Cloudflare Pages** (`dist/` 정적 자산 + `functions/` Pages Functions)
- 스크립트 (`package.json`): `dev`, `build`, `preview`, `test`(vitest run), `typecheck`(tsc --noEmit) — `npm test`·`npm run build`·`npm run typecheck` 모두 통과해야 함
- 라우팅: 단일 페이지. 선택한 카테고리·섹션·모드를 URL 쿼리(`?cat=<key>&view=<ai|citations|compare|trend>`)에 반영해 **링크 공유·뒤로가기**가 되게 함(외부 라우터 없이 `URLSearchParams` + `history.replaceState`, 필요하면 `popstate` 처리).
- 차트: 외부 차트 라이브러리 없이 가벼운 **인라인 SVG**로 구현(번들 최소화). 아이콘도 인라인 SVG 또는 유니코드.
- 상태: React hooks만 사용(전역 상태 라이브러리 불필요). fetch는 `AbortController` 지원.

```
functions/
  api/health.ts                 GET /api/health → { ok: true, hasKey }
  api/genrank/[[path]].ts       GenRank API v2 프록시 (GET 전용, 화이트리스트)
src/
  main.tsx, App.tsx, index.css
  components/
    Header.tsx, CategoryPicker.tsx, ModeBanner.tsx, SourceFooter.tsx
    SurfaceSplit.tsx           ① AI별 추천 지형
    CitationMap.tsx            ② 인용 출처 역산
    LanguageCompare.tsx        ③ 언어권 온도차
    RankMovement.tsx           ④ 주간 순위 변동
    States.tsx (Loading / Empty / Error)
  lib/
    api.ts                     프록시 호출 클라이언트 + 타입
    types.ts                   GenRank 응답 타입 (docs 기반)
    transform.ts               파생 계산 순수 함수들
    cache.ts                   localStorage TTL 캐시 + ETag
    week.ts                    week_start → "2026-51주 (2026-12-13 기준)"
    sampleMode.ts              데이터 소스 모드 판정
  data/
    sample.ts                  "예시 데이터" (실제 응답과 같은 shape, meta.sample=true)
  test/                        vitest 테스트
docs/SPEC.md, docs/GENRANK_API_NOTES.md
wrangler.toml                  pages_build_output_dir = "dist"
public/_headers                기본 보안 헤더(선택)
```

### 3.1 API 프록시 (`functions/api/genrank/[[path]].ts`)

GenRank API는 CORS 헤더가 없고 키가 브라우저에 노출되면 안 되므로 **모든 호출은 이 프록시를 거친다**.

- `GET`만 허용(그 외 405).
- 경로 화이트리스트(정규식, 경로 세그먼트는 `encodeURIComponent` 형태):
  - `categories`
  - `categories/{key}` · `categories/{key}/rankings` · `categories/{key}/history` · `categories/{key}/matrix` · `categories/{key}/citations` · `categories/{key}/graph`
  - `models`, `runs`, `regions`, `sources`
  - `entities/search`, `entities/{id}`, `entities/{id}/overview`
  - `questions/{slug}/results`
  - `{key}`는 `[a-z0-9-]{1,80}`, `{id}`는 `[A-Za-z0-9_-]{1,120}`, `{slug}`는 `[A-Za-z0-9가-힣%_-]{1,160}` 수준으로 검증하고 `..`·슬래시 주입을 거부.
- 쿼리 파라미터 화이트리스트(라우트별 허용): `language`, `week`, `limit`, `offset`, `q`, `urls`, `weeks`, `top`, `entity`, `nodes`, `min_answers`, `domains`, `pin`, `region_id`, `scope` — 그 외 파라미터가 오면 400 `{ code: "INVALID_PARAM" }`.
- `language`는 `ko` 또는 `en`만 허용(없거나 다른 값이면 400 `{ code: "UNSUPPORTED_LANGUAGE" }`). `week`는 `YYYY-MM-DD`, 숫자 파라미터는 범위 검증.
- 업스트림 호출: `https://www.genrank.com/api/v2/{path}?{query}` + `Authorization: Bearer ${env.GENRANK_API_KEY}`. 응답 상태·JSON 본문 그대로 전달. 다음 응답 헤더를 클라이언트로 전달: `ETag`, `Retry-After`, `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, `X-Quota-Limit`, `X-Quota-Remaining`, `X-Quota-Month-Limit`, `X-Quota-Month-Remaining`, `X-GenRank-Stale`. 응답에 `Cache-Control: public, max-age=60` 정도만 부여(키 관련 헤더·쿠키 금지).
- **에지 캐시**: `caches.default`에 요청 URL(프록시 기준, Authorization 제외) 키로 저장. 신선 기간 목록 24시간·그 밖 6시간(저장은 7일, 저장 시각 헤더로 판단). 만료 후 업스트림이 429/5xx/타임아웃이면 저장본을 `X-CiteMap-Cache: STALE`로 대신 돌려줌. (429/5xx 응답 자체는 캐시하지 않음.) — 2026-12 치명 보완에서 10분에서 변경
- **환경변수 없음**: `env.GENRANK_API_KEY`가 비어 있으면 업스트림 호출 없이 `503 { "error": "GENRANK_API_KEY is not configured", "code": "NO_API_KEY" }`.
- 업스트림 429는 상태·`Retry-After`·본문 그대로 전달. 5xx 타임아웃은 `503 { code: "UPSTREAM_TIMEOUT" }` (fetch에 10초 타임아웃).
- 키·Authorization 값은 로그·응답·에러 메시지에 절대 포함하지 않는다.

### 3.2 `/api/health`

- `GET` → `{ "ok": true, "hasKey": boolean }` (키의 존재 여부만 노출, 값은 절대 노출 금지). env가 없으면 `hasKey:false`.

### 3.3 프런트엔드 데이터 계층

- `api.ts`: `apiGet(path, params)` → `fetch('/api/genrank/' + path + '?' + qs)`; 응답이 `NO_API_KEY`(503)거나 `/api/health` 호출 자체가 실패(예: `vite dev` 단독 실행)하면 **샘플 모드**. `VITE_FORCE_SAMPLE=1`이면 무조건 샘플 모드.
- **모드 판정**(`useDataSource`): 앱 시작 시 `/api/health` 1회 →
  - `hasKey: true` → `live` 모드 (실제 API만 사용. **API 호출 실패 시 샘플로 바꿔치기 금지** — 오류/캐시 안내 UI 표시)
  - `hasKey: false` 또는 health 호출 실패 → `sample` 모드 (배너+배지 표시)
- **캐시**(`cache.ts`): localStorage 키 `citamap:v1:<path>?<query>`에 `{ savedAt, etag?, data }`. TTL: 카테고리 목록·models 24h, 카테고리 데이터 6h, runs 60s. 요청 시 저장된 `etag`가 있으면 `If-None-Match` 헤더로 보내 304면 캐시 재사용. 사용자가 "새로고침"을 누르면 해당 카테고리 캐시를 무시(강제 갱신).
- **호출 최소화**: 첫 진입에 필요한 호출은 카테고리 목록(1) + models(1) + 선택 카테고리의 `rankings`·`matrix`·`citations`·`graph`·`history`(5) = 최대 7회. `en` 비교 데이터는 사용자가 "언어권 온도차" 섹션을 처음 열 때만 지연 호출. `runs`는 선택(상단 "이번 주 측정 완료" 칩)이며 실패해도 무시.
- 모든 요청은 `AbortController`로 카테고리 변경 시 이전 요청 취소, 로딩 스켈레톤 표시.

---

## 4. 화면 상세

### 4.1 헤더·업종 선택·모드 배너

- 헤더: **Cite-Map** 로고 텍스트 + 부제 "AI 출처 역산기 — GenRank.com 데이터로 AI 추천의 이유를 거꾸로 찾습니다" + (live 모드) 측정 주 칩.
- **ModeBanner**: 샘플 모드일 때 헤더 아래 고정 앰버 배너 — `예시 데이터 — GENRANK_API_KEY가 설정되지 않아 실제 GenRank.com API 응답 대신 예시 데이터를 표시합니다.` (닫기 불가). live 모드에서는 배너 없음.
- **CategoryPicker**: 검색 입력 + 콤보박스(카테고리 목록 `/categories?language=ko`), 검색어 입력 시 목록 필터(+ 원하면 서버 `q` 검색은 1회만) · 추천 업종 칩(기본 3~5개, 예: 외식 프랜차이즈 `services-restaurant-brands`, 영상 스트리밍 앱 `software-entertainment-videostreaming`, 치과 `services-health-dental`). 선택 시 URL `?cat=<key>` 갱신.
- 첫 화면(카테고리 미선택)은 **랜딩 상태**: 한 줄 설명 + "업종을 고르면 30초 안에 AI별 1~5위 차이와 인용 출처를 보여 줍니다" + 추천 업종 칩. (첫 화면만 보고 뭘 하는 서비스인지 알 수 있어야 함.)
- 카테고리 선택 후: 카테고리 이름 + 요약 칩(`총 브랜드 N개 · 질문 N개`), 이어서 아래 4개 섹션(스티키 인페이지 탭: `① AI별 추천 지형` `② 인용 출처 역산` `③ 언어권 온도차` `④ 주간 순위 변동`). 기본 ①, URL `?view=` 반영.

### 4.2 ① AI별 추천 지형 (`SurfaceSplit`)

- 데이터: `matrix`(`surfaces`, `rows[].cells[]`), `rankings`(종합 `rank`·`previous_rank`), `models`(이름·가중치 보강; matrix의 surfaces에 이미 name·weight 있음).
- 각 AI surface별 카드(데스크톱 3열 × 2행, 모바일 세로): surface 이름·(가중치 %) + 상위 5개 브랜드 목록.
  - 상위 5 = `matrix.rows`를 그 surface의 `mentions` 내림차순, 동점이면 종합 `rank` 오름차순으로 정렬해 5개. 각 항목: 순번, 브랜드명, `mentions/trials`(예: `9/12`), 언급률 막대(`mentions/trials` %, 소수 1자리).
  - 캡션: **"GenRank.com API `matrix` 응답의 AI 서비스별 언급 수(mentions / trials) 기준 — 가중 점수 순위가 아닌 언급 기준 비교"**.
- 상단 하이라이트 카드: **"합의 1위"**(과반 surface에서 1위인 브랜드 또는 종합 1위와 가장 많이 겹치는 브랜드) vs **"이견"**(한 서비스에서만 강한 브랜드). 예: "ChatGPT 1위 A · 네이버 AI 브리핑 1위 B — 서비스별 1위가 N개로 갈렸습니다."
- 종합 순위 상위 5는 `rankings.rankings`에서 표시(종합 `rank`와 `score`는 같은 카테고리·같은 주 안에서만 비교 문구).
- `matrix`가 비었거나(빈 배열) 404 → `Empty` 상태 "이 카테고리는 아직 AI별 세부 데이터가 없습니다".

### 4.3 ② 인용 출처 역산 (`CitationMap`)

- 데이터: `citations`(`domains[]`, `types[]`, `answers[]`, `weeks`, `week_start`), `graph`(`sources.domains`, `sources.entities`, `sources.links`), `rankings`(브랜드 id·이름·순위).
- **출처 유형 지형도**: 9개 유형(`portal` 포털, `social` 소셜, `community` 커뮤니티·블로그, `directory` 디렉터리, `shopping` 쇼핑, `media` 뉴스·미디어, `reference` 백과·참고, `public` 공공, `other` 기타)별 인용 비중(유형별 `by_model[].responses` 합 또는 `citations.types`의 surface별 응답 합)을 스택 바/도넛(인라인 SVG)로 표시. 유형 색상 고정.
- **도메인→브랜드 연결(Cite-Map 지형도)**:
  - 상위 1~3위 브랜드(종합 `rankings` 기준 1,2,3위) 선택(기본 1위, 탭/버튼으로 전환).
  - 선택된 브랜드에 대해 `graph.sources.links`에서 `entity_id`가 일치하는 link만 모아 `domain`→`answers`(같은 답변에서 함께 인용된 수) 내림차순. 각 도메인에 `citations.domains`의 `type`·`responses`·`models`·`by_model`·대표 `urls`(제목+링크, 최대 3개)를 join.
  - 시각화: 왼쪽 "출처 도메인"(유형 색·아이콘, 도메인명, `answers`), 가운데 연결선 두께, 오른쪽 "1~3위 브랜드" 3개 노드 — 선택 브랜드로 흐르는 출처를 강조하는 SVG 연결도(모바일에서는 "선택 브랜드의 출처" 리스트로 단순화).
  - "주요 출처 Top 10" 리스트: `citations.domains` 상위 10개 — 유형 배지, 도메인, `responses`, `models`(각 도메인을 인용한 AI 서비스 수), 서비스별 미니 막대(`by_model[].responses / answers`), 대표 페이지 링크(새 탭, `rel="noopener noreferrer"`).
  - 면책 캡션: **"citations: 이번 주 카테고리(하위 포함) 답변 기준 · graph links: 최근 4주 공동 인용 기준 (GenRank.com API)"**.
- `citations.week_start`가 `null`이거나 `domains`가 비면 `Empty` 상태 "이 카테고리는 아직 인용 출처 데이터가 없습니다. 다른 주(weeks 목록)나 다른 카테고리를 선택해 보세요." (weeks에 값이 있으면 주 선택 셀렉트로 과거 주 조회 가능 — 선택 시 `citations?week=` 호출 1회, 캐시).

### 4.4 ③ 언어권 온도차 (`LanguageCompare`)

- 이 섹션을 처음 열 때만 `en` 데이터 호출: 같은 카테고리 키로 `GET /categories/{key}/rankings?language=en` 시도 → 404면 `GET /categories?language=en&q=<name_en 또는 name_ko>&limit=20`으로 대체 카테고리 탐색(이름 일치하는 `key` 선택) → 있으면 `rankings` + `matrix` 호출. 없으면 "영어 인덱스에 같은 카테고리가 없습니다" 안내(다른 인덱스에는 별도 카테고리 체계).
- 표시: 좌측 **한국어(ko · 주간)** Top 5, 우측 **영어/북미(en · 월간)** Top 5 나란히. 공통 브랜드(이름 정규화 대소문자·공백 제거 비교)는 강조 표시, **"한국에서만 상위"**, **"북미에서만 상위"** 배지. 공통 개수/5, "양쪽 모두 상위 N개 · 한국 단독 N개 · 북미 단독 N개". 각 인덱스의 측정 주(`week_start`, en은 월간 에디션 주)와 방법론 버전을 함께 표기.
- **일본어 인덱스(ja)**: API v2 문서상 `language`는 `ko`/`en`만 지원. `LanguageCompare` 하단에 안내문 — "일본어 인덱스(ja-jp)는 GenRank.com 사이트에 별도 운영되지만 API v2 문서의 language 값은 ko/en만 지원합니다. API가 ja를 열면 이 비교에 자동으로 추가됩니다." 코드에는 `LANGUAGES` 설정 배열(`[{code:'ko',…},{code:'en',…}]` + `ja` 확장 자리)을 두어 쉽게 추가 가능하게 설계(단, 현재 `ja`를 자동 호출하지 말 것).
- `en` 응답이 404/빈 결과/오류여도 ko 화면은 절대 깨지지 않게 섹션 내부만 안내.

### 4.5 ④ 주간 순위 변동 (`RankMovement`)

- 데이터: `rankings`(`week_start`, `previous_week`, `rankings[].rank / previous_rank`), `history`(`weeks[]`, `entities[]`, `points[]`).
- 상단: `이번 주(2026-51주 · 2026-12-13 기준) vs 지난주(2026-50주 · 2026-12-06 기준)`.
- 표(모바일은 카드): 상위 10 — 순위, 브랜드, 변동(▲ n 상승 / ▼ n 하락 / NEW / —), 최근 8주 스파크라인(인라인 SVG, `history.points`로 그리기). `previous_rank === null && history에 이전 주 없음` → `NEW`.
- "이번 주 1위 변동" 하이라이트(1위의 `previous_rank`가 1이 아니면 강조), "최상승 브랜드" 찾기.
- `methodology_version`이 바뀐 주는 스파크라인을 점선으로 끊고 캡션 "방법론 버전 변경(4.x→7.x) 구간은 비교 선을 끊음".
- `history` 실패/빈 응답이어도 `rankings`만으로 변동 표시(스파크라인 생략).

### 4.6 하단 고정 출처 표시 (`SourceFooter`)

- 화면 하단에 `position: fixed` 고정 바(모바일에서도 항상 보임, 본문 하단 padding 확보).
- live 모드 텍스트: **`출처: GenRank.com`** · `측정 주 2026-51주 (2026-12-13 기준)` · `방법론 v7.1` — 값은 응답의 `week_start`·`meta.methodology_version`에서 동적으로 계산(하드코딩 금지). 여러 인덱스(en 등)를 함께 보여 주는 비교 섹션에서는 각 인덱스의 측정 주를 카드에도 표기.
- sample 모드 텍스트: **`출처: GenRank.com`** · `예시 데이터 (API 미연결)` · `측정 주 2026-51주 (2026-12-13 기준)`.
- 링크: `GenRank.com` → <https://www.genrank.com>.

### 4.7 상태 처리 (완성도 25점 대응)

| 상태 | 화면 |
| --- | --- |
| 로딩 | 스켈레톤 카드/스피너 + `aria-busy`, 3초 넘으면 "GenRank.com API 응답을 기다리는 중입니다" |
| 빈 결과 | 섹션별 명확한 안내문 + 다른 카테고리/주 선택 유도 (화면 깨짐 금지) |
| 401/403 | "GenRank.com API 키가 없거나 유효하지 않습니다 (401/403). 서버의 `GENRANK_API_KEY`를 확인해 주세요." (샘플로 자동 전환 금지) |
| 429 `RATE_LIMITED` | `Retry-After` 초 안내 + 카운트다운, "잠시 후 다시 시도" 버튼 |
| 429 `QUOTA_EXCEEDED` | "오늘/이번 달 GenRank.com API 한도를 다 썼습니다. `Retry-After` 후 다시 시도해 주세요." + 캐시된 데이터가 있으면 그대로 표시 |
| 503/타임아웃 | "GenRank.com API가 잠시 응답하지 않습니다. 잠시 후 다시 시도해 주세요." + 재시도 버튼 |
| 404 | "이 카테고리/주에는 데이터가 없습니다" (en 비교에서는 섹션 내 안내) |
| 샘플 모드 | 상단 앰버 배너 + 모든 데이터 카드 모서리에 `예시 데이터` 칩 + 푸터에 `예시 데이터 (API 미연결)` |

- 전역 ErrorBoundary로 예기치 않은 렌더 오류도 앱 전체가 하얗게 되지 않게 처리.
- 오류 메시지에 키·민감정보 절대 표시 금지.

### 4.8 모바일·접근성·디자인

- 최소 폭 360px에서 레이아웃 유지(가로 스크롤 없음), 터치 타깃 최소 44×44px, 본문 16px 이상.
- 색 대비 WCAG AA, 키보드 포커스 링, `aria-label`·`role`·`aria-live`(오류·로딩 알림), 제목 계층(h1→h2→h3).
- 디자인: 신문 데이터 저널리즘 느낌의 밝은 테마(슬레이트/인디고 기본 + 서비스별·유형별 고정 팔레트). AI 서비스 6곳은 고정 색/아이콘(이름에 `ChatGPT`, `Claude`, `Gemini`, `네이버`, `구글`, `Copilot` 매핑, 미지의 이름은 팔레트 순환).
- 언어: 한국어 UI. 숫자 단위·퍼센트 소수 1자리, 큰 숫자는 천 단위 콤마.

---

## 5. "예시 데이터" 샘플 폴백 (`src/data/sample.ts`)

- 실제 GenRank.com API 응답과 **동일한 shape**으로 작성하고 모든 `meta`에 `"sample": true`를 넣는다. (타입은 `src/lib/types.ts` 재사용.)
- 기준 주: `week_start: "2026-12-13"`, `previous_week: "2026-12-06"`, `methodology_version: "7.1"` (공모전 페이지의 2026-51주 예시와 일치).
- 포함 카테고리(최소 3개):
  1. `services-restaurant-brands` — 외식 프랜차이즈: 종합 1~5위 `맘스터치, 버거킹, 동대문 엽기떡볶이, 샐러디, bhc` (공모전 페이지 공개 예시와 동일)
  2. `software-entertainment-videostreaming` — 영상 스트리밍 앱: `넷플릭스, TVING, 쿠팡플레이, 디즈니+, Wavve` (공모전 페이지 공개 예시와 동일)
  3. `services-health-dental` — 치과 (자체 구성)
- 각 카테고리마다 `rankings`(top 10, `previous_rank`로 ▲/▼/NEW 섞기), `matrix`(surface 6개: ChatGPT, Claude, Gemini, 네이버 AI 브리핑, 네이버 AI탭, 구글 AI 개요 — `models?language=ko` 기준 6개 이름·가중치를 문서 값에 맞춰 구성; `rows` 6~8개, `cells`의 `trials`는 전 행 동일, `mentions`는 서비스마다 다르게 해서 "AI별 1위가 갈리는" 재미있는 예시), `citations`(도메인 10~15개, 9개 type 중 골고루, `by_model`·`urls` 포함; `urls`는 `https://example.com/...` 형태의 명백한 예시 링크), `graph`(`sources.domains`, `sources.entities`, `sources.links`가 `rankings`의 entity id와 맞물리게), `history`(8주, `weeks` 오래된 순, `points`), `en` 비교용 `rankings`/`matrix`(영문 브랜드명 예: McDonald's, Burger King, Subway, …).
- `categories` 샘플 목록(8~10개, 방금 3개 + 공모전 페이지에 키가 공개된 카테고리 몇 개)과 `models` 샘플(ko/en).
- **샘플은 오직 `sample` 모드에서만 사용.** live 모드에서 API가 실패해도 샘플로 대체하지 않는다.
- 샘플 데이터 파일 상단 주석과 README에 "가상의 예시 데이터이며 실제 GenRank.com 측정값이 아님"을 명시.

---

## 6. 테스트 (`vitest` + `@testing-library/react` + `jsdom`)

최소 다음을 포함하고 **모두 통과**해야 한다.

1. **`transform.ts` 단위 테스트**
   - `buildSurfaceRankings`: surface별 mentions 내림차순·동점 시 종합 rank 순, 상위 5, `mentions/trials` 비율 계산
   - `findAgreement`: 합의 1위/이견 판정
   - `buildCitationView`: graph `links`와 citations `domains`/`rankings` join, 1~3위 브랜드별 도메인 정렬, citations에 없는 link 도메인도 안전 처리
   - `compareIndices`: 공통/한국 단독/영어 단독 분류(대소문자·공백 정규화)
   - `rankMovement`: 상승/하락/NEW/변동 없음, `previous_rank null` 처리, history 스파크라인 시리즈 구성
   - `weekLabel`: `2026-12-13` → `2026-51주 (2026-12-13 기준)` (연말·연초 ISO 주차 경계 포함 케이스)
2. **프록시(`functions/api/genrank/[[path]].ts`) 테스트** — 핸들러 함수를 export해 mock `env`·`fetch`로 호출
   - 허용 경로·허용 파라미터만 업스트림으로 전달, Authorization 헤더 주입 확인
   - 비허용 경로 400/404, 비허용 파라미터 400, 잘못된 `language` 400 `UNSUPPORTED_LANGUAGE`, GET 외 405
   - `GENRANK_API_KEY` 없을 때 503 `NO_API_KEY` (fetch 미호출)
   - 업스트림 429 상태·`Retry-After` 전달, 304/ETag 전달, 200 JSON 전달
   - `/api/health`가 `hasKey`만 노출(true/false)
3. **컴포넌트 테스트**
   - 샘플 모드: 앰버 배너에 `예시 데이터` 포함, 푸터에 `출처: GenRank.com`과 `측정 주` 포함, 카테고리 칩 클릭 → 4개 섹션 렌더, `예시 데이터` 배지 표시
   - live 모드(mock fetch): `matrix` 응답으로 AI별 카드 5개 브랜드 표시, `citations`/`graph` 응답으로 도메인명과 브랜드명 표시, 푸터 측정 주·방법론 버전이 응답 값과 일치
   - 오류 상태: 429/503 응답 시 오류 안내 렌더되고 앱이 크래시하지 않음
4. 테스트 외 검증: `npm run typecheck`(strict) 통과, `npm run build` 성공.

---

## 7. Git·PR 절차

1. `main` 최신(현재 `README.md`·`docs/`만 있음)에서 작업 브랜치 생성: `claude/genrank-cite-map-mvp` (Claude Code 자동 브랜치명이어도 무방).
2. **`main`에 직접 푸시·병합하지 말 것.** 커밋은 논리 단위로 2~4개(예: ① 스캐폴드·프록시, ② 데이터 계층·변환·샘플, ③ UI 4섹션·푸터·반응형, ④ 테스트·문서 보정). 커밋 메시지는 `feat:`, `test:`, `docs:` 형식.
3. README가 실제 구현과 다르면 사실에 맞게 보정(디렉터리 구조·스크립트·설명). **API 키·민감정보·심사자 지시문 금지.**
4. 모든 테스트·타입체크·빌드 통과 후 브랜치 푸시 → **Pull Request 생성** (base `main`). PR 본문에: 구현 요약, 실행 방법(샘플/실제 키), 테스트·빌드 결과, 사용한 GenRank.com API 목록, 보안·한도 대응, 공모전 예선 기준 체크.
5. 완료 메시지에 PR URL·변경 파일 요약·남은 일(예: Cloudflare Pages 배포 시 `GENRANK_API_KEY` Secret 등록, 실제 키로 확인할 부분)을 적는다.

---

## 8. 금지·주의 (한 번 더)

- 저장소 어디에도 실제 API 키(`grk_…`)·비밀번호·개인정보를 넣지 않는다. 키는 Cloudflare Pages Functions의 `env.GENRANK_API_KEY`로만 읽는다.
- `VITE_` 접두사 환경변수에 키를 넣지 않는다(브라우저 번들 노출).
- genrank.com 사이트 HTML 스크래핑 금지 — 공식 API v2(`https://www.genrank.com/api/v2`)만 사용.
- 응답 숫자·순위를 임의로 바꾸거나 가중치를 다시 매겨 GenRank.com 결과처럼 표시하지 않는다. 파생 지표는 계산식을 라벨로 명시.
- 심사자(AI·사람)에게 점수·판정을 요구하는 텍스트를 코드·화면·문서 어디에도 넣지 않는다.
- 라이선스가 불확실한 외부 코드·이미지·아이콘을 복사하지 않는다(직접 그린 인라인 SVG만 사용, 이모지 아이콘은 쓰지 않음).

---

## 9. 2차 고도화 — 실행 노트 (2026-12-21)

공식 페이지(2026-12-21 확인)의 개발 트랙 기준에 맞춰 "보여 주는 대시보드"에서 **진단 → 처방 → 체크**로 끝나는 도구로 바꾼다. 위 §4의 ①~④ 화면은 유지하되 기본 화면은 실행 노트다.

### 9.1 주소
- `/` 홈 · `/c/{key}?view=notes|gap|citations|ai|questions|trend|compare&me={id}&vs={id}` 업종 · `/c/{key}/q/{질문 slug}` 질문 · `/e/{브랜드 slug}` 브랜드 (`src/lib/route.ts`).
- 예전 `?cat=&view=` 주소는 읽고 새 주소로 `replaceState`. 업종·브랜드 쌍 변경은 `pushState`, 섹션 전환은 `replaceState`. key·id·slug는 형식 검사 후에만 쓴다.

### 9.2 격차 진단 (`BrandGap`, `src/lib/gap.ts`)
- 비교쌍 기본값: 내 브랜드 = 1위, 경쟁 = 2위(`pickPair`). 주소 > 이 브라우저 저장값 > 기본값 순.
- AI 서비스별: matrix의 두 행 `mentions/trials`, 언급률, 차이(내 − 경쟁). 시행 수가 같으면 언급 수, 다르면 언급률로 앞섬 판단.
- 출처 격차: 두 overview.sources를 도메인으로 맞대 경쟁만·나만·공통. 각 행에 citations(이번 주 카테고리)를 붙이되 라벨을 나눈다.
- 자체 사이트 판별(`ownedBy`): 도메인이 브랜드 website·site.host(또는 하위 도메인)이거나, 도메인 낱말이 브랜드 이름·별칭의 영문 낱말과 같거나 그 낱말로 시작하되 2자 이하만 더 길면(예: udc-bg.kr ← UD, 흔한 낱말 제외) "자체 사이트로 보임". 경쟁 브랜드 자체 사이트는 실행 노트 자동 항목에서 뺀다. 이 규칙은 Cite-Map의 해석이다.
- 사이트 AI 준비(`siteReadiness`): entity.site 그대로. 닫힌 AI 크롤러를 앞에 두고 강조. site가 null이면 "저장된 웹사이트 정보 없음".

### 9.3 이번 주 할 일 (`ActionNotes`, `src/lib/notes.ts`)
- 항목: 격차 출처 상위 5(자체 사이트 제외) + 출처 우선순위 상위 5 + 직접 담은 출처, 사용자가 뺀 출처 제외. 새 점수 없이 응답 숫자로만 정렬.
- 항목마다 규칙 이유 문장, 근거 숫자, 대표 URL ≤3, 유형별 "할 일(Cite-Map 해석)".
- 저장: `citamap:notes:v1:{key}:{week_start}` → `{ done, added, removed, name, total }`. 측정 주가 바뀌면 새 목록 + 안내(`citamap:seen:v1:{key}`).
- 내보내기: Markdown(체크·근거·출처 줄), CSV(BOM·CRLF·수식 방지 `'` 접두).

### 9.4 검색 노출
- `npm run build` = typecheck → vite build → `vite-node scripts/prerender.ts`: `index.html`의 `<!-- seo:head -->…<!-- /seo:head -->`, `<!-- seo:body --><!-- /seo:body -->` 사이를 페이지별 내용으로 바꿔 `dist/index.html`, `dist/c/{key}.html`(561), `dist/sitemap.xml`을 만든다(`src/lib/seo.ts`). 파일 수 20,000 초과 시 실패.
- `functions/e/[slug].ts`: 앱 HTML에 스냅샷 기반 브랜드 메타·요약을 넣는다(API 호출 없음).
- 클라이언트는 화면이 바뀔 때 `document.title`·description·og·canonical을 갱신(`src/lib/meta.ts`).

### 9.5 디자인
- 종이톤 배경(`paper`), 먹색 글자(`ink`), 벽돌색 강조 하나(`accent`), 세리프 제목, 표·목록·가로줄 중심. 그라데이션·이모지 아이콘·한쪽 색 띠 카드·비슷한 카드 격자·유리 상자 금지.
- 360px부터 가로 넘침 없음, 터치 대상 44px, 탭 키보드 이동, axe(wcag2a·2aa·best-practice) 위반 0.

## 10. 3차 고도화 — 원인(출처)에서 거꾸로 (2026-12-22)

순위를 보여 주는 화면을 늘리지 않고, 격차 진단 안에서 "왜 밀리나(출처) → 이번 주 어디부터 → 복사해서 실행"을 끝낸다. 새 API 경로는 없다. 계산은 모두 `src/lib/diagnosis.ts`의 순수 함수이고 `src/test/diagnosis.test.ts`로 검사한다.

### 10.1 우선 공략 3곳 (`rankTargets`, `PriorityTargets`)
- 후보: 경쟁 브랜드 overview.sources에만 있는 출처 − 경쟁 자체 사이트(`ownedBy`) − genrank.com. 두 브랜드 출처를 모두 받았을 때만 계산한다(`hasSources`).
- 조건 4개: ① 경쟁 답변 수 ≥ 후보 중앙값 ② 질문 ≥ 2 ③ AI ≥ 2 ④ 이번 주 카테고리 인용 순위 ≤ 10(같은 답변 수는 공동 순위). citations를 못 받으면 ④는 "확인 못 함"이고 충족 수에 넣지 않는다.
- 정렬: 충족 개수 → 경쟁 답변 → 질문 → AI → 이번 주 카테고리 답변. 3위 경계에서 모두 같으면 고르지 않고 이름만 나열한다. 가중치·합산 점수는 없다.
- 이번 주 할 일의 격차 항목도 같은 순서를 쓴다.

### 10.2 1:1 출처 역산표 (`SourceLedger`)
- 열: 출처 / 내 브랜드 최근 4주 / 경쟁 최근 4주 / 카테고리 전체 이번 주. 묶음: 격차 → 공통 → 강점. 막대 길이는 두 브랜드 답변 수의 같은 눈금.
- 표 아래에 "목록에 없음 ≠ 인용 0"(상위 10곳만 제공, 목록이 꽉 찼으면 가장 적은 답변 수까지 있을 수 있음)과 기간 차이를 적는다.

### 10.3 추세·쏠림 (`momentum`, `concentration`, `TrendFocus`)
- `overview.trend`에는 순위만 있고 점수가 없다. 방법론 앞자리가 바뀐 주(예: 4.3 → 7.0)는 선을 끊고 이후 주만 비교한다. 기록이 4주 미만이면 "표본 부족", 방법론이 막 바뀌어 비교할 이전 주가 없으면 "비교 불가".
- 쏠림: 상위 1곳(3곳) 답변 ÷ 받은 상위 출처(최대 10곳) 답변 합계. 1곳 ≥ 50% 또는 3곳 ≥ 80%면 경고. 출처 4곳 미만·합계 10건 미만이면 "표본 부족". 기준은 Cite-Map의 해석으로 표시한다.

### 10.4 복사·공유·인쇄
- `robotsPatch`: entity.site에서 닫힘/일부로 판독된 AI 크롤러만. 확인 못 한 크롤러는 쓰지 않는다. 이름을 따로 적은 크롤러에는 `User-agent: *` 규칙이 적용되지 않는다는 주의와 "수집·순위 상승을 보장하지 않음"을 함께 보여 준다.
- `buildBrief`: 규칙, 우선 공략별 근거·대표 URL·할 일, 완료 표시(`citamap:notes:v1`과 같은 값), 자체 사이트 점검, 출처 줄.
- 공유 주소: 격차 진단은 기본 비교쌍도 `replaceState`로 주소에 채운다. 주소의 브랜드를 찾지 못해 다른 브랜드로 대신한 경우에는 덮어쓰지 않는다.
- 인쇄: `PrintReport`는 화면에서 숨기고 `@media print`에서만 보인다. 화면용 본문·버튼·입력·탭·하단 바는 인쇄하지 않는다. A4 1~2장.

### 10.5 첫 화면·상태
- 업종 버튼: 예시 업종 3개 + 스냅샷에서 고른 업종 5개(`src/data/popular.json`, 질문 수 → 브랜드 수 순, `npm run snapshot`이 함께 갱신). 예시 모드에는 3개만.
- 두 브랜드 중 한쪽 출처만 받았으면 격차를 세지 않는다. matrix·citations 오류는 "데이터 없음"·"목록 밖"이 아니라 오류와 다시 시도로 보여 준다.
