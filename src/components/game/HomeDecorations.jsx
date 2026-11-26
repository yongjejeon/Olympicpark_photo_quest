import { CharacterPreview, LandmarkSlots } from './CustomizationPreview.jsx'
import { useOwnedItems, useSavedCustomization } from '../../lib/useCustomization.js'

// 게임 홈의 호야 + 주변 고정 배치 영역. #36의 배경·말풍선·미션 UI와 독립적이다.
// 꾸미기에서 저장한 옷·모자·소품을 입은 호야를 그린다 (꾸미기 화면과 같은 CharacterPreview).
// 홈에서는 발을 축으로 좌우로 갸웃갸웃 움직이고(#56), 발밑 그림자는 그대로 둔다.
export default function HomeDecorations({ hoyaWidth = 168 }) {
    const items = useOwnedItems()
    const state = useSavedCustomization()
    return (
        <div data-slot="landmarks" className="relative isolate mx-auto flex aspect-[4/3] w-full max-w-[364px] items-center justify-center">
            <div className="relative flex flex-col items-center">
                <div className="relative z-10 origin-bottom motion-safe:animate-sway">
                    <CharacterPreview character={state.character} items={items} compact width={hoyaWidth} />
                </div>
                <span aria-hidden="true" className="-mt-3 h-3 w-[110px] rounded-[50%] bg-shade opacity-30" />
            </div>
            <div className="pointer-events-none absolute inset-0" aria-label="저장한 공원 장식">
                <LandmarkSlots home={state.home} items={items} />
            </div>
        </div>
    )
}
