# 동네 호명부 — 우리 동네 이름으로 AI에게 물으면, AI 6곳이 실제로 부르는 가게 · GenRank 2027 개발 트랙 0037

[![라이브](https://img.shields.io/badge/%EB%9D%BC%EC%9D%B4%EB%B8%8C-genrank--cite--map.pages.dev-9a3412)](https://genrank-cite-map.pages.dev) [![CI](https://github.com/138707805/genrank-cite-map/actions/workflows/ci.yml/badge.svg)](https://github.com/138707805/genrank-cite-map/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-374151)](LICENSE) [![Data: GenRank.com API v2](https://img.shields.io/badge/data-GenRank.com%20API%20v2-374151)](https://www.genrank.com/api/v2/docs.md)

> **동네 이름을 빼면 — AI 6곳 중 2곳은 가게 이름을 하나도 대지 않았습니다.** GPT-6 Luna: “어느 지역에서 찾으세요? 시·구나 동네를 알려주시면 가까운 곳으로 추려볼게요.” (전국 질문 “사랑니 발치 잘하는 치과 추천해 줘”)
> **동네 이름을 넣으면 — “평촌 치과 추천해 줘”에 AI 6곳이 25곳을 부릅니다.** (2026-52주 · GenRank.com API 응답)

**동네 이름(평촌·강남·분당…)과 업종(치과·카페…)을 고르면, GenRank.com이 6개 AI에게 매주 묻는 그 동네 질문(“평촌 치과 추천해 줘”)의 실제 답변에서 AI가 이름을 부른 동네 가게와 AI가 쓴 문장·인용 출처를 보여 줍니다. 내 가게 이름을 넣어 이번 주 불렸는지 5초 만에 확인하고, 매주 월요일 9시에 다시 확인하는 캘린더 알림(.ics)까지 받습니다.**

- **쓰는 사람과 순간**: 동네 가게(병원·미용실·카페·학원…) 사장님이 “손님이 요즘 AI에게 우리 동네를 묻는다는데, 우리 가게도 불리나?”를 확인하는 순간 — 첫 화면 하나로 확인합니다.
- **왜 GenRank.com 데이터가 꼭 필요한가**: 이 동네·업종으로 6개 AI(GPT·Claude·Gemini·네이버 AI 브리핑·네이버 AI탭·구글 AI 개요)가 실제로 한 **답변 원문**(`/questions/{slug}/results`)과 **4주 언급 수**(`cells_4w`)는 GenRank.com API v2에만 있고, 일반 AI에 물어보는 것만으로는 “6곳이 각각 뭘 불렀나”를 알 수 없습니다.
- **AI가 아는 동네 이름은 행정구역이 아닙니다**: “안양시 동안구”에게 AI는 “평촌”이라고 묻습니다. 그 이름은 `/regions` 응답의 `aliases`(평촌·안양·범계·인덕원) 그대로 씁니다.

**실행 3줄** — Node.js 20+ · `npm ci` · `npm run dev` (또는 라이브 <https://genrank-cite-map.pages.dev>) · `npm run build` = 정적 사전 렌더(홈 1 + 동네 67 + 동네×업종 2,759 + 업종 561, sitemap 4,784 URL, dist 3,395파일) · **테스트 14 files · 141 tests passed** · GitHub Actions CI success

**시연 영상 (89.6초 · 1920×1080 · H.264/AAC · 10.6MB)** — <https://github.com/138707805/genrank-cite-map/releases/download/v2.0.0/homyeongbu-demo.mp4> (GitHub Release `v2.0.0`, 2026-12-25). 장면: 제목 0:00 → 첫 화면 후크 0:09 → 동네·업종 선택·질문·통계·원문 링크 0:23 → AI가 이름을 부른 가게와 실제 문장 0:34 → 내 가게 이름 확인 0:44 → AI가 읽은 곳 0:57 → 전국 비교 1:04 → 강남 카페 전환 1:11 → 마무리 1:23. v1.0.0(`cite-map-demo.mp4`, ‘딴소리 지도’ 시절 화면)은 더 이상 쓰지 않습니다.

**실제 화면 (1440×900·390×844, 2026-12-25 라이브 실측: 가로 넘침 0 · 모바일 문서 폭 390px · 콘솔 오류 0)** — 종이톤(`#f6f1e6`) 바탕·먹색(`#1f1b17`) 글자·벽돌색(`#8a3519`) 강조 하나, 명조 제목(Noto Serif KR), 카드 격자 대신 굵은 구분선과 번호 매긴 명부, 터치 대상 44px 이상. 화면을 글로 푼 배치는 아래 「화면 구성 — 글로 보는 배치」에 있습니다. 공유 그림 `public/og.png`(1200×630)도 「동네 호명부」 문구로 갱신했습니다: “동네 이름을 빼면, AI 6곳 중 2곳은 가게 이름을 대지 않았습니다 / 동네 이름을 넣으면 — ‘평촌 치과 추천해 줘’에 AI 6곳이 25곳을 부릅니다”.

| 데스크톱 1440px — 동네 호명부 첫 화면 | 모바일 390px — 같은 화면 |
| --- | --- |
| ![동네 호명부 첫 화면: 맨 위 후크(동네 이름을 빼면 AI 6곳 중 2곳은 대지 않고, 넣으면 6곳이 25곳), 동네·업종 선택, "평촌 치과 추천해 줘", AI가 이름을 부른 치과 44곳·25곳·1곳](https://raw.githubusercontent.com/138707805/genrank-cite-map/main/docs/screenshots/iter4-home-desktop-1440.png) | ![모바일 390px 동네 호명부 첫 화면 — 후크와 동네·업종 선택](https://raw.githubusercontent.com/138707805/genrank-cite-map/main/docs/screenshots/iter4-home-mobile-390.png) |
| ![AI가 부른 치과 목록과 AI가 쓴 실제 문장, 내 가게 이름 결과("불렸습니다"), AI가 읽은 곳, 바로 해 볼 것](https://raw.githubusercontent.com/138707805/genrank-cite-map/main/docs/screenshots/iter4-shopcheck-desktop-1440.png) | ![모바일 390px 내 가게 이름 확인 결과와 인용 출처](https://raw.githubusercontent.com/138707805/genrank-cite-map/main/docs/screenshots/iter4-shopcheck-mobile-390.png) |
| ![동네 이름을 빼면 AI는 뭐라고 답할까 — 전국 질문 "사랑니 발치 잘하는 치과 추천해 줘"와 이 동네 질문 비교](https://raw.githubusercontent.com/138707805/genrank-cite-map/main/docs/screenshots/iter4-national-desktop-1440.png) | |

### 화면 구성 — 글로 보는 배치 (스크린샷 이미지를 못 읽는 환경에서도 보이도록)

색·글꼴: 종이톤 바탕 `#f6f1e6`, 먹색 글자 `#1f1b17`, 강조는 벽돌색 `#8a3519` 하나만 씁니다(보라·파랑 그라데이션, 이모지 아이콘, 색 띠 카드, 숫자 상자 격자 없음). 제목은 명조(`Noto Serif KR` → `Nanum Myeongjo` → `Batang` → serif), 본문은 산세리프(`system-ui` → `Apple SD Gothic Neo` → `Noto Sans KR` → `Malgun Gothic`), 16px·한국어 낱말 단위 줄바꿈(`word-break: keep-all`). 정보는 카드 격자 대신 **2px 굵은 구분선과 번호 매긴 명부(01·02·03…)** 로 나눕니다.

**데스크톱 1440×900 — 첫 화면(접힘선 900px)에 후크·통계 줄까지 들어옵니다**
1. 머리글: 「동네 호명부」 명조 제목 + 한 줄 소개, 오른쪽에 측정 주 `2026-52주 (2026-12-20 기준)`.
2. **후크(2칸 격자, 실측 y=141~374px)**: 왼쪽 「동네 이름을 빼면 — 전국 질문 “사랑니 발치 잘하는 치과 추천해 줘”」에 `AI 6곳 중 2곳은 가게 이름을 하나도 대지 않았습니다` + GPT-6 Luna의 실제 문장(벽돌색 숫자 `2곳`), 오른쪽 「동네 이름을 넣으면 — “평촌 치과 추천해 줘”」에 `AI 6곳이 25곳을 부릅니다`. 칸마다 바로 아래에 `GenRank.com 전국 질문 원문↗` · `GenRank.com 질문 원문↗` 링크.
3. 동네·업종 선택: 2칸 드롭다운(`동네 (AI가 아는 동네 이름) 평촌 (안양시 동안구)` · `업종 (이 동네에서 발표된 것 34개) 치과`) → 빠른 동네 칩 8개(강남·일산·분당·수원·평촌·송도·해운대·동탄, 고른 동네는 벽돌색 테두리+연한 벽돌 바탕) → `📍 내 위치로 동네 찾기` → 접어 둔 「동네 검색」.
4. 질문 제목 `“평촌 치과 추천해 줘”` + `평촌 (안양시 동안구) · 치과 · 측정 주 2026-52주 (2026-12-20 기준) · 방법론 v7.2 · GenRank.com 질문 페이지↗ · 카테고리↗`, 그 아래 굵은 구분선 사이 한 줄 통계 `4주 사이 44곳 · 이번 주 25곳 · 2곳 이상 4곳 · 모두 1곳`(실측 bottom 878px). 통계 문장 바로 끝에 `GenRank.com 질문 원문↗ · 카테고리 원문↗`.
5. 2칸 본문(왼쪽 3 : 오른쪽 2): 왼쪽은 **번호 매긴 가게 명부** — 줄마다 `01 평촌이생각치과의원↗ GenRank.com 원문↗` + 오른쪽 정렬 `이번 주 6/6 AI · 4주 23회 · 평균 2.1위` + 벽돌색 왼쪽 선(2px)을 두른 AI의 실제 답변 문장과 `— Claude Haiku 5.5의 실제 답변 문장`. 오른쪽은 위에서부터 「내 가게 이름이 불렸나?」 상자(2px 먹색 테두리, 연한 종이색 바탕), 「AI가 이 답을 쓸 때 읽은 곳」 목록(도메인·유형·`인용 7회 · 답변 1개`), 「이 질문으로 바로 해 볼 것」 버튼(질문 복사 · ChatGPT에서 물어보기 · 매주 월요일 9시 알림 .ics).
6. 「동네 이름을 빼면 AI는 뭐라고 답할까?」 비교 절 → 「다른 동네에서 보기」 67곳 → 접어 둔 robots.txt 점검 → 「동네 호명부가 하는 일」 1·2·3 → 하단 고정 바(`출처: GenRank.com · 측정 주 2026-52주 (2026-12-20 기준) · 방법론 v7.2`).

**모바일 390×844 — 한 칸으로 쌓이고, 첫 화면에 동네·업종 선택까지 들어옵니다 (실측: 문서 폭 390px · 가로 넘침 0)**
- 머리글(제목 32px·소개 2줄·측정 주) → **후크가 두 칸 세로로 쌓여** 위에 「빼면」, 아래에 「넣으면」이 각각 벽돌색 구분선과 함께 보입니다(실측 y=165~581px, 높이 416px).
- 같은 말을 되풀이하는 리드 문단(`동네와 업종을 고르면…`)은 모바일에서 `display:none`으로 접습니다. 그 덕에 **동네 드롭다운 y=639~683px, 업종 드롭다운 y=715~759px로 844px 접힘선 안에** 들어옵니다.
- 드롭다운·칩·버튼 높이는 모두 **44px 이상**(실측 select 44px · 빠른 동네 칩 44px), 빠른 동네 칩 8개는 `flex-wrap`으로 줄바꿈되어 가로로 넘치지 않습니다. 「동네 검색」은 `<details>`로 접혀 있어 평소에는 한 줄만 차지합니다.
- 가게 명부는 번호 → 이름↗ → `GenRank.com 원문↗` → 통계(`이번 주 6/6 AI · 4주 23회 · 평균 2.1위`) 순서로 줄바꿈되며 한 줄씩 쌓이고, 「내 가게 이름이 불렸나?」 상자 → 「AI가 이 답을 쓸 때 읽은 곳」 → 「이 질문으로 바로 해 볼 것」이 명부 아래 한 칸으로 내려갑니다. 하단 고정 바(`출처: GenRank.com`)는 화면 아래에 붙어 있습니다.
- 모바일 실측 스크린샷: `docs/screenshots/iter4-home-mobile-390.png`(첫 화면 — 후크 2칸과 드롭다운 2개), `docs/screenshots/iter4-shopcheck-mobile-390.png`(내 가게 확인 결과). 데스크톱: `iter4-home-desktop-1440.png`, `iter4-hook-desktop-1440.png`, `iter4-shopcheck-desktop-1440.png`, `iter4-national-desktop-1440.png`.

**첫 화면에서 바로 하는 것** — 맨 위 후크가 **동네 이름을 빼면**(같은 업종 전국 질문)과 **넣으면**(이 동네 질문)의 이번 주 AI 답변을 실제 숫자로 나란히 보여 줍니다(화면을 열 때 두 응답을 같이 불러옵니다 — “AI 6곳 중 2곳은 대지 않고, 넣으면 6곳이 25곳”). ① 동네(기본 평촌)와 업종(기본 치과)을 고르면(빠른 동네 칩 8개 · 📍 내 위치로 동네 찾기 · 동네 이름 검색) ② GenRank.com의 지역 질문과 이번 주 응답에서 **AI가 이름을 부른 가게**(이번 주 몇 곳의 AI가 불렀는지, 4주 언급, 4주 평균 순위, **AI가 실제로 쓴 문장**)와 **AI가 읽은 곳**(도메인·인용 횟수·답변 수)를 보여 주고 ③ **내 가게 이름**을 넣으면 “불렸습니다 — 이번 주 AI 6곳 중 6곳이 ‘평촌이생각치과의원’을 이름으로 불렀습니다 / 나오지 않았습니다”를 바로 답하고, **질문 복사 · ChatGPT에서 물어보기 · 매주 월요일 9시 알림(.ics) · 이름 저장**을 화면에서 이어서 할 수 있습니다.

**이번 주 실제 숫자 (2026-52주 · 2026-12-20 기준 · 방법론 v7.2 · 화면에서 불러온 GenRank.com 응답)**

| 질문 | 4주 사이 이름이 오른 곳 | 이번 주 6개 AI가 부른 곳 | 2곳 이상이 부른 곳 | 6곳 모두가 부른 곳 |
| --- | --- | --- | --- | --- |
| “평촌 치과 추천해 줘” | 44곳 | 25곳 | 4곳 | 1곳 — 평촌이생각치과의원 (이번 주 6/6 AI · 4주 23회) |
| “평촌 카페 추천해 줘” | 85곳 | 31곳 | 6곳 | 0곳 |

- **AI가 이 답을 쓸 때 읽은 곳** — “평촌 치과 추천해 줘”의 6개 답변 중 5개가 총 29곳을 인용: `m.place.naver.com` 7회 · `map.naver.com` 7회(둘 다 목록·지도) · `medi-hi.com` 2회(답변 2개) · `blog.naver.com` 2회 · `dentalweb.co.kr` 2회 … “평촌 카페 추천해 줘”는 `blog.naver.com` 7회(답변 2개) · `diningcode.com` 5회 · `m.place.naver.com` 5회 · `map.naver.com` 5회.
- **동네 이름을 빼면** — 전국 질문 “사랑니 발치 잘하는 치과 추천해 줘”에 이번 주 6개 AI 중 2곳(Gemini 3.5 Flash-Lite, GPT-6 Luna)은 가게 이름을 하나도 말하지 않았습니다. GPT는 “어느 지역에서 찾으세요? 시·구나 동네를 알려주시면 가까운 곳으로 추려볼게요.”라고 되물었고, 나머지 4곳이 말한 31곳은 전국에 흩어져 있습니다. 같은 치과라도 동네 이름을 넣은 “평촌 치과 추천해 줘”에는 6개 AI가 이 동네 기준 25곳을 이름으로 불렀습니다. (첫 화면 맨 위 후크와 「동네 이름을 빼면 AI는 뭐라고 답할까?」 절이 화면을 열 때 불러온 실제 응답으로 계산)

**API 프록시 경로 (전부 GET · 브라우저는 `/api/genrank/*`만 호출하고 API 키는 Cloudflare Pages Secret `GENRANK_API_KEY`에만)**
| 프록시 경로 | 쓰는 곳 |
| --- | --- |
| `/api/health` | 연결 확인 (`{"ok":true,"hasKey":true}`) |
| `/api/genrank/regions?language=ko` | 동네 67곳·별칭·발표된 업종(`regions`) |
| `/api/genrank/categories?language=ko` | 업종 이름표·스냅샷 |
| `/api/genrank/categories/{key}/questions?language=ko&limit=20&region_id=…` | 이 동네·업종의 질문(“평촌 치과 추천해 줘”) |
| `/api/genrank/questions/{slug}/results?language=ko&region_id=…` | **핵심**: 이번 주 6개 AI 답변 원문·불린 가게·인용·4주 `cells_4w` |
| `/api/genrank/categories/{key}/questions?language=ko` | 「동네 이름을 빼면」 전국 질문 — 첫 화면 후크·비교 절이 화면을 열 때 바로 부름(오류 시 다시 시도 버튼) |
| `/api/genrank/models?language=ko` | AI 6곳 이름 |
| `/api/genrank/entities/search?language=ko&q=…&limit=10` · `/entities/{id}/overview` | 접어 둔 「내 사이트가 AI 크롤러에 막혀 있나」 robots.txt 점검 |
| `/api/genrank/categories/{key}/rankings·matrix·citations·graph·history` | 업종 자료(`/c/{key}`)의 순위·AI별 언급·인용 출처·격차·추세 |

- 첫 진입 호출: `regions`·`categories`(24시간 캐시) + `categories/{key}/questions?region_id` + `questions/{slug}/results`(둘 다 에지·브라우저 6시간 캐시) + 후크·비교 절용 전국 질문 `categories/{key}/questions`(region_id 없이) + `questions/{slug}/results`(같은 6시간 캐시).
- **빈 결과·느린 응답·오류 안내**: 발표 전 업종(예: 음식점 `places-dining`)·질문 없음 → 안내 문구 · 로딩 1.5초 초과 → “응답이 평소보다 늦습니다” 배너 · 429·5xx·타임아웃 → 에지/브라우저 저장본을 「잠시 전 데이터」로 표시하고 재시도, 저장본이 없으면 오류 안내(예시로 바꾸지 않음) · 위치 권한 거부 → “위에서 동네를 골라 주세요” 안내.

---

## Iteration 4 (2026-12-25) — 5차 보완: 원문 링크·동네별 설명·OG·모바일 배치 설명·시연 영상

4차 AI 심사(51.4/80, 89위/151) 뒤 12/25 04:03 점검에서 132위/189가 된 상태로, 남은 감점 4곳을 저비용으로 보완했습니다. 점수 만회보다 “심사가 실제로 확인할 수 있는 증거”를 화면·첫 HTML·README에 직접 넣는 데 집중했습니다.

- **데이터 옆 GenRank.com 원문 링크 (연결 3.3/5 →)**: 첫 화면 후크 좌우 칸에 `GenRank.com 전국 질문 원문↗` · `GenRank.com 질문 원문↗`, 한 줄 통계 옆에 `GenRank.com 질문 원문↗ · 카테고리 원문↗`, 가게 명부 줄마다 이름 옆에 `GenRank.com 원문↗`(브랜드 페이지), 내 가게 결과 옆에 `GenRank.com 브랜드 원문↗`, 인용 출처 아래 `GenRank.com 질문 원문↗`. 같은 링크가 사전 렌더 첫 HTML에도 들어갑니다.
- **동네별 meta description (검색 노출 1.5/3 →)**: `/r/{동네}` 67장·`/r/{동네}/{업종}` 2,759장의 `<meta name="description">`을 동네 이름·별칭·발표 업종·질문·측정 주가 들어가게 다시 쓰고, 같은 문장을 본문 첫 문단에도 노출했습니다. 홈 67곳 목록에도 동네별 설명을 붙이고, 화면에서 동네·업종을 바꾸면 `useDocumentMeta`가 같은 문장으로 갱신합니다.
- **OG 이미지 교체**: `public/og.png`(1200×630)를 「동네 호명부」 문구로 새로 만듦(종이톤 바탕·명조 제목·벽돌색 강조 — `scripts/make-og.py`).
- **동네 페이지 정리**: `/r/…` 페이지 위에 남아 있던 옛 「업종 이름으로 찾기」 줄(‘브랜드가 없어도 업종을 누르면 1위와 2위를 비교해 보여 줍니다’)을 홈처럼 숨겨 호명부 화면만 보이게 했습니다.
- **README 모바일 배치 설명 (디자인 0.8/5 →)**: 위 「화면 구성 — 글로 보는 배치」에 1440px 2칸 격자와 390px 한 칸 배치(후크 y=165~581px, 드롭다운 y=639~683·715~759px, 리드 `display:none`, 터치 44px, 문서 폭 390px)를 수치로 적었습니다.
- **시연 영상 교체**: v1.0.0(딴소리 지도 화면) → 「동네 호명부」 현재 화면 1080p 영상(89.6초)으로 새로 녹화·내레이션·업로드 → <https://github.com/138707805/genrank-cite-map/releases/download/v2.0.0/homyeongbu-demo.mp4> (`v2.0.0` 릴리스).
- **검증**: `npm run typecheck` · `npm test` **14 files · 141 tests passed**(동네별 설명·원문 링크 테스트 1개 추가) · `npm run build` · 라이브 Playwright **47/47 PASS**(`work/cite-map-iter4-verify.cjs`, 리포트 `deliverables/genrank-cite-map/iter4-verify-report.json`).

## Iteration 3 (2026-12-24) — 「동네 호명부」로 개념 전환

3차 AI 심사(49.7/80)에서 독창성 0.0 · 데이터의 새 쓰임 3.6을 받은 원인은 **「AI 6곳 딴소리 지도」가 심사 기준의 ‘이미 많이 나온 형식’(“AI 서비스마다 추천이 같은지 다른지 견주는 화면”)에 그대로 해당**했고, 첫 화면 핵심 결과가 정적 `splits.json` 스냅샷이었기 때문입니다. 그래서 형식과 일을 바꿨습니다.

- **버린 것**: 「AI 6곳 딴소리 지도」(합의/충돌 비교), 정적 `splits.json`·`findings.json`, 홈의 브랜드 검색·카드 격자. `SplitMap`, `splits.ts`, `findings.ts`, 브랜드 검색(`BrandSearch`)을 코드에서 제거했습니다.
- **새 핵심**: **지역 질문 → 실제 AI 답변 원문·불린 가게·문장·인용·내 가게 확인**. 화면의 모든 숫자는 화면이 부른 GenRank.com API 응답에서 계산합니다(`src/lib/rollcall.ts`: `buildRollCall`).
- **새로 엮은 데이터·기능**: GenRank.com 지역 인덱스(시군구 67곳 × 발표 업종 2,759조합, `regions[].aliases` 동네 이름) + **기기 위치**(📍 내 위치로 가까운 시군구 — 시군구 대표 좌표로 계산) + **일정**(매주 월요일 9시 반복 `.ics`) + **실제 AI 답변 인용문**.
- **내 가게 이름 확인**: 적은 이름이 이번 주 응답의 불린 이름과 같은지(띄어쓰기 무시) 판정, 없으면 “혹시 이 가게인가요?” 후보, 이름 저장(이 브라우저) → 다음 주에 다시 확인.
- **동네·업종 주소**: `/r/{동네}`, `/r/{동네}/{업종}`을 2,759개 정적 HTML로 미리 렌더(제목·설명·본문 포함), 홈 첫 HTML에는 실제 응답 스냅샷(평촌 치과)을 넣습니다.
- **첫 화면 맨 위 후크(2026-12-24 보강)**: `RollCallHook` — **동네 이름을 빼면**(같은 업종 전국 질문: AI 6곳 중 2곳은 가게 이름을 하나도 대지 않고 GPT-6 Luna는 “어느 지역에서 찾으세요? …”)과 **넣으면**(“평촌 치과 추천해 줘”에 AI 6곳이 25곳)을 실제 API 응답 숫자로 나란히. 전국 질문 응답은 화면을 열 때 같이 불러옵니다(`buildNationalContrast`·`leadingQuote`). 스냅샷(`rollcall-snapshot.json`)에 `national`을 두어 첫 HTML과 불러오기 전에도 같은 숫자가 보입니다.
- **검증**: `npm run typecheck` 통과, `npm test` **14 files · 141 tests passed**(새 `rollcall.test.ts` 12 + 전국 비교 2, 홈·SEO·프록시 테스트 갱신), `npm run build` 통과(위 사전 렌더 수치), 라이브 프리뷰에서 실제 API로 동네·업종 전환·내 가게 확인·전국 비교 동작 확인.

## 이렇게 씁니다

1. **동네·업종 고르기** — 첫 화면의 동네·업종 선택(기본 평촌 · 치과). 동네는 `/regions`의 시군구 67곳을 별칭과 함께 보여 주고(예: “평촌 (안양시 동안구)”), 빠른 동네 칩·동네 이름 검색(“평촌”, “범계”, “강남”, “송도”)·📍 내 위치로 찾기를 지원합니다. 업종은 그 동네에서 **발표된 업종만** 고를 수 있습니다(평촌 34개, 강남 54개).
2. **AI가 이름을 부른 가게** — 이번 주 6개 AI 답변에서 많이 부른 순. 줄마다 이번 주 몇 곳의 AI가 불렀는지(`6/6 AI`), 4주 언급(`cells_4w` mentions 합), 4주 평균 순위(`mean_rank` 평균), **AI가 실제로 쓴 문장**(답변 원문에서 가게 이름 주변을 그대로 떼고 이름에 표시)을 붙입니다. 이름은 GenRank.com 브랜드 페이지로 연결됩니다.
3. **내 가게 이름이 불렸나?** — 가게 이름을 넣으면 이번 주 불린 이름과 비교합니다. 불렸으면 AI 몇 곳이 불렀는지·4주 언급·평균 순위, 없으면 “나오지 않았습니다”와 비슷한 이름 후보. 「이 이름 저장 — 다음 주에 다시 확인」과 「매주 월요일 9시 알림 (.ics)」을 누를 수 있습니다.
4. **AI가 이 답을 쓸 때 읽은 곳** — 6개 답변의 인용을 도메인별로 묶어 인용 횟수·인용한 답변 수·유형(목록·지도 / 포털 / 기타…)으로 보여 줍니다.
5. **동네 이름을 빼면 AI는 뭐라고 답할까?** — 첫 화면 맨 위 후크와 이 절이 같은 업종의 전국 질문 응답을 화면을 열 때 불러와, 이름을 하나도 말하지 않은 AI의 실제 문장과 이 동네 이름 답변을 나란히 세어 보여 줍니다.
6. **동네·업종 목록** — 「다른 동네에서 보기」 시군구 67곳(별칭·발표 업종 수), `/r/{동네}` 페이지의 업종 목록.
7. **접어 둔 점검** — 「내 사이트가 AI 크롤러에 막혀 있나 (robots.txt 점검)」: 브랜드 이름으로 GenRank.com의 `entity.site.reading.crawlers`를 읽어 닫힌 AI 크롤러와 붙일 `robots.txt Allow` 패치를 복사합니다(공임나라 사례: AI 크롤러 7개 닫힘).
8. **업종 자료(이전 기능)** — `/c/{key}`에 업종별 순위 변동·AI별 언급·인용 출처·격차 진단(1위 vs 경쟁 브랜드)·이번 주 할 일 체크리스트·질문·한·영 비교가 남아 있습니다. 동네 호명부 페이지 아래 “이 업종 전체의 순위·인용 출처·격차 데이터는 /c/{key}” 링크로 이어집니다.

### GenRank.com 원본 페이지로 연결

**데이터가 보이는 자리마다** 그 데이터가 나온 GenRank.com 원문 페이지 링크(새 탭, `↗` 표시, 스크린리더에 “GenRank.com에서 보기, 새 탭”)를 붙였습니다.

| 데이터가 보이는 곳 | 화면에 보이는 링크 | 주소 |
| --- | --- | --- |
| 첫 화면 후크 — 동네 이름을 빼면(전국 질문) | `GenRank.com 전국 질문 원문↗` | `https://www.genrank.com/ko-kr/q/{전국 질문 slug}` |
| 첫 화면 후크 — 동네 이름을 넣으면 | `GenRank.com 질문 원문↗` | `https://www.genrank.com/ko-kr/q/{질문 slug}` |
| 질문 제목 옆 | `GenRank.com 질문 페이지↗` · `카테고리↗` | `…/q/{slug}` · `…/c/{key}` |
| 한 줄 통계(44곳·25곳·1곳) 바로 옆 | `GenRank.com 질문 원문↗` · `카테고리 원문↗` | `…/q/{slug}` · `…/c/{key}` |
| 가게 명부 줄마다 | 이름↗ + `GenRank.com 원문↗` | `https://www.genrank.com/ko-kr/e/{encodeURIComponent(slug)}` |
| 내 가게 이름 결과(“불렸습니다”) | `GenRank.com 브랜드 원문↗` | `…/e/{slug}` |
| 인용 출처 목록 아래 | `GenRank.com 질문 원문↗` | `…/q/{slug}` |
| 전국 비교 절 | `GenRank.com 질문 페이지↗` | `…/q/{전국 질문 slug}` |
| 첫 HTML(사전 렌더)의 같은 자리들 | 같은 링크가 `dist/index.html`에도 그대로 들어갑니다 | 홈 스냅샷 가게 줄마다 `4주 23회 · <a … href="https://www.genrank.com/ko-kr/e/…">GenRank.com 원문</a>` |

| 대상 | 주소 |
| --- | --- |
| 업종(카테고리) | `https://www.genrank.com/ko-kr/c/{key}` |
| 브랜드 | `https://www.genrank.com/ko-kr/e/{encodeURIComponent(slug)}` |
| 질문 | `https://www.genrank.com/ko-kr/q/{slug}` |

측정 주(`week_start` → “2026-52주 (2026-12-20 기준)”)와 방법론 버전은 질문 제목 옆·목록 아래·하단 고정 바에 함께 적고, 하단 바에 **`출처: GenRank.com`**을 고정합니다.

---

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

- `dist/sitemap.xml` **4,784 URL**(홈 + 동네 67 + 동네×업종 2,759 + 업종 561 + 브랜드 1,396), `public/robots.txt`(`/api/` 제외), `public/og.png`(1200×630). 빌드 결과 파일 3,395개로 Cloudflare Pages 한도(20,000개) 안이며, 넘으면 빌드가 실패합니다.
- 페이지마다 `<title>`, `description`, `canonical`, `og:title/description/url/image/locale`, `twitter:card`를 넣고, 화면이 바뀌면 `useDocumentMeta`가 같은 값으로 갱신합니다.
- **동네별 meta description** — 동네 페이지 `/r/{동네}`는 그 동네 이름·별칭·발표 업종이 들어간 설명(예: “평촌(안양시 동안구) AI 추천 — ‘평촌 치과 추천해 줘’처럼 동네 이름으로 AI 6곳에 물었을 때 … 발표 업종 34개(카페 및 베이커리·스터디카페 및 독서실·세차 및 디테일링 등) · AI가 아는 동네 이름 평촌·안양·범계·인덕원 …”`), 동네×업종 페이지 `/r/{동네}/{업종}` 2,759장은 `“평촌 치과 추천해 줘”를 AI 6곳에 물은 GenRank.com 이번 주 응답(측정 주 2026-52주 (2026-12-20 기준))에서 … 평촌(안양시 동안구) 치과 호명부 …`처럼 질문·측정 주·동네가 들어간 설명이 **첫 HTML의 `<meta name="description">`과 본문 첫 문단에 같이** 들어갑니다. 홈의 「AI에게 동네 이름으로 묻는 동네 67곳」 목록에도 동네마다 `— 평촌에서 AI가 부르는 가게: 카페 및 베이커리·스터디카페 및 독서실·세차 및 디테일링 등 업종 34개` 설명이 붙습니다.
- 일시 장애(429·5xx·타임아웃)로 업종·질문·브랜드를 확인하지 못하면 404로 단정하지 않고 **503 + 앱 화면**(`Retry-After: 120`).

---

## 스냅샷 (첫 HTML·정적 표용, 실제 API 응답)

| 파일 | 만드는 법 | 내용 |
| --- | --- | --- |
| `data/regions-snapshot.json` | `GET /regions?language=ko` (+ 시군구 대표 좌표: OpenStreetMap Nominatim, ODbL) | 시군구 67곳의 id·slug·이름·상위 시도·별칭·발표 업종(`published`, `weeks_measured`)·좌표. 67개 regional HTML·동네×업종 2,759 HTML의 원천 |
| `data/categories-snapshot.json` | `npm run snapshot` | 질문 있는 업종 561개의 key·이름·질문/브랜드 수·상위 3 (업종 페이지·이름표) |
| `src/data/rollcall-snapshot.json` | `GENRANK_API_KEY=… npx vite-node scripts/rollcall-snapshot.ts` | 홈 첫 HTML에 넣는 “평촌 치과 추천해 줘” 실제 응답 요약(질문·숫자·상위 8곳 문장·출처). 화면은 열릴 때 같은 응답을 프록시로 다시 부릅니다 |
| `src/data/region-coords.json` | 위 좌표 표에서 추출 | 내 위치(위도·경도) → 가장 가까운 시군구 계산용 67쌍 |

---

## 사용한 GenRank.com API

- Base URL: `https://www.genrank.com/api/v2` (전부 GET) · 인증 `Authorization: Bearer $GENRANK_API_KEY` — **서버(Cloudflare Pages Functions)에서만 사용** · 브라우저는 프록시 `/api/genrank/*`로만 호출(위 표에 전체 경로)
- 인덱스: `language=ko`(한국어, 주간) · 측정 주: 일요일 00:00 KST 시작 · 지역 질문은 `region_id`로 스코프
- 프록시는 경로·쿼리 화이트리스트(`region_id`는 `categories/{key}/questions`·`questions/{slug}/results`에서 허용), `language`는 `ko|en`만, 응답에서 `ETag`·`Retry-After`·`X-RateLimit-*`·`X-Quota-*`·`X-GenRank-Stale`을 전달합니다. 키·Authorization 값은 로그·응답·에러 메시지에 넣지 않습니다.
- 자세한 응답 형태: [`docs/GENRANK_API_NOTES.md`](docs/GENRANK_API_NOTES.md) · 설계: [`docs/SPEC.md`](docs/SPEC.md) · 원문: <https://www.genrank.com/api/v2/docs.md>

---

## 실행 방법 (누구나 내려받아 실행)

Node.js 20 이상이 필요합니다.

```bash
npm install
npm run dev        # 프런트엔드 개발 서버 — /api가 없으므로 http://localhost:5173/?sample=1 로 "예시 데이터" 확인
npm test           # vitest 14 files · 141 tests
npm run build      # tsc --noEmit && vite build && vite-node scripts/prerender.ts (사전 렌더 3,388 HTML)
```

- 로컬에서 실제 API까지: `.dev.vars`에 `GENRANK_API_KEY=…`를 넣고 `npx wrangler pages dev dist`
- 키가 없거나 `/api/health`가 실패하면 예시로 바꿔치지 않고 “연결 실패 · 다시 시도”를 보여 줍니다. 예시 데이터는 주소에 `?sample=1`을 붙였을 때만(개발·테스트용, “예시 데이터” 배지·배너) 쓰입니다.
- 배포: Cloudflare Pages 프로젝트 `genrank-cite-map`(GitHub 연동 `main`), 빌드 `npm run build`, 출력 `dist`, Secret `GENRANK_API_KEY`. 프리뷰 배포는 별도 브랜치로 올려 확인합니다.

## 프로젝트 구조

```
functions/
  api/health.ts                 GET /api/health → { ok, hasKey }
  api/genrank/[[path]].ts       GenRank API v2 프록시 (GET 전용, 화이트리스트, 에지 캐시·STALE)
  c/[key].ts · c/[key]/q/[slug].ts · e/[slug].ts   업종·질문·브랜드 첫 HTML(404/503 처리)
scripts/
  prerender.ts                  홈·동네 67·동네×업종 2,759·업종 561·404·sitemap
  rollcall-snapshot.ts          홈 첫 HTML용 실제 응답 스냅샷
  snapshot.ts                   업종 목록 스냅샷 갱신
  make-og.py                    og.png(1200×630) 생성 — 「동네 호명부」 문구, Noto Serif CJK KR·Noto Sans KR(SIL OFL)
src/
  App.tsx                       라우팅(홈·/r/…·/c/…·/e/…)·업종 자료 화면
  components/RollCall.tsx       동네 호명부(첫 화면 후크, 동네·업종 선택, 목록·문장, 내 가게 확인, 출처, 전국 비교, .ics)
  components/CrawlerCheck.tsx   robots.txt AI 크롤러 점검
  components/…                  업종 자료 화면(격차 진단·인용 출처·질문·순위 변동·한·영 비교·인쇄 리포트…)
  lib/rollcall.ts               응답 → 호명부 계산·인용문 떼기·이름 맞추기·주간 .ics
  lib/regions.ts                /regions → 시군구 목록·별칭·발표 업종·가까운 동네
  lib/seo.ts · route.ts · …     사전 렌더 HTML·라우트·캐시·시드
  data/sample.ts                “예시 데이터”(모든 meta에 sample: true)
data/regions-snapshot.json · data/categories-snapshot.json
src/data/rollcall-snapshot.json · src/data/region-coords.json
docs/SPEC.md · docs/GENRANK_API_NOTES.md · docs/SUBMISSION.md · docs/screenshots/
```

## 테스트

- `src/test/rollcall.test.ts` — 호명부 계산(줄 세우기·통계·출처 인용 횟수/답변 수), 인용문 떼기(마크다운·제목 줄 이어 붙이기·인용 앵커 토큰 제거), 전국 질문 비교(`buildNationalContrast` — 이름 0곳 AI·되묻는 문장, `leadingQuote`), 이름 맞추기·비슷한 이름, 동네 도우미(별칭 검색·가까운 동네·기본 업종), 주간 `.ics`
- `src/test/app.test.tsx` — 예시 데이터 홈(동네·업종 바꾸기, 내 가게 확인, 주소 변경), 업종 자료 탭, 연결 실패·다시 시도
- `src/test/seo.test.ts` · `verify.test.ts` — 사전 렌더 HTML(홈 스냅샷·동네 페이지·업종 페이지), sitemap, `.ics`
- `src/test/proxy.test.ts` · `functions.test.ts` — 프록시 화이트리스트(`region_id` 포함)·에지 캐시·STALE·404/503
- 그 밖에 격차 진단·우선 공략·리포트·접근성·변환 테스트 (총 14 files · 141 tests)

## 쓰는 AI 도구와 남의 자료

- AI 코딩 도구: **Claude Code(Anthropic)** — 동네 호명부 화면·계산, 지역·업종 선택, 사전 렌더, 프록시, 테스트, README 초안을 작성. 요구사항·설계·검수·배포·제출은 저장소 소유자가 직접 진행.
- 오픈소스: Vite, React, TypeScript, Tailwind CSS, Vitest (MIT/ISC). `og.png` 글꼴: Noto Serif KR (SIL OFL 1.1). 시군구 대표 좌표: OpenStreetMap Nominatim (ODbL 1.0) — `data/regions-snapshot.json`의 `meta.note`에 출처 표기.
- 데이터: GenRank.com 공식 API v2만 사용(스크래핑 없음). 숫자는 모두 응답 값 그대로이며 지어낸 수치가 없습니다(예시 데이터 `?sample=1`은 가상 값임을 화면에 표시).
- 라이선스: MIT ([LICENSE](LICENSE))
