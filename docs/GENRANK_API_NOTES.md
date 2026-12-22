# GenRank.com API v2 요약 노트

> 원문: <https://www.genrank.com/api/v2/docs.md> · OpenAPI: <https://www.genrank.com/api/v2/docs> · 문서(사람용): <https://www.genrank.com/data/api>
> 이 문서는 Cite-Map 구현에 필요한 부분만 정리한 것입니다. 세부 필드는 원문을 따릅니다.

## 기본

- Base URL: `https://www.genrank.com/api/v2` · **모든 라우트 GET**
- 인증: `Authorization: Bearer $GENRANK_API_KEY` — 키는 `grk_`로 시작, 웹사이트에서 Google 로그인 + (한국어 페이지는) 휴대전화 문자 인증 후 발급, 무료
- **브라우저에서 직접 호출 불가** (CORS 헤더 없음) → 반드시 서버(Cloudflare Pages Functions)에서 호출
- 키 한도(웹사이트 발급 기본): 분당 10회 · 하루 100회 · 한 달 1,000회 (KST 기준)
  - 공모전 개발 트랙 등록 계정의 키: **분당 30회 · 하루 1,000회 · 한 달 10,000회** (일요일 KST에는 분당 10회 · 하루 100회)
  - 응답 헤더: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, `X-Quota-Limit`, `X-Quota-Remaining`, `X-Quota-Month-Limit`, `X-Quota-Month-Remaining`, `Retry-After`, `X-GenRank-Stale`
- 언어: `language=ko`(한국어 인덱스, 주간) / `language=en`(북미·영어 인덱스, 월간). **모든 데이터 라우트에 `language` 필수. 언어끼리 섞지 않음.**
  - API v2 문서의 `language` enum은 `ko`, `en` 두 가지입니다. 일본어 인덱스(`ja-jp`)는 사이트에 있으나 문서상 API `language=ja`는 아직 없습니다 → UI에서 미지원 안내 + 확장 가능한 어댑터.
- 측정 주(week): 일요일 00:00 KST 시작. `week_start`는 그 일요일 `YYYY-MM-DD`. 한국어는 매주, 영어(북미)·일본어는 매월 1일 측정(월간 에디션은 그 측정이 속한 주의 `week_start`로 보관, 2026-11-29 에디션부터).
- 표기: 화면에 **`출처: GenRank.com`**과 측정 주를 표시(약관 §3: 출처만 밝히면 사용 가능, 지수 전체 재배포는 서면 허가 필요).
- 응답 오류 형식: `{ "error": "<message>", "code": "<CODE>" }`
  - 400 `VALIDATION_ERROR`, 400 `UNKNOWN_REGION`, 401 `UNAUTHORIZED`, 403 `FORBIDDEN`, 404 `NOT_FOUND`, 404 `WEEK_NOT_MEASURED`, 410 `GONE`, 429 `RATE_LIMITED`, 429 `QUOTA_EXCEEDED`, 500 `INTERNAL_ERROR`, 503 `UNAVAILABLE`
- 캐시/신선도: 응답은 `Cache-Control: private, max-age=60`, `ETag` 있음(`If-None-Match` → 304 가능). 서버 캐시 5분(`/runs` 60초). 서버가 응답을 못 하면 마지막 계산본을 `X-GenRank-Stale` 헤더와 함께 반환(30일 이내).
- 점수/순위 규칙: `rank`는 정수 순위, `score`는 가중합(같은 카테고리·같은 주 안에서만 비교, 카테고리 간 비교 금지). API는 카운트(`answers`, `mentions`, `trials`)만 제공하며 비율·파생 지표는 직접 계산해 "언급률 = mentions / trials"처럼 라벨을 붙여 표시.
- 방법론 버전: 모든 행·`meta`에 `methodology_version`. 메이저 버전이 다르면 비교 불가.
- `GET /questions/results`는 반환한 질문 개수만큼 하루/한 달 한도를 소모합니다(질문 50개면 50회). 카테고리 라우트는 1회.

