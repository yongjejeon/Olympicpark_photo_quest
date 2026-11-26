import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { getCommunityPhotoPage } from '../../lib/api.js'
import { placeName } from '../../lib/missionFlow.js'
import { formatPhotoDate } from '../../lib/missionPhotos.js'
import LoadingSpinner from '../game/LoadingSpinner.jsx'
import PhotoCard from '../game/PhotoCard.jsx'
import PhotoViewer from '../game/PhotoViewer.jsx'
import PillButton from '../game/PillButton.jsx'
import AlbumCarousel from './AlbumCarousel.jsx'
import CommunityGallery from './CommunityGallery.jsx'
import OriginalPhotoCredit from './OriginalPhotoCredit.jsx'

const GALLERY_HASH = '#community-photos'

const PRELOAD_LIMIT_MS = 8000   // 사진 하나가 끝없이 안 받아져도 이 시간이 지나면 보여준다

// 받은 사진을 미리 내려받아 둔다 → 다 받은 뒤에 한꺼번에 보여준다 (#56, 하나씩 늦게 뜨지 않게)
function preloadPhotos(photos) {
  const all = Promise.all(photos.map(({ photoUrl }) => new Promise((resolve) => {
    const image = new Image()
    image.onload = image.onerror = resolve
    image.src = photoUrl
  })))
  return Promise.race([all, new Promise((resolve) => setTimeout(resolve, PRELOAD_LIMIT_MS))])
}

// 시민 사진 카드. 누르면 크게 (#56)
function photoCards(photos, place, size, onOpen) {
  return photos.map((photo) => {
    const date = formatPhotoDate(photo.createdAt)
    return (
      <li key={photo.photoUrl} className="min-h-0 min-w-0">
        <button
          type="button" aria-label={`${date} 시민기록 사진 크게 보기`}
          onClick={() => onOpen({ src: photo.photoUrl, title: '시민기록', place, description: `${date}에 찍은 사진` })}
          className="block h-full w-full text-left transition active:translate-y-[2px]"
        >
          <PhotoCard size={size} contain={size === 'gallery'} src={photo.photoUrl} alt={`시민이 찍은 ${place} 사진`} title={date} />
        </button>
      </li>
    )
  })
}

export default function PlaceNotebook({ mission, children }) {
  const [feed, setFeed] = useState(null)
  const [status, setStatus] = useState('loading')
  const [request, setRequest] = useState({ cursor: null })
  const [viewing, setViewing] = useState(null)   // 크게 보는 시민 사진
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
      .then((page) => preloadPhotos(page.photos).then(() => page))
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
  if (status === 'loading') feedback = <LoadingSpinner className="mt-2">시민 기록을 불러오는 중이에요</LoadingSpinner>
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
          {hasPhotos ? <ul className="mt-5 grid grid-cols-2 gap-x-[14px]">{photoCards(feed.photos.slice(0, 2), place, 'record', setViewing)}</ul> : feedback}
        </section>
        <div className="mt-auto pt-6"><OriginalPhotoCredit /></div>
      </div>
      {expanded && (
        <CommunityGallery previewRef={previewRef} place={place} count={count} onBack={closeGallery}>
          {hasPhotos ? (
            <AlbumCarousel
              gallery total={feed.total} hasMore={Boolean(feed.nextCursor)} feedback={feedback}
              onLoadMore={status === 'ready' ? loadNext : undefined}
            >
              {photoCards(feed.photos, place, 'gallery', setViewing)}
            </AlbumCarousel>
          ) : feedback}
        </CommunityGallery>
      )}
      {/* 시민기록 화면(CommunityGallery) 밖에 둔다: 팝업에서 Esc를 눌러도 시민기록 화면까지 닫히지 않게 */}
      {viewing && <PhotoViewer photo={viewing} onClose={() => setViewing(null)} />}
    </>
  )
}
