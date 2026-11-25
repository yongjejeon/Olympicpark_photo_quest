import { useEffect, useRef } from 'react'
import { formatPhotoDate, formatPhotoTime } from '../../lib/missionPhotos.js'
import Icon from '../game/Icon.jsx'

export default function CapturePicker({ entries, selected, onSelect }) {
  const pickerRef = useRef(null)
  const triggerRef = useRef(null)
  const selectedRef = useRef(null)

  useEffect(() => {
    const picker = pickerRef.current
    function dismissOutside(event) {
      if (picker.open && !picker.contains(event.target)) picker.open = false
    }
    document.addEventListener('pointerdown', dismissOutside)
    return () => document.removeEventListener('pointerdown', dismissOutside)
  }, [])

  function close() {
    pickerRef.current.open = false
    triggerRef.current.focus({ preventScroll: true })
  }

  function handleKey(event) {
    const picker = pickerRef.current
    if (event.key === 'Escape' && picker.open) {
      event.preventDefault()
      close()
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    if (!picker.open) {
      picker.open = true
      return
    }
    if (event.target === triggerRef.current) {
      selectedRef.current?.focus()
      return
    }
    const next = event.key === 'ArrowDown' ? event.target.nextElementSibling : event.target.previousElementSibling
    next?.focus()
  }

  return (
    <details
      ref={pickerRef} className="group relative w-full"
      onKeyDown={handleKey}
      onToggle={(event) => {
        if (event.currentTarget.open && document.activeElement === triggerRef.current) selectedRef.current?.focus()
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
      }}
    >
      <summary
        ref={triggerRef}
        className="flex min-h-11 w-60 max-w-full cursor-pointer list-none items-center gap-2.5 rounded-[15px] border-2 border-line bg-mint px-3 py-1.5 text-forest shadow-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest [&::-webkit-details-marker]:hidden"
      >
        <Icon name="camera" size={23} />
        <span className="flex-1 leading-tight">
          <span className="block text-[10px] font-bold">촬영 기록</span>
          <time dateTime={selected.capturedAt} className="block font-num text-[15px] font-extrabold tabular-nums text-ink">
            {formatPhotoDate(selected.capturedAt, true)}
          </time>
        </span>
        <Icon name="arrow" size={16} className="rotate-90 motion-safe:transition-transform group-open:-rotate-90" />
      </summary>
      <div role="group" aria-label="촬영 기록 선택" className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-[min(15rem,40dvh)] overflow-y-auto overscroll-contain rounded-[16px] border-2 border-line bg-cream p-1.5 shadow-game">
        {entries.map((item) => {
          const active = item.id === selected.id
          return (
            <button
              key={item.id} type="button" aria-pressed={active} ref={active ? selectedRef : undefined}
              onClick={() => { onSelect(item.id); close() }}
              className="flex min-h-11 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-left hover:bg-tab focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-forest aria-pressed:bg-mint"
            >
              <span aria-hidden="true" className={`grid size-[18px] shrink-0 place-items-center rounded-full border text-xs font-bold ${active ? 'border-forest bg-forest text-white' : 'border-divider bg-white'}`}>
                {active && '✓'}
              </span>
              <time dateTime={item.capturedAt} className="flex flex-1 flex-wrap items-baseline justify-between gap-x-2">
                <span className="text-[13px] font-bold text-ink">{formatPhotoDate(item.capturedAt)}</span>
                <span className="font-num text-sm font-extrabold tabular-nums text-forest">{formatPhotoTime(item.capturedAt)}</span>
              </time>
            </button>
          )
        })}
      </div>
    </details>
  )
}
