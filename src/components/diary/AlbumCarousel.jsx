import { Children, useRef, useState } from 'react'
import Icon from '../game/Icon.jsx'
import PillButton from '../game/PillButton.jsx'

const CARDS_PER_PAGE = 4

export default function AlbumCarousel({ children }) {
  const cards = Children.toArray(children)
  const pageCount = Math.ceil(cards.length / CARDS_PER_PAGE)
  const [page, setPage] = useState(0)
  const trackRef = useRef(null)

  function goToPage(index) {
    const track = trackRef.current
    track.scrollTo({ left: index * track.clientWidth })
  }

  function updatePage(event) {
    const { scrollLeft, clientWidth } = event.currentTarget
    const index = Math.round(scrollLeft / clientWidth)
    setPage(Math.max(0, Math.min(index, pageCount - 1)))
  }

  return (
    <section aria-label="장소 앨범 페이지" className="mt-5 min-w-0">
      <div
        ref={trackRef} onScroll={updatePage}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain motion-safe:scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {Array.from({ length: pageCount }, (_, index) => (
          <ul
            key={index} aria-label={`앨범 ${index + 1}페이지`} inert={index !== page}
            className="grid w-full shrink-0 snap-start snap-always grid-cols-2 content-start gap-x-[14px] gap-y-5 px-0.5 pb-1 pt-0.5"
          >
            {cards.slice(index * CARDS_PER_PAGE, (index + 1) * CARDS_PER_PAGE)}
          </ul>
        ))}
      </div>
      {pageCount > 1 && (
        <div className="mt-1 flex items-center justify-center gap-3">
          <PillButton aria-label="이전 페이지" disabled={page === 0} onClick={() => goToPage(page - 1)} className="min-h-11 min-w-11 justify-center">
            <Icon name="back" size={18} />
          </PillButton>
          <span aria-live="polite" aria-atomic="true" className="min-w-[5ch] text-center font-num text-sm font-bold tabular-nums text-forest">
            {page + 1} / {pageCount}<span className="sr-only"> 페이지</span>
          </span>
          <PillButton aria-label="다음 페이지" disabled={page === pageCount - 1} onClick={() => goToPage(page + 1)} className="min-h-11 min-w-11 justify-center">
            <Icon name="arrow" size={18} />
          </PillButton>
        </div>
      )}
    </section>
  )
}