## 사용 라우트·응답 형태 (구현에 필요한 필드만)

### `GET /categories?language=ko|en&q=…&limit=&offset=`
카테고리 평면 목록(검색어 `q`: key·이름·질문 문구). 2026-12-21 실응답: `limit` 없이 부르면 622개 전부(약 334KB), 그중 `questions > 0`은 561개, `meta.week_start`는 null(측정 주는 rankings에서 확인), `methodology_version` 7.2. 정적 사전 렌더용 스냅샷(`data/categories-snapshot.json`)은 이 응답에서 만듭니다.

```jsonc
{
  "meta": { "generated_at": "…", "methodology_version": "7.1" },
  "total": 561,
  "categories": [
    {
      "key": "services-restaurant-brands",
      "name_ko": "외식 프랜차이즈", "name_en": "Restaurant Franchises",
      "level": 2, "geo_mode": "country", "parent_key": "services",
      "questions": 12, "regional_questions": 40, "brands": 180,
      "leaders": [ { "id": "…", "slug": "…", "name": "맘스터치", "score": 123.4 } ]
    }
  ]
}
```
(문서상 `match` 객체는 `q` 검색 결과에 포함)

### `GET /categories/{key}/rankings?language=…&week=YYYY-MM-DD&limit=&offset=`
해당 주(기본 최신)의 카테고리 순위 + 각 브랜드의 직전 순위. National 전용.

```jsonc
{
  "meta": { … },
  "category": { "key": "services-restaurant-brands", "name_ko": "외식 프랜차이즈", "name_en": "…", "level": 2, "geo_mode": "country" },
  "week_start": "2026-12-13",
  "previous_week": "2026-12-06",
  "methodology_version": "7.1",
  "total": 180, "offset": 0,
  "rankings": [
    { "id": "…", "slug": "moms-touch", "name": "맘스터치", "rank": 1, "score": 123.4, "previous_rank": 2 },
    { "id": "…", "slug": "…", "name": "…", "rank": 2, "score": 98.7, "previous_rank": null }
  ]
}
```
`previous_rank`가 `null`이면 신규 진입 또는 비교 불가.

### `GET /categories/{key}/matrix?language=…&limit=50`
최근 4주(월간 인덱스는 해당 월 런) 동안 상위 브랜드의 **AI 서비스(surface)별 언급 수·시도 수**. National 전용. **AI별 차이 비교의 핵심 데이터.**

```jsonc
{
  "meta": { … },
  "category": { … },
  "window": { "from_week": "2026-11-22", "to_week": "2026-12-13" },
  "surfaces": [
    { "model_id": "openai/gpt-5.6-luna", "name": "ChatGPT", "role": "scored", "weight": 0.24 },
    { "model_id": "anthropic/claude-haiku-5.5", "name": "Claude", "role": "scored", "weight": 0.16 }
  ],
  "rows": [
    {
      "id": "…", "slug": "…", "name": "맘스터치", "rank": 1, "pinned": false,
      "cells": [
        { "model_id": "openai/gpt-5.6-luna", "trials": 12, "mentions": 9 },
        { "model_id": "anthropic/claude-haiku-5.5", "trials": 12, "mentions": 5 }
      ],
      "total": { "trials": 72, "mentions": 41 }
    }
  ]
}
```
- `cells`는 `surfaces` 순서와 1:1. `trials`는 그 surface에서 측정한 카테고리 답변 수(카테고리의 모든 행에 동일), `mentions`는 그 브랜드를 언급한 답변 수.
- 서비스별 "상위 5"는 같은 `surfaces`의 `mentions` 내림차순(동점이면 종합 `rank` 오름차순)으로 계산하고, **"언급 기준"임을 명시**. `mentions/trials`를 언급률로 표시(소수 1자리 % 등).

