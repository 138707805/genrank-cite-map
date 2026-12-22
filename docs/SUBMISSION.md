# 공모전 제출 초안 — 개발 트랙

> GenRank.com 개발·영상 공모전 2027 · 개발 트랙 · 참가 번호 0037 · 마감 2027-01-11 23:59 KST
> 이 문서는 제출 양식에 붙여 넣을 초안입니다. 최종 제출은 저장소 소유자가 직접 합니다.

## ① 배포 주소

```
https://genrank-cite-map.pages.dev
```

- 실제 GenRank.com API v2 데이터로 동작(서버 `/api/health` → `{"ok":true,"hasKey":true}`).
- 제출 직전 확인: 시크릿 창에서 열기 → 「치과」 선택 → 「이번 주 할 일」 체크리스트가 보이고, 상단에 「예시 데이터」 배너가 없고, 하단에 `출처: GenRank.com · 측정 주 · 방법론`이 보이는지.
- 검색 노출 확인: `https://genrank-cite-map.pages.dev/c/services-health-dental` 페이지 소스에 업종 이름·상위 브랜드·title·og:image가 있는지, `/sitemap.xml`·`/robots.txt`·`/og.png`가 열리는지, `/e/유디치과` 소스의 title이 브랜드 이름인지.

## ② GitHub 공개 저장소 커밋 주소

저장소: <https://github.com/138707805/genrank-cite-map> (public)

제출 커밋 주소(Iteration 1 — AI 의견 충돌·사각지대 레이더, 이번 주 발견 TOP 5, 다음 주 자동 대조):

```
https://github.com/138707805/genrank-cite-map/commit/9984bdad63838df4ea6c39b7ff6a0059cf329776
```

