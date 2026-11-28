import { Route, Routes } from 'react-router-dom'
import HomePage from './pages/HomePage.jsx'
import MissionPage from './pages/MissionPage.jsx'
import MissionCameraPage from './pages/MissionCameraPage.jsx'
import MissionResultPage from './pages/MissionResultPage.jsx'
import DiaryPage from './pages/DiaryPage.jsx'
import DiaryDetailPage from './pages/DiaryDetailPage.jsx'
import DiaryEntryPage from './pages/DiaryEntryPage.jsx'
import MyPage from './pages/MyPage.jsx'
import ShopPage from './pages/ShopPage.jsx'
import UiGalleryPage from './pages/UiGalleryPage.jsx'
import CoinsPage from './pages/CoinsPage.jsx'
import FieldTestPage from './pages/FieldTestPage.jsx'   // TEST: 판정 시험 사진 모으기 (시험 끝나면 지움)
import LocationGate from './components/LocationGate.jsx'
import FirstVisit from './components/gate/FirstVisit.jsx'
import DiaryGuidePreview from './components/diary/DiaryGuidePreview.jsx'
import GameTabBar from './components/game/GameTabBar.jsx'
import RotateNotice from './components/RotateNotice.jsx'
import PhotoConsentRecheck from './components/PhotoConsentRecheck.jsx'

function GameScreens({ step, onReplay }) {
  const touring = step === 'tutorial'
  return (
    <div inert={step !== 'done'} data-park-tour={touring || undefined} className="mx-auto min-h-dvh max-w-md">
      <main>
        <Routes>
          {/* 탭 5칸: 상점 · 꾸미기 · 홈 · 사진일기 · 마이페이지 (docs/ui-design.md) */}
          <Route path="/" element={<HomePage touring={touring} />} />
          <Route path="/shop/:itemId?" element={<ShopPage touring={touring} />} />
          <Route path="/decorate" element={<HomePage editing touring={touring} />} />
          <Route path="/diary" element={touring ? <DiaryGuidePreview /> : <DiaryPage />} />
          <Route path="/diary/entry/:entryId" element={<DiaryEntryPage />} />
          <Route path="/diary/:missionId" element={<DiaryDetailPage />} />
          <Route path="/me" element={<MyPage onReplay={onReplay} />} />
          {/* 탭 밖: 홈의 '탐험 시작'으로 들어가는 사진 미션 → 카메라 → 결과 (#23), 시민 기록 */}
          <Route path="/game" element={<MissionPage touring={touring} />} />
          <Route path="/game/shoot" element={<MissionCameraPage />} />
          <Route path="/game/result" element={<MissionResultPage />} />
          <Route path="/community/:missionId" element={<DiaryDetailPage />} />
          <Route path="/coins" element={<CoinsPage />} />
          <Route path="/field-test" element={<FieldTestPage />} />
          {/* 개발용 부품 견본 */}
          <Route path="/ui" element={<UiGalleryPage />} />
        </Routes>
      </main>
      <GameTabBar touring={touring} />
      {/* 예전 사진 보관 동의(위치는 휴대폰에만)를 새 문구(사진 + 위치)로 한 번 다시 묻는다 */}
      {step === 'done' && <PhotoConsentRecheck />}
    </div>
  )
}

export default function App() {
  return (
    <>
      <RotateNotice />
      <LocationGate>
        <FirstVisit>{(step, onReplay) => <GameScreens step={step} onReplay={onReplay} />}</FirstVisit>
      </LocationGate>
    </>
  )
}
