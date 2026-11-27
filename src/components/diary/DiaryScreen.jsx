import BackChip from '../game/BackChip.jsx'
import CoinChip from '../game/CoinChip.jsx'
import GamePanel from '../game/GamePanel.jsx'
import ParkScreen from '../game/ParkScreen.jsx'

const ring = 'h-[19px] w-3 rounded-[6px] border-[1.4px] border-bark bg-divider'

export default function DiaryScreen({ backTo = '/', backLabel = '공원으로', guidePreview = false, children }) {
  return (
    <ParkScreen className="flex flex-col gap-[25px]">
      <header className="flex items-start justify-between gap-2">
        <BackChip to={backTo}>{backLabel}</BackChip>
        <CoinChip />
      </header>
      <GamePanel data-tour-target={guidePreview ? 'panel' : undefined} aria-label={guidePreview ? '사진일기 수첩' : undefined}
        className="relative flex flex-1 flex-col px-[15px] pb-6 pt-5">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-[15%] -top-[10px] z-10 flex justify-between">
          <span className={ring} />
          <span className={ring} />
        </div>
        {children}
      </GamePanel>
    </ParkScreen>
  )
}
