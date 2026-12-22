# 공모전 제출 값 — 개발 트랙 (Iteration 2)

> GenRank.com 개발·영상 공모전 2027 · 개발 트랙 · 참가 번호 0037 · 마감 2027-01-11 23:59 KST
> Iteration 2(2026-12-23 01:xx KST) 제출 값입니다. 실제 제출 문자열은 `downloads/genrank-submission/field-values.json`과 같습니다.

## ① 작품 이름

```
Cite-Map — AI 6곳 딴소리 지도 (합의 vs 충돌)
```

## ② GitHub 공개 저장소 커밋 주소

```
https://github.com/138707805/genrank-cite-map/commit/69fbdfab95844fb3e93bab6cfc2c56f69c248768
```

- Iteration 2 코드·README: `9b52ab826038211f7ea0d771fa7e7afd50caef10` (CI success) + `87d5af514b420b58a5f27b415e22a75e4d2d1c9b` (CI success) + `69fbdfab95844fb3e93bab6cfc2c56f69c248768` (스크린샷)
- 저장소: <https://github.com/138707805/genrank-cite-map> (public, MIT)

## ③ 배포 주소

```
https://genrank-cite-map.pages.dev
```

- Cloudflare Pages `genrank-cite-map` · Pages Secret `GENRANK_API_KEY`(서버 전용) · `/api/health` → `{"ok":true,"hasKey":true}`
- 라이브 검증(2026-12-23): 홈 200 · `/api/health` 200 · sitemap 200 · Playwright 1440px/390px 26/26 PASS · 콘솔 오류 0 · 페이지 오류 0 · 가로 넘침 0

## ④ 시연 영상 주소

```
https://github.com/138707805/genrank-cite-map/releases/download/v1.0.0/cite-map-demo.mp4
```

## ⑤ 설명 (2,000자 이내)

첫 화면 맨 위 한 줄 + **AI 6곳 딴소리 지도**(16개 업종 × 6개 AI 합의율 1/6~5/6, 6곳의 1위 브랜드와 1위를 고른 인용 출처 차이 — 업종 칩 1클릭·다른 충돌 업종 보기) + **내 사이트 AI 크롤러 차단 점검**(robots.txt Allow 패치 복사) + **다음 주 자동 대조·매주 월요일 9시 `.ics` 알림**. 전문은 `field-values.json`.

- 실제 발견 5건(측정 주 2026-52주 · 방법론 v7.2 · 지어낸 수치 없음): 스낵 및 과자 AI 6곳이 모두 다른 1위 · 1·2위 점수 격차 940.6점(서비스) · 공임나라 AI 크롤러 7개 차단 · kr.trip.com 1위만 인용 15건 · 서울바른교정치과 20→4위
- 첫 HTML 정적 렌더: 딴소리 지도 16개 업종 + 발견 TOP 5 + 업종 561개, GenRank.com 카테고리 링크 587개·브랜드 링크 10개
- API 프록시 경로: `/api/health`, `/api/genrank/categories`, `/models`, `/entities/search`, `/entities/{id}/overview`, `/categories/{key}/rankings·matrix·citations·graph·questions·history` (전부 GET, 서버 경유)

## ⑥ 쓴 AI 도구와 남의 자료 (500자)

`field-values.json`의 `tools` 참고 — Claude Code로 코드 대부분 작성, 요구사항·설계·검수·배포는 저장소 소유자. 오픈소스 Vite·React·TypeScript·Tailwind CSS·Vitest, og.png 글꼴 Noto Serif KR(SIL OFL 1.1). 데이터는 GenRank.com 공식 API v2만.

## 제출 체크리스트

- [x] `npm run typecheck` 통과
- [x] `npm test` 14 files · 132 tests passed
- [x] `npm run build` 통과 (홈 1 + 업종 561, sitemap 1,958, dist 569파일)
- [x] GitHub Actions CI success (`9b52ab8`, `87d5af5`, `69fbdfa`)
- [x] Cloudflare Pages 재배포 · 라이브 200 · Playwright 1440/390 26/26 PASS
- [x] README 최상단 35줄: 한 줄 요약 · 실행 3줄 · 테스트 수치 · 실화면 스크린샷 · API 프록시 경로 표 · 빈 결과·느린 응답(1.5초↑) 안내
- [x] API 키 저장소·화면 비노출(서버 Secret만)
- [x] 소셜 게시·YouTube 업로드·최종 확정 없음
