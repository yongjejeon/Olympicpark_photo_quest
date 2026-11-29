import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import missions from '../../data/missions.json'
import BackChip from '../components/game/BackChip.jsx'
import GameButton from '../components/game/GameButton.jsx'
import CameraPermissionHint from '../components/mission/CameraPermissionHint.jsx'
import JudgingOverlay from '../components/mission/JudgingOverlay.jsx'
import { judge, uploadSuccessRecord } from '../lib/api.js'
import { judgeShot } from '../lib/judgeShot.js'
import { getCurrentLocation } from '../lib/location.js'
import { hasPhotoStorageConsent } from '../lib/photoConsent.js'
import { loadCurrentMission, saveCurrentMission, setMissionResult } from '../lib/missionFlow.js'
import { pickNextMission } from '../lib/missionSelection.js'
import { missionPhotoSrc } from '../lib/missionPhotos.js'
import { relockPortrait, unlockOrientation } from '../lib/orientation.js'
import { captureVideoFrame, resizePhoto } from '../lib/photo.js'
import { getDiaryMissionIds, saveDiary } from '../lib/records.js'
import { useMissionCamera } from '../lib/useMissionCamera.js'
import { availablePresets, zoomLabel } from '../lib/cameraZoom.js'
import { useCameraZoom } from '../lib/useCameraZoom.js'

// E. 미션 카메라 + 판정 중 (#23, docs/ui-design.md 4.5·4.6, Figma '미션 카메라 / 예시 촬영')
// 앱 안 카메라에 원본을 겹쳐 보며 찍는다. 안 되면 휴대폰 기본 카메라 앱으로 대신 찍는다 (원본을 먼저 크게 보여줌).
// 앱에서 이 화면만 가로로 돌릴 수 있다 (#58, 원본 사진이 대부분 가로). 가로면 찍기 판이 오른쪽 옆으로 간다 (phone-landscape:).

const SIDE_PANEL = 'phone-landscape:w-[168px]'   // 가로일 때 오른쪽 찍기 판 폭

const DEPS = { getCurrentLocation, resizePhoto, judge, saveDiary, hasPhotoStorageConsent, uploadSuccessRecord }

function GuideFrame() {
  // 구도 맞추기 테두리 (Figma 240 × 187, 흰 4px 모서리)
  const corner = 'absolute h-8 w-8 border-white'
  return (
    // 카메라 화면 칸의 가운데 (칸 안에 있어서 가로·세로 모두 같은 자리)
    <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-[min(187px,60%)] w-[min(240px,77%)] -translate-x-1/2 -translate-y-1/2">
      <span className={`${corner} left-0 top-0 rounded-tl-lg border-l-4 border-t-4`} />
      <span className={`${corner} right-0 top-0 rounded-tr-lg border-r-4 border-t-4`} />
      <span className={`${corner} bottom-0 left-0 rounded-bl-lg border-b-4 border-l-4`} />
      <span className={`${corner} bottom-0 right-0 rounded-br-lg border-b-4 border-r-4`} />
    </div>
  )
}

/**
 * 줌 빠른 선택 (1x · 2x · 3x, 휴대폰 카메라 앱처럼). 지금 배율이 속한 버튼에 실제 배율(예: 1.7x)을 보여준다.
 * 두 손가락으로 미리보기를 벌리거나 오므려도 된다 (2026-11-29 현장 사용 후 추가).
 */
function ZoomChips({ zoom, range, onZoom }) {
  const presets = availablePresets(range)
  if (presets.length < 2) return null
  const activeIndex = presets.reduce((found, p, i) => (zoom >= p - 0.05 ? i : found), 0)
  return (
    <div role="group" aria-label="줌" className="pointer-events-auto flex gap-1.5 rounded-full bg-black/45 p-1 backdrop-blur-sm">
      {presets.map((p, i) => {
        const active = i === activeIndex
        return (
          <button
            key={p}
            type="button"
            onClick={() => onZoom(p)}
            aria-pressed={active}
            aria-label={`${p}배 줌`}
            className={`h-9 min-w-9 rounded-full px-2 font-num text-[13px] font-extrabold transition active:scale-95 ${active ? 'bg-white text-ink' : 'text-white'}`}
          >
            {active ? zoomLabel(zoom) : `${p}`}
          </button>
        )
      })}
    </div>
  )
}

