import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import CommunityPhotos from '../components/diary/CommunityPhotos.jsx'
import DiaryScreen from '../components/diary/DiaryScreen.jsx'
import OriginalPhotoCredit from '../components/diary/OriginalPhotoCredit.jsx'
import GameLabel from '../components/game/GameLabel.jsx'
import PhotoCard from '../components/game/PhotoCard.jsx'
import { placeName } from '../lib/missionFlow.js'
import { formatPhotoDate, missionPhotoSrc, missionsById } from '../lib/missionPhotos.js'
import { getDiary, photoSrc } from '../lib/records.js'

function PlaceDiary({ missionId }) {
  const mission = missionsById.get(missionId)
  const place = mission ? placeName(mission) : '장소 정보 없음'
  const [entries, setEntries] = useState(null)
  const [error, setError] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const entry = entries?.find((item) => item.id === selectedId) ?? entries?.[0]

  useEffect(() => {
    window.scrollTo(0, 0)
    let active = true
    const blobUrls = []
    getDiary(missionId)
      .then((items) => {
        if (!active) return
        setEntries(items.map(({ myPhoto, ...item }) => {
          const photoUrl = myPhoto ? photoSrc(myPhoto) : ''
          if (myPhoto instanceof Blob) blobUrls.push(photoUrl)
          return { ...item, photoUrl }
        }))
      })
      .catch((error) => { if (active) setError(error.message) })
    return () => {
      active = false
      for (const url of blobUrls) URL.revokeObjectURL(url)
    }
  }, [missionId])

  return (
    <DiaryScreen backTo="/diary" backLabel="앨범 목록">
      {entries?.length > 1 ? (
        <select
          aria-label="촬영 기록" value={entry.id} onChange={(event) => setSelectedId(event.target.value)}
          className="min-h-11 max-w-full self-start rounded-[14px] border border-forest bg-mint px-3 font-jua text-sm text-forest"
        >
          {entries.map((item) => (
            <option key={item.id} value={item.id}>{formatPhotoDate(item.capturedAt, true)} · {item.score}점</option>
          ))}
        </select>
      ) : entry && (
        <div><GameLabel><time dateTime={entry.capturedAt}>{formatPhotoDate(entry.capturedAt, true)}</time></GameLabel></div>
      )}
      <h1 className="mt-2 break-keep font-jua text-[32px] leading-tight">
        {place} {entry && <span className="whitespace-nowrap text-forest">{entry.score}점</span>}
      </h1>
      {error && <p role="alert" className="mt-3 text-sm text-bark">{error}</p>}
      {!error && !entries && <p role="status" className="mt-3 text-sm text-moss">내 촬영 기록을 불러오는 중이에요.</p>}
      {entries?.length === 0 && !mission && <p className="mt-3 text-sm text-moss">이 기기에서 해당 장소의 촬영 기록을 찾을 수 없어요.</p>}

      {(mission || entry) && (
        <div className="mt-5 grid grid-cols-2 gap-[14px]">
          <PhotoCard
            size="compare" contain src={missionPhotoSrc(mission?.photo)} alt={`${place} 원본 사진`} title="원본 사진"
            caption={mission?.takenAt && `${mission.takenAt.slice(0, 4)}년 촬영`}
          />
          <PhotoCard
            size="compare" contain src={entry?.photoUrl} alt={`내가 찍은 ${place} 사진`} title="내가 찍은 사진"
            caption={entry && (entry.shared ? '시민 기록에 공유됨' : '나만 보는 기록')}
            placeholder={entries?.length === 0 ? '아직 내 사진이 없어요' : undefined}
          />
        </div>
      )}
      {mission?.description && <p className="mt-4 line-clamp-2 text-sm leading-5 text-moss">{mission.description}</p>}
      {mission && (
        <>
          <CommunityPhotos mission={mission} />
          <div className="mt-auto pt-6"><OriginalPhotoCredit /></div>
        </>
      )}
    </DiaryScreen>
  )
}

export default function DiaryDetailPage() {
  const { missionId } = useParams()
  return <PlaceDiary key={missionId} missionId={missionId} />
}
