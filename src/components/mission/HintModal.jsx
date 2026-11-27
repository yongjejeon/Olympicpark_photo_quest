import { useEffect, useState } from 'react'
import GameButton from '../game/GameButton.jsx'
import GameModal from '../game/GameModal.jsx'
import zoneMap from '../../assets/images/zone-map.jpg'
import { getCurrentLocation } from '../../lib/location.js'
import { locateOnMap } from '../../lib/parkMap.js'
import { zoneCenter } from '../../lib/zoneMap.js'

/**
 * 힌트 팝업 (2026-11-25): 올림픽공원 구역 지도 + 이 사진의 구역 + 장소 이름.
 * 지도 위 이 사진의 구역 배지에 깜빡이는 동그라미를 표시한다 (위치: src/lib/zoneMap.js).
 * 2026-11-26 회의: 같은 지도에 '내 위치'(파란 점)도 보여준다. 공원 밖이면 "올림픽공원에 없어요" (위치 → 지도: src/lib/parkMap.js)
 * @param {{ zone: string, place: string, onClose: () => void, locate?: () => Promise<{lat: number, lng: number}> }} props
 *   zone: 구역 글자 (A~K). locate: 현재 위치 함수 (테스트용으로 바꿀 수 있게)
 */
export default function HintModal({ zone, place, onClose, locate = getCurrentLocation }) {
  const center = zoneCenter(zone)
  const me = useMyMapPosition(locate)

  return (
    <GameModal label="장소 힌트" onClose={onClose} className="space-y-4 p-4">
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className="font-jua text-[26px]">힌트</h2>
        {/* 공원 밖: 지도 위 표시(구역 동그라미)를 가리지 않게 제목 옆에 */}
        {me.state === 'outside' && (
          <p role="status" className="rounded-full border-2 border-line bg-lemon px-3 py-1 font-jua text-[16px] shadow-game">
            올림픽공원에 없어요
          </p>
        )}
      </div>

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
        {me.state === 'inPark' && (
          // 내 위치: 지도 앱처럼 흰 테두리 파란 점 + 옅은 원
          <span
            data-testid="my-location"
            aria-hidden="true"
            style={{ left: `${me.x}%`, top: `${me.y}%` }}
            className="pointer-events-none absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2"
          >
            <span className="absolute inset-0 rounded-full bg-[#2f7cf6]/25" />
            <span className="absolute inset-[7px] rounded-full border-[3px] border-white bg-[#2f7cf6] shadow-[0_1px_3px_rgb(0_0_0/0.4)]" />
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
        <div className="flex items-baseline gap-2">
          <dt className="w-[4.5em] shrink-0 text-[13px] font-bold text-moss">내 위치</dt>
          <dd className="flex items-center gap-1.5 text-sm font-bold">
            {me.state === 'inPark' && (
              <>
                <span aria-hidden="true" className="inline-block h-3 w-3 rounded-full border-2 border-white bg-[#2f7cf6] shadow-[0_0_0_1px_rgb(0_0_0/0.15)]" />
                지도의 파란 점
              </>
            )}
            {me.state === 'loading' && <span className="text-moss">찾는 중…</span>}
            {me.state === 'outside' && <span>올림픽공원에 없어요</span>}
            {me.state === 'error' && <span className="text-moss">위치를 확인할 수 없어요</span>}
          </dd>
        </div>
      </dl>

      <GameButton variant="white" onClick={onClose}>닫기</GameButton>
    </GameModal>
  )
}

/** 팝업이 열릴 때 현재 위치를 한 번 받아 지도 위 위치로 바꾼다 */
function useMyMapPosition(locate) {
  const [me, setMe] = useState({ state: 'loading' })
  useEffect(() => {
    let active = true
    locate()
      .then(({ lat, lng }) => {
        if (!active) return
        const spot = locateOnMap(lat, lng)
        setMe(spot.inPark ? { state: 'inPark', x: spot.x, y: spot.y } : { state: 'outside' })
      })
      .catch(() => { if (active) setMe({ state: 'error' }) })
    return () => { active = false }
  }, [locate])
  return me
}
