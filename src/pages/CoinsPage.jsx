import { useEffect, useState } from 'react'
import BackChip from '../components/game/BackChip.jsx'
import CoinChip from '../components/game/CoinChip.jsx'
import EmptyState from '../components/game/EmptyState.jsx'
import GameButton from '../components/game/GameButton.jsx'
import GamePanel from '../components/game/GamePanel.jsx'
import Icon from '../components/game/Icon.jsx'
import ParkScreen from '../components/game/ParkScreen.jsx'
import coinBig from '../assets/images/coin-big.svg'
import { getCoinHistory, subscribeCoins } from '../lib/coins.js'
import { useCoins } from '../lib/useCoins.js'

// 탐험 코인 / 내역 (H, Figma '탐험 코인 / 내역'). 코인 칩을 누르면 온다.

// 내역은 처음 PREVIEW_COUNT개만 보이고, 더 있으면 '더보기'로 펼친다 (#56, 마이페이지 날짜별 기록과 같은 모양)
const PREVIEW_COUNT = 3

function HistoryRow({ entry }) {
  const earn = entry.type === 'earn'
  return (
    // 받은/쓴 구분은 숫자 색과 +/− 로 (#56: 왼쪽 색 막대는 뺐다)
    <li className="flex h-14 items-center gap-2.5 rounded-[14px] border border-divider bg-white px-4">
      <span className="min-w-0 flex-1 truncate text-sm font-bold">{entry.label}</span>
      <span className={`font-num text-[19px] font-extrabold ${earn ? 'text-forest' : 'text-bark'}`}>
        <span className="sr-only">{earn ? '받음' : '씀'} </span>
        {earn ? '+' : '−'}{entry.amount.toLocaleString('ko-KR')}
      </span>
    </li>
  )
}

export default function CoinsPage() {
  const coins = useCoins()
  const [history, setHistory] = useState(getCoinHistory)
  const [expanded, setExpanded] = useState(false)
  const visible = expanded ? history : history.slice(0, PREVIEW_COUNT)

  useEffect(() => subscribeCoins(() => setHistory(getCoinHistory())), [])

  return (
    <ParkScreen className="space-y-[21px]">
      <div className="flex items-start justify-between gap-2">
        <BackChip to="/">공원으로</BackChip>
        <CoinChip to={null} />
      </div>

      <GamePanel className="space-y-6 px-[17px] pb-6 pt-6">
        <header>
          <h1 className="font-jua text-[34px] leading-tight">탐험 코인</h1>
          <p className="mt-0.5 text-sm text-moss">사진 미션으로 모은 코인을 확인해요.</p>
        </header>

        <div className="flex h-[122px] items-center gap-5 rounded-[21px] border-2 border-[#b97126] bg-lemon px-5 shadow-[0_3px_0_rgb(31_59_43/0.35)]">
          <img src={coinBig} alt="" aria-hidden="true" width={65} height={65} />
          <div>
            <p className="text-[13px] font-bold text-bark">보유 코인</p>
            <p className="font-num text-[41px] font-extrabold leading-tight">{coins.toLocaleString('ko-KR')}</p>
          </div>
        </div>

        <section aria-labelledby="coin-history-title" className="space-y-3">
          <h2 id="coin-history-title" className="font-jua text-2xl">코인 내역</h2>
          {history.length > 0 ? (
            <>
              <ul id="coin-history" className="space-y-2">
                {visible.map((entry) => <HistoryRow key={entry.id} entry={entry} />)}
              </ul>
              {history.length > PREVIEW_COUNT && (
                // 글자 + 화살표. 목록 사이에서 튀지 않게 버튼 틀 없이
                <div className="flex justify-center">
                  <button type="button" onClick={() => setExpanded((open) => !open)} aria-expanded={expanded} aria-controls="coin-history"
                    className="inline-flex min-h-10 items-center gap-0.5 px-3 font-jua text-[15px] text-forest active:opacity-60">
                    {expanded ? '접기' : '더보기'}
                    <Icon name="arrow" size={18} className={expanded ? '-rotate-90' : 'rotate-90'} />
                  </button>
                </div>
              )}
            </>
          ) : (
            <EmptyState title="아직 받은 코인이 없어요">사진 미션에 성공하면 코인을 받아요.</EmptyState>
          )}
        </section>

        <div className="space-y-3">
          <GameButton to="/shop">코인 상점으로</GameButton>
          {/* 2026-11-26 회의: 코인을 모으러 바로 사진 미션(게임 시작 화면)으로 */}
          <GameButton variant="yellow" to="/game">코인 모으러 가기</GameButton>
        </div>
      </GamePanel>
    </ParkScreen>
  )
}
