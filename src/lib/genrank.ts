// GenRank.com 공개 페이지 주소(ko-kr). 데이터를 보여 주는 곳마다 원본 페이지로 연결한다.
const BASE = 'https://www.genrank.com/ko-kr';

export const grCategoryUrl = (key: string) => `${BASE}/c/${encodeURIComponent(key)}`;
export const grEntityUrl = (slug: string) => `${BASE}/e/${encodeURIComponent(slug)}`;
export const grQuestionUrl = (slug: string) => `${BASE}/q/${encodeURIComponent(slug)}`;
