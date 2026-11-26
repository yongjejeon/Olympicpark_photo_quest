import { landmarkStyle } from '../../lib/useLandmarkDrag.js'
import { CharacterPreview, ItemArtwork } from './CustomizationPreview.jsx'

const steps = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }

// 홈과 꾸미기가 함께 쓰는 장면. 호야와 장식의 좌표계는 탭을 바꿔도 같다.
export default function HomeDecorations({ stageRef, items, character, home, speech, editing, canMove,
    selectedId, onSelect, onPlace, onDragStart, onParkClick }) {
    return (
        <div ref={stageRef} role="group" aria-label="내 공원" onClick={onParkClick}
            className="relative isolate min-h-[190px] flex-1 select-none">
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-[clamp(8px,1.9dvh,16px)]">
                <p aria-live={editing ? 'polite' : undefined}
                    className="relative z-[102] origin-bottom rounded-game border-2 border-line bg-white px-4 py-2 text-center font-jua text-[clamp(17px,3dvh,24px)] leading-tight shadow-game motion-safe:animate-pop-in">
                    {speech}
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
                    <button key={id} type="button" aria-label={item.name + ' 이동'} aria-pressed={selected}
                        data-landmark={id} style={style}
                        className={`absolute touch-none cursor-grab rounded-xl active:cursor-grabbing ${selected ? 'bg-cream/15 outline-2 outline-dashed outline-forest' : ''}`}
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
                )
            })}
        </div>
    )
}
