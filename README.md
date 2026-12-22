# Cite-Map — AI 6곳 딴소리 지도 (합의 vs 충돌) · GenRank 2027 개발 트랙 0037

[![라이브](https://img.shields.io/badge/%EB%9D%BC%EC%9D%B4%EB%B8%8C-genrank--cite--map.pages.dev-9a3412)](https://genrank-cite-map.pages.dev) [![CI](https://github.com/138707805/genrank-cite-map/actions/workflows/ci.yml/badge.svg)](https://github.com/138707805/genrank-cite-map/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-374151)](LICENSE) [![Data: GenRank.com API v2](https://img.shields.io/badge/data-GenRank.com%20API%20v2-374151)](https://www.genrank.com/api/v2/docs.md)

**같은 질문에 한국어 AI 6곳이 서로 다른 1위를 꼽는 업종과 갈린 이유(인용 출처 차이)를 GenRank.com 실제 API 응답으로 보여 주는 「AI 6곳 딴소리 지도」입니다.** 매주 월요일 출근 직후 10초 안에 ① 6곳 합의율(1/6~5/6)과 갈린 이유 ② 내 사이트를 막은 AI 크롤러 점검 + `robots.txt` Allow 패치 복사 ③ 이번 주에 고칠 출처 1곳 저장 → 다음 주 자동 대조·매주 월요일 9시 `.ics` 알림까지 챙깁니다. 흔한 "브랜드 AI 노출 진단 리포트"가 아니라 16개 업종 × 6개 AI의 1위와 인용 출처를 매주 대조하는 지도입니다.

**실행 3줄** — Node.js 20+ · `npm ci` · `npm run dev` (또는 라이브 <https://genrank-cite-map.pages.dev>) · `npm run build` = 정적 사전 렌더(홈 1 + 업종 561, sitemap 1,958 URL, dist 569파일) · **테스트 14 files · 132 tests passed** · GitHub Actions CI success

**실제 화면 (1440px·390px, Playwright 검증: 콘솔 오류 0 · 페이지 오류 0 · 가로 넘침 0)** — 휴대폰 390px은 1열 스택(딴소리 카드 6행 세로), 데스크톱 1440px은 2열(크롤러 점검·다음 주 자동 대조 나란히). 종이톤(`#f6f1e6`) 바탕·먹색 글자·벽돌색 강조 하나, 명조 제목, 터치 대상 44px 이상.

| 데스크톱 1440px — AI 6곳 딴소리 지도 | 모바일 390px — 같은 화면 |
| --- | --- |
| ![AI 6곳 딴소리 지도: 스낵 및 과자 합의 1/6, 6곳의 1위 브랜드와 인용 출처](https://raw.githubusercontent.com/138707805/genrank-cite-map/main/docs/screenshots/iter2-splitmap-desktop-1440.png) | ![모바일 390px 딴소리 지도](https://raw.githubusercontent.com/138707805/genrank-cite-map/main/docs/screenshots/iter2-splitmap-mobile-390.png) |
| ![첫 화면: 내 사이트 AI 크롤러 차단 점검과 다음 주 자동 대조 카드](https://raw.githubusercontent.com/138707805/genrank-cite-map/main/docs/screenshots/iter2-actions-desktop-1440.png) | ![격차 진단 모바일 390px](https://raw.githubusercontent.com/138707805/genrank-cite-map/main/docs/screenshots/iter2-gap-mobile-390.png) |

**API 프록시 경로 (전부 GET · 브라우저는 `/api/genrank/*`만 호출하고 API 키는 Cloudflare Pages Secret `GENRANK_API_KEY`에만)**
| 프록시 경로 | 쓰는 곳 |
| --- | --- |
| `/api/health` | 연결 확인 (`{"ok":true,"hasKey":true}`) |
| `/api/genrank/categories?language=ko` | 업종 목록·스냅샷 |
| `/api/genrank/models?language=ko` | AI 6곳 이름 |
| `/api/genrank/entities/search?language=ko&q=…&limit=10` | 홈 내 브랜드 검색·크롤러 차단 점검 |
| `/api/genrank/entities/{id}/overview?language=ko` | 사이트 AI 크롤러 판독·출처·최근 4주 |
| `/api/genrank/categories/{key}/rankings?language=ko&limit=20` | 순위·측정 주 |
| `/api/genrank/categories/{key}/matrix?language=ko&limit=50` | 딴소리 지도(6곳 1위)·AI별 언급 |
| `/api/genrank/categories/{key}/citations?language=ko&limit=30&urls=3` | 1위를 고른 인용 출처 |
| `/api/genrank/categories/{key}/graph?language=ko&nodes=30&min_answers=2&domains=15` | 출처 역산 |
| `/api/genrank/categories/{key}/questions?language=ko` | 질문 목록 |
| `/api/genrank/categories/{key}/history?language=ko&weeks=8&top=10` | 순위 추세 |

**빈 결과·느린 응답·오류 안내** — 빈 결과: "찾지 못했습니다/데이터 없음" 안내 + 인기 업종 대안 링크(`Empty`) · 느린 응답: 로딩 1.5초 초과 시 "응답이 평소보다 늦습니다(1.5초 이상)" 배너(`Loading`) · 429·5xx·타임아웃: 에지/브라우저 저장본을 「잠시 전 데이터」로 표시하고 재시도 버튼, 저장본이 없으면 오류 안내(샘플로 바꾸지 않음) · 400·401·404·쿼터 초과는 문구별 안내

---

## Iteration 2 (2026-12-23) — AI 6곳 딴소리 지도 (합의 vs 충돌)

- **프레임 전환: 「AI 6곳 딴소리 지도」** — 작품 이름을 `Cite-Map — AI 6곳 딴소리 지도 (합의 vs 충돌)`으로 바꾸고, 첫 화면 맨 위에 설명 한 줄과 함께 **바로 조작하는 인터랙티브 딴소리 카드**(`src/components/SplitMap.tsx`, `src/data/splits.json`)를 배치했습니다. 16개 업종 × 6개 AI의 `matrix`(서비스별 브랜드 언급)와 `citations`(AI별 인용 출처) 응답만으로 **합의율(같은 1위 묶음을 꼽은 최대 AI 수 / 데이터 있는 AI 수, 1/6~5/6)** · **서로 다른 1위 브랜드 수** · **1위를 가른 인용 출처 수**를 계산해 **6곳의 1위 브랜드·언급 수와 1위를 고른 인용 출처**를 한 카드에 보여 줍니다. `다른 충돌 업종 보기 →` 버튼과 **업종 칩 1클릭**으로 카드가 바로 바뀌고, 왜 갈렸는지(AI별 1위 인용 출처가 몇 곳으로 갈렸는지)를 문장으로 적습니다. 지어낸 수치 없음 — `scripts/findings.ts`가 실제 응답으로 `src/data/splits.json`을 만듭니다.
- **첫 화면 바로 쓰기 2카드** — ① `내 사이트, AI 크롤러가 들어올 수 있나`(`src/components/CrawlerCheck.tsx`): 브랜드 이름을 넣으면 `/entities/search` → `/entities/{id}/overview`의 `entity.site.reading.crawlers`로 닫힌 AI 크롤러를 찾고 **`robots.txt Allow 패치 복사`** 버튼을 바로 띄웁니다(이미 차단 사례: 공임나라, AI 크롤러 7개 닫힘). ② `다음 주 자동 대조`: 이번 주 고칠 1곳을 저장하면 이 브라우저에 북마크되고 다음 측정 주에 반영 여부를 자동 판정 — 첫 화면에 **`매주 월요일 9시 알림 (.ics) 받기`** 버튼(8주 반복, 월요일 09:00 KST)과 북마크 목록을 선명하게 배치했습니다. 저장 없이도 받는 주간 `.ics`를 추가했습니다(`weeklyReminderIcs`).
- **첫 HTML 정적 렌더** — `homePage`가 딴소리 지도 첫 카드 + 업종 칩 16개 + 나머지 15개 업종 `<details>`(각 6곳 1위·인용 출처·갈린 이유) + 발견 TOP 5 + 업종 561개를 첫 HTML에 그대로 담습니다(GenRank.com 카테고리 링크 587개·브랜드 링크 10개, 측정 주 2026-52주·방법론 v7.2).
- **README 최상단 35줄 재구성** — 한 줄 요약, 실행 3줄, 테스트·빌드 수치, 실제 화면 스크린샷(1440·390), **API 프록시 경로 11개 표**, 빈 결과·느린 응답(1.5초↑)·오류 안내를 맨 앞에 압축했습니다.
- **검증** — `npm run typecheck` 통과, `npm test` **14 files · 132 tests passed**(기존 124 + 딴소리 지도·크롤러 점검·주간 `.ics` 8), `npm run build` 통과(홈 1 + 업종 561, sitemap 1,958, dist 569파일), 라이브 Playwright 1440·390 검증(콘솔 오류 0·페이지 오류 0·가로 넘침 0).

## Iteration 1 (2026-12-23) — AI 의견 충돌·사각지대 레이더 & 다음 주 자동 대조

- **이번 주 발견 TOP 5 (홈 첫 HTML 정적 마크업)** — `scripts/findings.ts`가 GenRank.com API v2의 실제 응답(업종 16개의 rankings·matrix·citations, 상위 3위 브랜드 48곳의 overview, 561개 업종 스냅샷 점수)으로 계산해 `src/data/findings.json`에 저장합니다. 홈 첫 HTML에 발견마다 정확한 수치·측정 주(2026-52주, 2026-12-20 기준)·방법론 v7.2·데이터별 `https://www.genrank.com/ko-kr/c/…`·`/e/…` 원본 링크와 Cite-Map 화면 링크를 직접 넣습니다(홈 한 곳에 GenRank 카테고리 링크 571개).
- **타 브랜드 공식(참고) 분리** — 치과 기본 비교(유디치과 vs 서울대학교치과병원)에서 `dental.severance.healthcare`, `kuh.ac.kr` 같은 다른 병원·대학 공식 사이트가 「이번 주 우선 공략 3곳」에 들어가던 문제를 고쳤습니다. 공공·학교 도메인(`.ac.kr`·`.go.kr` 등)이나 병원·대학 이름이 든 도메인은 글을 올릴 곳이 아니므로 공략 후보에서 빼고 「타 브랜드 공식(참고)」로 따로 보여 줍니다(도메인 규칙, Cite-Map 해석).
- **실행 → 다음 주 자동 대조** — 공략 출처를 측정 주와 함께 브라우저(localStorage)에 저장하고, 다음 측정 주가 들어오면 `overview.sources` 응답으로 “내 브랜드 상위 출처에 들어왔는지(반영) / 아직 상위 10곳 밖인지”를 자동 판정합니다. **매주 월요일 오전 9시(KST) 반복 `.ics` 캘린더 알림** 버튼(8주 반복, 일정을 누르면 비교 화면), 홈의 「다음 주 자동 대조」 목록.
- **고정 사용자·순간** — “매주 월요일 출근 직후, 1인 창업자·동네 병원/매장 담당자가 지난주 AI 추천 변동과 막힌 크롤러·보완할 출처 1곳을 10초 안에 확인하고 캘린더 알림까지 챙기는 도구”를 홈 첫 HTML·헤더·README 최상단·제출 설명에 통일했습니다(넓은 “1인 개발자·사장님·마케터” 문구 제거).
- **안정성·검색 노출** — 응답이 1.5초 넘게 걸리면 늦은 응답 안내 배너, 빈 결과에는 인기 업종 대안 링크. 페이지마다 고유 `<title>`·`description`·`canonical`·`og:title`·`og:description`·`og:image:alt`·`twitter:title`·`twitter:description`을 넣었습니다.

## 이렇게 씁니다 (진단 → 처방 → 체크)


1. **내 브랜드 이름을 넣습니다**(또는 업종을 고릅니다). 첫 화면 맨 위 "내 브랜드 이름 입력"은 `GET /entities/search`로 브랜드를 찾고, 동명 브랜드는 업종·유형으로 구분해 보여 줍니다. 고르면 그 브랜드의 주 업종 격차 진단(`/c/{key}?view=gap&me={id}`)으로 바로 가며, 경쟁 브랜드는 1위(내가 1위면 2위)로 자동 선택됩니다. 상위 50 밖 브랜드도 overview로 선택지에 넣습니다.
2. **이번 주 할 일**(기본 화면)
   - 내 브랜드(기본: 1위)와 경쟁 브랜드(기본: 2위)를 비교해 만든 체크리스트입니다. 항목마다 **이유(규칙 문장)**, **근거 숫자**(GenRank.com 응답 그대로), **대표 페이지 최대 3개**, **할 일(Cite-Map 해석)** 이 붙습니다.
   - 항목 출처: ① 경쟁 브랜드 답변에만 인용된 출처(브랜드 기준 최근 4주, `overview.sources`) 상위 5곳(순서는 아래 우선 공략과 같은 규칙) — 경쟁 브랜드 자체 사이트와 genrank.com은 제외 ② 카테고리 1~3위와 연결되고 이번 주 많이 인용된 출처(`graph`·`citations`) 상위 5곳 ③ 격차 화면에서 직접 담은 출처. 가중치를 곱한 점수는 만들지 않고 응답 숫자와 공개한 조건으로만 정렬합니다.
   - 체크하면 이 브라우저에 **측정 주 + 업종** 단위로 저장(`localStorage`)되고, 상단 요약에 "이번 주 할 일 N개 중 M개 완료"가 크게 보입니다. 첫 화면의 "이어서 하기"에서 다시 엽니다.
   - **새 측정 주가 들어오면** 새 목록을 만들고 "새 측정 주가 반영됐습니다: 이전 주 → 이번 주"를 알립니다(지난 주 체크는 그 주에 남음). "새로고침"은 해당 업종·두 브랜드 캐시를 비우고 다시 부릅니다.
   - **Markdown 복사**(체크 표시·근거·출처 줄 포함), **CSV 다운로드**(UTF-8 BOM·CRLF, `= + - @`로 시작하는 칸은 앞에 `'`를 붙여 수식 실행 방지): 표 1 브랜드×AI 서비스 언급, 표 2 출처 격차.
3. **격차 진단** (`?view=gap&me={id}&vs={id}`)
   - 상위 20 브랜드(+ matrix 행)에서 내 브랜드·경쟁 브랜드 선택, "서로 바꾸기". 선택은 주소와 브라우저에 남고, 주소에 없던 기본 비교쌍도 채워 넣어 새로고침·공유·뒤로가기가 같은 비교를 엽니다.
   - **이번 주 우선 공략 3곳**: 경쟁 브랜드에만 인용된 출처(자체 사이트·genrank.com 제외) 중에서 조건 4개 — ① 경쟁 답변 수가 후보 중앙값 이상 ② 질문 2개 이상에서 인용 ③ AI 2곳 이상이 함께 인용 ④ 이번 주 카테고리 인용 10위 안 — 가운데 맞는 개수가 많은 순으로 고릅니다. 개수가 같으면 답변 → 질문 → AI 수 → 이번 주 카테고리 답변 순으로 비교하고, 그래도 같으면 **순서를 정하지 않고 자리를 비워 둡니다**. 규칙·중앙값·충족 여부를 화면에 그대로 적고, 곳마다 유형, 대표 페이지, GenRank.com 원본 링크, 유형별 할 일 3단계, 담기/빼기·"이번 주에 했음"이 붙습니다.
   - **1:1 출처 역산표**: 출처마다 내 브랜드 최근 4주 · 경쟁 브랜드 최근 4주 · 카테고리 전체 이번 주를 나란히 놓고 경쟁만(격차) / 공통 / 나만(강점)으로 묶습니다. "목록에 없음"이 인용 0이 아니라는 점(브랜드마다 상위 10곳만 제공)과 두 기간의 차이를 표 아래에 적습니다.
   - **최근 4주 순위 추세·출처 쏠림**: `overview.trend`의 주간 순위를 두 브랜드 같이 그리고 몇 계단 움직였는지 문장으로 적습니다(방법론 앞자리가 바뀐 주는 비교에서 제외, 기록이 4주 미만이면 "표본 부족"). 쏠림은 상위 1곳·3곳 답변 ÷ 받은 상위 출처(최대 10곳) 답변 합계이며, 1곳 50% 또는 3곳 80% 이상이면 경고합니다. 이 기준은 Cite-Map의 해석입니다.
   - **복사 도구**: 닫힌(또는 일부만 열린) AI 크롤러만 넣은 `robots.txt` 줄, 우선 공략 3곳의 근거·대표 페이지·할 일·완료 표시를 담은 Markdown **공략 브리프**, 두 브랜드가 담긴 **비교 주소**.
   - **인쇄 / PDF 저장**: 화면과 별도로 짠 A4 진단 리포트(한 줄 진단, AI별 격차, 우선 공략, 추세·쏠림, 출처·측정 주·방법론)만 인쇄됩니다.
   - **한 줄 진단** + **AI 서비스별 언급 비교**: `mentions/trials`, 언급률 = mentions ÷ trials × 100, 차이(내 − 경쟁, %p). 시행 수가 같으면 언급 수로, 다르면 언급률로 앞섬을 판단합니다.
   - **사이트, AI가 읽을 수 있나**(`entity.site`): robots.txt·sitemap·llms.txt, AI 크롤러 19종 열림/닫힘(닫힌 AI 크롤러 강조), 최근 4주 이 사이트를 인용한 답변 수, Common Crawl 링크 도메인 수·상위 도메인, AI가 인용한 페이지 중 이 사이트로 링크한 곳. 정보가 없으면 "GenRank.com에 이 브랜드의 웹사이트 정보가 저장돼 있지 않습니다".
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
| `/` | 한 줄 설명 + 내 브랜드 검색 + 업종 버튼·검색 | 정적 사전 렌더(설명 + 업종 561개 링크) |
| `/c/{key}?view=notes\|gap\|citations\|ai\|questions\|trend\|compare&me=&vs=` | 업종 화면 | 업종마다 정적 HTML `dist/c/{key}.html` 561개. 없는 업종은 Pages Function(`functions/c/[key].ts`)이 **404** |
| `/c/{key}/q/{질문 slug}` | 질문 상세 | Pages Function이 질문 목록 API(에지 캐시)로 질문 제목·설명·자기 주소 canonical·og·요약을 넣음. 없는 질문·업종은 404 |
| `/e/{브랜드 slug}` | 브랜드 | 스냅샷 상위 3은 스냅샷으로, 그 밖은 `/entities/search`(같은 slug)+overview로 title·description·og·요약을 넣음. 없는 브랜드는 404 |
| 그 밖의 주소 | — | `dist/404.html`(404, `noindex`) |

- 일시 장애(429·5xx·타임아웃)로 업종·질문·브랜드를 확인하지 못하면 404로 단정하지 않고 **503 + 앱 화면**(`Retry-After: 120`)을 돌려줍니다.

- 예전 주소 `?cat=…&view=…`도 그대로 열리고 새 주소로 바꿔 적습니다. 업종·브랜드 선택은 `pushState`(뒤로가기 가능), 섹션 전환은 `replaceState`. "링크 복사"는 새 주소를 복사합니다.
- **정적 사전 렌더**(`npm run build` 마지막 단계 `scripts/prerender.ts`, 추가 패키지 없이 `vite-node`로 실행): 페이지마다 `<title>`, `meta description`, `canonical`, `og:title/description/url/image/locale`, `twitter:card`와 본문(업종 이름, 질문·브랜드 수, 상위 3개 브랜드와 GenRank.com 점수, 측정 주·방법론·스냅샷 생성일, GenRank.com 링크, "실시간 분석 열기")을 넣습니다. JavaScript가 켜지면 React가 이 내용을 실시간 화면으로 바꿉니다.
- **카테고리 스냅샷** `data/categories-snapshot.json`: `GET /categories?language=ko` 응답에서 측정 질문이 있는 561개 업종의 key·이름·질문 수·브랜드 수·상위 3(`leaders`)만 담고, `meta.note = "출처: GenRank.com API 응답 스냅샷"`·측정 주·방법론을 적었습니다. 갱신: `npm run snapshot`(배포된 프록시로 `limit=200` 페이지 호출 + rankings 1회).
- `dist/sitemap.xml`(홈 + 업종 561 + 브랜드 1,396 URL), `public/robots.txt`(`/api/` 제외), `public/og.png`(1200×630, `scripts/make-og.py`·Pillow·Noto Serif KR(SIL OFL)로 생성). 빌드 결과 파일 수는 569개로 Cloudflare Pages 한도(20,000개) 안이며, 넘으면 빌드가 실패하도록 검사합니다.

---

## 사용한 GenRank.com API

- Base URL: `https://www.genrank.com/api/v2` (전부 GET) · 인증 `Authorization: Bearer $GENRANK_API_KEY` — **서버(Cloudflare Pages Functions)에서만 사용** · 브라우저는 프록시 `/api/genrank/*`로만 호출(맨 위 표에 전체 경로)
- 인덱스: `language=ko`(한국어, 주간), `language=en`(북미/영어, 월간) · 측정 주: 일요일 00:00 KST 시작
- 화면이 부르는 라우트

| 라우트 | 쓰는 곳 |
| --- | --- |
| `GET /categories?language=ko` | 업종 선택, 브랜드 주소(/e)의 id 찾기, 정적 스냅샷, 스냅샷에 없는 업종 확인(서버) |
| `GET /entities/search?language=ko&q=…&limit=20` | 첫 화면 "내 브랜드 이름 입력"(Enter·버튼 때만), 브랜드 주소(/e) 상위 3 밖 브랜드 찾기(`limit=10`, 화면·서버 같은 질의) |
| `GET /categories/{key}/rankings?limit=20` | 측정 주, 비교 브랜드 후보, 순위 변동 |
| `GET /categories/{key}/matrix?limit=50` | AI 서비스별 언급 비교 |
| `GET /categories/{key}/citations?limit=30&urls=3` | 이번 주 카테고리 인용·대표 URL |
| `GET /categories/{key}/graph` | 출처→상위 브랜드 연결(우선순위) |
| `GET /entities/{id}/overview?language=ko` | 두 브랜드의 출처(최근 4주)·주간 순위 추세(`trend`)·질문·사이트 판독 |
| `GET /categories/{key}/questions?language=ko` | 질문 목록(질문 탭을 열 때만), 질문 주소의 첫 HTML(서버) |
| `GET /categories/{key}/history?weeks=8&top=10` | 순위 변동 탭을 열 때만 |
| `GET /models` | AI 서비스 이름 |
| `GET /categories?language=en&q=…` 등 en 라우트 | 한·영 비교 탭을 열 때만 |

- 업종 첫 진입 호출: 카테고리 목록·models(24시간 캐시) + rankings·matrix·citations·graph + overview 2회. 이후 브라우저 캐시(6시간)와 에지 캐시(목록 24시간·그 밖 6시간)를 씁니다.
- 홈을 연 브라우저는 세션당 한 번, 4초 뒤 한가할 때 질문·브랜드가 많은 업종 상위 3개의 rankings·matrix·citations·graph를 1.5초 간격으로 미리 불러 둡니다(최대 12회, 에지에 신선한 저장본이 있으면 업스트림 호출 0회, 오류·저장본 응답이 오면 즉시 멈춤). 예약 워크플로는 일요일 하루 한도(100회)를 혼자 쓸 수 있어 쓰지 않습니다.
- 자세한 응답 형태: [`docs/GENRANK_API_NOTES.md`](docs/GENRANK_API_NOTES.md) · 설계: [`docs/SPEC.md`](docs/SPEC.md) · 원문: <https://www.genrank.com/api/v2/docs.md>

---

## 실행 방법 (누구나 내려받아 실행)

Node.js 20 이상이 필요합니다.

```bash
npm install
npm run dev        # 프런트엔드 개발 서버 (/api가 없으므로 http://localhost:5173/?sample=1 로 "예시 데이터" 확인)
npm test           # 단위·프록시·사전 렌더·컴포넌트 테스트 (vitest)
npm run typecheck  # TypeScript strict 타입 검사
npm run build      # 타입 검사 + 프로덕션 빌드 + 정적 사전 렌더 (dist/)
npm run snapshot   # 카테고리 스냅샷 갱신 (배포된 프록시 호출, 키 불필요)
```

- 섹션 탭은 키보드(←/→/Home/End)로 이동합니다.
- **예시 데이터는 주소에 `?sample=1`을 붙였을 때만** 씁니다(개발용 `VITE_FORCE_SAMPLE=1 npm run dev`도 가능). `/api/health`가 실패하거나 키가 없으면 0.4초·0.8초 뒤 두 번 더 묻고, 그래도 안 되면 예시로 바꾸지 않고 "연결 실패 · 다시 시도"를 보여 줍니다.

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
   - Build command: `npm run build` · Output directory: `dist` · `functions/`(`/api/*`, `/c/*`, `/e/*`)는 Pages Functions로 함께 배포
   - Settings → Variables and Secrets → production **Secret `GENRANK_API_KEY`** 등록(값은 저장소·코드·문서에 없음)
   - 배포 확인: `/api/health`가 `{"ok":true,"hasKey":true}`이면 실데이터 모드

> `.dev.vars`·`.env`는 저장소에 올리지 않습니다. 키는 브라우저로 내려가지 않고 Pages Functions에서만 사용됩니다. `/c/*`·`/e/*` 함수도 API를 부를 때는 같은 프록시 처리기(`handleProxy`)를 거쳐 화이트리스트·에지 캐시·STALE 대체를 함께 씁니다.

---

## 공모전 기준 대응 (개발 트랙)

| 심사 기준 | 이 작품의 대응 |
| --- | --- |
| 독창성 | 「AI 6곳 딴소리 지도」 — 16개 업종 × 6개 AI가 같은 질문에 서로 다른 1위를 꼽는 곳, 합의율(1/6~5/6), AI별 1위 브랜드와 1위를 고른 인용 출처 차이를 한 카드로 추적·시각화. 브랜드 진단 리포트가 아니라 **매주 대조하는 지도**이며, 업종 칩 1클릭으로 다른 충돌 업종이 열림. |
| 데이터의 새 쓰임 | `matrix`의 서비스별 최다 언급 브랜드와 `citations`의 AI별 인용 출처를 교차해 "왜 갈렸나"를 계산하고, `entity.site.reading.crawlers`로 닫힌 AI 크롤러를 찾아 robots.txt Allow 패치를 만듦 — GenRank.com 응답 없이는 알 수 없는 사실. 근거 숫자는 응답 그대로. |
| 사용자와 문제 | 첫 화면 맨 위 한 줄 설명 + 바로 조작하는 딴소리 카드(업종 칩·다른 충돌 업종 보기) + 브랜드 이름 입력(크롤러 차단 점검·내 브랜드 검색). 매주 월요일 9시 `.ics` 알림과 다음 주 자동 대조로 다시 찾아올 이유. |
| 핵심 기능 | 입력·선택(브랜드 이름, 업종 칩, 다른 업종 보기)에 맞춰 결과가 바뀌고, 6곳 1위·인용 출처·닫힌 크롤러·우선 공략 3곳·저장·Markdown/CSV·A4 리포트까지 화면에서 이어서 실행. |
| 디자인 | 종이톤 배경·먹색 글자·벽돌색 강조 하나, 세리프 제목·표·목록·가로줄 중심. 그라데이션·이모지 아이콘·한쪽 색 띠 카드·비슷한 카드 격자·유리 상자 없음. 360px부터 가로 넘침 없음, 터치 대상 44px, 키보드·aria(axe 검사 통과). |
| 검색 노출 | 첫 HTML에 내용(홈 + 업종 561개 정적 생성), 페이지별 title·description·og:image, 업종·질문·브랜드별 주소, sitemap·robots. |
| GenRank.com 연결 | 업종·브랜드·질문 원본 링크, 데이터 옆 측정 주, 새 측정 주 감지 시 노트 새로 만들기. |
| 안정성 | 키 비노출(서버 전용), 로딩·빈 결과·오류·일부 누락 상태, 연결 확인 재시도 후 "연결 실패 · 다시 시도"(예시 데이터로 자동 전환 없음), 429·5xx 때 에지 저장본을 "잠시 전 데이터"로 표시, README. |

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
  api/genrank/[[path]].ts   GenRank API v2 프록시 (GET 전용·경로/파라미터 화이트리스트·에지 캐시 24h/6h·429·5xx 때 STALE)
  c/[key].ts                /c/{key}: 사전 렌더 파일로 넘기고, 없는 업종은 404
  c/[key]/q/[slug].ts       /c/{key}/q/{slug}: 질문별 title·description·canonical·og·요약 주입, 없으면 404
  e/[slug].ts               /e/{slug}: 스냅샷 또는 브랜드 검색+overview로 title·description·og·요약 주입, 없으면 404
src/
  App.tsx                   주소 → 홈/업종/브랜드 화면, 업종 화면 조립(요약·탭·실행 노트 상태)
  server/genrank.ts         Pages Function용: 프록시 처리기로 API 호출, 앱 HTML 응답, 업종 확인 (브라우저 번들에 들어가지 않음)
  components/               SplitMap(AI 6곳 딴소리 지도), CrawlerCheck(첫 화면 AI 크롤러 차단 점검), BrandSearch(내 브랜드 검색), ActionNotes(실행 노트), BrandGap(격차 진단 조립·사이트 AI 준비), PriorityTargets(우선 공략 3곳),
                            SourceLedger(1:1 역산표), TrendFocus(추세·쏠림), PrintReport(인쇄 리포트), CopyButton, Questions, EntityPage, Links(GenRank 링크),
                            CategoryPicker, SurfaceSplit, CitationMap, LanguageCompare, RankMovement, Header, SourceFooter, States
  lib/                      splits.ts(딴소리 지도 계산), gap.ts(격차·자체 사이트·크롤러), diagnosis.ts(우선 공략·쏠림·추세·robots.txt·브리프), popular.ts(첫 화면 업종), notes.ts(노트·저장·Markdown/CSV), route.ts(주소), seo.ts(정적 HTML),
                            genrank.ts(원본 링크), meta.ts(title·og 갱신), entitySearch.ts(브랜드 검색), warm.ts(인기 업종 예열),
                            sampleMode.ts(연결 확인), api.ts, cache.ts, transform.ts, verify.ts(다음 주 대조·.ics), week.ts, types.ts, palette.ts
  data/popular.json         첫 화면 업종 버튼(스냅샷에서 생성)
  data/sample.ts            "예시 데이터" (실제 API 응답과 같은 shape, meta.sample = true)
  test/                     격차·노트·내보내기·주소 / 사전 렌더·/e 함수 / 프록시 / 화면(샘플·live·오류·격차·노트·탭)
scripts/
  findings.ts               발견 TOP 5(findings.json) + 딴소리 지도(splits.json) 계산    snapshot.ts  카테고리 스냅샷    prerender.ts  정적 HTML·sitemap    make-og.py  og.png
data/categories-snapshot.json   GenRank.com API 응답 스냅샷(업종 561개)
src/data/splits.json      딴소리 지도 16개 업종 데이터(matrix·citations 응답만으로 계산)
public/                     _headers(보안 헤더), robots.txt, og.png
docs/                       SPEC.md(설계), GENRANK_API_NOTES.md(API 노트), SUBMISSION.md(제출 초안)
```

---

## 호출 한도·보안 설계

- 브라우저 → `/api/genrank/*`(Pages Functions) → GenRank API. 키는 서버 환경변수 `GENRANK_API_KEY`로만 읽고 응답·로그·오류 메시지에 넣지 않습니다. `VITE_` 환경변수에 키를 두지 않습니다.
- 프록시: GET 이외 405, 허용 경로 외 404, 허용 파라미터 외·형식 오류 400 `INVALID_PARAM`, `language`가 `ko|en`이 아니면 400, 키 미설정 503 `NO_API_KEY`, 업스트림 10초 무응답 503 `UPSTREAM_TIMEOUT`. 429·`Retry-After`·쿼터 헤더·`ETag` 전달.
- 에지 캐시(Cloudflare Cache API): 업종 목록·models·regions·runs 24시간, 그 밖 6시간 신선하게 씁니다. Cache API는 `max-age`가 지나면 돌려주지 않으므로 저장은 7일로 하고 저장 시각(`X-CiteMap-Stored-At`)으로 신선도를 직접 판단합니다. 만료 뒤에는 저장본의 `ETag`로 다시 묻고(304면 저장본 재사용), 업스트림이 **429·5xx·타임아웃·네트워크 오류면 만료된 저장본을 `X-CiteMap-Cache: STALE`·`X-CiteMap-Stale: 1`로 대신** 돌려줍니다(정상은 `HIT`/`MISS`). 저장본이 없을 때만 429·5xx를 그대로 전달합니다. 화면은 이때 "잠시 전 데이터" 안내를 띄웁니다. 에지 저장본은 데이터센터별이고 오래 안 쓰이면 먼저 지워질 수 있어 STALE은 최선 노력입니다.
- 브라우저 캐시: localStorage(카테고리 목록·models 24시간, 업종·브랜드 데이터 6시간, `If-None-Match` 재사용). 실행 노트 체크·비교 브랜드 선택·마지막으로 본 측정 주는 별도 키(`citamap:notes:v1:*`, `citamap:pair:v1:*`, `citamap:seen:v1:*`)로 이 브라우저에만 저장되고 서버로 보내지 않습니다.
- live 모드에서 API가 실패하면 예시 데이터로 바꾸지 않고 오류 안내(401/403·429·503·404)를 보여 줍니다. 한도 초과·일시 장애 때 이전에 저장한 실제 응답이 있으면 "저장한 응답" 안내와 함께 보여 줍니다. 브랜드 overview가 실패하면 실행 노트에 "경쟁 브랜드만 인용된 출처는 빠져 있음"을 알립니다.
- `public/_headers`: CSP(`script-src 'self'`, `connect-src 'self'`), `X-Frame-Options: DENY`, `nosniff`, 빌드 자산 장기 캐시. CI: PR·main 푸시마다 `npm ci` → typecheck → test → build.

---

## 출처

- 데이터: **출처: GenRank.com** (<https://www.genrank.com>) — GenRank.com Index, 각 측정 주(edition) 기준
- GenRank.com 데이터 이용 조건(Terms §3): 출처 표기 시 제품·서비스에 사용 가능, 지수 전체 재배포는 별도 서면 허가 필요
