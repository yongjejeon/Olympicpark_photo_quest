import peaceGate from '../../assets/images/landmark-peace-gate.svg'
import { parkBackgroundStyle } from '../../lib/parkBackgrounds.js'
import HoyaPlaceholder from './HoyaPlaceholder.jsx'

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
