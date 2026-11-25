import { Children, useEffect, useRef, useState } from 'react'
import Icon from '../game/Icon.jsx'
import PillButton from '../game/PillButton.jsx'

export default function AlbumCarousel({ children, gallery = false, total, hasMore = false, onLoadMore, feedback }) {
  const cards = Children.toArray(children)
  const perPage = gallery ? 6 : 4
  // 아직 받을 사진이 있으면 마지막 장 다음으로도 넘길 수 있다.
  const pageCount = Math.ceil((cards.length + (hasMore ? 1 : 0)) / perPage)
  let totalPages = pageCount
  if (hasMore) totalPages = total == null ? '…' : Math.max(pageCount, Math.ceil(total / perPage))
  const [position, setPosition] = useState(0)
  const page = Math.min(position, Math.max(0, pageCount - 1))
  const trackRef = useRef(null)

  useEffect(() => {
    const track = trackRef.current
    let width = track.clientWidth
    let index = 0

    function syncPage() {
      if (!track.clientWidth) return
      if (width !== track.clientWidth) {
        width = track.clientWidth
        track.scrollTo({ left: index * width, behavior: 'instant' })
      }
      index = Math.max(0, Math.min(Math.round(track.scrollLeft / width), track.childElementCount - 1))
      setPosition(index)
    }

    const observer = new ResizeObserver(syncPage)
    observer.observe(track)
    track.addEventListener('scroll', syncPage, { passive: true })
    return () => {
      observer.disconnect()
      track.removeEventListener('scroll', syncPage)
    }
  }, [])

  useEffect(() => {
    if (hasMore && (page + 2) * perPage > cards.length) onLoadMore?.()
  }, [page, perPage, cards.length, hasMore, onLoadMore])

  function goToPage(index) {
    const track = trackRef.current
    if (index === 0 || index === pageCount - 1) track.focus({ preventScroll: true })
    track.scrollTo({ left: index * track.clientWidth })
  }

  return (
    <section aria-label={gallery ? '시민기록 페이지' : '장소 앨범 페이지'} className={gallery ? 'flex min-h-0 min-w-0 flex-1 flex-col' : 'mt-5 min-w-0'}>
      <div
        ref={trackRef} tabIndex={-1}
        className={`flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain motion-safe:scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${gallery ? 'min-h-0 flex-1' : ''}`}
      >
        {Array.from({ length: pageCount }, (_, index) => (
          <ul
            key={index} aria-label={`${gallery ? '시민기록' : '앨범'} ${index + 1}페이지`} inert={index !== page}
            className={`grid w-full shrink-0 snap-start snap-always grid-cols-2 px-0.5 pb-1 pt-0.5 ${gallery ? 'grid-rows-3 gap-2' : 'content-start gap-x-[14px] gap-y-5'}`}
          >
            {cards.slice(index * perPage, (index + 1) * perPage)}
          </ul>
        ))}
      </div>
      {hasMore && page === pageCount - 1 && feedback}
      {pageCount > 1 && (
        <div className="mt-1 flex shrink-0 items-center justify-center gap-3">
          <PillButton aria-label="이전 페이지" disabled={page === 0} onClick={() => goToPage(page - 1)} className="min-h-11 min-w-11 justify-center">
            <Icon name="back" size={18} />
          </PillButton>
          <span aria-live="polite" aria-atomic="true" className="min-w-[5ch] text-center font-num text-sm font-bold tabular-nums text-forest">
            {page + 1} / {totalPages}<span className="sr-only"> 페이지</span>
          </span>
          <PillButton aria-label="다음 페이지" disabled={page === pageCount - 1} onClick={() => goToPage(page + 1)} className="min-h-11 min-w-11 justify-center">
            <Icon name="arrow" size={18} />
          </PillButton>
        </div>
      )}
    </section>
  )
}
