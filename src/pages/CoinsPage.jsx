import { useEffect, useState } from 'react'
import BackChip from '../components/game/BackChip.jsx'
import CoinChip from '../components/game/CoinChip.jsx'
import GameButton from '../components/game/GameButton.jsx'
import GamePanel from '../components/game/GamePanel.jsx'
import ParkScreen from '../components/game/ParkScreen.jsx'
import coinBig from '../assets/images/coin-big.svg'
import { getCoinHistory, subscribeCoins } from '../lib/coins.js'
import { useCoins } from '../lib/useCoins.js'

// 탐험 코인 / 내역 (H, Figma '탐험 코인 / 내역'). 코인 칩을 누르면 온다.

function HistoryRow({ entry }) {
  const earn = entry.type === 'earn'
  return (
    <li className="flex h-14 items-center gap-2.5 rounded-[14px] border border-[#dfcda9] bg-white pl-2 pr-4">
      <span aria-hidden="true" className={`h-[29px] w-[5px] shrink-0 rounded-full ${earn ? 'bg-cta' : 'bg-[#ffe1af]'}`} />
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{entry.label}</span>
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

        <div className="flex h-[122px] items-center gap-5 rounded-[21px] border-2 border-[#b97126] bg-[#fff0b7] px-5 shadow-[0_3px_0_rgb(31_59_43/0.35)]">
          <img src={coinBig} alt="" aria-hidden="true" width={65} height={65} />
          <div>
            <p className="text-[13px] font-bold text-bark">보유 코인</p>
            <p className="font-num text-[41px] font-extrabold leading-tight">{coins.toLocaleString('ko-KR')}</p>
          </div>
        </div>

        <section aria-labelledby="coin-history-title" className="space-y-3">
          <h2 id="coin-history-title" className="font-jua text-2xl">코인 내역</h2>
          {history.length > 0 ? (
            <ul className="space-y-2">
              {history.map((entry) => <HistoryRow key={entry.id} entry={entry} />)}
            </ul>
          ) : (
            <p className="rounded-[14px] border border-dashed border-[#dfcda9] bg-white/70 px-4 py-5 text-center text-sm leading-6 text-moss">
              아직 받은 코인이 없어요.
              <br />
              사진 미션에 성공하면 코인을 받아요.
            </p>
          )}
        </section>

        <GameButton to="/shop">코인 상점으로</GameButton>
      </GamePanel>
    </ParkScreen>
  )
}
