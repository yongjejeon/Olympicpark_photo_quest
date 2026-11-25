import { Link, useLocation } from 'react-router-dom'
import { TABS, activeTab, showsTabBar } from '../../lib/tabs.js'
import HoyaPlaceholder from './HoyaPlaceholder.jsx'
import Icon from './Icon.jsx'

// 아래 탭 5칸 (Figma '게임 도구 모음', 364 × 66). 지금 탭은 아이콘 칸이 초록 + 아래 작은 막대.
export default function GameTabBar() {
  const { pathname } = useLocation()
  const current = activeTab(pathname)
  if (!showsTabBar(pathname)) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-[13px] pb-[max(14px,env(safe-area-inset-bottom))]">
      <nav
        aria-label="주요 메뉴"
        className="pointer-events-auto grid h-[66px] w-full max-w-[364px] grid-cols-5 rounded-[22px] border-2 border-line bg-cream px-[5px] shadow-game"
      >
        {TABS.map((tab) => {
          const active = tab === current
          return (
            <Link
              key={tab.to}
              to={tab.to}
              aria-current={active ? 'page' : undefined}
              className="relative flex flex-col items-center justify-center gap-px"
            >
              <span
                className={`flex h-[32px] w-[47px] items-center justify-center rounded-[13px] ${active ? 'border-[1.3px] border-forest bg-cta' : ''}`}
              >
                {tab.icon ? <Icon name={tab.icon} size={25} /> : <HoyaPlaceholder pose="face" size={26} />}
              </span>
              <span className="font-jua text-[13px] leading-[17px] text-ink">{tab.label}</span>
              {active && <span aria-hidden="true" className="absolute bottom-[1px] h-[3px] w-[18px] rounded-full bg-forest" />}
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
