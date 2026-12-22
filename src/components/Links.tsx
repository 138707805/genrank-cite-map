import { Fragment, type ReactNode } from 'react';
import { grEntityUrl } from '../lib/genrank';
import { useClient } from '../lib/hooks';
import { onAppLinkClick, routeHref, useRouteApi, type Route } from '../lib/route';

const LINK = 'underline decoration-ink-300 decoration-1 hover:decoration-accent-600 hover:text-accent-800';

/** GenRank.com 원본 페이지(새 탭) */
export function GrLink({ href, children, className = '' }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`${LINK} ${className}`}>
      {children}
      <span aria-hidden className="ml-0.5 text-[0.75em] text-ink-500">
        ↗
      </span>
      <span className="sr-only"> (GenRank.com에서 보기, 새 탭)</span>
    </a>
  );
}

/** 브랜드 이름 → GenRank.com 브랜드 페이지. 예시 데이터의 가상 slug는 링크하지 않는다. */
export function BrandName({ name, slug, className = '' }: { name: string; slug?: string | null; className?: string }) {
  const { mode } = useClient();
  if (!slug || mode === 'sample') return <span className={className}>{name}</span>;
  return (
    <GrLink href={grEntityUrl(slug)} className={className}>
      {name}
    </GrLink>
  );
}

/** 좁은 칸에서 도메인이 글자 중간이 아니라 점 뒤에서 줄바꿈되게 */
export function Domain({ name }: { name: string }) {
  return (
    <>
      {name.split(/(?<=\.)/).map((part, i) => (
        <Fragment key={i}>
          {i > 0 && <wbr />}
          {part}
        </Fragment>
      ))}
    </>
  );
}

/** 앱 안 이동(pushState). 새 탭 열기는 브라우저 기본 동작 유지 */
export function AppLink({ to, children, className = '' }: { to: Route; children: ReactNode; className?: string }) {
  const { navigate } = useRouteApi();
  return (
    <a href={routeHref(to)} onClick={(e) => onAppLinkClick(e, navigate, to)} className={className || LINK}>
      {children}
    </a>
  );
}
