# 공모전 제출 초안 — 개발 트랙

> GenRank.com 개발·영상 공모전 2027 · 개발 트랙 · 참가 번호 0037 · 마감 2027-01-11 23:59 KST
> 이 문서는 제출 양식에 붙여 넣을 초안입니다. 최종 제출은 저장소 소유자가 직접 합니다.

## ① 배포 주소

```
https://genrank-cite-map.pages.dev
```

- 실제 GenRank.com API v2 데이터로 동작(서버 `/api/health` → `{"ok":true,"hasKey":true}`).
- 제출 직전 확인: 시크릿 창에서 열기 → 추천 업종 「치과」 선택 → 상단에 「예시 데이터」 배너가 없고, 하단에 `출처: GenRank.com · 측정 주 · 방법론`이 보이는지.

## ② GitHub 공개 저장소 커밋 주소

저장소: <https://github.com/138707805/genrank-cite-map> (public)

제출 형식(최종 `main` 커밋으로 교체):

```
https://github.com/138707805/genrank-cite-map/commit/<최종 main 커밋 SHA>
```

- 최종 SHA 확인: 저장소 첫 화면의 최신 커밋, 또는 `git rev-parse origin/main`.
- 이 PR이 병합되면 그 병합 커밋이 최신 `main` 커밋이 됩니다. 제출 후에 커밋을 더 올리면 제출한 주소와 달라지므로, 마지막 병합 뒤에 주소를 적습니다.

## ③ 작품 이름과 설명

**작품 이름**

```
Cite-Map — AI 출처 역산기
```

**한 줄 설명**

```
내 업종이 ChatGPT·네이버 AI·Claude·Gemini·구글 AI 개요 추천 1~5위에 오르려면 어디에 글을 써야 할지, GenRank.com 데이터로 AI가 인용한 출처를 거꾸로 찾아 보여 주는 도구
```

**작품 설명**

```
1인 앱 개발자·동네 가게 사장님·마케터가 "내 업종·브랜드가 AI 추천 1~5위에 오르려면 어디에 글을 써야 할지"를 정할 때 여는 도구입니다.

지금은 어떤 매체·블로그·커뮤니티에 콘텐츠를 올려야 AI 추천에 뜨는지 감으로 고민하고, AI 서비스마다 추천이 어떻게 다른지 일일이 물어봐야 합니다. Cite-Map은 업종을 고르면 GenRank.com API v2 데이터로 다음을 한 화면에 보여 줍니다.

① AI별 추천 지형 — AI 서비스 6곳이 각각 어떤 브랜드를 가장 많이 언급하는지(matrix의 mentions/trials), 서비스마다 1위가 같은지 갈리는지
② 인용 출처 역산 — 종합 1~3위 브랜드가 어떤 매체·블로그·커뮤니티(도메인)와 함께 인용됐는지(citations·graph), 그리고 "어디부터 써야 할까" 출처 우선순위와 AI 서비스별 주요 출처
③ 언어권 온도차 — 같은 업종의 한국어(주간)와 영어/북미(월간) 인덱스 상위 브랜드 비교
④ 주간 순위 변동 — 지난주 대비 ▲/▼/NEW와 최근 8주 순위 추이

화면의 숫자와 순위는 GenRank.com API 응답을 그대로 쓰고, 비율은 계산식을 함께 적었습니다. 모든 화면 하단에 "출처: GenRank.com"과 측정 주·방법론 버전을 표시합니다. API 키는 Cloudflare Pages Functions 서버에서만 쓰며(공식 API v2 GET만 호출, 경로·파라미터 화이트리스트), 서버 에지 캐시와 브라우저 캐시로 호출 한도를 아낍니다. 모바일(360px~)에서도 읽고 누를 수 있습니다.

사용한 API: GET /categories, /categories/{key}/rankings, /matrix, /citations, /graph, /history, /models (language=ko, en)
AI 코딩 도구: Claude Code로 코드 대부분을 작성했고, 저장소 소유자가 설계·검토·배포했습니다(README에 범위 명시).
```

## 제출 전 체크리스트

- [ ] 배포 주소가 시크릿 창에서 열림, 「예시 데이터」 배너 없음
- [ ] 하단에 `출처: GenRank.com` + 측정 주 + 방법론 표시
- [ ] 커밋 주소가 최신 `main` 커밋을 가리키고 로그인 없이 열림
- [ ] 저장소·README·코드에 API 키 없음
- [ ] README에 AI 코딩 도구 사용 범위 명시