### `GET /categories/{key}/citations?language=…&week=&limit=50&urls=3`
카테고리(하위 포함) 답변이 인용한 출처 도메인 통계 + 대표 페이지. **"인용 출처 역산"의 핵심 데이터.**

```jsonc
{
  "meta": { … },
  "category": { … },
  "week_start": "2026-12-13",
  "weeks": ["2026-12-13", "2026-12-06", "…"],
  "answers": [
    { "model_id": "…", "asked": 120, "answers": 110, "cited_answers": 80 }
  ],
  "types": [
    { "type": "community", "by_model": [ { "model_id": "…", "responses": 21, "questions": 4, "answers": 20 } ] }
  ],
  "domains": [
    {
      "domain": "blog.naver.com", "type": "community",
      "responses": 34, "questions": 8, "models": 4,
      "by_model": [ { "model_id": "…", "responses": 12, "questions": 5, "answers": 10 } ],
      "urls": [ { "url": "https://…", "title": "…", "responses": 7 } ]
    }
  ]
}
```
- `type` 9종: `portal | social | community | directory | shopping | media | reference | public | other`
- `responses` = 그 도메인을 인용한 서로 다른 답변 수, `models` = 인용한 AI 서비스 수, `by_model[].responses / answers` = 해당 서비스 내 인용 비율(분모는 그 surface의 `answers`).
- `week_start`가 `null`이면 아직 인용 데이터 없음. `weeks`는 인용 데이터가 있는 주(최신순).

### `GET /categories/{key}/graph?language=…&nodes=50&min_answers=2&domains=10`
최근 4주 공동언급 그래프 + **도메인→브랜드 출처 흐름**. National 전용.

```jsonc
{
  "meta": { … },
  "category": { … },
  "window": { "from_week": "…", "to_week": "…", "weeks": 4 },
  "nodes": [ { "id": "…", "slug": "…", "name": "맘스터치", "rank": 1, "answers": 41 } ],
  "edges": [ { "a": "id1", "b": "id2", "answers": 12, "questions": 3, "surfaces": 4 } ],
  "sources": {
    "domains": [ { "domain": "blog.naver.com", "type": "community", "answers": 24 } ],
    "entities": [ { "id": "…", "slug": "…", "name": "맘스터치", "rank": 1 } ],
    "links": [ { "domain": "blog.naver.com", "entity_id": "…", "answers": 9 } ]
  }
}
```
- `links`가 "이 도메인이 이 브랜드를 같은 답변에서 언급/인용" 연결 고리 → **Cite-Map 지형도의 핵심 edge**.
- `sources.domains[].type`은 문자열, `sources.entities[].id`로 `rows`/`rankings`의 브랜드와 매칭.

### `GET /categories/{key}/history?language=…&weeks=8&top=10`
주(에디션)별 상위 N 순위. 에디션마다 `methodology_version` 포함.

```jsonc
{
  "meta": { … }, "category": { … },
  "weeks": [ { "week_start": "2026-11-22", "methodology_version": "4.4" }, … ],
  "entities": [ { "id": "…", "slug": "…", "name": "맘스터치", "current_rank": 1 } ],
  "points": [ { "week_start": "2026-11-22", "entity_id": "…", "rank": 2, "score": 88.1 } ]
}
```
- `weeks`는 오래된 순. 메이저 방법론 버전이 바뀌면 선이 끊기는 것으로 취급.

### `GET /models?language=…&scope=national|regional`
측정 패널: `models[] { model_id, name, provider, weight, effective_from, web_search, collection }`, `retired[]`. 화면에서 AI 서비스 이름·순서·가중치 표시에 사용.

### `GET /runs?language=…&scope=national|regional&weeks=4`
주별 측정 런 상태(`runs[] { id, week_start, scope, language, status: running|completed|failed, questions_total, questions_completed, started_at, completed_at }`). "이번 주 측정 완료 여부" 표시에 사용(선택).

