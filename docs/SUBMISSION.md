# 공모전 제출 값 — 개발 트랙 (Iteration 3 · 2026-12-24)

> GenRank.com 개발·영상 공모전 2027 · 개발 트랙 · 참가 번호 0037 · 마감 2027-01-11 23:59 KST
> Iteration 3 「동네 호명부」 4차 재심사 제출본입니다. 코드·README·화면은 PR #7 머지 커밋 `5ac4c3c`(2026-12-24 01:43 KST)에 들어 있고, 프로덕션 배포는 그 다음 배포 https://a040aac4.genrank-cite-map.pages.dev → https://genrank-cite-map.pages.dev 입니다.

## ① 작품 이름

```
동네 호명부 — 우리 동네 이름으로 AI에게 물으면, AI가 부르는 가게
```

## ② GitHub 공개 저장소 커밋 주소 (제출 시 갱신)

- 저장소: <https://github.com/138707805/genrank-cite-map> (public, MIT)
- 브랜치: `main` (PR #7 `iter3-rollcall` 머지 — `5ac4c3c` Merge pull request #7)
- 코드·후크: `16d8ff6` (첫 화면 후크) · `6f08249` (모바일 리드 접기·README·스크린샷·제출 초안) · `759ec85` (동네 호명부 전환)
- 제출 커밋(이 문서 커밋)은 `main` 최신 커밋 주소로 제출합니다.

## ③ 배포 주소

```
https://genrank-cite-map.pages.dev
```

- Cloudflare Pages `genrank-cite-map` · Secret `GENRANK_API_KEY`(서버 전용, production·preview 모두 설정됨)
- 프리뷰(검증용): `https://iter3-rollcall.genrank-cite-map.pages.dev`

## ④ 시연 영상 주소

- 기존 v1.0.0 영상(`cite-map-demo.mp4`)은 「AI 6곳 딴소리 지도」 때 화면입니다. Iteration 3 화면으로 새 시연 영상을 만들어 공개 주소를 넣어야 합니다(이번 재제출에는 기존 영상 주소를 그대로 씁니다).

## ⑤ 설명 (2,000자 이내)

동네 이름을 빼면 AI 6곳 중 2곳은 가게 이름을 하나도 대지 않았습니다(GPT: "어느 지역에서 찾으세요? …"). 동네 이름을 넣으면 — "평촌 치과 추천해 줘" — AI 6곳이 25곳을 부릅니다. 첫 화면 맨 위에 이 두 숫자를 실제 API 응답으로 나란히 보여 줍니다.

동네 이름(평촌·강남·분당…)과 업종(치과·카페…)을 고르면, GenRank.com이 6개 AI(GPT·Claude·Gemini·네이버 AI 브리핑·네이버 AI탭·구글 AI 개요)에게 매주 묻는 그 동네 질문("평촌 치과 추천해 줘")의 실제 답변에서 AI가 이름을 부른 동네 가게와 AI가 실제로 쓴 문장, AI가 이 답을 쓸 때 읽은 출처를 보여 줍니다. 내 가게 이름을 넣으면 이번 주 불렸는지 5초 만에 확인할 수 있고(불렸습니다 — 이번 주 AI 6곳 중 6곳이 "평촌이생각치과의원"을 이름으로 불렀습니다 / 나오지 않았습니다), 질문 복사·ChatGPT에서 물어보기·매주 월요일 9시 알림(.ics)·이름 저장으로 이어집니다.

- 실제 숫자(2026-52주 · 방법론 v7.2 · 화면에서 불러온 API 응답): "평촌 치과 추천해 줘" 4주 사이 이름이 오른 치과 44곳 · 이번 주 6개 AI가 부른 곳 25곳 · 6곳 모두가 부른 곳 1곳(평촌이생각치과의원 6/6 AI · 4주 23회). "평촌 카페 추천해 줘" 85곳 · 31곳 · 6곳 모두 0곳. AI가 읽은 곳: m.place.naver.com 7회 · map.naver.com 7회 · blog.naver.com 2회 …
- 동네 이름을 빼면: 전국 질문 "사랑니 발치 잘하는 치과 추천해 줘"에 6개 AI 중 2곳(Gemini·GPT)이 가게 이름을 하나도 말하지 않았고 GPT는 "어느 지역에서 찾으세요? …"라고 되물었습니다. 나머지 4곳이 말한 31곳은 전국에 흩어져 있습니다. ("평촌 카페"처럼 AI가 모두 이름을 말하는 업종은 "전국 가게 17곳만 부릅니다"로 바뀝니다)
- 동네 이름은 GenRank.com /regions의 별칭 그대로: "안양시 동안구" → AI 질문은 "평촌"(별칭 평촌·안양·범계·인덕원). 시군구 67곳 × 발표 업종 2,759조합을 각각 주소(/r/{동네}/{업종})로 열 수 있고, 📍 내 위치로 가까운 동네를 찾습니다.
- 화면의 모든 숫자는 열 때마다 부르는 GenRank.com API 응답에서 계산하고(지역 질문 → 질문 응답 → 불린 가게·문장·인용), 정적 스냅샷은 첫 HTML(SEO)에만 씁니다. 발표 전 업종·질문 없음·느린 응답(1.5초↑)·429·5xx 오류는 안내와 다시 시도로 처리합니다.
- 첫 HTML 정적 렌더: 홈 1 + 동네 67 + 동네×업종 2,759 + 업종 561, sitemap 4,784 URL. 테스트 14 files · 140 tests passed.
- API 프록시 경로: /api/health, /api/genrank/regions, /categories, /categories/{key}/questions?region_id=…, /questions/{slug}/results?region_id=…, /models, /entities/search, /entities/{id}/overview, /categories/{key}/rankings·matrix·citations·graph·history (전부 GET, 서버 경유).

## ⑥ 쓴 AI 도구와 남의 자료 (500자)

AI 코딩 도구: Claude Code(Anthropic) — 동네 호명부 화면(첫 화면 후크 포함), 호명부·전국 질문 비교 계산, 동네·업종 선택, 사전 렌더, 프록시, 테스트, README·제출 문서 초안을 작성. 요구사항 정의·기획·설계·코드 검수·병합·배포는 저장소 소유자가 직접 진행. 오픈소스: Vite, React, TypeScript, Tailwind CSS, Vitest (MIT/ISC). og.png 글꼴: Noto Serif KR (SIL OFL 1.1). 시군구 대표 좌표: OpenStreetMap Nominatim (ODbL 1.0). 데이터: GenRank.com 공식 API v2만 사용(스크래핑 없음). 숫자는 모두 API 응답 값 그대로(지어낸 수치 없음).

## 제출 결과 (4차 재심사 — 2026-12-24 01:51 KST)

- **51.4 / 80** (3차 49.7 → 4차 51.4, ▲1.7) · 개발 트랙 **89위 / 151작품** (트랙 평균 51.5)
- 항목: 독창성 0.8 · 데이터의 새 쓰임 5.3 · 사용자와 문제 6.7 · 핵심 기능 7.5 · 디자인과 만듦새 5.3 · 검색 노출 8.5 · GenRank.com 연결 8.3 · 안정성 9.0
- 심사위원: Claude 47.0 / GPT 51.0 / Gemini 50.0 / JEV 44.0 / Drex 52.0 / Liquid 65.0
- 상세: `downloads/genrank-submission/iteration-3-result-2026-12-24.md`

## 제출 체크리스트 (재제출 전)

- [x] `npm run typecheck` 통과
- [x] `npm test` 14 files · 140 tests passed
- [x] `npm run build` 통과 (홈 1 + 동네 67 + 동네×업종 2,759 + 업종 561, sitemap 4,784, dist 3,395파일)
- [x] GitHub CI success (`16d8ff6`, 문서 커밋 push 뒤)
- [x] 프리뷰 라이브 검증(1440·390) — 22/22 PASS (후크 첫 화면 900px 안, 동네·업종 전환, 내 가게 확인, 전국 비교 자동 표시, 가로 넘침 0)
- [x] `main` 머지·배포 → 라이브 200 확인 (2026-12-24 01:44 KST, `/api/health` hasKey:true, 프로덕션 Playwright 22/22 PASS)
- [ ] 새 시연 영상 공개 업로드
- [x] 대표 승인 뒤 재제출 (상시 위임 — 2026-12-22 무제한 재제출 지시) → **2026-12-24 01:49 KST 제출**
- [x] API 키 저장소·화면 비노출(서버 Secret만)
