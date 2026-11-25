import { NavLink, Route, Routes } from 'react-router-dom'
import HomePage from './pages/HomePage.jsx'
import GamePage from './pages/GamePage.jsx'
import StampPage from './pages/StampPage.jsx'
import DiaryPage from './pages/DiaryPage.jsx'
import CommunityPage from './pages/CommunityPage.jsx'
import LocationGate from './components/LocationGate.jsx'

const TABS = [
  { to: '/', label: '홈' },
  { to: '/game', label: '장소 찾기' },
  { to: '/stamp', label: '스탬프' },
  { to: '/diary', label: '사진 일기' },
]

export default function App() {
  return (
    // 위치를 허용해야 앱이 보인다 (처음 한 번만 묻는다, #29)
    <LocationGate>
    <div className="mx-auto min-h-dvh max-w-md bg-white">
      <main className="p-4 pb-20">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/game" element={<GamePage />} />
          <Route path="/stamp" element={<StampPage />} />
          <Route path="/diary" element={<DiaryPage />} />
          <Route path="/community/:missionId" element={<CommunityPage />} />
        </Routes>
      </main>

      <nav className="fixed bottom-0 left-1/2 grid w-full max-w-md -translate-x-1/2 grid-cols-4 border-t border-gray-200 bg-white">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.to === '/'}
            className={({ isActive }) =>
              `py-3 text-center text-sm ${isActive ? 'font-bold text-green-700' : 'text-gray-500'}`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
    </div>
    </LocationGate>
  )
}
