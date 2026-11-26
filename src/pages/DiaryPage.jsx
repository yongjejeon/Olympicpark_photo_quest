import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AlbumCarousel from '../components/diary/AlbumCarousel.jsx'
import DiaryScreen from '../components/diary/DiaryScreen.jsx'
import GameButton from '../components/game/GameButton.jsx'
import Icon from '../components/game/Icon.jsx'
import PhotoCard from '../components/game/PhotoCard.jsx'
import PlaceCount from '../components/game/PlaceCount.jsx'
import OriginalPhotoCredit from '../components/diary/OriginalPhotoCredit.jsx'
import { placeName } from '../lib/missionFlow.js'
import { missionPhotoSrc, missionsById } from '../lib/missionPhotos.js'
import { isPlayableMission } from '../lib/missionSelection.js'
import { getDiaryMissionIds } from '../lib/records.js'

const playableIds = new Set(Array.from(missionsById.values()).filter(isPlayableMission).map((mission) => mission.id))

export default function DiaryPage() {
  const [missionIds, setMissionIds] = useState(null)
  const [error, setError] = useState('')
  const found = missionIds?.filter((id) => playableIds.has(id)).length

  useEffect(() => {
    let active = true
    getDiaryMissionIds()
      .then((ids) => { if (active) setMissionIds(ids) })
      .catch((error) => { if (active) setError(error.message) })
    return () => { active = false }
  }, [])

  return (
    <DiaryScreen>
      {/* 제목 오른쪽에 게임 홈의 '내 장소' 칩과 같은 모양. 좁은 화면에서는 칩이 아래 줄로 내려간다 */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-3">
        <h1 className="flex items-center gap-1.5 whitespace-nowrap font-jua text-[28px] leading-9">
          <Icon name="journal" /> 호야의 사진일기
        </h1>
        <h2 className="ml-auto">
          <PlaceCount found={found} total={playableIds.size} label="내 장소 앨범" icon={false} />
        </h2>
      </div>
      <p className="mt-3 text-sm text-moss">내가 찾은 장소를 앨범에서 다시 만나요.</p>

      {error && <p role="alert" className="my-8 text-sm text-bark">{error}</p>}
      {!error && !missionIds && <p role="status" className="my-8 text-sm text-moss">앨범을 불러오는 중이에요.</p>}
      {missionIds?.length === 0 && (
        <p className="my-auto py-10 text-center text-sm text-moss">아직 찾은 장소가 없어요. 첫 사진 미션에 도전해 보세요.</p>
      )}
      {missionIds?.length > 0 && (
        <>
          <AlbumCarousel>
            {missionIds.map((id) => {
              const mission = missionsById.get(id)
              const name = mission ? placeName(mission) : '장소 정보 없음'
              const caption = mission?.title === name ? `${mission.zone} 구역` : mission?.title
              return (
                <li key={id} className="min-w-0">
                  <Link to={`/diary/${encodeURIComponent(id)}`} className="block h-full rounded-game focus-visible:outline-2 focus-visible:outline-forest active:translate-y-0.5">
                    <PhotoCard
                      size="album"
                      src={missionPhotoSrc(mission?.photo)}
                      alt={`${name} 원본 사진`}
                      title={name}
                      caption={playableIds.has(id) ? caption : '이전 미션'}
                      className="h-full"
                    />
                  </Link>
                </li>
              )
            })}
          </AlbumCarousel>
          <div className="mt-2"><OriginalPhotoCredit /></div>
        </>
      )}
      <div className="mt-auto pt-3">
        <GameButton to="/game">사진 미션 도전하기</GameButton>
      </div>
    </DiaryScreen>
  )
}
