import peaceGate from '../../assets/images/landmark-peace-gate.svg'
import bgPark from '../../assets/images/bg-park.jpg'
import HoyaPlaceholder from './HoyaPlaceholder.jsx'
import Icon from './Icon.jsx'
import { HOME_SLOTS } from '../../lib/customization.js'

const slotNames = ['왼쪽 위', '오른쪽 위', '왼쪽 아래', '오른쪽 아래']
const slotPositions = ['left-[5%] top-[17%]', 'right-[5%] top-[17%]', 'left-[5%] bottom-[9%]', 'right-[5%] bottom-[9%]']
const typeNames = { hat: '모자', clothes: '옷', accessory: '소품', landmark: '장식' }

const shopArt = import.meta.glob('../../assets/images/shop/*.png', { eager: true, import: 'default' })

function artwork(item) {
    if (item?.image === 'landmark-peace-gate.svg') return peaceGate
    return shopArt[`../../assets/images/shop/${item?.image}`]
}

export function ItemArtwork({ item, className = '' }) {
    const src = artwork(item)
    if (src) {
        return (
            <span className={`relative block h-full w-full ${className}`}>
                {item.category === 'character' && <HoyaPlaceholder pose="dressing" className="absolute inset-0 size-full!" />}
                <img src={src} alt="" draggable={false} className="absolute inset-0 size-full object-contain" />
            </span>
        )
    }
    return (
        <span aria-hidden="true" className={`flex h-full w-full items-center justify-center rounded-xl border border-dashed border-line bg-cream/90 px-1 text-center font-jua text-xs text-moss ${className}`}>
            {item?.id === 'camera' ? <Icon name="camera" size={32} /> : item?.name || '빈 자리'}
        </span>
    )
}

export function CharacterPreview({ character, items, compact = false }) {
    const equipped = [character.clothes, character.hat, character.accessory]
        .map((id) => items.find((item) => item.id === id)).filter(Boolean)
    return (
        <div className={`flex flex-col items-center justify-center ${compact ? '' : 'gap-2 py-3'}`} aria-label="호야 착용 미리보기">
            <div className={`relative aspect-[120/137] ${compact ? 'w-[104px]' : 'w-40'}`}>
                <HoyaPlaceholder pose={equipped.length ? 'dressing' : 'default'} className="size-full!" />
                {equipped.map((item) => artwork(item) ? (
                    <img key={item.id} data-equipped={item.id} src={artwork(item)} alt={item.name} draggable={false} className="absolute inset-0 size-full object-contain" />
                ) : (
                    <span key={item.id} data-equipped={item.id} className="absolute bottom-0 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-line bg-equipped px-2 py-1 font-jua text-xs">{item.name}</span>
                ))}
            </div>
            {!compact && !equipped.length && <p className="text-[11px] font-bold text-moss">아이템을 선택해 호야를 꾸며요</p>}
        </div>
    )
}

// 같은 고정 좌표를 미리보기와 실제 홈에서 재사용한다.
export function LandmarkSlots({ home, items, editing = false, selectedItem = null, onSlotClick, onDropItem, onRemove }) {
    const byId = new Map(items.map((item) => [item.id, item]))
    return HOME_SLOTS.map((slot, index) => {
        const item = byId.get(home[slot])
        const position = `absolute z-10 ${slotPositions[index]} flex h-[29%] w-[27%] items-center justify-center`
        if (!editing && !item) return null
        if (!editing) return <div key={slot} data-landmark-slot={slot} data-item-id={item.id} className={position}><ItemArtwork item={item} /></div>
        return (
            <div key={slot} className={position}>
                <button type="button" aria-label={`${slotNames[index]} 배치 칸${item ? ', ' + item.name : ', 비어 있음'}`} data-slot-id={slot}
                    onClick={() => onSlotClick(slot)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => { event.preventDefault(); onDropItem(slot, event.dataTransfer.getData('text/plain')) }}
                    className={`h-full w-full rounded-xl border-2 border-dashed p-1 ${selectedItem ? 'border-forest bg-mint/85' : 'border-line bg-cream/75'} focus-visible:outline-2 focus-visible:outline-forest`}>
                    {item ? <ItemArtwork item={item} /> : <span className="font-jua text-lg text-moss">+</span>}
                </button>
                {item && <button type="button" aria-label={item.name + ' 배치 해제'} onClick={() => onRemove(slot)} className="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-line bg-cream font-jua text-lg shadow-card">×</button>}
            </div>
        )
    })
}

export function ParkPreview({ state, items, editing = false, selectedItem, onSlotClick, onDropItem, onRemove }) {
    return (
        <div className="relative isolate flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-game border-2 border-line bg-cover bg-center" style={{ backgroundImage: `url(${bgPark})` }}>
            <CharacterPreview character={state.character} items={items} compact />
            <LandmarkSlots home={state.home} items={items} editing={editing} selectedItem={selectedItem} onSlotClick={onSlotClick} onDropItem={onDropItem} onRemove={onRemove} />
        </div>
    )
}

export function ItemCard({ item, active, selected, onClick, draggable = false }) {
    return (
        <button type="button" aria-pressed={selected || active} data-item-id={item.id}
            draggable={draggable} onDragStart={draggable ? (event) => { event.dataTransfer.setData('text/plain', item.id); event.dataTransfer.effectAllowed = 'move' } : undefined}
            onClick={onClick}
            className={`relative min-w-0 rounded-game border-2 p-1.5 text-center shadow-card ${selected ? 'border-forest bg-mint ring-2 ring-forest' : active ? 'border-line bg-equipped' : 'border-line bg-white'}`}>
            <span className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-owned p-1">
                <ItemArtwork item={item} />
                {active && draggable && <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(135deg,transparent_0px,transparent_7px,var(--color-park-shade)_8px,transparent_9px)] opacity-20" />}
            </span>
            <span className="mt-1 block break-words font-jua text-[15px] leading-tight">{item.name}</span>
            <span className="mt-1 block text-[10px] font-bold text-moss">{active ? (draggable ? '배치 중' : '착용 중') : selected ? '선택됨' : typeNames[item.type]}</span>
        </button>
    )
}
