import { useEffect, useRef } from 'react'

/**
 * 이 화면에서 다른 화면으로 가는 링크를 누르면 바로 가지 않고 onAttempt(가려던 주소)를 부른다.
 * (예: 결과 화면에서 공유를 고르지 않고 떠나려 할 때 "기록으로 남길까요?" 묻기)
 *
 * 앱이 BrowserRouter라 React Router의 useBlocker를 쓸 수 없어서, 화면 안의 링크(<a href>) 누름을 가로챈다.
 * 탭바, 뒤로 칩, 코인 칩, 앨범 링크 등 모든 <Link>가 해당된다. 직접 navigate하는 버튼은 onAttempt를 직접 부른다.
 * 한계: 휴대폰·브라우저의 뒤로 가기는 막지 않는다.
 * @param {boolean} active  true일 때만 가로챈다
 * @param {(to: string) => void} onAttempt
 */
export function useLeaveGuard(active, onAttempt) {
  const attemptRef = useRef(onAttempt)
  attemptRef.current = onAttempt

  useEffect(() => {
    if (!active) return undefined
    function onClick(event) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = event.target.closest?.('a[href]')
      if (!link || link.target === '_blank' || link.closest('[role="dialog"]')) return
      const url = new URL(link.href, window.location.href)
      if (url.origin !== window.location.origin) return
      const to = url.pathname + url.search + url.hash
      if (to === window.location.pathname + window.location.search + window.location.hash) return
      event.preventDefault()
      event.stopPropagation()
      attemptRef.current(to)
    }
    // 캡처 단계에서 받아야 React Router의 Link보다 먼저 막을 수 있다
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [active])
}
