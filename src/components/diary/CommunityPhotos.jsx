import { useEffect, useState } from 'react'
import { getCommunityPhotos } from '../../lib/api.js'
import { placeName } from '../../lib/missionFlow.js'
import { formatPhotoDate } from '../../lib/missionPhotos.js'
import PhotoCard from '../game/PhotoCard.jsx'

export default function CommunityPhotos({ mission }) {
  const [photos, setPhotos] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    getCommunityPhotos(mission.id)
      .then((items) => { if (active) setPhotos(items) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [mission.id])

  return (
    <section aria-labelledby="community-heading" className="mt-6 border-t-2 border-divider pt-6 text-sm text-moss">
      <div className="flex items-center justify-between gap-2">
        <h2 id="community-heading" className="font-jua text-[26px] leading-9 text-ink">시민기록</h2>
        {photos && <span className="text-xs font-bold text-forest">사진 {photos.length}장</span>}
      </div>
      <p className="mt-1">이곳을 다녀간 다른 탐험가들의 사진이에요.</p>
      {failed && <p role="alert" className="mt-4">시민 기록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p>}
      {!failed && !photos && <p role="status" className="mt-4">시민 기록을 불러오는 중이에요.</p>}
      {photos?.length === 0 && <p className="mt-4">아직 이 장소에 공유된 사진이 없어요.</p>}
      {photos?.length > 0 && (
        <ul className="mt-5 grid grid-cols-2 gap-x-[14px] gap-y-4">
          {photos.map((photo) => (
            <li key={photo.photoUrl} className="min-w-0">
              <PhotoCard size="record" src={photo.photoUrl} alt={`시민이 찍은 ${placeName(mission)} 사진`} title={formatPhotoDate(photo.createdAt)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
