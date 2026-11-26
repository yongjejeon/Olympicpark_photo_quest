import { useEffect, useRef, useState } from 'react'
import CategoryTabs from './CategoryTabs.jsx'
import { ItemArtwork } from './CustomizationPreview.jsx'

const tabs = [{ id: 'park', label: '공원 장식' }, { id: 'character', label: '호야 꾸미기' }]
const types = { hat: '모자', clothes: '옷', accessory: '소품' }

export default function DecorationTray({ tab, onTab, items, state, selectedId, onSelect, onPlace, onEquip, onDragStart }) {
    const [type, setType] = useState('hat')
    const selectedButton = useRef(null)
    const park = tab === 'park'
    const list = items.filter((item) => park ? item.category === 'landmark' : item.type === type)
    const placement = state.home[selectedId]
    const selected = items.find((item) => item.id === selectedId)
    useEffect(() => {
        selectedButton.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }, [selectedId])

    return (
        <section aria-label="꾸미기 도구" className="flex h-full flex-col gap-1 rounded-[23px] border-2 border-line bg-cream px-2.5 py-1.5 shadow-panel motion-safe:animate-rise-in">
            <CategoryTabs options={tabs} value={tab} onChange={onTab} label="꾸미기 종류" />
            {list.length ? (
                <div key={park ? 'park' : type} aria-label="보유 아이템" className="flex min-h-0 flex-1 items-stretch gap-1.5 overflow-x-auto overscroll-x-contain px-0.5 py-0.5">
                    {list.map((item) => {
                        const active = park ? Boolean(state.home[item.id]) : state.character[type] === item.id
                        const chosen = park ? selectedId === item.id : active
                        return (
                            <button key={item.id} type="button" data-item-id={item.id} aria-pressed={chosen} ref={park && chosen ? selectedButton : null}
                                className={`relative flex w-[68px] shrink-0 select-none flex-col items-center rounded-[12px] border px-1 py-0.5 ${park ? 'touch-pan-x cursor-grab' : ''} ${chosen ? 'border-forest bg-mint ring-1 ring-forest' : 'border-divider bg-white'}`}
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
            {park && placement && selected ? (
                <div className="flex h-7 shrink-0 items-center gap-2 border-t border-divider pt-0.5">
                    <span className="rounded-full bg-mint px-2 font-num text-xs tabular-nums text-forest">{Math.round(placement.scale * 100)}%</span>
                    <p className="flex-1 text-xs text-moss">모서리를 끌어 크기를 조절해요.</p>
                    <button type="button" aria-label={selected.name + ' 배치 해제'} onClick={() => onPlace(selected.id, null)}
                        className="min-h-8 shrink-0 rounded-full px-1 font-jua text-sm text-forest">보관</button>
                </div>
            ) : park ? (
                list.length > 0 && <p className="flex h-7 shrink-0 items-center justify-center text-xs text-moss">장식을 공원으로 끌어 놓으세요.</p>
            ) : (
                <div role="group" aria-label="캐릭터 아이템 종류" className="flex h-8 shrink-0 items-center gap-1 border-t border-divider pt-1">
                    {Object.entries(types).map(([id, label]) => (
                        <button key={id} type="button" aria-pressed={type === id} onClick={() => setType(id)}
                            className={`min-h-7 rounded-full px-3 font-jua text-sm ${type === id ? 'bg-mint text-forest' : 'text-moss'}`}>{label}</button>
                    ))}
                    {state.character[type] && <button type="button" onClick={() => onEquip(type, null)} className="ml-auto min-h-7 px-1 font-jua text-sm text-forest">착용 해제</button>}
                </div>
            )}
        </section>
    )
}