/** 카메라 영상 비율 (돌리면 바뀐다). 미리보기 칸을 영상과 같은 비율로 맞춰 화면 확대 줌의 보이는 범위 = 찍히는 범위가 되게 한다 */
function useVideoRatio(videoRef, live) {
  const [ratio, setRatio] = useState(4 / 3)
  useEffect(() => {
    const video = videoRef.current
    if (!live || !video) return undefined
    const update = () => { if (video.videoWidth && video.videoHeight) setRatio(video.videoWidth / video.videoHeight) }
    update()
    video.addEventListener('resize', update)
    return () => video.removeEventListener('resize', update)
  }, [videoRef, live])
  return ratio
}

function OriginalThumb({ src, big, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={big ? '원본 사진 작게 보기' : '원본 사진 크게 보기'}
      className={`rounded-[14px] border-2 border-line bg-cream p-[5px] text-left shadow-game transition-[width] ${big ? 'w-[min(78vw,320px)]' : 'w-[117px]'}`}
    >
      <img src={src} alt="원본 사진" className="aspect-[107/67] w-full rounded-[9px] bg-mint object-cover" />
      <span className="flex justify-between px-1 pt-1 text-[11px] font-bold text-forest">
        원본 사진<span aria-hidden="true">{big ? '－' : '🔍'}</span>
      </span>
    </button>
  )
}

