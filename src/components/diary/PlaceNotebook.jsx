import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { getCommunityPhotoPage } from '../../lib/api.js'
import { placeName } from '../../lib/missionFlow.js'
import { formatPhotoDate } from '../../lib/missionPhotos.js'
import PhotoCard from '../game/PhotoCard.jsx'
import PillButton from '../game/PillButton.jsx'
import GameButton from '../game/GameButton.jsx'
import CommunityGallery from './CommunityGallery.jsx'
import OriginalPhotoCredit from './OriginalPhotoCredit.jsx'

const GALLERY_HASH = '#community-photos'

function CitizenPhotoList({ photos, place, large = false }) {
  return (
    <ul className={`grid gap-4 ${large ? 'grid-cols-1' : 'mt-5 grid-cols-2 gap-x-[14px]'}`}>
      {photos.map((photo) => (
        <li key={photo.photoUrl} className="min-w-0">
          <PhotoCard size={large ? 'gallery' : 'record'} contain={large} src={photo.photoUrl} alt={`시민이 찍은 ${place} 사진`} title={formatPhotoDate(photo.createdAt)} />
        </li>
      ))}
    </ul>
  )
}

export default function PlaceNotebook({ mission, children }) {
  const [feed, setFeed] = useState(null)
  const [status, setStatus] = useState('loading')
  const [request, setRequest] = useState({ cursor: null })
  const previewRef = useRef(null)
  const moreRef = useRef(null)
  const returnScroll = useRef(null)
  const location = useLocation()
  const navigate = useNavigate()
  const place = placeName(mission)
  const expanded = Boolean(mission && location.hash === GALLERY_HASH)
  const missionId = mission?.id

  useEffect(() => {
    if (!missionId) return
    let active = true
    getCommunityPhotoPage(missionId, request.cursor)
      .then((page) => {
        if (!active) return
        setFeed((previous) => request.cursor ? {
          photos: [...previous.photos, ...page.photos], total: previous.total, nextCursor: page.nextCursor,
        } : page)
        setStatus('ready')
      })
      .catch(() => { if (active) setStatus('error') })
    return () => { active = false }
  }, [missionId, request])

  useLayoutEffect(() => {
    if (expanded) {
      returnScroll.current = window.scrollY
      window.scrollTo(0, 0)
    } else if (returnScroll.current !== null) {
      window.scrollTo(0, returnScroll.current)
      moreRef.current?.focus({ preventScroll: true })
      returnScroll.current = null
    }
  }, [expanded])

  function loadNext() {
    setStatus('loading')
    setRequest({ cursor: feed?.nextCursor ?? null })
  }

  function openGallery() {
    navigate({ pathname: location.pathname, search: location.search, hash: GALLERY_HASH }, {
      state: { fromCommunityPreview: true }, preventScrollReset: true,
    })
  }

  function closeGallery() {
    if (location.state?.fromCommunityPreview) navigate(-1)
    else navigate({ pathname: location.pathname, search: location.search }, { replace: true, preventScrollReset: true })
  }

  if (!mission) return children

  const count = feed && (feed.total == null ? `사진 ${feed.photos.length}장 이상` : `사진 ${feed.total}장`)
  const hasPhotos = Boolean(feed?.photos.length)
  let feedback
  if (status === 'loading') feedback = <p role="status" className="mt-4">시민 기록을 불러오는 중이에요.</p>
  else if (status === 'error') feedback = (
    <div className="mt-4 space-y-2">
      <p role="alert">시민 기록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p>
      <PillButton onClick={loadNext}>다시 시도</PillButton>
    </div>
  )
  else if (!hasPhotos) feedback = <p className="mt-4">아직 이 장소에 공유된 사진이 없어요.</p>

  return (
    <>
      <div inert={expanded} className="flex flex-1 flex-col">
        {children}
        <section ref={previewRef} aria-labelledby="community-heading" className="mt-6 border-t-2 border-divider pt-6 text-sm text-moss">
          <div className="flex items-center gap-2">
            <h2 id="community-heading" className="font-jua text-[26px] leading-9 text-ink">시민기록</h2>
            <span className="text-xs font-bold text-forest">{count}</span>
            <PillButton ref={moreRef} className="ml-auto min-h-11" aria-expanded={expanded} onClick={openGallery}>+더보기</PillButton>
          </div>
          <p className="mt-1">이곳을 다녀간 다른 탐험가들의 사진이에요.</p>
          {hasPhotos ? <CitizenPhotoList photos={feed.photos.slice(0, 2)} place={place} /> : feedback}
        </section>
        <div className="mt-auto pt-6"><OriginalPhotoCredit /></div>
      </div>
      {expanded && (
        <CommunityGallery previewRef={previewRef} place={place} count={count} onBack={closeGallery}>
          {hasPhotos && <CitizenPhotoList photos={feed.photos} place={place} large />}
          {feedback}
          {feed?.nextCursor && status === 'ready' && (
            <GameButton variant="white" onClick={loadNext} className="mx-auto mt-5 max-w-sm">다음 사진 불러오기</GameButton>
          )}
        </CommunityGallery>
      )}
    </>
  )
}
