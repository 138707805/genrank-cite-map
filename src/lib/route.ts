// 주소 구조: /  ·  /r/{동네}·/r/{동네}/{업종}  ·  /c/{key}?view=&me=&vs=  ·  /c/{key}/q/{질문 slug}  ·  /e/{브랜드 slug}
// 예전 주소 ?cat=&view= 도 그대로 열리고, 열리면 새 주소로 바꿔 적는다(replaceState).
import { createContext, useCallback, useContext, useEffect, useState, type MouseEvent } from 'react';

export type View = 'notes' | 'gap' | 'ai' | 'citations' | 'questions' | 'compare' | 'trend';
export const VIEWS: View[] = ['notes', 'gap', 'ai', 'citations', 'questions', 'compare', 'trend'];
export const DEFAULT_VIEW: View = 'notes';

export type Route =
  | { page: 'home' }
  | { page: 'region'; slug: string; cat: string | null }
  | { page: 'category'; cat: string; view: View; me: string | null; vs: string | null; q: string | null }
  | { page: 'entity'; slug: string };

export type RegionRoute = Extract<Route, { page: 'region' }>;
export type CategoryRoute = Extract<Route, { page: 'category' }>;

export const regionRoute = (slug: string, cat: string | null = null): Route => ({ page: 'region', slug, cat });

const REGION_SLUG = /^[a-z0-9-]{1,60}$/;

const KEY = /^[a-z0-9-]{1,80}$/;
const ID = /^[A-Za-z0-9_-]{1,120}$/;
const okSlug = (s: string | undefined) => (s && s.length <= 160 && !/[/?#\\]/.test(s) ? s : null);
const okId = (s: string | null) => (s && ID.test(s) ? s : null);
const decode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

export function categoryRoute(cat: string, opts: Partial<{ view: View; me: string | null; vs: string | null; q: string | null }> = {}): CategoryRoute {
  return { page: 'category', cat, view: opts.view ?? DEFAULT_VIEW, me: opts.me ?? null, vs: opts.vs ?? null, q: opts.q ?? null };
}

export function parseRoute(pathname: string, search: string): Route {
  const p = new URLSearchParams(search);
  const view = (VIEWS as string[]).includes(p.get('view') ?? '') ? (p.get('view') as View) : DEFAULT_VIEW;
  const parts = pathname.split('/').filter(Boolean).map(decode);
  if (parts[0] === 'r' && parts[1] && REGION_SLUG.test(parts[1])) {
    return regionRoute(parts[1], parts[2] && KEY.test(parts[2]) ? parts[2] : null);
  }
  if (parts[0] === 'c' && parts[1] && KEY.test(parts[1])) {
    const q = parts[2] === 'q' ? okSlug(parts[3]) : null;
    return categoryRoute(parts[1], { view: q ? 'questions' : view, me: okId(p.get('me')), vs: okId(p.get('vs')), q });
  }
  if (parts[0] === 'e' && okSlug(parts[1])) return { page: 'entity', slug: parts[1] };
  const legacy = p.get('cat');
  if (legacy && KEY.test(legacy)) return categoryRoute(legacy, { view, me: okId(p.get('me')), vs: okId(p.get('vs')) });
  return { page: 'home' };
}

export function routeHref(r: Route): string {
  if (r.page === 'home') return '/';
  if (r.page === 'region') return `/r/${r.slug}${r.cat ? `/${r.cat}` : ''}`;
  if (r.page === 'entity') return `/e/${encodeURIComponent(r.slug)}`;
  const path = `/c/${r.cat}${r.view === 'questions' && r.q ? `/q/${encodeURIComponent(r.q)}` : ''}`;
  const p = new URLSearchParams();
  if (r.view !== DEFAULT_VIEW && !(r.view === 'questions' && r.q)) p.set('view', r.view);
  if (r.me) p.set('me', r.me);
  if (r.vs) p.set('vs', r.vs);
  const qs = p.toString();
  return qs ? `${path}?${qs}` : path;
}

/** 공유 주소: 저장된 비교쌍·기본값까지 me·vs로 적어, 받은 사람도 같은 화면을 본다. 예시 모드면 sample=1 유지 */
export function shareUrl(origin: string, r: CategoryRoute, me: string | null, vs: string | null, sample = false): string {
  const u = new URL(routeHref({ ...r, me: me ?? r.me, vs: vs ?? r.vs }), origin);
  if (sample) u.searchParams.set('sample', '1');
  return u.href;
}

export interface RouteApi {
  route: Route;
  /** push: 뒤로가기로 돌아올 수 있음(카테고리·브랜드 선택), replace: 섹션 전환 */
  navigate: (next: Route, mode?: 'push' | 'replace') => void;
}

export const RouteContext = createContext<RouteApi>({ route: { page: 'home' }, navigate: () => undefined });
export const useRouteApi = () => useContext(RouteContext);

export function useRoute(): RouteApi {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.pathname, window.location.search));
  useEffect(() => {
    // 예전 ?cat= 주소는 새 주소로 정리
    const href = routeHref(route);
    if (href !== window.location.pathname + window.location.search) window.history.replaceState(null, '', href);
    const onPop = () => setRoute(parseRoute(window.location.pathname, window.location.search));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const navigate = useCallback((next: Route, mode: 'push' | 'replace' = 'push') => {
    const href = routeHref(next);
    if (mode === 'push') window.history.pushState(null, '', href);
    else window.history.replaceState(null, '', href);
    setRoute(next);
  }, []);
  return { route, navigate };
}

/** 같은 앱 안 이동: 새 탭(⌘/Ctrl·가운데 클릭)은 브라우저에 맡기고, 일반 클릭만 pushState */
export function onAppLinkClick(e: MouseEvent<HTMLAnchorElement>, navigate: RouteApi['navigate'], to: Route) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  navigate(to, 'push');
  window.scrollTo?.({ top: 0 });
}
