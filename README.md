# Cite-Map — AI 출처 역산기 (GenRank.com 공모전 개발 트랙)

**1인 앱 개발자·동네 가게 사장님·마케터가 "내 업종·브랜드가 ChatGPT·네이버 AI·Claude·Gemini·구글 AI 개요 추천 1~5위에 오르려면 어디에 글을 써야 할지"를 정할 때 여는 도구입니다.**

지금은 AI 추천에 뜨려면 어떤 매체·블로그·커뮤니티에 콘텐츠를 올려야 하는지 감으로만 고민하고, AI 서비스마다 추천이 어떻게 다른지 일일이 물어봐야 합니다. Cite-Map은 **GenRank.com API v2**의 AI별 언급 데이터·인용 출처 데이터·주간 순위 기록·한국어/영어 인덱스를 엮어, ① AI 서비스 6곳이 각각 어떤 브랜드를 1~5위로 미는지, ② 1~3위 브랜드를 뽑을 때 어떤 매체·블로그·커뮤니티가 실제로 인용됐는지, ③ 한국과 북미(영어) 인덱스의 온도차와 지난주 대비 순위 변동을 한 화면에서 30초 안에 보여 줍니다. 그래서 이 서비스는 **GenRank.com 데이터 없이는 성립하지 않습니다.**

