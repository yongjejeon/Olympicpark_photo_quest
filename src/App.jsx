import { Route, Routes } from 'react-router-dom'
import HomePage from './pages/HomePage.jsx'
import MissionPage from './pages/MissionPage.jsx'
import MissionCameraPage from './pages/MissionCameraPage.jsx'
import MissionResultPage from './pages/MissionResultPage.jsx'
import DiaryPage from './pages/DiaryPage.jsx'
import DiaryEntryPage from './pages/DiaryEntryPage.jsx'
import MyPage from './pages/MyPage.jsx'
import DecoratePage from './pages/DecoratePage.jsx'
import CommunityPage from './pages/CommunityPage.jsx'
import ComingSoonPage from './pages/ComingSoonPage.jsx'
import UiGalleryPage from './pages/UiGalleryPage.jsx'
import CoinsPage from './pages/CoinsPage.jsx'
import LocationGate from './components/LocationGate.jsx'
import GameTabBar from './components/game/GameTabBar.jsx'

// 아직 새 디자인으로 바꾸지 않은 화면 (장소 찾기, 사진일기, 시민 기록). 예전처럼 흰 바탕 + 여백.
// 각 화면을 새 디자인으로 바꾸면(B~K) 이 틀을 벗긴다.
function OldScreen({ children }) {
  return <div className="min-h-dvh bg-white p-4 pb-[104px]">{children}</div>
}

export default function App() {
  return (
    // 위치를 허용해야 앱이 보인다 (처음 한 번만 묻는다, #29)
    <LocationGate>
      {/* 바탕색을 두지 않는다: 공원 배경(ParkScreen)이 이 틀 뒤에 고정돼 있다 (#47). 예전 화면은 OldScreen이 흰 바탕 */}
      <div className="mx-auto min-h-dvh max-w-md">
        <main>
          <Routes>
            {/* 탭 5칸: 상점 · 꾸미기 · 홈 · 사진일기 · 마이페이지 (docs/ui-design.md) */}
            <Route path="/" element={<HomePage />} />
            <Route path="/shop" element={<ComingSoonPage title="상점" />} />
            <Route path="/decorate" element={<DecoratePage />} />
            <Route path="/diary" element={<OldScreen><DiaryPage /></OldScreen>} />
            <Route path="/diary/entry/:entryId" element={<DiaryEntryPage />} />
            <Route path="/me" element={<MyPage />} />
            {/* 탭 밖: 홈의 '모험 시작'으로 들어가는 사진 미션 → 카메라 → 결과 (#23), 시민 기록 */}
            <Route path="/game" element={<MissionPage />} />
            <Route path="/game/shoot" element={<MissionCameraPage />} />
            <Route path="/game/result" element={<MissionResultPage />} />
            <Route path="/community/:missionId" element={<OldScreen><CommunityPage /></OldScreen>} />
            <Route path="/coins" element={<CoinsPage />} />
            {/* 개발용 부품 견본 */}
            <Route path="/ui" element={<UiGalleryPage />} />
          </Routes>
        </main>
        <GameTabBar />
      </div>
    </LocationGate>
  )
}
