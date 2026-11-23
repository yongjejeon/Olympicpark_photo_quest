import { useEffect, useRef, useState } from 'react'
import missions from '../../data/missions.json'
import { judge } from '../lib/api.js'
import { saveDiary } from '../lib/records.js'
import { pickNextMission } from '../lib/missionSelection.js'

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

export default function GamePage() {
    const [mission, setMission] = useState(() => pickNextMission(missions))
    const [locationStatus, setLocationStatus] = useState('idle')
    const [locationMessage, setLocationMessage] = useState('')
    const [busy, setBusy] = useState(false)
    const [result, setResult] = useState(null)
    const [preview, setPreview] = useState('')
    const cameraInputRef = useRef(null)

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
        return () => {
            if (preview) URL.revokeObjectURL(preview)
        }
    }, [preview])

    const imageUrl = mission ? getMissionPhotoSrc(mission.photo) : ''
    const canTakePhoto = Boolean(mission && imageUrl && locationStatus === 'ready' && !busy)

    function showOtherPhoto() {
        if (busy) return

        const next = pickNextMission(missions, mission)
        if (!next) return

        setMission(next)
        setResult(null)
        setPreview('')
        setLocationMessage('')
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
        if (!file || !mission || busy || locationStatus !== 'ready') return

        const capturedAt = formatCapturedAt(new Date())
        setBusy(true)
        setResult(null)
        setLocationMessage('')

        try {
            // 촬영 직전에 허용된 권한을 다시 확인해 실제 위치를 사진과 함께 기록한다.
            const location = await getCurrentLocation()
            const myPhoto = await resizePhoto(file)
            const verdict = await judge(mission, myPhoto)

            setPreview(URL.createObjectURL(myPhoto))

            if (!verdict.passed) {
                setResult({ type: 'retry', score: verdict.score })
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

            // #14 공유 질문 연결 시, 저장 ID와 촬영 Blob을 그대로 재사용할 수 있도록 유지한다.
            setResult({ type: 'success', score: verdict.score, id, myPhoto })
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
                                    disabled={busy || !pickNextMission(missions, mission)}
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
                                    <p className="mt-3 text-xs leading-5 text-[#6b7c70]">
                                        현재 점수는 개발용 가짜 판정 결과예요. 사진 일기에는 저장을 요청했지만, 임시 저장 함수는 새로고침 시 기록이 초기화됩니다.
                                    </p>
                                </>
                            ) : result.type === 'retry' ? (
                                <>
                                    <h3 className="text-lg font-bold">조금 더 비슷한 각도를 찾아볼까요?</h3>
                                    <p className="mt-2 text-sm leading-6 text-[#697b70]">
                                        임시 판정 점수는 {result.score}점이에요. 위치와 사진을 다시 확인하고 재도전해 보세요.
                                    </p>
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
