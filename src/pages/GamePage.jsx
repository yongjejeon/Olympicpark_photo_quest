import { useEffect, useRef, useState } from 'react'
import missions from '../../data/missions.json'
import { getCommunityPhotos, judge, sharePhoto } from '../lib/api.js'
import { saveDiary, updateDiaryShared } from '../lib/records.js'
import { pickNextMission, restoreMission } from '../lib/missionSelection.js'
import { createPhotoShareSession } from '../lib/photoSharing.js'

// docs/fake-functions.md §2.5: 로컬 원본은 /data/, 게시 후에는 photo에 외부 URL이 담긴다.
function getMissionPhotoSrc(photo) {
    if (!photo) return ''
    if (/^https?:\/\//.test(photo)) return photo
    return '/data/' + photo.replace(/^\/+/, '').replace(/^data\//, '')
}

const LOCATION_GUIDE = '위치 권한을 허용해야 사진을 찍을 수 있어요'

function getCurrentLocation() {
    return new Promise((resolve, reject) => {
        if (!window.isSecureContext || !navigator.geolocation) {
            reject(new Error('위치 기능은 HTTPS 또는 localhost 환경에서 사용할 수 있어요'))
            return
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const lat = position.coords.latitude
                const lng = position.coords.longitude

                if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
                    reject(new Error('현재 위치를 확인할 수 없어요'))
                    return
                }

                resolve({ lat, lng })
            },
            reject,
            { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
        )
    })
}

function formatCapturedAt(date) {
    const offset = -date.getTimezoneOffset()
    const sign = offset >= 0 ? '+' : '-'
    const hours = String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0')
    const minutes = String(Math.abs(offset) % 60).padStart(2, '0')
    const localTime = new Date(date.getTime() + offset * 60000)
        .toISOString()
        .slice(0, 19)

    return localTime + sign + hours + ':' + minutes
}

async function resizePhoto(file) {
    if (!file.type.startsWith('image/')) {
        throw new Error('사진 파일만 선택할 수 있어요')
    }

    let source
    let imageUrl

    try {
        if (typeof createImageBitmap === 'function') {
            source = await createImageBitmap(file)
        } else {
            imageUrl = URL.createObjectURL(file)
            source = await new Promise((resolve, reject) => {
                const image = new Image()
                image.onload = () => resolve(image)
                image.onerror = () => reject(new Error('사진을 열 수 없어요'))
                image.src = imageUrl
            })
        }

        const width = source.width
        const height = source.height
        const scale = Math.min(1, 1280 / Math.max(width, height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(width * scale))
        canvas.height = Math.max(1, Math.round(height * scale))

        const context = canvas.getContext('2d')
        if (!context) throw new Error('사진을 변환할 수 없어요')

        context.drawImage(source, 0, 0, canvas.width, canvas.height)

        return await new Promise((resolve, reject) => {
            canvas.toBlob(
                (blob) => {
                    if (blob) resolve(blob)
                    else reject(new Error('사진 크기를 줄이지 못했어요'))
                },
                'image/jpeg',
                0.85,
            )
        })
    } finally {
        if (typeof source?.close === 'function') source.close()
        if (imageUrl) URL.revokeObjectURL(imageUrl)
    }
}

// 지금 미션은 '다른 사진 보기'를 누를 때만 바뀐다. 다른 탭에 다녀오거나 새로고침해도 같은 미션을 유지한다.
const CURRENT_MISSION_KEY = 'photoquest.currentMissionId'

function loadCurrentMission() {
    try {
        return restoreMission(missions, localStorage.getItem(CURRENT_MISSION_KEY))
    } catch {
        return null   // 시크릿 모드 등 저장소를 못 쓰면 새로 고른다
    }
}

function saveCurrentMission(mission) {
    try {
        if (mission) localStorage.setItem(CURRENT_MISSION_KEY, mission.id)
    } catch {
        // 저장소를 못 쓰면 이번 화면에서만 유지된다
    }
}

export default function GamePage() {
    const [mission, setMission] = useState(() => loadCurrentMission() ?? pickNextMission(missions))
    const [locationStatus, setLocationStatus] = useState('idle')
    const [locationMessage, setLocationMessage] = useState('')
    const [busy, setBusy] = useState(false)
    const [result, setResult] = useState(null)
    const [preview, setPreview] = useState('')
    const [shareStatus, setShareStatus] = useState('idle')
    const [shareError, setShareError] = useState('')
    const [communityPhotos, setCommunityPhotos] = useState([])
    const [communityStatus, setCommunityStatus] = useState('idle')
    const [showAllCommunity, setShowAllCommunity] = useState(false)
    const cameraInputRef = useRef(null)
    const shareSessionRef = useRef(null)
    const sharingInFlightRef = useRef(false)

    useEffect(() => {
        if (!navigator.permissions?.query) return undefined

        let active = true
        let permission

        navigator.permissions.query({ name: 'geolocation' }).then((status) => {
            if (!active) return

            permission = status
            if (status.state === 'denied') setLocationStatus('denied')

            status.onchange = () => {
                if (status.state !== 'granted') {
                    setLocationStatus(status.state === 'denied' ? 'denied' : 'idle')
                    setLocationMessage('')
                }
            }
        }).catch(() => {
            // Safari 등 Permissions API를 지원하지 않으면 직접 위치를 요청한다.
        })

        return () => {
            active = false
            if (permission) permission.onchange = null
        }
    }, [])

    useEffect(() => {
        saveCurrentMission(mission)
    }, [mission])

    useEffect(() => {
        return () => {
            if (preview) URL.revokeObjectURL(preview)
        }
    }, [preview])

    const imageUrl = mission ? getMissionPhotoSrc(mission.photo) : ''
    const canTakePhoto = Boolean(
        mission && imageUrl && locationStatus === 'ready' && !busy
        && shareStatus !== 'uploading' && communityStatus !== 'loading',
    )

    function clearShareState() {
        shareSessionRef.current = null
        setShareStatus('idle')
        setShareError('')
        setCommunityPhotos([])
        setCommunityStatus('idle')
        setShowAllCommunity(false)
    }

    function showOtherPhoto() {
        if (busy || sharingInFlightRef.current) return

        const next = pickNextMission(missions, mission)
        if (!next) return

        setMission(next)
        setResult(null)
        setPreview('')
        setLocationMessage('')
        clearShareState()
    }

    async function allowLocation() {
        setLocationStatus('checking')
        setLocationMessage('')

        try {
            await getCurrentLocation()
            setLocationStatus('ready')
        } catch (error) {
            setLocationStatus(error?.code === 1 ? 'denied' : 'error')
            setLocationMessage(error?.code === 1 ? '' : (error?.message || '현재 위치를 확인할 수 없어요'))
        }
    }

    async function handleCapture(event) {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (!file || !mission || busy || sharingInFlightRef.current || locationStatus !== 'ready') return

        const capturedAt = formatCapturedAt(new Date())
        setBusy(true)
        setResult(null)
        setLocationMessage('')
        clearShareState()

        try {
            // 촬영 직전에 허용된 권한을 다시 확인해 실제 위치를 사진과 함께 기록한다.
            const location = await getCurrentLocation()
            const myPhoto = await resizePhoto(file)
            const verdict = await judge(mission, myPhoto)

            setPreview(URL.createObjectURL(myPhoto))

            if (!verdict.passed) {
                setResult({ type: 'retry', score: verdict.score, hint: verdict.hint })
                return
            }

            const id = await saveDiary({
                missionId: mission.id,
                myPhoto,
                score: verdict.score,
                shared: false,
                location,
                capturedAt,
            })

            // 저장된 성공 사진만 공유할 수 있다. 미동의 상태에서는 외부 공유 함수를 호출하지 않는다.
            shareSessionRef.current = createPhotoShareSession({
                missionId: mission.id,
                photoBlob: myPhoto,
                diaryId: id,
                sharePhoto,
                updateDiaryShared,
            })
            setResult({ type: 'success', score: verdict.score, id, myPhoto, missionId: mission.id })
        } catch (error) {
            if (error?.code === 1 || error?.code === 2 || error?.code === 3) {
                setLocationStatus(error.code === 1 ? 'denied' : 'error')
                setLocationMessage(error.code === 1 ? '' : '현재 위치를 확인할 수 없어요. 다시 시도해 주세요')
            } else {
                setResult({ type: 'error', message: error?.message || '사진을 처리하지 못했어요' })
            }
        } finally {
            setBusy(false)
        }
    }

    async function loadCommunityPhotos(missionId, newPhotoUrl = '') {
        setCommunityStatus('loading')

        try {
            const photos = await getCommunityPhotos(missionId)
            // 업로드 직후 API 조회가 늦어져도 공유 완료 사진을 먼저 보여준다.
            const withLatest = newPhotoUrl && !photos.some((photo) => photo.photoUrl === newPhotoUrl)
                ? [{ photoUrl: newPhotoUrl, createdAt: new Date().toISOString() }, ...photos]
                : photos

            setCommunityPhotos(withLatest.slice(0, 20))
            setCommunityStatus('ready')
        } catch {
            setCommunityStatus('error')
        }
    }

    async function acceptSharing() {
        if (result?.type !== 'success' || !shareSessionRef.current) return
        if (sharingInFlightRef.current || !['idle', 'failed'].includes(shareStatus)) return

        sharingInFlightRef.current = true
        setShareStatus('uploading')
        setShareError('')

        try {
            const { photoUrl } = await shareSessionRef.current.accept()
            const latestUrl = photoUrl || preview

            setCommunityPhotos([{ photoUrl: latestUrl, createdAt: new Date().toISOString() }])
            setShareStatus('shared')
            await loadCommunityPhotos(result.missionId, latestUrl)
        } catch (error) {
            setShareStatus('failed')
            setShareError(error?.message || '업로드에 실패했어요. 다시 시도해 주세요.')
        } finally {
            sharingInFlightRef.current = false
        }
    }

    function declineSharing() {
        if (result?.type !== 'success' || shareStatus !== 'idle' || sharingInFlightRef.current) return
        if (shareSessionRef.current?.decline()) {
            // '아니요'는 화면 상태만 바꾼다. sharePhoto / updateDiaryShared는 절대 호출하지 않는다.
            setShareStatus('declined')
        }
    }

    return (
        <div className="space-y-5 pb-7 text-[#173e32]">
            <header className="pt-3">
                <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#eaf3e5] px-3 py-1.5 text-[11px] font-bold tracking-[0.13em] text-[#427c4b]">
                    <span aria-hidden="true">✦</span> OLYMPIC PARK PHOTO QUEST
                </div>
                <h1 className="text-[28px] font-extrabold tracking-[-0.055em]">사진 속 장소 찾기</h1>
                <p className="mt-1.5 text-sm leading-6 text-[#74867b]">
                    오래된 공원 사진 한 장, 지금의 풍경에서 찾아보세요.
                </p>
            </header>

            {mission ? (
                <>
                    <section aria-label="오늘의 미션">
                        <div className="overflow-hidden rounded-[26px] border border-[#dbe5d8] bg-[#f5f6f0] shadow-[0_14px_45px_rgba(26,62,47,0.09)]">
                            <div className="flex items-center justify-between px-5 py-4">
                                <div className="flex items-center gap-2.5">
                                    <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#dcebd8] text-lg">📷</span>
                                    <div>
                                        <p className="text-[10px] font-bold tracking-[0.15em] text-[#79917d]">TODAY'S MISSION</p>
                                        <p className="mt-0.5 text-sm font-bold">오늘의 사진 미션</p>
                                    </div>
                                </div>
                                <span className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#58715e] shadow-sm">
                                    {mission.takenAt ? mission.takenAt.slice(0, 4) + '년 촬영' : '촬영 연도 미상'}
                                </span>
                            </div>

                            <div className="relative flex min-h-[270px] items-center justify-center bg-[#dce5d7]">
                                {imageUrl ? (
                                    <img
                                        src={imageUrl}
                                        alt="현재 미션의 옛 올림픽공원 풍경"
                                        className="h-[315px] w-full object-contain"
                                    />
                                ) : (
                                    <p role="alert" className="px-5 py-16 text-sm text-[#6e8276]">미션 사진을 불러오지 못했어요.</p>
                                )}
                                <span className="absolute bottom-3 left-3 rounded-full bg-[#173e32]/90 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                                    올림픽공원 기록 사진
                                </span>
                            </div>

                            <p className="bg-[#f5f6f0] px-4 py-2 text-center text-[10px] leading-4 text-[#60786b]">
                                출처: 한국체육산업개발(주) 올림픽공원 생태공원 갤러리 (공공누리 제2유형)
                            </p>

                            <div className="space-y-3 bg-white px-5 py-5">
                                <p className="text-[11px] font-bold tracking-[0.18em] text-[#80a16e]">PHOTO CHALLENGE</p>
                                <h2 className="text-[23px] font-extrabold tracking-[-0.055em]">여기는 어디일까요?</h2>
                                <p className="text-[13px] leading-6 text-[#74867b]">
                                    사진과 같은 장소를 찾아가서 직접 촬영해 보세요. 장소의 이름은 미션에 성공하면 공개돼요.
                                </p>
                                <button
                                    type="button"
                                    onClick={showOtherPhoto}
                                    disabled={busy || shareStatus === 'uploading' || !pickNextMission(missions, mission)}
                                    className="mt-1 flex w-full items-center justify-center gap-2 rounded-2xl border border-[#d8e4d8] bg-[#f5f8f1] px-4 py-3.5 text-sm font-bold text-[#356648] transition hover:bg-[#e6f0e2] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    <span aria-hidden="true">↻</span> 다른 사진 보기
                                </button>
                            </div>
                        </div>
                    </section>

                    <section className="rounded-[24px] bg-[#173e32] p-5 text-white">
                        <div className="flex items-center gap-2">
                            <span aria-hidden="true" className="text-xl">📍</span>
                            <h3 className="text-[17px] font-bold">발견한 장소 인증하기</h3>
                        </div>
                        <p className="mt-2 text-[13px] leading-6 text-[#c5d9cb]">
                            사진을 촬영하려면 위치 확인이 필요해요. 위치 정보는 사진 일기에만 전달하고 별도로 서버에 보내지 않아요.
                        </p>

                        {locationStatus !== 'ready' ? (
                            <button
                                type="button"
                                onClick={allowLocation}
                                disabled={busy || locationStatus === 'checking'}
                                className="mt-4 w-full rounded-2xl bg-[#dcf1b8] px-4 py-3.5 text-sm font-extrabold text-[#244634] transition hover:bg-[#c8e79b] disabled:cursor-wait disabled:opacity-60"
                            >
                                {locationStatus === 'checking' ? '현재 위치 확인 중...' : '위치 권한 허용하기'}
                            </button>
                        ) : (
                            <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-[#d5eebb]">
                                <span aria-hidden="true">✓</span> 위치 확인 완료
                            </p>
                        )}

                        <input
                            ref={cameraInputRef}
                            type="file"
                            accept="image/*"
                            capture="environment"
                            disabled={!canTakePhoto}
                            onChange={handleCapture}
                            aria-label="장소 인증 사진 촬영"
                            className="sr-only"
                        />
                        <button
                            type="button"
                            onClick={() => cameraInputRef.current?.click()}
                            disabled={!canTakePhoto}
                            className="mt-3 w-full rounded-2xl bg-white px-4 py-4 text-[15px] font-extrabold text-[#173e32] transition hover:bg-[#edf5e7] disabled:cursor-not-allowed disabled:bg-[#9aada4] disabled:text-[#e4ebe7]"
                        >
                            {busy ? '사진 확인 중...' : '📸 사진 찍고 인증하기'}
                        </button>
                        {locationStatus !== 'ready' && (
                            <p role="status" className="mt-3 text-center text-xs leading-5 text-[#f1e9ca]">
                                {LOCATION_GUIDE}
                                {locationMessage && <span className="mt-1 block">{locationMessage}</span>}
                            </p>
                        )}
                        {locationStatus === 'ready' && (
                            <p className="mt-3 text-center text-[11px] leading-5 text-[#c5d9cb]">
                                촬영 후 위치를 한 번 더 확인합니다.
                            </p>
                        )}
                    </section>

                    {result && (
                        <section
                            role="status"
                            aria-live="polite"
                            className="rounded-[24px] border border-[#dbe5d8] bg-[#f6f9f3] p-5"
                        >
                            {result.type === 'success' ? (
                                <>
                                    <p className="text-xs font-extrabold tracking-[0.13em] text-[#43814d]">MISSION COMPLETE</p>
                                    <h3 className="mt-2 text-xl font-extrabold">🎉 정답이에요! {result.score}점</h3>
                                    <div className="mt-3 rounded-2xl bg-white p-4">
                                        <p className="text-xs font-bold text-[#6f9771]">{mission.zone} 구역 · 장소 해설</p>
                                        <h4 className="mt-1 text-base font-bold">{mission.title}</h4>
                                        <p className="mt-2 text-[13px] leading-6 text-[#65786d]">{mission.description}</p>
                                    </div>

                                    <div className="mt-5 rounded-2xl border border-[#d7e8d8] bg-white p-4">
                                        {shareStatus === 'idle' && (
                                            <>
                                                <p className="text-[11px] font-bold tracking-[0.13em] text-[#4e8754]">
                                                    SHARE YOUR MEMORY
                                                </p>
                                                <h4 className="mt-2 text-lg font-extrabold tracking-tight">
                                                    시민 기록으로 남길까요?
                                                </h4>
                                                <p className="mt-2 text-[13px] leading-6 text-[#65786d]">
                                                    이 사진을 올림픽공원 시민 기록으로 남길까요? 다른 방문객도 볼 수 있어요.
                                                </p>
                                                <div className="mt-4 grid grid-cols-2 gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={acceptSharing}
                                                        className="min-h-12 rounded-xl bg-[#245b43] px-3 py-3 text-[13px] font-bold text-white transition hover:bg-[#194831]"
                                                    >
                                                        네, 남길게요
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={declineSharing}
                                                        className="min-h-12 rounded-xl border border-[#d6e3d7] bg-[#f5f8f3] px-3 py-3 text-[13px] font-bold text-[#506c59] transition hover:bg-[#e6eee4]"
                                                    >
                                                        아니요
                                                    </button>
                                                </div>
                                                <p className="mt-3 text-[11px] leading-[19px] text-[#829087]">
                                                    판정을 위해 사진이 서버로 전송되며, 공유하지 않은 사진은 판정 후 바로 삭제돼요.
                                                </p>
                                            </>
                                        )}

                                        {shareStatus === 'uploading' && (
                                            <div role="status" aria-live="polite" className="py-5 text-center">
                                                <span aria-hidden="true" className="mx-auto mb-3 block h-7 w-7 animate-spin rounded-full border-[3px] border-[#c7decf] border-t-[#245b43]" />
                                                <p className="text-sm font-bold text-[#245b43]">시민 기록에 업로드 중...</p>
                                                <p className="mt-1 text-xs text-[#728276]">완료될 때까지 잠시만 기다려 주세요.</p>
                                            </div>
                                        )}

                                        {shareStatus === 'failed' && (
                                            <div role="alert" className="space-y-3">
                                                <h4 className="text-base font-bold text-[#a84735]">공유를 완료하지 못했어요.</h4>
                                                <p className="text-xs leading-5 text-[#7a716a]">{shareError}</p>
                                                <button
                                                    type="button"
                                                    onClick={acceptSharing}
                                                    className="min-h-12 w-full rounded-xl bg-[#245b43] px-4 py-3 text-sm font-bold text-white"
                                                >
                                                    다시 시도
                                                </button>
                                            </div>
                                        )}

                                        {shareStatus === 'declined' && (
                                            <div role="status" className="flex items-center gap-3 py-2">
                                                <span aria-hidden="true" className="text-2xl">🔒</span>
                                                <div>
                                                    <h4 className="text-sm font-bold">사진을 공유하지 않았어요.</h4>
                                                    <p className="mt-1 text-xs text-[#74867b]">시민 기록에 공개되지 않고 비공개로 유지돼요.</p>
                                                </div>
                                            </div>
                                        )}

                                        {shareStatus === 'shared' && (
                                            <div role="status" className="flex items-center gap-3 py-2">
                                                <span aria-hidden="true" className="text-2xl">🌿</span>
                                                <div>
                                                    <h4 className="text-sm font-bold">시민 기록에 남겼어요!</h4>
                                                    <p className="mt-1 text-xs text-[#74867b]">다른 방문객도 이 장소의 사진을 볼 수 있어요.</p>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {shareStatus === 'shared' && (
                                        <div className="mt-4 rounded-2xl border border-[#d7e8d8] bg-white p-4" aria-label="이 장소의 시민 기록">
                                            <div className="flex items-center justify-between gap-2">
                                                <h4 className="text-[15px] font-extrabold">이 장소의 시민 기록</h4>
                                                <span className="text-xs font-semibold text-[#6c876e]">
                                                    {communityPhotos.length}장
                                                </span>
                                            </div>
                                            <p className="mb-3 mt-1 text-xs text-[#7c8b80]">
                                                방금 남긴 사진을 포함한 방문객 기록이에요.
                                            </p>
                                            <div className="grid grid-cols-2 gap-2" aria-live="polite">
                                                {communityPhotos.slice(0, showAllCommunity ? 20 : 4).map((photo, index) => (
                                                    <img
                                                        key={photo.photoUrl + index}
                                                        src={photo.photoUrl}
                                                        alt={index === 0 ? '이 장소에 공유한 시민 사진' : '이 장소의 시민 기록 사진'}
                                                        loading={index >= 4 ? 'lazy' : 'eager'}
                                                        className="aspect-square w-full rounded-xl bg-[#e9efe7] object-cover"
                                                    />
                                                ))}
                                            </div>
                                            {communityPhotos.length > 4 && (
                                                <button
                                                    type="button"
                                                    onClick={() => setShowAllCommunity((previous) => !previous)}
                                                    className="mt-3 min-h-11 w-full rounded-xl border border-[#d6e3d7] bg-[#f5f8f3] px-3 py-2 text-sm font-bold text-[#245b43]"
                                                >
                                                    {showAllCommunity ? '접기' : '시민 기록 더 보기'}
                                                </button>
                                            )}
                                            {communityStatus === 'loading' && (
                                                <p role="status" className="mt-3 text-xs text-[#75877a]">시민 기록 불러오는 중...</p>
                                            )}
                                            {communityStatus === 'error' && (
                                                <div role="alert" className="mt-3 space-y-2">
                                                    <p className="text-xs text-[#a84735]">기록 목록을 불러오지 못했어요. 공유된 사진은 위에 표시돼요.</p>
                                                    <button
                                                        type="button"
                                                        onClick={() => loadCommunityPhotos(result.missionId)}
                                                        className="rounded-lg border border-[#d8e4d7] px-3 py-2 text-xs font-bold text-[#245b43]"
                                                    >
                                                        목록 다시 불러오기
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </>
                            ) : result.type === 'retry' ? (
                                <>
                                    <p className="text-xs font-extrabold tracking-[0.13em] text-[#b4553f]">MISSION FAILED</p>
                                    <h3 className="mt-2 text-xl font-extrabold">아쉬워요, 실패예요 · {result.score}점</h3>
                                    <p className="mt-2 text-sm leading-6 text-[#697b70]">
                                        {result.hint || '원본 사진과 비교해서 위치나 방향을 바꿔 다시 찍어 보세요.'}
                                    </p>
                                    <p className="mt-1 text-xs text-[#8a9a8f]">50점 이상이면 성공이에요.</p>
                                </>
                            ) : (
                                <>
                                    <h3 className="text-lg font-bold">사진을 처리하지 못했어요</h3>
                                    <p className="mt-2 text-sm text-[#697b70]">{result.message}</p>
                                </>
                            )}
                            {preview && (
                                <img
                                    src={preview}
                                    alt="방금 촬영한 인증 사진"
                                    className="mt-4 max-h-64 w-full rounded-xl bg-[#e7eee4] object-contain"
                                />
                            )}
                        </section>
                    )}
                </>
            ) : (
                <section className="rounded-2xl bg-[#f3f6f0] p-8 text-center text-sm text-[#5c7667]">
                    현재 선택할 수 있는 미션 사진이 없어요.
                </section>
            )}
        </div>
    )
}
