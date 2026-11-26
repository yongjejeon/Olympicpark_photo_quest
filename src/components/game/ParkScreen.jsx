import { useSavedCustomization } from '../../lib/useCustomization.js'
import { parkBackgroundStyle } from '../../lib/parkBackgrounds.js'

/**
 * 공원 배경이 깔린 화면 틀 (Figma '올림픽공원 / 필드', 390 × 844).
 * 모든 게임 화면의 바탕. 아래는 탭바 높이만큼 비워 둔다.
 *
 * 배경은 휴대폰 화면 크기의 고정된 층에 깔고, 내용만 그 위로 스크롤한다 (#47).
 * 화면 틀 자체에 배경을 깔면 내용이 길어질 때 배경이 그 길이에 맞춰 확대된다.
 * `background-attachment: fixed`는 아이폰 Safari에서 동작하지 않아 쓰지 않는다.
 * 배경 층은 -z-10이라 앱 틀(App.jsx)에 바탕색이 있으면 가려진다 → 앱 틀에는 바탕색을 두지 않는다.
 */
export default function ParkScreen({ className = '', previewBackgroundId, children, ...props }) {
  const saved = useSavedCustomization()
  // null은 직접 선택한 무료 여름 배경이고, 미리보기가 없는 화면에서만 저장값을 쓴다.
  const backgroundId = previewBackgroundId === undefined ? saved.backgroundId : previewBackgroundId
  return (
    <div {...props} className={`relative min-h-dvh px-[13px] [--park-bottom:104px] pb-(--park-bottom) pt-[18px] text-ink ${className}`}>
      <div
        aria-hidden="true"
        // 높이 = 화면 최대 높이(100lvh): 휴대폰 주소창이 접혀 화면이 커져도 아래에 빈틈이 없다. lvh를 모르는 브라우저는 min-h-screen
        className="pointer-events-none fixed left-1/2 top-0 -z-10 h-lvh min-h-screen w-full max-w-md -translate-x-1/2 bg-cover bg-center"
        data-park-background={backgroundId ?? 'default'}
        style={parkBackgroundStyle(backgroundId)}
      />
      {children}
    </div>
  )
}
