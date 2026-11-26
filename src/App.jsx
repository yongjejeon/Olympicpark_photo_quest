import { Route, Routes } from 'react-router-dom'
import HomePage from './pages/HomePage.jsx'
import MissionPage from './pages/MissionPage.jsx'
import MissionCameraPage from './pages/MissionCameraPage.jsx'
import MissionResultPage from './pages/MissionResultPage.jsx'
import DiaryPage from './pages/DiaryPage.jsx'
import DiaryDetailPage from './pages/DiaryDetailPage.jsx'
import DiaryEntryPage from './pages/DiaryEntryPage.jsx'
import MyPage from './pages/MyPage.jsx'
import DecoratePage from './pages/DecoratePage.jsx'
import ShopPage from './pages/ShopPage.jsx'
import UiGalleryPage from './pages/UiGalleryPage.jsx'
import CoinsPage from './pages/CoinsPage.jsx'
import FieldTestPage from './pages/FieldTestPage.jsx'   // TEST: 판정 시험 사진 모으기 (시험 끝나면 지움)
import LocationGate from './components/LocationGate.jsx'
import GameTabBar from './components/game/GameTabBar.jsx'
import RotateNotice from './components/RotateNotice.jsx'
import PhotoConsentRecheck from './components/PhotoConsentRecheck.jsx'

export default function App() {
  return (
    <>
      {/* 휴대폰을 옆으로 돌리면 "세로로 돌려 주세요" (미션 카메라는 가로 허용, #58). 시작·동의 화면도 덮도록 LocationGate 밖에 둔다 */}
      <RotateNotice />
      {/* 위치를 허용해야 앱이 보인다 (처음 한 번만 묻는다, #29) */}
      <LocationGate>
        {/* ParkScreen의 고정 공원 배경이 보이도록 앱 틀은 투명하게 둔다 (#47). */}
        <div className="mx-auto min-h-dvh max-w-md">
          <main>
            <Routes>
              {/* 탭 5칸: 상점 · 꾸미기 · 홈 · 사진일기 · 마이페이지 (docs/ui-design.md) */}
              <Route path="/" element={<HomePage />} />
              <Route path="/shop/:itemId?" element={<ShopPage />} />
              <Route path="/decorate" element={<DecoratePage />} />
              <Route path="/diary" element={<DiaryPage />} />
              <Route path="/diary/entry/:entryId" element={<DiaryEntryPage />} />
              <Route path="/diary/:missionId" element={<DiaryDetailPage />} />
              <Route path="/me" element={<MyPage />} />
              {/* 탭 밖: 홈의 '탐험 시작'으로 들어가는 사진 미션 → 카메라 → 결과 (#23), 시민 기록 */}
              <Route path="/game" element={<MissionPage />} />
              <Route path="/game/shoot" element={<MissionCameraPage />} />
              <Route path="/game/result" element={<MissionResultPage />} />
              <Route path="/community/:missionId" element={<DiaryDetailPage />} />
              <Route path="/coins" element={<CoinsPage />} />
              <Route path="/field-test" element={<FieldTestPage />} />
              {/* 개발용 부품 견본 */}
              <Route path="/ui" element={<UiGalleryPage />} />
            </Routes>
          </main>
          <GameTabBar />
          {/* 예전 사진 보관 동의(위치는 휴대폰에만)를 새 문구(사진 + 위치)로 한 번 다시 묻는다 */}
          <PhotoConsentRecheck />
        </div>
      </LocationGate>
    </>
  )
}
