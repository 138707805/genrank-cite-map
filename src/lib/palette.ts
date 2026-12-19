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

export const fmt = (n: number) => n.toLocaleString('ko-KR');
export const pct = (n: number | null) => (n === null ? '—' : `${n.toFixed(1)}%`);
