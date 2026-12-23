# 공모전 제출 값 — 개발 트랙 (Iteration 3 초안 · 아직 제출 안 함)

> GenRank.com 개발·영상 공모전 2027 · 개발 트랙 · 참가 번호 0037 · 마감 2027-01-11 23:59 KST
> Iteration 3(2026-12-24) **프리뷰 검증용 초안**입니다. 공모전 재제출은 대표 승인 뒤에만 합니다(현재 제출본은 Iteration 2 커밋 `1a49208`, 3차 49.7/80).
> 프리뷰: <https://iter3-rollcall.genrank-cite-map.pages.dev> · 브랜치 `iter3-rollcall`

## ① 작품 이름

```
동네 호명부 — 우리 동네 이름으로 AI에게 물으면, AI가 부르는 가게
```

## ② GitHub 공개 저장소 커밋 주소 (제출 시 갱신)

- 저장소: <https://github.com/138707805/genrank-cite-map> (public, MIT)
- 브랜치: `iter3-rollcall` → PR 머지 뒤 `main` 커밋 주소로 제출

## ③ 배포 주소

```
https://genrank-cite-map.pages.dev
```

- Cloudflare Pages `genrank-cite-map` · Secret `GENRANK_API_KEY`(서버 전용, production·preview 모두 설정됨)
- 프리뷰(검증용): `https://iter3-rollcall.genrank-cite-map.pages.dev`

## ④ 시연 영상 주소

- **다시 녹화 필요** — 기존 v1.0.0 영상(`cite-map-demo.mp4`)은 「AI 6곳 딴소리 지도」 때 화면입니다. Iteration 3 화면으로 새 시연 영상을 만들어 공개 주소를 넣어야 합니다.

## ⑤ 설명 (2,000자 이내) — 초안

동네 이름(평촌·강남·분당…)과 업종(치과·카페…)을 고르면, GenRank.com이 6개 AI(GPT·Claude·Gemini·네이버 AI 브리핑·네이버 AI탭·구글 AI 개요)에게 매주 묻는 그 동네 질문("평촌 치과 추천해 줘")의 실제 답변에서 **AI가 이름을 부른 동네 가게**와 **AI가 실제로 쓴 문장**, **AI가 이 답을 쓸 때 읽은 출처**를 보여 줍니다. 내 가게 이름을 넣으면 이번 주 불렸는지 5초 만에 확인할 수 있고(불렸습니다 — 이번 주 AI 6곳 중 6곳이 "평촌이생각치과의원"을 이름으로 불렀습니다 / 나오지 않았습니다), 질문 복사·ChatGPT에서 물어보기·매주 월요일 9시 알림(.ics)·이름 저장으로 이어집니다.

- 실제 숫자(2026-52주 · 방법론 v7.2 · 화면에서 불러온 API 응답): "평촌 치과 추천해 줘" 4주 사이 이름이 오른 치과 44곳 · 이번 주 6개 AI가 부른 곳 25곳 · 6곳 모두가 부른 곳 1곳(평촌이생각치과의원 6/6 AI · 4주 23회). "평촌 카페 추천해 줘" 85곳 · 31곳 · 6곳 모두 0곳. AI가 읽은 곳: m.place.naver.com 7회 · map.naver.com 7회 · blog.naver.com 2회 …
- 동네 이름을 빼면: 전국 질문 "사랑니 발치 잘하는 치과 추천해 줘"에 6개 AI 중 2곳(Gemini·GPT)이 가게 이름을 하나도 말하지 않았고 GPT는 "어느 지역에서 찾으세요? …"라고 되물었습니다. 나머지 4곳이 말한 31곳은 전국에 흩어져 있습니다.
- 동네 이름은 GenRank.com `/regions`의 별칭 그대로: "안양시 동안구" → AI 질문은 "평촌"(별칭 평촌·안양·범계·인덕원). 시군구 67곳 × 발표 업종 2,759조합을 각각 주소(`/r/{동네}/{업종}`)로 열 수 있고, 📍 내 위치로 가까운 동네를 찾습니다.
- 첫 HTML 정적 렌더: 홈 1 + 동네 67 + 동네×업종 2,759 + 업종 561, sitemap 4,784 URL. 테스트 14 files · 138 tests passed.
- API 프록시 경로: `/api/health`, `/api/genrank/regions`, `/categories`, `/categories/{key}/questions?region_id=…`, `/questions/{slug}/results?region_id=…`, `/models`, `/entities/search`, `/entities/{id}/overview`, `/categories/{key}/rankings·matrix·citations·graph·history` (전부 GET, 서버 경유).

## ⑥ 쓴 AI 도구와 남의 자료 (500자)

Claude Code로 코드 대부분 작성, 요구사항·설계·검수·배포는 저장소 소유자. 오픈소스 Vite·React·TypeScript·Tailwind CSS·Vitest, og.png 글꼴 Noto Serif KR(SIL OFL 1.1), 시군구 대표 좌표 OpenStreetMap Nominatim(ODbL 1.0). 데이터는 GenRank.com 공식 API v2만.

## 제출 체크리스트 (재제출 전)

- [x] `npm run typecheck` 통과
- [x] `npm test` 14 files · 138 tests passed
- [x] `npm run build` 통과 (홈 1 + 동네 67 + 동네×업종 2,759 + 업종 561, sitemap 4,784, dist 3,395파일)
- [ ] GitHub CI success (브랜치 push 뒤)
- [ ] 프리뷰 라이브 검증(1440·390) — 동네·업종 전환, 내 가게 확인, 전국 비교, .ics
- [ ] `main` 머지·배포 → 라이브 200 확인
- [ ] 새 시연 영상 공개 업로드
- [ ] 대표 승인 뒤 재제출
- [x] API 키 저장소·화면 비노출(서버 Secret만)
