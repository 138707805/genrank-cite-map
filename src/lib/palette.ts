// AI 서비스·출처 유형 고정 팔레트 (막대·점 표시용. 글자색은 항상 slate 계열로 대비 확보)

/** model_id·이름 → 사용자가 아는 서비스 이름과 고정 색. 순서 중요(gemini가 google보다 먼저). */
const SERVICES: [RegExp, string, string][] = [
  [/openai|chatgpt|\bgpt/i, 'ChatGPT', '#2f2a25'],
  [/anthropic|claude/i, 'Claude', '#c2410c'],
  [/gemini/i, 'Gemini', '#2b6cb0'],
  [/naver.*(overview|brief)|브리핑/i, '네이버 AI 브리핑', '#16a34a'],
  [/naver.*(mode|tab)|ai탭/i, '네이버 AI탭', '#0f766e'],
  [/google.*overview|ai 개요/i, '구글 AI 개요', '#dc2626'],
  [/google.*mode|ai 모드/i, '구글 AI 모드', '#be185d'],
  [/copilot/i, 'Copilot', '#5c6b73'],
  [/perplexity/i, 'Perplexity', '#0891b2'],
];
const FALLBACK = ['#3d5a80', '#b5446e', '#b7791f', '#3f7d20', '#7c6a46', '#c05621'];

export interface ServiceInfo {
  /** 서비스 이름(예: ChatGPT) */
  label: string;
  /** API가 준 측정 모델 이름(예: GPT-6 Luna). label과 같으면 빈 문자열 */
  model: string;
  color: string;
}

export function serviceInfo(s: { model_id: string; name?: string }, index = 0): ServiceInfo {
  const name = s.name ?? s.model_id;
  const hit = SERVICES.find(([re]) => re.test(`${s.model_id} ${name}`));
  if (!hit) return { label: name, model: '', color: FALLBACK[index % FALLBACK.length] };
  return { label: hit[1], model: name === hit[1] ? '' : name, color: hit[2] };
}

export const TYPE_META: Record<string, { label: string; color: string }> = {
  portal: { label: '포털', color: '#2f6b4f' },
  social: { label: '소셜', color: '#b5446e' },
  community: { label: '커뮤니티·블로그', color: '#3f7d20' },
  directory: { label: '디렉터리', color: '#b7791f' },
  shopping: { label: '쇼핑', color: '#c05621' },
  media: { label: '뉴스·미디어', color: '#2b6cb0' },
  reference: { label: '백과·참고', color: '#5c6b73' },
  public: { label: '공공', color: '#2c7a7b' },
  other: { label: '기타', color: '#8c8273' },
};

export const typeMeta = (type: string) => TYPE_META[type] ?? TYPE_META.other;

/** 출처 유형별 일반 가이드(GenRank.com 데이터가 아닌 Cite-Map의 해석) */
export const TYPE_ACTION: Record<string, string> = {
  portal: '포털 안의 블로그·카페·플레이스(지도)·뉴스에 후기와 업체 정보가 쌓이고 최신으로 유지되도록',
  social: '영상·SNS 콘텐츠로 실제 사용 장면 노출',
  community: '블로그·카페에 후기·비교 글이 쌓이도록',
  directory: '리뷰·예약·비교 플랫폼에 업체 정보 등록과 리뷰 관리',
  shopping: '앱마켓·쇼핑 상세 페이지 설명과 리뷰 관리',
  media: '언론 보도·보도자료로 공신력 있는 언급 확보',
  reference: '백과·참고 문서의 사실 정보가 정확한지 확인',
  public: '공공기관 등록·인증 정보 최신화',
  other: '대표 페이지를 열어 어떤 사이트(비교·순위 사이트, 공식 홈페이지 등)인지 확인하고, 그곳에 정확한 정보가 실리도록',
};

/** 출처 유형별 실행 순서(Cite-Map의 일반 가이드, 브리프 복사에 쓴다) */
export const TYPE_STEPS: Record<string, string[]> = {
  portal: ['포털에서 우리 업체 정보(주소·시간·가격)가 맞는지 확인하고 고치기', '대표 페이지와 같은 주제로 실제 이용 후기·사례 글 1편 올리기', '제목에 업종과 지역 또는 용도를 그대로 적기'],
  social: ['대표 페이지의 주제·형식을 먼저 보기', '실제 사용 장면을 담은 영상이나 게시물 1개 올리기', '설명란에 정식 상호·업종·공식 사이트 주소 적기'],
  community: ['대표 글에서 비교 기준(가격·후기·위치 등) 적어 두기', '운영 규칙을 지켜 직접 쓴 후기나 답변 1건 올리기(광고면 광고라고 밝히기)', '질문이 올라온 글에 사실 정보로 답하기'],
  directory: ['우리 업체가 등록돼 있는지 찾고, 없으면 등록 신청하기', '업종·주소·대표 서비스·사진을 최신으로 고치기', '최근 고객에게 리뷰를 부탁하고 기존 리뷰에 답글 달기'],
  shopping: ['상품·앱 설명 첫 문단에 용도와 대상을 분명히 적기', '최근 리뷰의 질문에 답글 달기', '상품명·규격 표기를 공식 사이트와 맞추기'],
  media: ['대표 기사에서 어떤 기준으로 업체를 소개했는지 보기', '숫자나 사례가 있는 보도자료 1건 준비하기', '기사를 쓴 매체·기자에게 정정 또는 추가 자료 보내기'],
  reference: ['문서에 적힌 우리 정보가 사실과 맞는지 확인하기', '틀린 곳은 공개된 근거와 함께 수정 요청하기', '근거로 쓸 공식 페이지를 우리 사이트에 만들어 두기'],
  public: ['공공기관 등록·인증·평가 정보가 최신인지 확인하기', '바뀐 정보는 담당 기관에 갱신 신청하기', '공식 사이트에서 해당 공공 페이지로 연결하기'],
  other: ['대표 페이지를 열어 비교·순위 사이트인지, 다른 업체의 공식 사이트인지 확인하기', '비교·순위 사이트면 등재 기준을 보고 정보 등록·수정 문의하기', '다른 업체의 공식 사이트면 그 페이지가 답하는 질문을 우리 사이트에서도 답하기'],
};
export const OWN_SITE_STEPS = ['고객이 자주 묻는 질문을 제목으로 쓴 FAQ 페이지 만들기', '첫 문단에 업종·지역·가격·대표 서비스를 글자로 적기(이미지 속 글자 말고)', '위 출처에 적힌 정보와 공식 사이트 정보가 같은지 맞추기'];

export const fmt = (n: number) => n.toLocaleString('ko-KR');
export const pct = (n: number | null) => (n === null ? '—' : `${n.toFixed(1)}%`);
