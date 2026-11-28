import { Link, useLocation } from 'react-router-dom'
import { TABS, activeTab, showsTabBar } from '../../lib/tabs.js'
import Icon from './Icon.jsx'

// 아래 탭 5칸 (Figma '게임 도구 모음', 364 × 66). 지금 탭은 아이콘과 이름을 함께 초록 칸으로 감싼다.
export default function GameTabBar({ touring = false }) {
  const { pathname } = useLocation()
  const current = activeTab(pathname)
  if (!showsTabBar(pathname)) return null

  return (
    <div className={`pointer-events-none fixed inset-x-0 bottom-0 flex justify-center px-[13px] pb-[max(14px,env(safe-area-inset-bottom))] ${touring && pathname === current?.to ? 'park-guide-tabs' : 'z-40'}`}>
      <nav
        aria-label="주요 메뉴"
        className="pointer-events-auto grid h-[66px] w-full max-w-[364px] grid-cols-5 overflow-hidden rounded-[22px] border-2 border-line bg-cream shadow-game"
      >
        {TABS.map((tab) => {
          const active = tab === current
          return (
            <Link
              key={tab.to}
              to={tab.to}
              aria-current={active ? 'page' : undefined}
              className="group flex"
            >
              {/* 지금 탭: 아이콘과 이름을 함께 감싸는 초록 칸. 탭 칸을 여백 없이 꽉 채운다 (탭바 안쪽 모서리 20px에 맞춘 둥근 모서리).
                  누르면 살짝 작아지며 눌린다 (여백이 없어서 아래로 내려가면 탭바 밖으로 잘린다) */}
              <span
                className={`flex h-full w-full flex-col items-center justify-center gap-px rounded-[20px] transition-[transform,background-color,box-shadow] duration-75 group-active:scale-[0.94] ${active
                  // 깊이: 안쪽 아래 진한 초록 띠 + 위 밝은 선 + 양옆 진한 선 (게임 버튼처럼 볼록)
                  ? 'bg-cta pb-1 shadow-[inset_0_-5px_0_rgb(31_59_43/0.28),inset_0_2px_0_rgb(255_255_255/0.45),inset_2px_0_0_var(--color-line),inset_-2px_0_0_var(--color-line)] group-active:pb-0 group-active:shadow-[inset_0_2px_0_rgb(31_59_43/0.25),inset_2px_0_0_var(--color-line),inset_-2px_0_0_var(--color-line)]'
                  : 'group-active:bg-tab group-active:shadow-[inset_0_2px_0_rgb(31_59_43/0.15)]'}`}
              >
                <Icon name={tab.icon} size={tab.icon === 'hoyaFace' ? 26 : 25} />
                <span className="whitespace-nowrap font-jua text-[clamp(11px,3.4vw,13px)] leading-[17px] tracking-[-0.02em] text-ink">{tab.label}</span>
              </span>
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
