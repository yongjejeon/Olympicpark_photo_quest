import { MAX_SCALE, MIN_SCALE } from '../../lib/customization.js'
import { landmarkStyle, resizeFromCorner } from '../../lib/useLandmarkDrag.js'
import { CharacterPreview, ItemArtwork } from './CustomizationPreview.jsx'

const steps = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }
const corners = [
    { label: '왼쪽 위', x: -1, y: -1, classes: 'right-full bottom-full translate-x-2.5 translate-y-2.5 items-end justify-end cursor-nwse-resize' },
    { label: '왼쪽 아래', x: -1, y: 1, classes: 'right-full top-full translate-x-2.5 -translate-y-2.5 items-start justify-end cursor-nesw-resize' },
    { label: '오른쪽 아래', x: 1, y: 1, classes: 'left-full top-full -translate-x-2.5 -translate-y-2.5 items-start justify-start cursor-nwse-resize' },
]

function ResizeHandles({ item, placement, stageRef, onStart, onPlace }) {
    function resizeByKey(event, corner) {
        const scale = placement.scale
        const sizes = { ArrowUp: scale + 0.05, ArrowRight: scale + 0.05, ArrowDown: scale - 0.05, ArrowLeft: scale - 0.05, Home: MIN_SCALE, End: MAX_SCALE }
        if (!Object.hasOwn(sizes, event.key)) return
        event.preventDefault()
        onPlace(item.id, resizeFromCorner(stageRef.current.getBoundingClientRect(), placement, corner, sizes[event.key]))
    }

    return corners.map((corner) => (
        <button key={corner.label} type="button" role="slider" aria-label={item.name + ' ' + corner.label + ' 모서리 크기 조절'}
            aria-valuemin={MIN_SCALE * 100} aria-valuemax={MAX_SCALE * 100}
            aria-valuenow={Math.round(placement.scale * 100)} aria-valuetext={Math.round(placement.scale * 100) + '%'}
            onPointerDown={(event) => onStart(event, item.id, placement, corner)}
            onKeyDown={(event) => resizeByKey(event, corner)}
            className={`group absolute flex size-9 touch-none focus-visible:outline-none ${corner.classes}`}>
            <span aria-hidden="true" className="size-[15px] rounded-[4px] border-2 border-forest bg-cream shadow-card group-focus-visible:bg-coin group-focus-visible:ring-2 group-focus-visible:ring-forest" />
        </button>
    ))
}

// 홈과 꾸미기가 함께 쓰는 장면. 호야와 장식의 좌표계는 탭을 바꿔도 같다.
export default function HomeDecorations({ stageRef, items, character, home, editing, canMove,
    selectedId, onSelect, onPlace, onDragStart, onResizeStart, onParkClick }) {
    return (
        <div ref={stageRef} role="group" aria-label="내 공원" onClick={onParkClick}
            className="relative isolate min-h-[190px] flex-1 select-none overflow-clip [overflow-clip-margin:8px]">
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-[clamp(8px,1.9dvh,16px)]">
                <p aria-hidden={editing}
                    className="relative z-[102] origin-bottom rounded-game border-2 border-line bg-white px-4 py-2 text-center font-jua text-[clamp(17px,3dvh,24px)] leading-tight shadow-game aria-hidden:invisible aria-hidden:opacity-0 motion-safe:animate-pop-in motion-safe:transition-[opacity,visibility] motion-safe:duration-150">
                    오늘은 어디를 탐험해볼까?
                    <span aria-hidden="true" className="absolute -bottom-[7px] left-1/2 size-3 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-line bg-white" />
                </p>
                <div className="relative flex h-[clamp(112px,32dvh,273px)] w-full max-w-[364px] items-center justify-center">
                    <div className="relative z-50 flex flex-col items-center">
                        <div className="origin-bottom motion-safe:animate-sway">
                            <CharacterPreview character={character} items={items} compact width="clamp(94px, 22dvh, 168px)" />
                        </div>
                        <span aria-hidden="true" className="-mt-3 h-3 w-[65%] rounded-[50%] bg-shade opacity-30" />
                    </div>
                </div>
            </div>
            {Object.entries(home).map(([id, placement]) => {
                const item = items.find((entry) => entry.id === id)
                if (!item) return null
                const selected = canMove && selectedId === id
                const style = { ...landmarkStyle(placement), zIndex: selected ? 101 : Math.round(placement.y) }
                if (!canMove) {
                    return <div key={id} role="img" aria-label={item.name} data-landmark={id}
                        className="pointer-events-none absolute" style={style}><ItemArtwork item={item} /></div>
                }
                return (
                    <div key={id} data-landmark={id} style={style} className="absolute">
                        <button type="button" aria-label={item.name + ' 이동'} aria-pressed={selected}
                            className={`block size-full touch-none cursor-grab rounded-xl active:cursor-grabbing ${selected ? 'bg-cream/15 outline-2 outline-dashed outline-forest' : ''}`}
                            onPointerDown={(event) => onDragStart(event, id, placement.scale, true)}
                            onClick={() => onSelect(id)}
                            onKeyDown={(event) => {
                                const step = steps[event.key]
                                if (!step) return
                                event.preventDefault()
                                onPlace(id, { ...placement, x: placement.x + step[0], y: placement.y + step[1] })
                            }}>
                            <ItemArtwork item={item} />
                        </button>
                        {selected && (
                            <>
                                <ResizeHandles item={item} placement={placement} stageRef={stageRef} onStart={onResizeStart} onPlace={onPlace} />
                                <button type="button" aria-label={item.name + ' 배치 해제'} title="공원에서 치우기"
                                    onClick={() => onPlace(id, null)}
                                    className="group absolute bottom-full left-full flex size-11 -translate-x-3.5 translate-y-3.5 touch-manipulation cursor-pointer items-end justify-start focus-visible:outline-none">
                                    <span aria-hidden="true" className="grid size-[22px] place-content-center rounded-full border-2 border-[#a84735] bg-cream font-num text-lg leading-none text-[#a84735] shadow-card group-focus-visible:ring-2 group-focus-visible:ring-forest">−</span>
                                </button>
                            </>
                        )}
                    </div>
                )
            })}
        </div>
    )
}
