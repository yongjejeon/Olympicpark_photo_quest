import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import CommunityRecordsLink from '../components/CommunityRecordsLink.jsx'
import { OriginalPhoto, OriginalPhotoCredit, RecordPhoto } from '../components/RecordPhoto.jsx'
import { formatPhotoDate, missionsById } from '../lib/missionPhotos.js'
import { getDiary, photoSrc } from '../lib/records.js'

function DiaryCard({ entry }) {
  const mission = missionsById.get(entry.missionId)
  const place = mission?.landmark || mission?.title || '장소 정보 없음'

  return (
    <article className="space-y-4 rounded-[24px] border border-[#dbe5d8] bg-[#f5f6f0] p-4">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold">{place}</h3>
          <p className="mt-0.5 text-xs text-[#52695c]">
            {entry.shared ? '시민 기록에 공유됨' : '나만 보는 기록'}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-white px-3 py-1.5 text-sm font-bold text-[#356648]">
          {entry.score}점
        </span>
      </header>
      <div className="grid grid-cols-2 gap-3">
        <OriginalPhoto mission={mission} />
        <RecordPhoto src={entry.photoUrl} alt={`내가 찍은 ${place} 사진`} caption="내 사진" />
      </div>
      {mission && <CommunityRecordsLink missionId={mission.id} />}
    </article>
  )
}

export default function DiaryPage() {
  const [entries, setEntries] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const objectUrls = []
    getDiary()
      .then((items) => {
        if (!active) return
        const photos = items.map((entry) => {
          const photoUrl = entry.myPhoto ? photoSrc(entry.myPhoto) : ''
          if (entry.myPhoto instanceof Blob) objectUrls.push(photoUrl)
          return { ...entry, photoUrl }
        })
        setEntries(photos)
      })
      .catch(() => {
        if (active) setError('사진 일기를 읽지 못했어요. 브라우저의 저장 설정을 확인해 주세요.')
      })
    return () => {
      active = false
      for (const url of objectUrls) URL.revokeObjectURL(url)
    }
  }, [])

  const days = new Map()
  for (const entry of entries ?? []) {
    const day = formatPhotoDate(entry.capturedAt)
    if (!days.has(day)) days.set(day, [])
    days.get(day).push(entry)
  }

  return (
    <div className="space-y-5 pb-7 text-[#173e32]">
      <h1 className="pt-3 text-[28px] font-extrabold tracking-[-0.055em]">사진 일기</h1>
      {error && <p role="alert">{error}</p>}
      {!error && !entries && <p role="status">사진 일기를 불러오는 중이에요.</p>}
      {entries?.length === 0 && (
        <section className="rounded-[24px] border border-[#dbe5d8] bg-[#f5f6f0] px-5 py-8 text-center">
          <h2 className="text-xl font-bold">첫 장소를 찾아보세요</h2>
          <p className="mt-2 text-sm text-[#52695c]">장소 찾기에 성공하면 이곳에 내 사진이 남아요.</p>
          <Link to="/game" className="mt-5 inline-block rounded-2xl bg-[#173e32] px-6 py-3 text-sm font-bold text-white">
            장소 찾기
          </Link>
        </section>
      )}
      {[...days].map(([day, items]) => (
        <section key={day} className="space-y-3">
          <h2 className="text-sm font-bold text-[#486c53]">{day}</h2>
          {items.map((entry) => <DiaryCard key={entry.id} entry={entry} />)}
        </section>
      ))}
      <footer className="space-y-2 border-t border-[#dbe5d8] pt-4">
        <p className="text-sm text-[#52695c]">사진 일기는 이 기기에만 저장돼요</p>
        {entries?.length > 0 && <OriginalPhotoCredit />}
      </footer>
    </div>
  )
}
