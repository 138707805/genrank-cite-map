export function ModeBanner() {
  return (
    <aside aria-label="데이터 모드 안내">
      <div role="note" className="border-b border-amber-300 bg-amber-100 px-4 py-2 text-center text-sm font-medium text-amber-950">
        <strong>예시 데이터</strong> — 주소에 <code>?sample=1</code>이 있어 실제 GenRank.com API 응답 대신 예시 데이터를 표시합니다.{' '}
        <a href={window.location.pathname} className="underline underline-offset-2">
          실제 데이터로 보기
        </a>
      </div>
    </aside>
  );
}