### `GET /regions?language=ko` (선택)
한국 지역 인덱스: `regions[] { id, slug, level, parent_id, name_ko, name_en, leaves: [{ key, published, weeks_measured }] }`. 지역 질문 슬러그는 `{leaf}--{region}`, 질의는 `region_id`로 스코프. 카테고리 rankings/history/graph/matrix는 national 전용(region_id 거부).

### `GET /entities/{id}/overview?language=ko` — 격차 진단·실행 노트에서 사용 (2026-12-21 실응답 확인)
`id`는 UUID(rankings·matrix·categories.leaders의 `id`). 브랜드 하나의 개요.

```jsonc
{
  "meta": { "week_start": "2026-12-20", "methodology_version": "7.2", … },
  "entity": {
    "id": "…", "slug": "…", "name": "유디치과", "aliases": ["UD치과", …], "description": "…", "type": "…", "website": "udh.co.kr",
    "site": {                                   // 없으면 null (예: 서울대학교치과병원)
      "host": "udh.co.kr",
      "cited_answers": 7,                       // 최근 4주 이 사이트 페이지를 인용한 답변 수(문서: latest four-week window)
      "cited_pages": { "week": "2026-12-20", "pages": 2, "marked": 0, "list": [ { "url", "answers", "links", "marked" } ] },
      "links": { "release", "domain", "linking_domains": 119713, "rank": { "harmonic", "pagerank", "of" }, "top": [ { "domain", "rank" } ], "cited": { … } },  // Common Crawl
      "reading": { "read_at", "status": 200,     // 읽지 못하면 -1
                   "https": true, "robots": "found", "sitemap": true, "llms_txt": true | false | null,   // boolean이 아닌 값(-1 등)은 "확인 못 함"으로 표시
                   "crawlers": { "gptbot": "open" | "closed", "claudebot": …, … 19종 } }
    }
  },
  "categories": [ { "key", "name_ko", …, "rank", "total", "score", "mentions_4w", "questions" } ],
  "questions": [ { "slug", "text", "status", "from_week", "to_week", "inclusion_rate_4w", "mean_rank",
                   "models": [ { "model_id", "trials", "mentions", "mean_rank", "cited" } ] } ],   // 상위 10
  "co_mentions": [ … ],                          // 상위 10
  "sources": [ { "domain", "type", "answers", "questions", "surfaces" } ],                 // 최근 4주, 상위 10
  "trend": [ { "category": { "key", "name_ko", … }, "points": [ { "week_start", "methodology_version", "rank", "total" } ] } ],  // 업종별 최근 4주, 오래된 주부터. 점수 없음 (2026-12-22 실응답 확인)
  "runs": [ … ], "regions": [ … ],
  "partial": []                                   // 계산하지 못한 항목 이름
}
```

- `sources[].answers`는 "이 브랜드를 언급한 답변 중 이 도메인을 인용한 답변 수(최근 4주)". 브랜드끼리 비교할 때는 같은 4주 창이지만, 브랜드별 상위 10개만 오므로 "목록에 없음 = 인용 0"은 아닐 수 있음 → 화면에 "브랜드별 상위 출처만 제공됨"을 적음.
- 카테고리 `citations`(이번 주)와 기간·기준이 다르므로 "브랜드 기준 최근 4주" / "카테고리 기준 이번 주" 라벨을 나눠 표시.
- `trend`는 방법론이 섞일 수 있음: 2026-12-22 응답의 4주는 4.3 → 7.0 → 7.1 → 7.2. 앞자리가 바뀐 주 앞뒤의 순위는 비교하지 않음.
- `sources`에는 `genrank.com` 자신도 나올 수 있음 → 공략 후보에서 제외.
- `site.cited_pages.list`는 이 사이트의 페이지가 아니라 **AI가 인용한 페이지 중 이 사이트로 링크한 곳**으로 읽음: 확인한 브랜드 4개의 목록이 모두 다른 도메인이고 항목마다 `links` 수가 있음(응답에서 추정, 공식 문서 문구로는 확인하지 못함).
- `crawlers` 값은 robots.txt 규칙 판독 결과이며 실제 수집 여부가 아님.

