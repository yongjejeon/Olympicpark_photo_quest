import { useEffect, useId, useRef, useState } from 'react'
import { CHARACTER_TYPES } from '../../lib/customization.js'
import { items as catalog } from '../../lib/items.js'
import CategoryTabs from './CategoryTabs.jsx'
import { ItemArtwork } from './CustomizationPreview.jsx'

const exampleLandmarks = catalog.filter((item) => item.category === 'landmark').sort((a, b) => a.price - b.price).slice(0, 3)
import Icon from './Icon.jsx'

const types = { all: '전체', hat: '모자', clothes: '옷', accessory: '소품' }

function DecorationTabs({ tab, onTab, type, onType, onUnequip }) {
    const [open, setOpen] = useState(false)
    const menuId = useId()
    const pickerRef = useRef(null)
    const wardrobeTabRef = useRef(null)

    useEffect(() => {
        if (!open) return
        const picker = pickerRef.current
        function dismissOutside(event) {
            if (!picker.contains(event.target)) setOpen(false)
        }
        document.addEventListener('pointerdown', dismissOutside)
        return () => document.removeEventListener('pointerdown', dismissOutside)
    }, [open])

    function close() {
        setOpen(false)
        wardrobeTabRef.current?.focus({ preventScroll: true })
    }

    function selectTab(next) {
        if (next === 'character' && tab === next) {
            setOpen((previous) => !previous)
            return
        }
        setOpen(false)
        onType('all')
        onTab(next)
    }

    const tabs = [
        { id: 'park', label: '공원 장식' },
        {
            id: 'character',
            label: <span className="relative whitespace-nowrap">호야 꾸미기
                {tab === 'character' && <Icon name="arrow" size={13}
                    className={`absolute left-full top-1/2 ml-1 -translate-y-1/2 motion-safe:transition-transform ${open ? '-rotate-90' : 'rotate-90'}`} />}
            </span>,
            buttonProps: {
                ref: wardrobeTabRef, 'aria-expanded': tab === 'character' ? open : undefined, 'aria-controls': menuId,
                'aria-description': tab === 'character' ? `다시 누르면 종류 목록이 열려요. 현재 ${types[type]}` : undefined,
            },
        },
    ]
    return (
        <div ref={pickerRef} className="relative shrink-0 touch-manipulation"
            onKeyDown={(event) => {
                if (event.key === 'Escape' && open) {
                    event.preventDefault()
                    close()
                }
            }}
            onBlur={(event) => {
                if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false)
            }}>
            <CategoryTabs options={tabs} value={tab} onChange={selectTab} label="꾸미기 종류" />
            <div id={menuId} role="group" aria-label="캐릭터 아이템 종류" hidden={!open}
                className="absolute right-0 bottom-full z-20 mb-2 w-max max-w-full rounded-game border-2 border-line bg-cream p-1 shadow-game">
                <div className="grid grid-cols-4 gap-0.5">
                    {Object.entries(types).map(([id, label]) => (
                        <button key={id} type="button" aria-pressed={type === id} onClick={() => { onType(id); close() }}
                            className="min-h-11 min-w-11 rounded-xl px-2 font-jua text-base text-moss hover:bg-tab aria-pressed:bg-mint aria-pressed:text-forest">{label}</button>
                    ))}
                </div>
                {onUnequip && <button type="button" onClick={() => { onUnequip(); close() }}
                    className="mt-1 min-h-11 w-full border-t border-divider font-jua text-sm text-forest">착용 해제</button>}
            </div>
        </div>
    )
}

export default function DecorationTray({ tab, onTab, items, touring, state, selectedId, onSelect, onEquip, onDragStart }) {
    const [type, setType] = useState('all')
    const selectedButton = useRef(null)
    const park = tab === 'park'
    const owned = park ? items.filter((item) => item.category === 'landmark')
        : (type === 'all' ? CHARACTER_TYPES : [type]).flatMap((kind) => items.filter((item) => item.type === kind))
    const showExamples = touring && park && !owned.length
    const list = showExamples ? exampleLandmarks : owned
    useEffect(() => {
        selectedButton.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }, [selectedId])

    return (
        <section aria-label="꾸미기 도구" className="flex h-full flex-col gap-1 rounded-[23px] border-2 border-line bg-cream px-2.5 py-1.5 shadow-panel motion-safe:animate-rise-in">
            <DecorationTabs tab={tab} onTab={onTab} type={type} onType={setType}
                onUnequip={state.character[type] ? () => onEquip(type, null) : undefined} />
            {list.length ? (
                <div key={park ? 'park' : type} role="group" data-tour-target="items" aria-label={showExamples ? '예시 아이템' : '보유 아이템'} aria-description={park ? '장식을 공원으로 끌어 놓으세요.' : '착용 중인 카드를 다시 누르면 벗을 수 있어요.'}
                    className="flex min-h-0 flex-1 items-stretch gap-1.5 overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-[12px] p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {showExamples && <span className="self-center rounded-full bg-mint px-2 py-1 text-xs font-bold text-forest">예시</span>}
                    {list.map((item) => {
                        const active = park ? Boolean(state.home[item.id]) : state.character[item.type] === item.id
                        const chosen = park ? selectedId === item.id : active
                        return (
                            <button key={item.id} type="button" data-item-id={item.id} aria-pressed={chosen} ref={park && chosen ? selectedButton : null}
                                className={`relative flex w-[84px] shrink-0 select-none flex-col items-center rounded-[12px] border px-1 py-0.5 ${park ? 'touch-pan-x cursor-grab' : ''} ${chosen ? 'border-forest bg-mint ring-1 ring-forest' : 'border-divider bg-white'}`}
                                onPointerDown={park ? (e) => onDragStart(e, item.id, state.home[item.id]?.scale ?? 1, false) : undefined}
                                onClick={() => park ? onSelect(item.id) : onEquip(item.type, active ? null : item.id)}>
                                <span className="relative min-h-0 w-full flex-1"><ItemArtwork item={item} /></span>
                                <span className="w-full truncate font-jua text-[12px] leading-4">{item.name}</span>
                                {active && <span className="absolute right-0.5 top-0.5 rounded-full bg-forest px-1 text-[9px] font-bold text-white"><span aria-hidden="true">✓</span><span className="sr-only">{park ? '배치 중' : '착용 중'}</span></span>}
                            </button>
                        )
                    })}
                </div>
            ) : (
                <p data-tour-target="items" className="flex flex-1 items-center justify-center text-center text-sm font-bold text-moss">
                    {park || type === 'all' ? '아직 보유한 아이템이 없어요' : `${types[type]} 아이템이 아직 없어요`}
                </p>
            )}
        </section>
    )
}
