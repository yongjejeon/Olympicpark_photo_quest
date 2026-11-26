import { useEffect, useRef, useState } from 'react'
import CategoryTabs from './CategoryTabs.jsx'
import { ItemArtwork } from './CustomizationPreview.jsx'
import Icon from './Icon.jsx'

const tabs = [{ id: 'park', label: '공원 장식' }, { id: 'character', label: '호야 꾸미기' }]
const types = { hat: '모자', clothes: '옷', accessory: '소품' }

function WearableFilter({ type, onChange, onUnequip }) {
    const pickerRef = useRef(null)
    const triggerRef = useRef(null)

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

    return (
        <details ref={pickerRef} className="group relative shrink-0 touch-manipulation"
            onKeyDown={(event) => {
                if (event.key === 'Escape' && event.currentTarget.open) {
                    event.preventDefault()
                    close()
                }
            }}
            onBlur={(event) => {
                if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
            }}>
            <summary ref={triggerRef} aria-label={`아이템 종류 선택, 현재 ${types[type]}`}
                className="flex h-11 w-16 cursor-pointer list-none items-center justify-center gap-1 rounded-full border-2 border-line bg-mint font-jua text-base text-forest shadow-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest [&::-webkit-details-marker]:hidden">
                {types[type]} <Icon name="arrow" size={13} className="-rotate-90 motion-safe:transition-transform group-open:rotate-90" />
            </summary>
            <div role="group" aria-label="캐릭터 아이템 종류"
                className="absolute right-0 bottom-full z-20 mb-2 flex w-max items-center gap-0.5 rounded-game border-2 border-line bg-cream p-1 shadow-game">
                {Object.entries(types).map(([id, label]) => (
                    <button key={id} type="button" aria-pressed={type === id} onClick={() => { onChange(id); close() }}
                        className="min-h-11 min-w-11 rounded-xl px-2 font-jua text-base text-moss hover:bg-tab aria-pressed:bg-mint aria-pressed:text-forest">{label}</button>
                ))}
                {onUnequip && <button type="button" onClick={() => { onUnequip(); close() }}
                    className="ml-1 min-h-11 border-l border-divider px-2.5 font-jua text-sm text-forest">착용 해제</button>}
            </div>
        </details>
    )
}

export default function DecorationTray({ tab, onTab, items, state, selectedId, onSelect, onEquip, onDragStart }) {
    const [type, setType] = useState('hat')
    const selectedButton = useRef(null)
    const park = tab === 'park'
    const list = items.filter((item) => park ? item.category === 'landmark' : item.type === type)
    useEffect(() => {
        selectedButton.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }, [selectedId])

    return (
        <section aria-label="꾸미기 도구" className="flex h-full flex-col gap-1 rounded-[23px] border-2 border-line bg-cream px-2.5 py-1.5 shadow-panel motion-safe:animate-rise-in">
            <div className="flex shrink-0 items-center gap-1.5">
                <div className="min-w-0 flex-1"><CategoryTabs options={tabs} value={tab} onChange={onTab} label="꾸미기 종류" /></div>
                {!park && <WearableFilter type={type} onChange={setType}
                    onUnequip={state.character[type] ? () => onEquip(type, null) : undefined} />}
            </div>
            {list.length ? (
                <div key={park ? 'park' : type} role="group" aria-label="보유 아이템" aria-description={park ? '장식을 공원으로 끌어 놓으세요.' : undefined}
                    className="flex min-h-0 flex-1 items-stretch gap-1.5 overflow-x-auto overflow-y-hidden overscroll-x-contain p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {list.map((item) => {
                        const active = park ? Boolean(state.home[item.id]) : state.character[type] === item.id
                        const chosen = park ? selectedId === item.id : active
                        return (
                            <button key={item.id} type="button" data-item-id={item.id} aria-pressed={chosen} ref={park && chosen ? selectedButton : null}
                                className={`relative flex w-[84px] shrink-0 select-none flex-col items-center rounded-[12px] border px-1 py-0.5 ${park ? 'touch-pan-x cursor-grab' : ''} ${chosen ? 'border-forest bg-mint ring-1 ring-forest' : 'border-divider bg-white'}`}
                                onPointerDown={park ? (e) => onDragStart(e, item.id, state.home[item.id]?.scale ?? 1, false) : undefined}
                                onClick={() => park ? onSelect(item.id) : onEquip(type, active ? null : item.id)}>
                                <span className="relative min-h-0 w-full flex-1"><ItemArtwork item={item} /></span>
                                <span className="w-full truncate font-jua text-[12px] leading-4">{item.name}</span>
                                {active && <span className="absolute right-0.5 top-0.5 rounded-full bg-forest px-1 text-[9px] font-bold text-white"><span aria-hidden="true">✓</span><span className="sr-only">{park ? '배치 중' : '착용 중'}</span></span>}
                            </button>
                        )
                    })}
                </div>
            ) : (
                <p className="flex flex-1 items-center justify-center text-center text-sm font-bold text-moss">아직 보유한 아이템이 없어요</p>
            )}
        </section>
    )
}
