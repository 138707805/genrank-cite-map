// AI 서비스·출처 유형 고정 팔레트 (막대·점 표시용. 글자색은 항상 slate 계열로 대비 확보)

/** model_id·이름 → 사용자가 아는 서비스 이름과 고정 색. 순서 중요(gemini가 google보다 먼저). */
const SERVICES: [RegExp, string, string][] = [
  [/openai|chatgpt|\bgpt/i, 'ChatGPT', '#334155'],
  [/anthropic|claude/i, 'Claude', '#c2410c'],
  [/gemini/i, 'Gemini', '#2563eb'],
  [/naver.*(overview|brief)|브리핑/i, '네이버 AI 브리핑', '#16a34a'],
  [/naver.*(mode|tab)|ai탭/i, '네이버 AI탭', '#0f766e'],
  [/google.*overview|ai 개요/i, '구글 AI 개요', '#dc2626'],
  [/google.*mode|ai 모드/i, '구글 AI 모드', '#be185d'],
  [/copilot/i, 'Copilot', '#7c3aed'],
  [/perplexity/i, 'Perplexity', '#0891b2'],
];
const FALLBACK = ['#4f46e5', '#db2777', '#ca8a04', '#059669', '#9333ea', '#ea580c'];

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
  portal: { label: '포털', color: '#4f46e5' },
  social: { label: '소셜', color: '#db2777' },
  community: { label: '커뮤니티·블로그', color: '#059669' },
  directory: { label: '디렉터리', color: '#d97706' },
  shopping: { label: '쇼핑', color: '#ea580c' },
  media: { label: '뉴스·미디어', color: '#0284c7' },
  reference: { label: '백과·참고', color: '#7c3aed' },
  public: { label: '공공', color: '#0d9488' },
  other: { label: '기타', color: '#64748b' },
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

export const fmt = (n: number) => n.toLocaleString('ko-KR');
export const pct = (n: number | null) => (n === null ? '—' : `${n.toFixed(1)}%`);
