// AI 서비스·출처 유형 고정 팔레트 (막대·점 표시용. 글자색은 항상 slate 계열로 대비 확보)

const SURFACE_COLORS: [RegExp, string][] = [
  [/chatgpt|openai/i, '#334155'],
  [/claude/i, '#c2410c'],
  [/gemini/i, '#2563eb'],
  [/네이버.*브리핑|briefing/i, '#16a34a'],
  [/네이버|naver/i, '#0f766e'],
  [/구글|google/i, '#dc2626'],
  [/copilot/i, '#7c3aed'],
  [/perplexity/i, '#0891b2'],
];
const FALLBACK = ['#4f46e5', '#db2777', '#ca8a04', '#059669', '#9333ea', '#ea580c'];

export function surfaceColor(name: string, index = 0): string {
  return SURFACE_COLORS.find(([re]) => re.test(name))?.[1] ?? FALLBACK[index % FALLBACK.length];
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
  portal: '포털 뉴스·플레이스(지도) 정보를 최신으로 유지',
  social: '영상·SNS 콘텐츠로 실제 사용 장면 노출',
  community: '블로그·카페에 후기·비교 글이 쌓이도록',
  directory: '리뷰·예약·비교 플랫폼에 업체 정보 등록과 리뷰 관리',
  shopping: '앱마켓·쇼핑 상세 페이지 설명과 리뷰 관리',
  media: '언론 보도·보도자료로 공신력 있는 언급 확보',
  reference: '백과·참고 문서의 사실 정보가 정확한지 확인',
  public: '공공기관 등록·인증 정보 최신화',
  other: '공식 홈페이지에 핵심 정보를 명확하게 정리',
};

export const fmt = (n: number) => n.toLocaleString('ko-KR');
export const pct = (n: number | null) => (n === null ? '—' : `${n.toFixed(1)}%`);
