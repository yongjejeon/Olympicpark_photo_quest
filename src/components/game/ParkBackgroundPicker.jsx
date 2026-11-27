import { useEffect, useRef } from 'react'
import { DEFAULT_BACKGROUND } from '../../lib/parkBackgrounds.js'
import { BackgroundArtwork } from './CustomizationPreview.jsx'
import Icon from './Icon.jsx'

export default function ParkBackgroundPicker({ items, backgroundId, onSelect }) {
    const picker = useRef(null)
    const trigger = useRef(null)
    const options = [DEFAULT_BACKGROUND, ...items.filter((item) => item.category === 'background')]
    const selected = options.find((item) => item.id === backgroundId) ?? DEFAULT_BACKGROUND

    useEffect(() => {
        const details = picker.current
        function dismissOutside(event) {
            if (details.open && !details.contains(event.target)) details.open = false
        }
        document.addEventListener('pointerdown', dismissOutside)
        return () => document.removeEventListener('pointerdown', dismissOutside)
    }, [])

    function close() {
        picker.current.open = false
        trigger.current.focus({ preventScroll: true })
    }

    return (
        <details ref={picker} className="group relative" onKeyDown={(event) => {
            if (event.key === 'Escape' && picker.current.open) close()
        }} onBlur={(event) => {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
        }}>
            <summary ref={trigger} aria-label={`공원 배경 선택, 현재 ${selected.name}`}
                className="flex h-11 cursor-pointer list-none items-center gap-2 rounded-game border-2 border-line bg-cream pl-1.5 pr-3 font-jua text-lg shadow-game focus-visible:outline-2 focus-visible:outline-forest [&::-webkit-details-marker]:hidden">
                <span aria-hidden="true" className="size-8 overflow-hidden rounded-[10px] border border-divider">
                    <BackgroundArtwork id={selected.id} name={selected.name} />
                </span>
                공원 배경
                <Icon name="arrow" size={15} className="rotate-90 motion-safe:transition-transform group-open:-rotate-90" />
            </summary>
            <div role="group" aria-label="보유한 공원 배경"
                className="absolute left-0 top-full mt-2 max-h-[50dvh] w-56 overflow-y-auto overscroll-contain rounded-game border-2 border-line bg-cream p-1.5 shadow-game">
                {options.map((item) => (
                    <button key={item.id ?? 'default'} type="button" aria-pressed={item.id === selected.id}
                        data-background-option={item.id ?? 'default'} onClick={() => { onSelect(item.id); close() }}
                        className="flex min-h-12 w-full items-center gap-2 rounded-xl px-2 py-1 text-left font-jua text-base hover:bg-tab focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-forest aria-pressed:bg-mint aria-pressed:text-forest">
                        <span aria-hidden="true" className="h-9 w-12 shrink-0 overflow-hidden rounded-lg">
                            <BackgroundArtwork id={item.id} name={item.name} />
                        </span>
                        {item.name}
                        {item.id === selected.id && <span aria-hidden="true" className="ml-auto">✓</span>}
                    </button>
                ))}
                {options.length === 1 && <p className="px-2 py-1.5 text-xs text-moss">다른 계절은 상점에서 구매할 수 있어요.</p>}
            </div>
        </details>
    )
}
