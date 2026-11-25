import { useLayoutEffect, useRef } from 'react'
import { prefersReducedMotion } from '../../lib/useCountUp.js'
import BackChip from '../game/BackChip.jsx'

export default function CommunityGallery({ previewRef, place, count, onBack, children }) {
  const pageRef = useRef(null)
  const animationRef = useRef(null)
  const returning = useRef(false)

  useLayoutEffect(() => {
    const page = pageRef.current
    page.focus({ preventScroll: true })
    const book = page.getBoundingClientRect()
    page.style.setProperty('--book-top', `${book.top + window.scrollY}px`)
    if (!page.animate || prefersReducedMotion()) return

    const preview = previewRef.current.getBoundingClientRect()
    const edges = [preview.top - book.top, book.right - preview.right, book.bottom - preview.bottom, preview.left - book.left]
    const inset = edges.map((edge) => `${Math.max(0, edge)}px`).join(' ')
    const animation = page.animate(
      [{ clipPath: `inset(${inset} round 18px)` }, { clipPath: 'inset(0 round 21px)' }],
      { duration: 300, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'both' },
    )
    animationRef.current = animation
    return () => {
      animation.onfinish = null
      animation.cancel()
      animationRef.current = null
    }
  }, [previewRef])

  function goBack() {
    if (returning.current) return
    returning.current = true
    const animation = animationRef.current
    if (animation && !prefersReducedMotion()) {
      animation.onfinish = onBack
      animation.reverse()
    } else {
      onBack()
    }
  }

  return (
    <section
      ref={pageRef} tabIndex={-1} aria-labelledby="citizen-gallery-title"
      onKeyDown={(event) => { if (event.key === 'Escape') goBack() }}
      className="absolute inset-0 z-0 flex flex-col overflow-clip rounded-[21px] bg-cream text-ink outline-none"
    >
      <div className="flex h-full min-h-[22rem] max-h-[calc(100dvh-var(--book-top)-var(--park-bottom))] flex-col">
        <header className="sticky top-0 z-10 flex shrink-0 items-center gap-3 border-b-2 border-divider bg-cream px-[15px] py-3">
          <BackChip onClick={goBack}>뒤로 가기</BackChip>
          <div className="min-w-0 flex-1">
            <h1 id="citizen-gallery-title" className="font-jua text-[26px] leading-7">시민기록</h1>
            <p className="flex justify-between gap-2 text-xs font-bold text-forest">
              <span className="truncate">{place}</span><span className="shrink-0">{count}</span>
            </p>
          </div>
        </header>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-[15px] py-3">
          {children}
        </div>
      </div>
    </section>
  )
}
