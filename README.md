# Cite-Map — AI 출처 역산기 (GenRank.com 공모전 개발 트랙)

**1인 앱 개발자·동네 가게 사장님·마케터가 "내 업종·브랜드가 ChatGPT·네이버 AI·Claude·Gemini·구글 AI 개요 추천 1~5위에 오르려면 어디에 글을 써야 할지"를 정할 때 여는 도구입니다.**

지금은 AI 추천에 뜨려면 어디에 무엇을 올려야 할지 감으로 고민하고, AI 서비스마다 추천이 어떻게 다른지 일일이 물어봐야 합니다. Cite-Map은 **GenRank.com API v2**의 AI별 언급 수·인용 출처·브랜드 개요(overview)·사이트 판독 정보를 엮어, **내 브랜드와 경쟁 브랜드의 차이를 진단하고 → 이번 주 할 일로 처방하고 → 체크리스트로 끝까지 가도록** 돕습니다. 핵심 결과(경쟁 브랜드만 인용된 출처, AI 서비스별 언급 차이, 닫힌 AI 크롤러)는 GenRank.com 응답이 없으면 알 수 없는 사실이라, 이 서비스는 **GenRank.com 데이터 없이는 성립하지 않습니다.**

> GenRank.com 개발·영상 공모전 2027 · **개발 트랙 출품작(참가 번호 0037)** · 마감 2027-01-11 23:59 KST · [공식 페이지](https://www.genrank.com/ko-kr/contest)

**라이브: <https://genrank-cite-map.pages.dev>** — 실제 GenRank.com API v2 데이터로 동작합니다(Cloudflare Pages + Pages Functions, 서버 Secret `GENRANK_API_KEY`).

---

## 이렇게 씁니다 (진단 → 처방 → 체크)

1. **업종을 고릅니다.** 첫 화면 맨 위에 한 줄 설명과 업종 검색창이 있습니다. 주소는 `/c/{업종 key}`.
2. **이번 주 할 일**(기본 화면)
   - 내 브랜드(기본: 1위)와 경쟁 브랜드(기본: 2위)를 비교해 만든 체크리스트입니다. 항목마다 **이유(규칙 문장)**, **근거 숫자**(GenRank.com 응답 그대로), **대표 페이지 최대 3개**, **할 일(Cite-Map 해석)** 이 붙습니다.
   - 항목 출처: ① 경쟁 브랜드 답변에만 인용된 출처(브랜드 기준 최근 4주, `overview.sources`) 상위 5곳 — 경쟁 브랜드 자체 사이트는 제외 ② 카테고리 1~3위와 연결되고 이번 주 많이 인용된 출처(`graph`·`citations`) 상위 5곳 ③ 격차 화면에서 직접 담은 출처. 새 점수·가중치는 만들지 않고 응답 숫자로만 정렬합니다.
   - 체크하면 이 브라우저에 **측정 주 + 업종** 단위로 저장(`localStorage`)되고, 상단 요약에 "이번 주 할 일 N개 중 M개 완료"가 크게 보입니다. 첫 화면의 "이어서 하기"에서 다시 엽니다.
   - **새 측정 주가 들어오면** 새 목록을 만들고 "새 측정 주가 반영됐습니다: 이전 주 → 이번 주"를 알립니다(지난 주 체크는 그 주에 남음). "새로고침"은 해당 업종·두 브랜드 캐시를 비우고 다시 부릅니다.
   - **Markdown 복사**(체크 표시·근거·출처 줄 포함), **CSV 다운로드**(UTF-8 BOM·CRLF, `= + - @`로 시작하는 칸은 앞에 `'`를 붙여 수식 실행 방지): 표 1 브랜드×AI 서비스 언급, 표 2 출처 격차.
3. **격차 진단** (`?view=gap&me={id}&vs={id}`)
   - 상위 20 브랜드(+ matrix 행)에서 내 브랜드·경쟁 브랜드 선택, "서로 바꾸기". 선택은 주소와 브라우저에 남습니다.
   - **한 줄 진단** + **AI 서비스별 언급 비교**: `mentions/trials`, 언급률 = mentions ÷ trials × 100, 차이(내 − 경쟁, %p). 시행 수가 같으면 언급 수로, 다르면 언급률로 앞섬을 판단합니다.
   - **출처 격차**: 경쟁만(격차) · 내 브랜드만(강점) · 공통. 각 출처에 **브랜드 기준 최근 4주**(답변·질문·AI 수)와 **카테고리 기준 이번 주**(인용 답변·인용 AI 수/전체)를 따로 적고, 대표 URL 최대 3개와 "실행 노트에 담기/빼기" 버튼.
   - **사이트, AI가 읽을 수 있나**(`entity.site`): robots.txt·sitemap·llms.txt, AI 크롤러 19종 열림/닫힘(닫힌 AI 크롤러 강조), 최근 4주 이 사이트를 인용한 답변 수, Common Crawl 링크 도메인 수·상위 도메인, 인용된 페이지. 정보가 없으면 "GenRank.com에 이 브랜드의 웹사이트 정보가 저장돼 있지 않습니다".
   - overview 일부를 계산하지 못한 경우(`partial`), 브랜드가 matrix 상위에 없는 경우, 브랜드가 2개 미만인 경우를 각각 안내합니다.
4. **질문** (`/c/{key}/q/{질문 slug}`): GenRank.com이 이 업종에 묻는 질문 목록(`/categories/{key}/questions`). 질문을 누르면 두 브랜드의 최근 4주 포함률·평균 순위·AI별 결과, 각 질문에 GenRank.com 질문 페이지 링크.
5. **인용 출처 · AI별 언급 · 순위 변동 · 한·영 비교**: 1차 버전의 출처 역산(출처 우선순위·유형 지형도·도메인→브랜드 연결), AI 서비스별 1~5위, 지난주 대비 ▲/▼/NEW와 8주 추이, 한국어 vs 영어(북미) 인덱스 비교.
6. **브랜드 주소** (`/e/{브랜드 slug}`): 순위에 오른 카테고리(격차 진단으로 이어짐), 최근 4주 출처, 사이트 AI 준비 상태.

### GenRank.com 원본 페이지로 연결

데이터를 보여 주는 곳마다 원본 페이지 링크(새 탭, `↗` 표시, 스크린리더에 "GenRank.com에서 보기, 새 탭")를 붙였습니다. 버튼 안에 링크를 넣지 않습니다.

| 대상 | 주소 |
| --- | --- |
| 업종(카테고리) | `https://www.genrank.com/ko-kr/c/{key}` |
| 브랜드 | `https://www.genrank.com/ko-kr/e/{encodeURIComponent(slug)}` (slug가 없거나 예시 데이터면 링크 안 함) |
| 질문 | `https://www.genrank.com/ko-kr/q/{slug}` |

측정 주(`week_start` → "2026-52주 (2026-12-20 기준)")는 업종 제목 옆, 실행 노트, 격차 표, 하단 고정 바, 내보내기 파일에 함께 적습니다.

---

## 주소 구조와 검색 노출

| 주소 | 내용 | 첫 HTML |
| --- | --- | --- |
| `/` | 한 줄 설명 + 업종 선택 | 정적 사전 렌더(설명 + 업종 561개 링크) |
| `/c/{key}?view=notes\|gap\|citations\|ai\|questions\|trend\|compare&me=&vs=` | 업종 화면 | 업종마다 정적 HTML `dist/c/{key}.html` 561개 |
| `/c/{key}/q/{질문 slug}` | 질문 상세 | 앱 화면(클라이언트에서 title·description 갱신) |
| `/e/{브랜드 slug}` | 브랜드 | Pages Function이 스냅샷으로 title·description·og·정적 요약을 넣음 |

- 예전 주소 `?cat=…&view=…`도 그대로 열리고 새 주소로 바꿔 적습니다. 업종·브랜드 선택은 `pushState`(뒤로가기 가능), 섹션 전환은 `replaceState`. "링크 복사"는 새 주소를 복사합니다.
- **정적 사전 렌더**(`npm run build` 마지막 단계 `scripts/prerender.ts`, 추가 패키지 없이 `vite-node`로 실행): 페이지마다 `<title>`, `meta description`, `canonical`, `og:title/description/url/image/locale`, `twitter:card`와 본문(업종 이름, 질문·브랜드 수, 상위 3개 브랜드와 GenRank.com 점수, 측정 주·방법론·스냅샷 생성일, GenRank.com 링크, "실시간 분석 열기")을 넣습니다. JavaScript가 켜지면 React가 이 내용을 실시간 화면으로 바꿉니다.
- **카테고리 스냅샷** `data/categories-snapshot.json`: `GET /categories?language=ko` 응답에서 측정 질문이 있는 561개 업종의 key·이름·질문 수·브랜드 수·상위 3(`leaders`)만 담고, `meta.note = "출처: GenRank.com API 응답 스냅샷"`·측정 주·방법론을 적었습니다. 갱신: `npm run snapshot`(배포된 프록시로 `limit=200` 페이지 호출 + rankings 1회).
- `dist/sitemap.xml`(홈 + 업종 561 + 브랜드 1,396 URL), `public/robots.txt`(`/api/` 제외), `public/og.png`(1200×630, `scripts/make-og.py`·Pillow·Noto Serif KR(SIL OFL)로 생성). 빌드 결과 파일 수는 568개로 Cloudflare Pages 한도(20,000개) 안이며, 넘으면 빌드가 실패하도록 검사합니다.

---

## 사용한 GenRank.com API

- Base URL: `https://www.genrank.com/api/v2` (전부 GET) · 인증 `Authorization: Bearer $GENRANK_API_KEY` — **서버(Cloudflare Pages Functions)에서만 사용**
- 인덱스: `language=ko`(한국어, 주간), `language=en`(북미/영어, 월간) · 측정 주: 일요일 00:00 KST 시작
- 화면이 부르는 라우트

| 라우트 | 쓰는 곳 |
| --- | --- |
| `GET /categories?language=ko` | 업종 선택, 브랜드 주소(/e)의 id 찾기, 정적 스냅샷 |
| `GET /categories/{key}/rankings?limit=20` | 측정 주, 비교 브랜드 후보, 순위 변동 |
| `GET /categories/{key}/matrix?limit=50` | AI 서비스별 언급 비교 |
| `GET /categories/{key}/citations?limit=30&urls=3` | 이번 주 카테고리 인용·대표 URL |
| `GET /categories/{key}/graph` | 출처→상위 브랜드 연결(우선순위) |
| `GET /entities/{id}/overview?language=ko` | 두 브랜드의 출처(최근 4주)·질문·사이트 판독 |
| `GET /categories/{key}/questions?language=ko` | 질문 목록(질문 탭을 열 때만) — **이번에 프록시 화이트리스트에 추가** |
| `GET /categories/{key}/history?weeks=8&top=10` | 순위 변동 탭을 열 때만 |
| `GET /models` | AI 서비스 이름 |
| `GET /categories?language=en&q=…` 등 en 라우트 | 한·영 비교 탭을 열 때만 |

- 업종 첫 진입 호출: 카테고리 목록·models(24시간 캐시) + rankings·matrix·citations·graph + overview 2회. 이후 6시간 브라우저 캐시와 10분 에지 캐시를 씁니다.
- 자세한 응답 형태: [`docs/GENRANK_API_NOTES.md`](docs/GENRANK_API_NOTES.md) · 설계: [`docs/SPEC.md`](docs/SPEC.md) · 원문: <https://www.genrank.com/api/v2/docs.md>

---

## 실행 방법 (누구나 내려받아 실행)

Node.js 20 이상이 필요합니다.

```bash
npm install
npm run dev        # 프런트엔드 개발 서버 (/api가 없으므로 자동으로 "예시 데이터" 모드)
npm test           # 단위·프록시·사전 렌더·컴포넌트 테스트 (vitest)
npm run typecheck  # TypeScript strict 타입 검사
npm run build      # 타입 검사 + 프로덕션 빌드 + 정적 사전 렌더 (dist/)
npm run snapshot   # 카테고리 스냅샷 갱신 (배포된 프록시 호출, 키 불필요)
```

- 섹션 탭은 키보드(←/→/Home/End)로 이동합니다. `VITE_FORCE_SAMPLE=1 npm run dev`는 예시 데이터 모드를 강제합니다.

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
   - Build command: `npm run build` · Output directory: `dist` · `functions/`(`/api/*`, `/e/*`)는 Pages Functions로 함께 배포
   - Settings → Variables and Secrets → production **Secret `GENRANK_API_KEY`** 등록(값은 저장소·코드·문서에 없음)
   - 배포 확인: `/api/health`가 `{"ok":true,"hasKey":true}`이면 실데이터 모드

> `.dev.vars`·`.env`는 저장소에 올리지 않습니다. 키는 브라우저로 내려가지 않고 Pages Functions(`/api/genrank/*`)에서만 사용됩니다. `/e/*` 함수는 API를 부르지 않고 커밋된 스냅샷만 읽습니다.

---

## 공모전 기준 대응 (개발 트랙)

| 심사 기준 | 이 작품의 대응 |
| --- | --- |
| 독창성 | 순위·브랜드 확인 대시보드가 아니라 **진단 → 처방(이번 주 할 일) → 체크(주 단위 진행률·내보내기)** 로 끝나는 도구. 할 일마다 규칙 이유와 근거 숫자를 붙임. |
| 데이터의 새 쓰임 | 두 브랜드의 overview.sources를 맞대어 "경쟁 브랜드에만 인용되는 출처"를 찾고, entity.site로 닫힌 AI 크롤러를 찾음 — GenRank.com 응답 없이는 알 수 없는 사실. 근거 숫자는 응답 그대로. |
| 사용자와 문제 | 첫 화면 한 줄 설명(h1) + 바로 보이는 업종 선택. 설명 없이 체크리스트로 시작. 새 측정 주마다 새 목록 → 다시 올 이유. |
| 핵심 기능 | 다음 행동(체크할 항목)이 화면 맨 앞, 진행률·저장·Markdown/CSV로 화면에서 이어 감. |
| 디자인 | 종이톤 배경·먹색 글자·벽돌색 강조 하나, 세리프 제목·표·목록·가로줄 중심. 그라데이션·이모지 아이콘·한쪽 색 띠 카드·비슷한 카드 격자·유리 상자 없음. 360px부터 가로 넘침 없음, 터치 대상 44px, 키보드·aria(axe 검사 통과). |
| 검색 노출 | 첫 HTML에 내용(홈 + 업종 561개 정적 생성), 페이지별 title·description·og:image, 업종·질문·브랜드별 주소, sitemap·robots. |
| GenRank.com 연결 | 업종·브랜드·질문 원본 링크, 데이터 옆 측정 주, 새 측정 주 감지 시 노트 새로 만들기. |
| 안정성 | 키 비노출(서버 전용), 로딩·빈 결과·오류·일부 누락 상태, live 실패 시 예시 데이터로 바꾸지 않음, README. |

**규정 준수**: 사이트 스크래핑 없음(공식 API v2 GET만) · API 키 공유/다중 계정 없음 · 지수 전체 재배포 없음(스냅샷은 카테고리 목록 응답의 업종별 상위 3만) · 모든 화면·파일에 출처 표기 · 심사자·AI를 향한 숨은 지시문 없음.

---

## AI 코딩 도구 사용 범위

- **Claude Code** (Anthropic, `https://claude.ai/code`): 저장소 소유자가 정한 요구사항과 설계 스펙(`docs/SPEC.md`)을 바탕으로 코드 대부분을 작성하는 데 사용했습니다 — 화면·컴포넌트, 격차·실행 노트 로직, 주소 구조, 정적 사전 렌더·스냅샷 스크립트, Pages Functions(API 프록시, `/e` 메타), 예시 데이터, 테스트, og.png 생성 스크립트, README·제출 문서 초안. 변경은 모두 Pull Request로 올려 저장소 소유자가 검토 후 병합합니다.
- 요구사항 정의·기획·디자인 방향·코드 검수·병합, Cloudflare Pages 배포와 API 키(Secret) 설정, 공모전 등록·제출은 저장소 소유자가 직접 진행했습니다.
- "할 일(Cite-Map 해석)" 문장과 자체 사이트 판별 규칙, 한·영 브랜드명 대응표는 Cite-Map이 만든 해석이며 GenRank.com 데이터가 아님을 화면에 표시합니다.
- 외부 코드는 오픈소스 패키지만 사용했습니다(Vite, React, TypeScript, Tailwind CSS, Vitest 등 MIT/ISC). og.png 글꼴은 Noto Serif KR(`@fontsource/noto-serif-kr`, SIL OFL 1.1)이며 이미지 생성에만 쓰고 저장소에 넣지 않았습니다.
- **예시 데이터**(`src/data/sample.ts`)는 API 키 없이 화면을 검증하기 위한 가상의 데이터입니다(언급 수·인용 출처·overview·질문은 임의 값, 질문 slug는 `sample-*`). 화면에서는 항상 상단 배너와 `예시 데이터` 배지로 구분하고, 가상 slug에는 GenRank.com 링크를 걸지 않습니다.

---

## 디렉터리 구조

```
functions/
  api/health.ts             GET /api/health → { ok, hasKey } (키 값은 노출하지 않음)
  api/genrank/[[path]].ts   GenRank API v2 프록시 (GET 전용·경로/파라미터 화이트리스트·에지 캐시 10분)
  e/[slug].ts               /e/{slug}: 스냅샷으로 브랜드별 title·description·og·정적 요약 주입
src/
  App.tsx                   주소 → 홈/업종/브랜드 화면, 업종 화면 조립(요약·탭·실행 노트 상태)
  components/               ActionNotes(실행 노트), BrandGap(격차·사이트 AI 준비), Questions, EntityPage, Links(GenRank 링크),
                            CategoryPicker, SurfaceSplit, CitationMap, LanguageCompare, RankMovement, Header, SourceFooter, States
  lib/                      gap.ts(격차·자체 사이트·크롤러), notes.ts(노트·저장·Markdown/CSV), route.ts(주소), seo.ts(정적 HTML),
                            genrank.ts(원본 링크), meta.ts(title·og 갱신), api.ts, cache.ts, transform.ts, week.ts, types.ts, palette.ts
  data/sample.ts            "예시 데이터" (실제 API 응답과 같은 shape, meta.sample = true)
  test/                     격차·노트·내보내기·주소 / 사전 렌더·/e 함수 / 프록시 / 화면(샘플·live·오류·격차·노트·탭)
scripts/
  snapshot.ts               카테고리 스냅샷 만들기    prerender.ts  빌드 후 정적 HTML·sitemap    make-og.py  og.png 생성
data/categories-snapshot.json   GenRank.com API 응답 스냅샷(업종 561개)
public/                     _headers(보안 헤더), robots.txt, og.png
docs/                       SPEC.md(설계), GENRANK_API_NOTES.md(API 노트), SUBMISSION.md(제출 초안)
```

---

## 호출 한도·보안 설계

- 브라우저 → `/api/genrank/*`(Pages Functions) → GenRank API. 키는 서버 환경변수 `GENRANK_API_KEY`로만 읽고 응답·로그·오류 메시지에 넣지 않습니다. `VITE_` 환경변수에 키를 두지 않습니다.
- 프록시: GET 이외 405, 허용 경로 외 404, 허용 파라미터 외·형식 오류 400 `INVALID_PARAM`, `language`가 `ko|en`이 아니면 400, 키 미설정 503 `NO_API_KEY`, 업스트림 10초 무응답 503 `UPSTREAM_TIMEOUT`. 429·`Retry-After`·쿼터 헤더·`ETag` 전달.
- 캐시: 에지 10분 + 브라우저 localStorage(카테고리 목록·models 24시간, 업종·브랜드 데이터 6시간, `If-None-Match` 재사용). 실행 노트 체크·비교 브랜드 선택·마지막으로 본 측정 주는 별도 키(`citamap:notes:v1:*`, `citamap:pair:v1:*`, `citamap:seen:v1:*`)로 이 브라우저에만 저장되고 서버로 보내지 않습니다.
- live 모드에서 API가 실패하면 예시 데이터로 바꾸지 않고 오류 안내(401/403·429·503·404)를 보여 줍니다. 한도 초과·일시 장애 때 이전에 저장한 실제 응답이 있으면 "저장한 응답" 안내와 함께 보여 줍니다. 브랜드 overview가 실패하면 실행 노트에 "경쟁 브랜드만 인용된 출처는 빠져 있음"을 알립니다.
- `public/_headers`: CSP(`script-src 'self'`, `connect-src 'self'`), `X-Frame-Options: DENY`, `nosniff`, 빌드 자산 장기 캐시. CI: PR·main 푸시마다 `npm ci` → typecheck → test → build.

---

## 출처

- 데이터: **출처: GenRank.com** (<https://www.genrank.com>) — GenRank.com Index, 각 측정 주(edition) 기준
- GenRank.com 데이터 이용 조건(Terms §3): 출처 표기 시 제품·서비스에 사용 가능, 지수 전체 재배포는 별도 서면 허가 필요
