import GameButton from '../game/GameButton.jsx'
import GameModal from '../game/GameModal.jsx'
import zoneMap from '../../assets/images/zone-map.jpg'
import { zoneCenter } from '../../lib/zoneMap.js'

/**
 * 힌트 팝업 (2026-11-25): 올림픽공원 구역 지도 + 이 사진의 구역 + 장소 이름.
 * 지도 위 이 사진의 구역 배지에 깜빡이는 동그라미를 표시한다 (위치: src/lib/zoneMap.js).
 * @param {{ zone: string, place: string, onClose: () => void }} props  zone: 구역 글자 (A~K)
 */
export default function HintModal({ zone, place, onClose }) {
  const center = zoneCenter(zone)
  return (
    <GameModal label="장소 힌트" onClose={onClose} className="space-y-4 p-4">
      <h2 className="px-1 font-jua text-[26px]">힌트</h2>

      <div className="relative overflow-hidden rounded-2xl border-2 border-line bg-white">
        <img src={zoneMap} alt="올림픽공원 구역 지도 (A~K)" className="block h-auto w-full" />
        {center && (
          <span
            aria-hidden="true"
            style={{ left: `${center.x}%`, top: `${center.y}%` }}
            className="pointer-events-none absolute h-11 w-11 -translate-x-1/2 -translate-y-1/2"
          >
            <span className="absolute inset-0 rounded-full border-[3px] border-[#e5484d] motion-safe:animate-ping" />
            <span className="absolute inset-0 rounded-full border-[3px] border-[#e5484d]" />
          </span>
        )}
      </div>

      <dl className="space-y-2 rounded-[15px] bg-mint px-4 py-3.5 text-[15px]">
        <div className="flex items-baseline gap-2">
          <dt className="w-[4.5em] shrink-0 text-[13px] font-bold text-moss">구역</dt>
          <dd className="font-jua text-[19px]">{zone} 구역</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="w-[4.5em] shrink-0 text-[13px] font-bold text-moss">장소 이름</dt>
          <dd className="font-jua text-[19px]">{place}</dd>
        </div>
      </dl>

      <GameButton variant="white" onClick={onClose}>닫기</GameButton>
    </GameModal>
  )
}