> GenRank.com 개발·영상 공모전 2027 · **개발 트랙 출품작(참가 번호 0037)** · 마감 2027-01-11 23:59 KST · [공식 페이지](https://www.genrank.com/ko-kr/contest)

**라이브: <https://genrank-cite-map.pages.dev>** — 실제 GenRank.com API v2 데이터로 동작합니다(Cloudflare Pages + Pages Functions, 서버 Secret `GENRANK_API_KEY`).

---

## 핵심 기능

1. **AI별 추천 지형 (1~5위 차이)**
   - 업종(카테고리)을 고르면 ChatGPT · Claude · Gemini · 네이버 AI 브리핑 · 네이버 AI탭 · 구글 AI 개요(영어 인덱스는 해당 패널)별로 상위 브랜드가 어떻게 다른지 나란히 비교합니다.
   - 데이터 출처: `GET /categories/{key}/matrix`(AI 서비스별 `mentions`/`trials` 카운트) + `GET /categories/{key}/rankings`(종합 순위·`previous_rank`) + `GET /models`.
   - "AI별 1~5위"는 API가 준 `mentions`(언급 수)와 `trials`(시도 수)를 그대로 보여 주고, 서비스별 언급 기준 정렬로 계산한 값임을 화면에 명시합니다(GenRank.com은 비율·파생 지표를 제공하지 않고 카운트만 제공).

2. **인용 출처 역산 (Cite-Map)**
   - 1~3위 브랜드를 뽑을 때 어떤 도메인(뉴스·미디어, 블로그, 커뮤니티, 포털, 디렉터리, 쇼핑 등)이 많이 인용됐는지, 그 도메인이 어떤 브랜드와 연결되는지 출처 맵으로 보여 줍니다.
   - 데이터 출처: `GET /categories/{key}/citations`(도메인·유형·`responses`·`questions`·`models`·`by_model`·대표 `urls`) + `GET /categories/{key}/graph`(`sources.domains` / `sources.entities` / `sources.links` 도메인→브랜드 연결).
   - **"그래서 어디부터 써야 할까?" 출처 우선순위**: 1~3위 브랜드와 연결된 도메인을 ① 연결된 1~3위 브랜드 수 ② 인용한 AI 서비스 수 ③ 인용 답변 수 ④ 브랜드와 함께 나온 답변 수 순서로만 정렬합니다(새 점수·가중치 없음). 유형별 실행 문장(예: "블로그·카페에 후기·비교 글이 쌓이도록")은 GenRank.com 데이터가 아닌 Cite-Map의 해석이라고 화면에 표시합니다.
   - **AI 서비스별 주요 출처**: 서비스마다 가장 많이 인용한 도메인 Top 3(`by_model[].responses` / 그 서비스의 `answers`).

3. **언어권 온도차 (한국 vs 북미/영어)**
   - 같은 카테고리를 `language=ko`와 `language=en`(북미 월간 인덱스)으로 나란히 비교해, 한국에서만 상위인 브랜드와 양쪽 모두 상위인 브랜드를 보여 줍니다.
   - API v2 문서상 `language` 값은 `ko`, `en`만 지원합니다. 일본어 인덱스(`ja-jp`)는 사이트에 별도 운영되지만 API 문서에 `ja`가 아직 없어, 코드는 `ja`를 추가할 수 있는 어댑터 구조로 두고 미지원 시 화면에 "일본어 인덱스는 API v2에서 아직 제공되지 않음"을 명확히 안내합니다.

4. **주간 순위 변동**
   - `rankings.previous_rank`와 `GET /categories/{key}/history`로 지난주 대비 ▲/▼/NEW와 최근 여러 주 순위 추이를 보여 줍니다.

- **하단 고정 출처 표기**: 모든 화면 하단에 `출처: GenRank.com` + 측정 주(`week_start`, 예: 2026-51주 / 2026-12-13 기준) + 방법론 버전을 API 응답 값으로 표시합니다.
- **"예시 데이터" 폴백**: 서버에 `GENRANK_API_KEY`가 없거나 API를 부를 수 없을 때는, 실제 API 응답과 동일한 구조의 샘플 데이터로 화면을 미리 검증할 수 있습니다. 이때는 상단 배너와 모든 카드에 **`예시 데이터`** 배지가 붙고, 실제 GenRank.com 응답이 아님을 명시합니다.

---

## 화면 구성 (한 페이지)

| 구역 | 내용 | 사용 API |
| --- | --- | --- |
| 헤더 / 업종 선택 | 검색 가능한 카테고리 선택기 + 추천 업종 칩 | `GET /categories?language=ko` |
| ① AI별 추천 지형 | AI 서비스별 Top 5 + 언급률, 합의 1위/이견 표시(언급 수가 같으면 공동 순위) | `GET /categories/{key}/matrix`, `/rankings`, `/models` |
| ② 인용 출처 역산 | 출처 우선순위("어디부터 써야 할까") + AI 서비스별 주요 출처 + 출처 유형별 지형도 + 도메인→브랜드 연결 + 대표 페이지 | `GET /categories/{key}/citations`, `/graph` |
| ③ 언어권 온도차 | 한국어(ko) vs 영어/북미(en) Top 5 비교, 공통·단독 브랜드 | `GET /categories?language=en&q=…`, `/rankings`, `/matrix` |
| ④ 주간 순위 변동 | 순위 변화 화살표 + 최근 8주 스파크라인 | `GET /categories/{key}/rankings`, `/history` |
| 하단 고정 바 | `출처: GenRank.com` · 측정 주 · 방법론 버전 | 응답의 `week_start`, `meta.methodology_version` |

---

## 사용한 GenRank.com API

- Base URL: `https://www.genrank.com/api/v2` (전부 GET)
- 인증: `Authorization: Bearer $GENRANK_API_KEY` — **서버(Cloudflare Pages Functions)에서만 사용**
- 인덱스: `language=ko`(한국어, 주간), `language=en`(북미/영어, 월간)
- 측정 주: 일요일 00:00 KST 시작, `week_start`는 그 일요일 날짜(`YYYY-MM-DD`)
- 사용 라우트
  - `GET /categories?language=ko|en`
  - `GET /categories/{key}/rankings?language=…`
  - `GET /categories/{key}/matrix?language=…`
  - `GET /categories/{key}/citations?language=…`
  - `GET /categories/{key}/graph?language=…`
  - `GET /categories/{key}/history?language=…&weeks=8&top=10`
  - `GET /models?language=…`
  - 프록시 화이트리스트에는 `GET /runs`, `/regions`, `/sources`, `/entities/search`, `/entities/{id}`, `/entities/{id}/overview`, `/questions/{slug}/results`도 들어 있지만, **현재 화면은 이 라우트들을 호출하지 않습니다**(호출 한도 절약).
- 측정 주 표기: `week_start`(일요일)가 속한 측정 주의 월요일 기준 ISO 8601 주차 — 예: `2026-12-13` → `2026-51주 (2026-12-13 기준)`
- 전체 문서: <https://www.genrank.com/api/v2/docs.md> · OpenAPI: <https://www.genrank.com/api/v2/docs>
- 자세한 응답 형태와 주의 사항: [`docs/GENRANK_API_NOTES.md`](docs/GENRANK_API_NOTES.md)
- 전체 설계 스펙: [`docs/SPEC.md`](docs/SPEC.md)

---

## 실행 방법 (누구나 내려받아 실행)

Node.js 20 이상이 필요합니다.

```bash
npm install
npm run dev        # 프런트엔드 개발 서버 (/api가 없으므로 자동으로 "예시 데이터" 모드)
npm test           # 단위·프록시·컴포넌트 테스트 (vitest)
npm run typecheck  # TypeScript strict 타입 검사
npm run build      # 타입 검사 + 프로덕션 빌드 (dist/)
```

- 화면 상태는 URL에 남습니다: `?cat=<카테고리 key>&view=<ai|citations|compare|trend>` (링크 공유·뒤로가기 가능, "링크 복사" 버튼).
- 섹션 탭은 키보드(←/→/Home/End)로 이동할 수 있습니다.
- `VITE_FORCE_SAMPLE=1 npm run dev`로 실행하면 서버에 키가 있어도 예시 데이터 모드로 강제합니다.

### 실제 GenRank.com 데이터로 실행 (API 키는 서버에만)

1. 키 발급: <https://www.genrank.com/api-key> (Google 로그인 + 휴대전화 문자 인증, 무료)
2. 로컬(Cloudflare Pages Functions 포함):

```bash
cp .dev.vars.example .dev.vars      # .dev.vars 안에 GENRANK_API_KEY=grk_... 입력 (.gitignore에 포함)
npm run build
npx wrangler pages dev dist
```

3. 배포(Cloudflare Pages) — 현재 운영 구성:
   - Pages 프로젝트 `genrank-cite-map` → <https://genrank-cite-map.pages.dev>
   - Build command: `npm run build` · Output directory: `dist` · `functions/`는 Pages Functions로 함께 배포(`wrangler.toml`의 `pages_build_output_dir = "dist"`)
   - Settings → Variables and Secrets → production **Secret `GENRANK_API_KEY`** 등록(값은 저장소·코드·문서에 없음)
   - 수동 배포: `npx wrangler pages deploy dist`
   - 배포 확인: `/api/health`가 `{"ok":true,"hasKey":true}`이면 실데이터 모드, `hasKey:false`이면 예시 데이터 모드

> `.dev.vars`·`.env`는 저장소에 올리지 않습니다. 저장소와 코드에는 API 키가 없습니다. 키는 브라우저로 내려가지 않고 Cloudflare Pages Functions(`/api/genrank/*`)에서만 사용됩니다.
> `GENRANK_API_KEY`가 없으면 `/api/health`가 `{ "ok": true, "hasKey": false }`를 돌려주고, 프런트엔드는 자동으로 **"예시 데이터"** 모드로 화면을 보여 줍니다.

---

## 공모전 기준 대응 (개발 트랙)

| 심사 항목(배점) | 이 작품의 대응 |
| --- | --- |
| 데이터 활용 (25) | 핵심 결과 전부가 GenRank.com API 응답으로 계산됨. 1위만이 아니라 **AI 서비스별 차이 + 인용 출처 + 언어권(지역) 비교 + 주간 순위 변동**을 함께 엮음. 화면 숫자·순위는 같은 응답을 그대로 사용하고, 측정 주와 `출처: GenRank.com`을 하단에 상시 표기. |
| 문제와 사용자 (20) | README 첫 문단에 대상 사용자와 쓰는 상황을 한 문장으로 명시. 첫 화면에서 업종을 고르면 30초 안에 "AI별 1~5위 차이 + 인용 출처"가 보임. |
| 완성도 (25) | 빈 결과·느린 응답·API 오류·한도 초과(429)에서도 화면이 깨지지 않고 안내. 모바일(360px~)에서 읽고 누를 수 있음. `npm install && npm run dev`로 바로 실행, 키 없으면 "예시 데이터" 폴백. |
| 독창성 (20) | 순위 재출력이 아니라 **"AI가 1~3위를 뽑을 때 어떤 출처를 인용했는지 역산"**하는 새로운 쓰임. 출처 유형 지형도 + 도메인→브랜드 연결 + 언어권 온도차 결합. |
| 기술 품질 (10) | 읽히는 구조, API 프록시·화이트리스트·캐시(서버/클라이언트)로 호출 한도 관리, 키·개인정보 비노출, 테스트 포함. |

**예선 기준 체크**: 배포 주소 열림 · GitHub 공개 저장소 커밋 주소 열림 · GenRank.com API 사용 · 화면에 `출처: GenRank.com` 표기 · AI 심사 대상 지시문 없음 · 저장소에 API 키 없음.

**규정 준수**: 사이트 스크래핑 없음(공식 API v2만 사용) · API 키 공유/다중 계정 없음 · 지수 전체 재배포 없음 · 모든 출처 표기.

---

## AI 코딩 도구 사용 범위

- **Claude Code** (Anthropic, `https://claude.ai/code`): 저장소 소유자가 작성한 설계 스펙(`docs/SPEC.md`)을 바탕으로 코드 대부분을 작성하는 데 사용했습니다 — 프로젝트 뼈대(Vite + React + TypeScript + Tailwind), 화면·컴포넌트, Cloudflare Pages Functions API 프록시, 예시 데이터, 테스트, CI 설정, 실제 API 응답에 맞춘 보정, README·제출 문서 초안. 변경은 모두 Pull Request로 올려 저장소 소유자가 검토 후 병합했습니다.
- 요구사항 정의·기획·디자인 방향·코드 검수·병합, Cloudflare Pages 배포와 API 키(Secret) 설정, 공모전 등록·제출은 저장소 소유자가 직접 진행했습니다.
- 위에 적은 것 외의 외부 코드는 사용하지 않았습니다(오픈소스 패키지: Vite, React, TypeScript, Tailwind CSS, Vitest 등 MIT/ISC 라이선스).
- **예시 데이터**(`src/data/sample.ts`)는 API 키 없이 화면을 검증하기 위해 만든 가상의 데이터이며, 실제 GenRank.com 측정값이 아닙니다. 외식 프랜차이즈·영상 스트리밍 앱의 1~5위 브랜드명만 공모전 페이지의 공개 예시를 따랐고, 언급 수·인용 출처·순위 추이·치과 브랜드명(가람치과 등)은 모두 임의 값입니다(측정 모델 ID·이름·가중치만 실제 `/models` 응답과 같게 맞춤). 대표 페이지 링크는 `https://example.com/...` 형태의 예시 주소입니다. 화면에서는 항상 상단 배너와 `예시 데이터` 배지로 구분됩니다.

---

## 디렉터리 구조

```
functions/api/
  health.ts                 GET /api/health → { ok, hasKey } (키 값은 노출하지 않음)
  genrank/[[path]].ts       GenRank API v2 프록시 (GET 전용·경로/파라미터 화이트리스트·language 검증·에지 캐시 10분)
src/
  App.tsx                   화면 조립, 탭(①~④), URL 동기화
  components/               업종 선택, AI별 지형, 출처 맵, 언어권 온도차, 순위 변동, 출처 푸터, 상태(로딩/빈 결과/오류)
  lib/                      api.ts(프록시 클라이언트), cache.ts(localStorage TTL + ETag), transform.ts(파생 계산),
                            week.ts(측정 주 표기), sampleMode.ts(모드 판정), types.ts(응답 타입), palette.ts
  data/sample.ts            "예시 데이터" (실제 API 응답과 동일한 shape, meta.sample = true)
  test/                     transform·week·출처 우선순위 / 프록시·health / 화면(샘플·live·오류) / 탭 키보드 테스트
public/_headers             보안 헤더(CSP 등)·자산 캐시
.github/workflows/ci.yml    타입 검사·테스트·빌드 CI
wrangler.toml               Cloudflare Pages 설정 (pages_build_output_dir = "dist")
docs/
  SPEC.md                   설계 스펙 (심사 기준·API·화면·오류 처리·테스트)
  GENRANK_API_NOTES.md      GenRank.com API v2 요약 노트
```

---

## 호출 한도·보안 설계

- 브라우저 → `/api/genrank/*`(Pages Functions) → GenRank API. 키는 서버 환경변수 `GENRANK_API_KEY`로만 읽고 응답·로그·오류 메시지에 넣지 않습니다.
- 프록시: GET 이외 405, 허용 경로 외 404, 허용 파라미터 외·형식 오류 400 `INVALID_PARAM`, `language`가 `ko|en`이 아니면 400 `UNSUPPORTED_LANGUAGE`, 키 미설정 503 `NO_API_KEY`, 업스트림 10초 무응답 503 `UPSTREAM_TIMEOUT`. 업스트림 429·`Retry-After`·레이트리밋/쿼터 헤더·`ETag`는 그대로 전달합니다.
- 캐시: 에지 캐시(`caches.default`) 10분(200 응답만) + 브라우저 localStorage(카테고리 목록·models 24시간, 카테고리 데이터 6시간, `If-None-Match`로 304 재사용). 첫 진입 호출은 최대 7회(카테고리 목록·models·rankings·matrix·citations·graph·history), 영어 인덱스는 ③ 탭을 열 때만 호출합니다. "새로고침" 버튼은 해당 카테고리 캐시만 비우고 다시 부릅니다.
- `public/_headers`: CSP(`script-src 'self'`, `connect-src 'self'` — 브라우저는 자기 도메인의 프록시만 호출), `X-Frame-Options: DENY`, `nosniff`, 빌드 자산 장기 캐시.
- CI(`.github/workflows/ci.yml`): PR·main 푸시마다 `npm ci` → typecheck → test → build.
- 실제 응답에 맞춘 처리(2026-12 실데이터 점검): `matrix.surfaces[].weight`는 정수 퍼센트(25)로 그대로 표시, 서비스 1위 동점은 "공동 1위"로 모두 표시(합의 1위는 공동 포함 과반, 단독 1위 수 별도 표기), 현재 측정 대상이 아닌 카테고리(질문 0개, `methodology_version: null`)는 마지막 측정 주와 함께 안내 문구를 띄우고 방법론 버전은 표시하지 않음, 제목 없는 긴 대표 URL은 줄여 표시. ③의 한·영 같은 브랜드 판정은 ko·en 인덱스가 브랜드 id를 공유하지 않아 slug·정규화한 이름·**Cite-Map이 정리한 한·영 브랜드명 대응표**(`src/lib/transform.ts`의 `KO_EN_ALIASES`, GenRank.com 데이터 아님)로 합니다.
- live 모드에서 API가 실패하면 예시 데이터로 바꾸지 않고 오류 안내(401/403·429·503·404)를 보여 줍니다. 한도 초과·일시 장애 때 이전에 저장한 실제 응답이 있으면 "저장한 응답" 안내와 함께 그것을 보여 줍니다.

---

## 출처

- 데이터: **출처: GenRank.com** (<https://www.genrank.com>) — GenRank.com Index, 각 측정 주(edition) 기준
- GenRank.com 데이터 이용 조건(Terms §3): 출처 표기 시 제품·서비스에 사용 가능, 지수 전체 재배포는 별도 서면 허가 필요