- Iteration 1 이전(3차 고도화 머지 커밋): `4d96f80861076d5dd0d1c571e4e54a140ccfc6da` (PR #6)

- 3차 고도화 PR #6: <https://github.com/138707805/genrank-cite-map/pull/6> (기능 커밋 `4a9c5773e1371c1f127b03cd1999ab93c07f96f3`)
- 이전 단계(치명적 5건 수정 PR #5 머지 커밋): <https://github.com/138707805/genrank-cite-map/commit/2d8686974b420a1d28436a3eb89b93fc5bde80af>
- `4d96f80`은 `6454fe6` 위에 PR #6을 머지한 커밋입니다. 이 문서의 커밋 주소 갱신만 담은 후속 커밋이 하나 더 있을 수 있으며, 제출 양식에는 저장소 첫 화면의 최신 `main` SHA(또는 위 `4d96f80`)를 적어도 됩니다.
- 최신 `main` SHA 확인: 저장소 첫 화면의 최신 커밋, 또는 `git rev-parse origin/main`.

## ②-1 데모 영상 공개 URL

```
https://github.com/138707805/genrank-cite-map/blob/main/docs/cite-map-demo.mp4
https://github.com/138707805/genrank-cite-map/releases/download/v1.0.0/cite-map-demo.mp4
```

- 약 92초, 1920×1080, H.264/AAC, 한국어 나레이션·자막 포함. `downloads/cite-map-demo.mp4`와 같은 파일.
- 라이브(`https://genrank-cite-map.pages.dev`) 화면을 실제 GenRank.com API v2 데이터로 녹화: 내 브랜드 검색 → 격차 진단 → 이번 주 할 일 → 체크.

## ③ 작품 이름과 설명

**작품 이름**

```
Cite-Map — AI 의견 충돌·사각지대 레이더와 다음 주 자동 대조
```

**한 줄 설명**

```
AI가 우리 업종에서 누구를 추천하고 어떤 출처를 읽는지 GenRank.com 데이터로 진단하고, 경쟁 브랜드만 인용되는 출처를 이번 주 할 일 체크리스트로 바꿔 주는 도구
```

**작품 설명**

```
1인 앱 개발자·동네 가게 사장님·마케터가 "내 업종·브랜드가 AI 추천 1~5위에 오르려면 어디에 글을 써야 할지"를 정할 때 여는 도구입니다.

지금은 어디에 무엇을 올려야 AI 추천에 뜨는지 감으로 고민하고, AI 서비스마다 추천이 어떻게 다른지 일일이 물어봐야 합니다. Cite-Map은 업종을 고르면 GenRank.com API v2 데이터로 진단 → 처방 → 체크까지 이어 줍니다.

① 이번 주 할 일 — 내 브랜드(기본 1위)와 경쟁 브랜드(기본 2위)를 비교해, 경쟁 브랜드 답변에만 인용된 출처와 업종 상위 브랜드가 함께 인용된 출처를 체크리스트로 만듭니다. 항목마다 이유, 근거 숫자(응답 그대로), 대표 페이지, 할 일(Cite-Map 해석)이 붙고, 체크는 측정 주 단위로 저장됩니다. 새 측정 주가 들어오면 새 목록을 만들고, Markdown·CSV로 내보낼 수 있습니다.
② 격차 진단 — 경쟁 브랜드에만 인용된 출처에서 거꾸로 "이번 주 우선 공략 3곳"을 고릅니다. 조건 4개(답변 수, 질문 수, 함께 인용한 AI 수, 이번 주 카테고리 인용 순위)와 충족 여부를 화면에 그대로 적고, 숫자가 같으면 순서를 지어내지 않습니다. 두 브랜드 출처를 나란히 놓은 1:1 역산표(overview.sources, 최근 4주 / citations, 이번 주), 최근 4주 순위 추세와 출처 쏠림(overview.trend·sources), AI 서비스별 언급 차이(matrix), 웹사이트의 robots.txt·sitemap·llms.txt와 닫힌 AI 크롤러(entity.site)를 이어서 봅니다. 공략 브리프(Markdown)·robots.txt 줄·비교 주소를 복사하고, A4 진단 리포트로 인쇄하거나 PDF로 저장할 수 있습니다.
③ 질문 — GenRank.com이 이 업종에 묻는 질문별 두 브랜드의 포함률·평균 순위
④ 인용 출처·AI별 언급·순위 변동·한·영 비교 — 1차 버전의 출처 역산 화면

업종·브랜드·질문마다 GenRank.com 원본 페이지로 연결하고, 데이터 옆과 하단에 "출처: GenRank.com"·측정 주·방법론 버전을 표시합니다. 업종별 주소(/c/업종, /e/브랜드, /c/업종/q/질문)가 있고, 홈과 업종 561개는 첫 HTML에 내용·title·description·og:image가 들어 있습니다. API 키는 Cloudflare Pages Functions 서버에서만 쓰며(공식 API v2 GET만 호출, 경로·파라미터 화이트리스트), 서버·브라우저 캐시로 호출 한도를 아낍니다. 휴대폰(360px~)에서도 읽고 누를 수 있습니다.

사용한 API: GET /categories, /categories/{key}/rankings, /matrix, /citations, /graph, /questions, /history, /entities/{id}/overview, /models (language=ko, en)
AI 코딩 도구: Claude Code로 코드 대부분을 작성했고, 저장소 소유자가 설계·검토·배포했습니다(README에 범위 명시).
```

## 제출 전 체크리스트

- [ ] 배포 주소가 시크릿 창에서 열림, 「예시 데이터」 배너 없음
- [ ] 하단에 `출처: GenRank.com` + 측정 주 + 방법론 표시
- [x] 커밋 주소가 실제 `main` 커밋을 가리키고 로그인 없이 열림 (`4d96f80861076d5dd0d1c571e4e54a140ccfc6da`)
- [x] 공개 데모 영상 URL이 로그인 없이 열림 (`docs/cite-map-demo.mp4` 및 Release `v1.0.0` 첨부)
- [x] 3차 고도화(`feat/award-polish`, PR #6) 머지·배포 완료 — ②의 제출 커밋 주소를 새 `main` 커밋으로 교체
- [ ] 데모 영상은 치명적 5건 버전 화면 기준이라 새 격차 진단 장면(우선 공략 3곳·1:1 역산표·인쇄 리포트)과 다릅니다. 마감 전 여유가 있으면 재촬영 권장
- [ ] 저장소·README·코드에 API 키 없음
- [ ] README에 AI 코딩 도구 사용 범위 명시
- [ ] 질문 탭이 실제 `/categories/{key}/questions` 응답으로 열림(이 라우트는 이번 배포에서 처음 켜짐)
- [ ] 카테고리 스냅샷이 최신 측정 주인지(`npm run snapshot` 후 커밋)
