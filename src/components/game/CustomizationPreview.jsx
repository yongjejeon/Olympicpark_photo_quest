import peaceGate from '../../assets/images/landmark-peace-gate.svg'
import { parkBackgroundStyle } from '../../lib/parkBackgrounds.js'
import HoyaPlaceholder from './HoyaPlaceholder.jsx'
import { HOME_SLOTS } from '../../lib/customization.js'

const slotNames = ['왼쪽 위', '오른쪽 위', '왼쪽 아래', '오른쪽 아래']
const slotPositions = ['left-[5%] top-[17%]', 'right-[5%] top-[17%]', 'left-[5%] bottom-[9%]', 'right-[5%] bottom-[9%]']
const typeNames = { hat: '모자', clothes: '옷', accessory: '소품', landmark: '장식' }

const shopArt = import.meta.glob('../../assets/images/shop/*.svg', { eager: true, import: 'default', query: '?no-inline' })

function artwork(item) {
    if (item?.image === 'landmark-peace-gate.svg') return peaceGate
    return shopArt[`../../assets/images/shop/${item?.image}`]
}

export function BackgroundArtwork({ id, name, className = '' }) {
    return (
        <span role="img" aria-label={name} data-background-art={id ?? 'default'}
            className={`block h-full w-full rounded-lg bg-cover bg-center ${className}`} style={parkBackgroundStyle(id)} />
    )
}

export function ItemArtwork({ item, className = '' }) {
    if (item?.category === 'background') return <BackgroundArtwork id={item.id} name={item.name} className={className} />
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
            {item?.name || '빈 자리'}
        </span>
    )
}

export function CharacterPreview({ character, items, compact = false, width = compact ? 104 : 160 }) {
    const equipped = [character.clothes, character.hat, character.accessory]
        .map((id) => items.find((item) => item.id === id)).filter(Boolean)
    return (
        <div className={`flex flex-col items-center justify-center ${compact ? '' : 'gap-2 py-3'}`} aria-label="호야 착용 미리보기">
            <div className="relative aspect-[120/137] max-w-full" style={{ width }}>
                {/* 안 입었을 때도 같은 그림 (기본 호야 그림은 여백이 커서 입는 순간 호야가 커져 보였다) */}
                <HoyaPlaceholder pose="dressing" className="size-full!" />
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

// 꾸미기 캐릭터 탭: 상점의 '입어보는 중' 미리보기처럼 공원 배경 위에 호야 (발밑 그림자 없음)
export function CharacterStage({ character, items, backgroundId = null }) {
    const empty = ![character.clothes, character.hat, character.accessory].some((id) => items.some((item) => item.id === id))
    return (
        <div className="@container relative isolate aspect-[4/3] w-full overflow-hidden rounded-game border-2 border-line bg-cover bg-center" style={parkBackgroundStyle(backgroundId)}>
            {/* 호야는 아래쪽에 두고 머리 위에 말풍선 자리를 남긴다 (입었을 때도 같은 크기·위치) */}
            <div className="absolute left-1/2 top-[63%] w-[38%] -translate-1/2">
                <CharacterPreview character={character} items={items} compact width="100%" />
            </div>
            {/* 아무것도 안 입었을 때: 호야 머리 위 말풍선 (게임 홈 말풍선과 같은 모양). 머리 가운데는 그림 폭의 43.5% → 상자의 47.5% */}
            {empty && (
                <p className="absolute left-[47.5%] top-[6%] -translate-x-1/2 origin-bottom whitespace-nowrap rounded-game border-2 border-line bg-white px-[0.7em] py-[0.35em] font-jua text-[min(17px,5.5cqw)] leading-tight shadow-game motion-safe:animate-pop-in">
                    뭘 입어 볼까?
                    <span aria-hidden="true" className="absolute -bottom-[7px] left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-line bg-white" />
                </p>
            )}
        </div>
    )
}

export function ParkPreview({ state, items, editing = false, selectedItem, onSlotClick, onDropItem, onRemove }) {
    return (
        <div className="relative isolate flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-game border-2 border-line bg-cover bg-center" data-preview-background={state.backgroundId ?? 'default'} style={parkBackgroundStyle(state.backgroundId)}>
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
            {/* 공원 장식(홈 탭) 카드는 이름만: 배치 중은 대각선 줄무늬, 선택은 테두리로 보인다. 글씨는 화면 읽기 프로그램에만 */}
            {draggable
                ? (active || selected) && <span className="sr-only">{active ? '배치 중' : '선택됨'}</span>
                : <span className="mt-1 block text-[10px] font-bold text-moss">{active ? '착용 중' : selected ? '선택됨' : typeNames[item.type]}</span>}
        </button>
    )
}
