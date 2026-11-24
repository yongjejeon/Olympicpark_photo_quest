import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { OriginalPhoto, OriginalPhotoCredit, RecordPhoto } from '../components/RecordPhoto.jsx'
import { getCommunityPhotos } from '../lib/api.js'
import { formatPhotoDate, missionsById } from '../lib/missionPhotos.js'

function CommunityPhotos({ mission }) {
  const [photos, setPhotos] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    getCommunityPhotos(mission.id)
      .then((items) => {
        if (active) setPhotos(items)
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => { active = false }
  }, [mission.id])

  if (failed) return <p role="alert">시민 기록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p>
  if (!photos) return <p role="status">시민 기록을 불러오는 중이에요.</p>

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold">시민 사진 <span className="text-sm text-[#52695c]">{photos.length}장</span></h2>
      {photos.length === 0 ? (
        <p className="rounded-2xl bg-[#f5f6f0] p-5 text-sm leading-6 text-[#52695c]">
          아직 남겨진 기록이 없어요. 첫 기록을 남겨 보세요.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-x-3 gap-y-4">
          {photos.map((photo) => (
            <RecordPhoto
              key={`${photo.photoUrl}-${photo.createdAt}`}
              src={photo.photoUrl}
              alt={`시민이 찍은 ${mission.landmark || mission.title} 사진`}
              caption={formatPhotoDate(photo.createdAt)}
            />
          ))}
        </div>
      )}
    </section>
  )
}

export default function CommunityPage() {
  const { missionId } = useParams()
  const mission = missionsById.get(missionId)

  return (
    <div className="space-y-5 pb-7 text-[#173e32]">
      <h1 className="pt-3 text-[28px] font-extrabold tracking-[-0.055em]">이 장소의 시민 기록</h1>
      {mission ? (
        <>
          <section className="space-y-3 rounded-[24px] border border-[#dbe5d8] bg-[#f5f6f0] p-4">
            <h2 className="text-lg font-bold">{mission.landmark || mission.title}</h2>
            <OriginalPhoto mission={mission} />
          </section>
          <CommunityPhotos key={missionId} mission={mission} />
          <OriginalPhotoCredit />
        </>
      ) : (
        <p role="status">장소 정보를 찾을 수 없어요.</p>
      )}
    </div>
  )
}
