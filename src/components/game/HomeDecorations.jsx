import { CharacterPreview, LandmarkSlots } from './CustomizationPreview.jsx'
import { useOwnedItems, useSavedCustomization } from '../../lib/useCustomization.js'

// 게임 홈의 호야 주변 고정 배치 영역. #36의 배경·말풍선·미션 UI와 독립적이다.
// children을 넘기면 기존 홈 호야 그림을 유지하고 착용 아이템의 자리 표시만 추가한다.
export default function HomeDecorations({ children }) {
    const items = useOwnedItems()
    const state = useSavedCustomization()
    const equipped = Object.values(state.character).map((id) => items.find((item) => item.id === id)).filter(Boolean)
    return (
        <div data-slot="landmarks" className="relative isolate mx-auto flex aspect-[4/3] w-full max-w-[364px] items-center justify-center">
            {children ? (
                <div className="flex flex-col items-center">
                    {children}
                    {equipped.length > 0 && (
                        <p className="rounded-full border border-line bg-cream px-2 py-1 text-center font-jua text-xs">
                            {equipped.map((item, index) => <span key={item.id} data-equipped={item.id}>{index > 0 ? ' · ' : ''}{item.name}</span>)}
                        </p>
                    )}
                </div>
            ) : <CharacterPreview character={state.character} items={items} compact />}
            <div className="pointer-events-none absolute inset-0" aria-label="저장한 공원 장식">
                <LandmarkSlots home={state.home} items={items} />
            </div>
        </div>
    )
}