### `GET /categories/{key}/questions?language=ko` — 질문 탭 (이번에 프록시 허용 목록에 추가)
허용 파라미터: `language`, `limit`, `offset` (`week`는 400). 화면은 `{ questions: [ { slug, text, intent?, status? } ] }` 형태로 읽고, 실패하면 두 브랜드 overview의 상위 질문으로 대신 보여 줍니다.
- 이 라우트는 배포 전(현재 운영 프록시에 없음)이라 **실응답 shape는 아직 확인 전**입니다. 위 형태는 API 문서 기준.

### `GET /entities/search?q=…&language=…&limit=…`
브랜드 검색. 응답 `entities[]`: `id`, `slug`, `name`, `type`, `aliases[]`, `website`, `categories[]`(CategoryRef, 앞쪽이 주 업종 — 순위 없음), `score_summary{inclusion_rate_4w, trials_4w, mentions_4w, questions}`, `match{kind: exact|name…, score}`. 업종이 빈 항목(순위 없는 언급 대상)도 섞여 옵니다.
쓰는 곳: 첫 화면 "내 브랜드 이름 입력"(`limit=20`, Enter·버튼 때만), 브랜드 주소 `/e/{slug}`에서 스냅샷 상위 3 밖 브랜드 찾기(`q`=slug의 `-`를 띄어쓰기로, `limit=10`, 같은 slug만 인정).

### GenRank.com 공개 페이지 주소 (링크용)
- 카테고리 `https://www.genrank.com/ko-kr/c/{key}` · 브랜드 `https://www.genrank.com/ko-kr/e/{encodeURIComponent(slug)}` · 질문 `https://www.genrank.com/ko-kr/q/{slug}`

### `GET /questions/{slug}/results?language=…&week=&region_id=` (선택 · 한도 주의)
질문별 모델 응답 원문·엔티티·인용. **질문 1개당 하루 한도 1회 소모** → 꼭 필요할 때만, 캐시와 함께.

## 예시 카테고리 키 (공모전 페이지에 공개된 것)

- `services-restaurant-brands` — 외식 프랜차이즈 (예시 응답: 맘스터치, 버거킹, 동대문 엽기떡볶이, 샐러디, bhc)
- `software-entertainment-videostreaming` — 영상 스트리밍 앱 (넷플릭스, TVING, 쿠팡플레이, 디즈니+, Wavve)
- `services-health-dental` — 치과 (공식 문서 curl 예시)
- 그 밖에 공모전 페이지 링크에서 확인된 키: `services-logistics-courier`, `software-social-dating`, `content-webnovels`, `content-music-country`, `places-realestate`, `orgs-education`, `events-gaming`, `animals-wildlife`, `digital-crypto`, `concepts-career`, `activities-learning`, `products-baby-safety`, `services-logistics-storage`, `content-youtube`, `content-music-world`, `places-golf-courses`, `orgs-government`, `events-life`, `animals-plants`, `digital-nfts`, `concepts-languages`, `activities-social`, `products-baby-clothing`
- 2026-51주(2026-12-13) 공개 예시 순위: `services-restaurant-brands` → 맘스터치·버거킹·동대문 엽기떡볶이·샐러디·bhc / `software-entertainment-videostreaming` → 넷플릭스·TVING·쿠팡플레이·디즈니+·Wavve

## 주의

- 사이트 HTML을 스크래핑하지 말 것 — 공식 API v2만 사용.
- API 키를 저장소·프런트엔드 번들·응답 헤더·로그에 남기지 말 것.
- 응답 숫자는 가공 없이 그대로 표시(비율은 계산식과 함께 "언급률 = mentions / trials"처럼 명시).
- API 호출 결과는 저장해 재사용(ETag + 로컬 캐시) — 한도가 작으므로 화면 로드마다 반복 호출 금지.