export default function MissionCameraPage() {
  const navigate = useNavigate()
  const [mission] = useState(() => loadCurrentMission(missions))
  const camera = useMissionCamera()
  const [bigThumb, setBigThumb] = useState(false)
  const [judging, setJudging] = useState(null)   // { file, previewUrl, error }
  const fileInputRef = useRef(null)
  const busyRef = useRef(false)
  const live = camera.status === 'live'
  const zoom = useCameraZoom(camera.videoRef, live)
  const videoRatio = useVideoRatio(camera.videoRef, live)

  useEffect(() => () => { if (judging?.previewUrl) URL.revokeObjectURL(judging.previewUrl) }, [judging?.previewUrl])
  // 이 화면에서만 세로 고정을 푼다. 나가면 다시 세로로 (#58)
  useEffect(() => {
    unlockOrientation()
    return relockPortrait
  }, [])

  if (!mission) return <Navigate to="/game" replace />
  const originalSrc = missionPhotoSrc(mission.photo)

  async function run(file, previewUrl) {
    if (busyRef.current) return
    busyRef.current = true
    setJudging({ file, previewUrl, error: '' })
    try {
      const result = await judgeShot({ mission, file, deps: DEPS })
      setMissionResult(result)
      // 성공하면 바로 다음 미션으로 바꿔 둔다 (다른 구역, 아직 찾지 않은 미션). 결과 화면은 방금 찍은 미션을 result.missionId로 보여준다.
      // 모두 찾았으면 그대로 두고, 홈·사진 미션 화면이 '모든 장소를 찾았어요'로 바꾼다
      if (result.passed) {
        const found = new Set(await getDiaryMissionIds().catch(() => [mission.id]))
        found.add(mission.id)
        saveCurrentMission(pickNextMission(missions, mission, Math.random, found) ?? mission)
      }
      navigate('/game/result', { replace: true })
    } catch (error) {
      setJudging({ file, previewUrl, error: error?.message || '사진을 처리하지 못했어요', errorKind: error?.kind })
    } finally {
      busyRef.current = false
    }
  }

  async function shoot() {
    if (busyRef.current || camera.status !== 'live') return
    try {
      const frame = await captureVideoFrame(camera.videoRef.current, zoom.digitalZoom)
      camera.pause()
      run(frame, URL.createObjectURL(frame))
    } catch (error) {
      setJudging({ file: null, previewUrl: '', error: error?.message || '사진을 찍지 못했어요' })
    }
  }

  function onPhoneCameraFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) run(file, URL.createObjectURL(file))
  }

  function retake() {
    setJudging(null)
    camera.resume()
    if (camera.status === 'fallback') fileInputRef.current?.click()
  }

  const phoneCameraInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept="image/*"
      capture="environment"
      onChange={onPhoneCameraFile}
      aria-label="휴대폰 카메라로 장소 사진 찍기"
      className="sr-only"
    />
  )

  return (
    <div className="relative min-h-dvh overflow-hidden bg-[#173e32] text-white phone-landscape:fixed phone-landscape:inset-0 phone-landscape:z-40 phone-landscape:overflow-y-auto">
      {/* 앱 안 카메라 화면 (fallback이면 숨김). video는 처음부터 있어야 카메라를 연결할 수 있다.
          보이는 것 = 찍히는 것: 찍기 판에 가리지 않는 칸에만 두고(세로: 위 칩 줄과 아래 판 사이, 가로: 오른쪽 판 왼쪽),
          잘라서 꽉 채우지 않고(object-contain) 카메라 화면 전체를 보여준다. 찍으면 이 전체가 그대로 저장된다.
          화면과 비율이 다르면 옆이나 위아래에 어두운 띠가 생긴다.
          줌 (2026-11-29): 영상을 영상과 같은 비율의 칸에 넣고(칸 = 영상이 보이는 곳), 화면 확대 줌이면 칸 안에서 가운데 기준으로 키운다.
          칸 밖은 잘려 보이지 않으므로 보이는 곳 = 찍을 때 잘라 저장하는 가운데 (cropForZoom) */}
      <div
        className="absolute inset-x-0 bottom-[222px] top-[72px] flex items-center justify-center phone-landscape:bottom-0 phone-landscape:right-[168px] phone-landscape:top-0"
        style={{ containerType: 'size' }}
      >
        <div
          className="relative overflow-hidden"
          style={{ width: `min(100cqw, ${100 * videoRatio}cqh)`, aspectRatio: String(videoRatio), touchAction: 'none' }}
          {...(live ? zoom.pinchHandlers : {})}
        >
          <video
            ref={camera.videoRef}
            playsInline
            muted
            autoPlay
            aria-label="카메라 화면"
            style={zoom.digitalZoom > 1 ? { transform: `scale(${zoom.digitalZoom})` } : undefined}
            className={`block h-full w-full object-contain ${live ? '' : 'invisible'}`}
          />
        </div>
        {live && <GuideFrame />}
        {live && zoom.range && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
            <ZoomChips zoom={zoom.zoom} range={zoom.range} onZoom={zoom.setZoom} />
          </div>
        )}
      </div>

      <div className="relative z-20 flex items-start justify-between gap-3 px-[14px] pt-[19px] phone-landscape:mr-[168px] phone-landscape:pt-3">
        <BackChip to="/game">미션으로</BackChip>
        {camera.status !== 'fallback' && <OriginalThumb src={originalSrc} big={bigThumb} onToggle={() => setBigThumb((v) => !v)} />}
      </div>

      {/* 아이폰: 카메라 허용을 매번 묻지 않게 하는 설정 안내 (#60). 기본 카메라 앱으로 찍을 때는 필요 없다 */}
      {camera.status !== 'fallback' && <CameraPermissionHint />}

      {camera.status === 'starting' && (
        <p role="status" className="relative z-10 mt-[30vh] text-center font-jua text-lg">카메라를 켜는 중…</p>
      )}

      {camera.status === 'fallback' ? (
        // 기본 카메라 앱 위에는 원본을 겹칠 수 없다 → 찍기 전에 원본을 크게 보여준다
        // 세로: 위에서 아래로 (안내 → 원본 → 문구 → 버튼).
        // 가로: 왼쪽에 원본을 화면 높이에 맞춰 크게, 오른쪽에 앱 안 카메라의 찍기 판과 같은 폭의 판 (문구 + 버튼). 스크롤 없이 한 화면
        <div className="relative z-10 px-5 pb-10 pt-6 phone-landscape:absolute phone-landscape:inset-0 phone-landscape:flex phone-landscape:p-0">
          <div className="phone-landscape:flex phone-landscape:min-w-0 phone-landscape:flex-1 phone-landscape:flex-col phone-landscape:gap-2 phone-landscape:pb-3 phone-landscape:pl-[max(16px,env(safe-area-inset-left))] phone-landscape:pr-4 phone-landscape:pt-[64px]">
            {camera.reason && <p className="mb-3 rounded-xl bg-white/10 px-4 py-3 text-sm leading-6 phone-landscape:mb-0 phone-landscape:py-1.5 phone-landscape:text-xs phone-landscape:leading-5">{camera.reason} 휴대폰 카메라로 찍어 주세요.</p>}
            <div className="phone-landscape:flex phone-landscape:min-h-0 phone-landscape:flex-1 phone-landscape:items-center phone-landscape:justify-center">
              {/* 테두리가 사진에 딱 맞게 (폭을 고정하면 가로 화면에서 높이 제한 때문에 양옆이 비어 바탕색이 보였다) */}
              <img src={originalSrc} alt="원본 사진" className="mx-auto block h-auto max-w-full rounded-2xl border-2 border-line phone-landscape:max-h-full phone-landscape:w-auto" />
            </div>
          </div>
          <div className={`phone-landscape:flex phone-landscape:shrink-0 phone-landscape:flex-col phone-landscape:justify-center phone-landscape:bg-park-shade phone-landscape:px-3 phone-landscape:pr-[max(12px,env(safe-area-inset-right))] ${SIDE_PANEL}`}>
            <p className="mt-4 text-center font-jua text-xl leading-snug phone-landscape:mt-0 phone-landscape:text-[17px]">원본을 잘 보고,<br />같은 자리에서 같은 방향으로 찍어 주세요</p>
            <GameButton onClick={() => fileInputRef.current?.click()} className="mt-5 phone-landscape:mt-4 phone-landscape:whitespace-nowrap phone-landscape:px-2 phone-landscape:text-[16px]">📷 카메라 열기</GameButton>
          </div>
          {phoneCameraInput}
        </div>
      ) : (
        <div className={`absolute inset-x-0 bottom-0 z-10 flex h-[222px] flex-col items-center bg-park-shade pb-[max(12px,env(safe-area-inset-bottom))] pt-7 phone-landscape:inset-y-0 phone-landscape:left-auto phone-landscape:right-0 phone-landscape:h-auto phone-landscape:justify-center phone-landscape:px-3 phone-landscape:pb-0 phone-landscape:pt-0 phone-landscape:pr-[max(12px,env(safe-area-inset-right))] ${SIDE_PANEL}`}>
          <p className="font-jua text-[22px] phone-landscape:text-center phone-landscape:text-[17px] phone-landscape:leading-snug">구도를 맞췄다면 찍어봐!</p>
          <button
            type="button"
            onClick={shoot}
            disabled={camera.status !== 'live'}
            aria-label="찍기"
            className="mt-[14px] flex h-[86px] w-[86px] items-center justify-center rounded-full border-[3px] border-ink bg-white transition active:scale-95 disabled:opacity-50"
          >
            <span className="h-[68px] w-[68px] rounded-full border-2 border-forest bg-cta" />
          </button>
          <button type="button" onClick={camera.switchToPhoneCamera} className="mt-3 text-[13px] font-medium text-white/80 underline underline-offset-4">
            휴대폰 카메라로 찍기
          </button>
        </div>
      )}

      {judging && (
        <JudgingOverlay
          error={judging.error}
          photoProblem={judging.errorKind === 'photo'}
          previewUrl={judging.previewUrl}
          onRetry={() => (judging.file ? run(judging.file, judging.previewUrl) : retake())}
          onRetake={retake}
        />
      )}
    </div>
  )
}
