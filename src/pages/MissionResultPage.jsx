import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import missions from '../../data/missions.json'
import BackChip from '../components/game/BackChip.jsx'
import CoinChip from '../components/game/CoinChip.jsx'
import GameButton from '../components/game/GameButton.jsx'
import GameLabel from '../components/game/GameLabel.jsx'
import GamePanel from '../components/game/GamePanel.jsx'
import HoyaPlaceholder from '../components/game/HoyaPlaceholder.jsx'
import coinBig from '../assets/images/coin-big.svg'
import ParkScreen from '../components/game/ParkScreen.jsx'
import GameModal from '../components/game/GameModal.jsx'
import PhotoCard from '../components/game/PhotoCard.jsx'
import CoinFlight from '../components/mission/CoinFlight.jsx'
import { useLeaveGuard } from '../components/mission/useLeaveGuard.js'
import { useMissionShare } from '../components/mission/useMissionShare.js'
import { earnMissionCoins, previewMissionCoins } from '../lib/coins.js'
import { clearMissionResult, getMissionResult, placeName } from '../lib/missionFlow.js'
import { missionPhotoSrc } from '../lib/missionPhotos.js'
import { hoyaHint } from '../lib/hintCopy.js'

// F. 미션 결과 (#23, docs/ui-design.md 4.7·4.7-2, docs/mission-flow.md)
// 판정 결과는 카메라 화면에서 메모리로 넘겨받는다. 새로고침 등으로 없으면 사진 미션으로 돌아간다.
// 성공 화면: 사진을 누르면 크게 (원본은 장소 설명 포함), '기록으로 남기기'를 고르지 않고 떠나면 먼저 묻는다.

// 사진 크게 보기 팝업. 원본이면 아래에 장소 이름과 설명
function PhotoViewer({ photo, onClose }) {
  return (
    <GameModal label={photo.title} onClose={onClose} className="space-y-4 p-4">
      <img src={photo.src} alt={photo.title} className="max-h-[55vh] w-full rounded-2xl border-2 border-line bg-mint object-contain" />
      <div className="px-1">
        <p className="font-jua text-lg text-forest">{photo.title}</p>
        {photo.place && <h2 className="mt-1 font-jua text-2xl">{photo.place}</h2>}
        {photo.description && <p className="mt-1 text-sm leading-6">{photo.description}</p>}
      </div>
      <GameButton variant="white" onClick={onClose}>닫기</GameButton>
    </GameModal>
  )
}

// 떠나기 전에 묻기: 기록으로 남길까요?
function LeaveSharePrompt({ share, onYes, onNo, onCancel }) {
  const uploading = share.status === 'uploading'
  return (
    <GameModal label="기록으로 남길까요?" onClose={uploading ? undefined : onCancel} className="space-y-4 text-center">
      <h2 className="font-jua text-[26px]">기록으로 남길까요?</h2>
      <p className="text-sm leading-6 text-moss">이 사진을 올림픽공원 시민 기록으로 남기면 다른 탐험가도 볼 수 있어요.</p>
      {share.status === 'failed' && <p role="alert" className="text-xs text-[#a84735]">{share.error}</p>}
      {uploading ? (
        <p role="status" className="py-3 font-jua text-lg text-forest">시민 기록에 올리는 중…</p>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <GameButton onClick={onYes}>{share.status === 'failed' ? '다시 시도' : '예'}</GameButton>
          <GameButton variant="white" onClick={onNo}>아니오</GameButton>
        </div>
      )}
    </GameModal>
  )
}

// 성공: 받은 코인 = 동전 더미 + 큰 숫자, 칸 없이 (2026-11-25, 통계 칸처럼 보이지 않게).
// 동전이 하나씩 떨어져 쌓이고, 날아가는 코인은 이 더미(coinRef)에서 출발한다.
const COIN_STACK = [
  { left: 4, top: 22, rotate: -14 },
  { left: 40, top: 26, rotate: 10 },
  { left: 20, top: 4, rotate: -4 },
  { left: 54, top: 8, rotate: 16 },
]

function CoinReward({ coins, coinRef }) {
  return (
    <div className="flex items-center justify-center gap-5 py-1">
      <div ref={coinRef} aria-hidden="true" className="relative h-[72px] w-[104px] shrink-0">
        {COIN_STACK.map((c, i) => (
          <img
            key={i}
            src={coinBig}
            alt=""
            width={48}
            height={48}
            style={{ left: c.left, top: c.top, rotate: `${c.rotate}deg`, animationDelay: `${i * 90}ms` }}
            className="absolute drop-shadow-[0_3px_0_rgb(31_59_43/0.35)] motion-safe:animate-coin-drop"
          />
        ))}
      </div>
      <p className="leading-none">
        <span className="sr-only">받은 탐험 코인 </span>
        <span className="font-num text-[46px] font-extrabold">+{coins}</span>
        <span className="ml-1 font-jua text-[22px]">코인</span>
      </p>
    </div>
  )
}

// 실패: 성공 화면의 코인 자리에 다시 찍는 방법. 코인은 성공해야 받는다 (2026-11-25, 성공·실패 같은 배치)
// 왼쪽 호야 얼굴 + 오른쪽 말풍선. 말풍선은 게임 홈 말풍선과 같은 모양 (테두리, 둥근 모서리, 아래 입체 그림자, Jua 18),
// 꼬리만 왼쪽(호야 쪽)을 가리킨다. 문구는 호야 말투 (src/lib/hintCopy.js)
function RetryHint({ hint }) {
  return (
    <div className="flex items-center gap-3">
      <HoyaPlaceholder pose="face" size={48} />
      <div className="min-w-0 flex-1">
        <p className="relative rounded-game border-2 border-line bg-white px-4 py-2 font-jua text-[18px] leading-tight shadow-game">
          <span className="sr-only">호야: </span>{hoyaHint(hint)}
          {/* 꼬리: 왼쪽 가운데, 호야를 가리킨다 (홈 말풍선의 아래 꼬리를 왼쪽으로) */}
          <span
            aria-hidden="true"
            className="absolute -left-[7px] top-1/2 h-3 w-3 -translate-y-1/2 rotate-45 border-b-2 border-l-2 border-line bg-white"
          />
        </p>
      </div>
    </div>
  )
}

export default function MissionResultPage() {
  const navigate = useNavigate()
  // 방금 판정한 미션 (성공하면 '지금 미션'은 이미 다음 미션으로 바뀌어 있으므로 결과에 담긴 미션을 쓴다)
  // 화면에 들어올 때 한 번 잡아 둔다 (떠나면서 메모리의 결과를 지워도 이 화면이 '결과 없음'으로 바뀌지 않게)
  const [result] = useState(getMissionResult)
  const [mission] = useState(() => missions.find((m) => m.id === result?.missionId) ?? null)
  const [photoUrl, setPhotoUrl] = useState('')
  // 받을 코인은 화면에 들어올 때 한 번 정한다 (받은 뒤에도 '+84'가 그대로 보이게)
  // 판정 결과에 적어 두어, 뒤로 가기로 다시 와도 같은 숫자가 보이고 다시 날아가지 않게 한다.
  const [reward] = useState(() => {
    if (result && result.coinReward === undefined) {
      result.coinReward = result.passed ? previewMissionCoins(result.missionId, result.score) : 0
    }
    return result?.coinReward ?? 0
  })
  const coinRef = useRef(null)
  const [coinError, setCoinError] = useState('')
  const [viewing, setViewing] = useState(null)   // 크게 보는 사진 { src, title, place?, description? }
  const [leaveTo, setLeaveTo] = useState(null)   // 떠나려던 주소 (기록으로 남길까요? 팝업)
  const share = useMissionShare({
    missionId: result?.missionId,
    diaryId: result?.passed ? result.diaryId : null,
    photo: result?.photo,
    initialStatus: result?.shareStatus,
  })

  // 고른 결과를 판정 결과에 적어 둔다 (뒤로 가기로 다시 와도 또 묻거나 또 올리지 않게)
  useEffect(() => {
    if (result && (share.status === 'shared' || share.status === 'declined')) result.shareStatus = share.status
  }, [result, share.status])

  // 공유를 고르지 않은 채 다른 화면으로 가려 하면 먼저 묻는다 (탭바, 뒤로, 코인 칩, 앨범 링크 …)
  useLeaveGuard(share.undecided && !leaveTo, setLeaveTo)

  useEffect(() => {
    if (!result?.photo) return undefined
    const url = URL.createObjectURL(result.photo)
    setPhotoUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [result?.photo])

  if (!mission || !result) return <Navigate to="/game" replace />

  const place = placeName(mission)
  const passed = result.passed

  // 코인은 버튼 없이 자동으로 받는다 (2026-11-25). 날아간 코인이 칩에 닿을 때 넣어서 칩 숫자가 그때 올라간다.
  // 같은 미션은 한 번만 들어간다 (coins.js), 판정 결과에도 받았다고 적어 둔다.
  function earnCoins() {
    if (result.coinsEarned) return
    result.coinsEarned = true
    try {
      earnMissionCoins({ missionId: mission.id, score: result.score, label: `${place} 사진 미션` })
    } catch (e) {
      setCoinError(e?.message || '코인을 받지 못했어요')
    }
  }

  // 다른 화면으로 가기. 공유를 아직 고르지 않았으면 먼저 묻는다
  function leave(to) {
    if (share.undecided) { setLeaveTo(to); return }
    go(to)
  }

  function go(to) {
    setLeaveTo(null)
    clearMissionResult()
    navigate(to)
  }

  async function shareAndLeave() {
    if (await share.accept()) go(leaveTo)
  }

  function skipAndLeave() {
    share.decline()
    go(leaveTo)
  }

  // 성공할 때 이미 다음 미션으로 바뀌어 있다 (MissionCameraPage)
  const nextMission = () => leave('/game')

  function retake() {
    clearMissionResult()
    navigate('/game/shoot', { replace: true })
  }

  return (
    <ParkScreen className="space-y-[22px]">
      <div className="flex items-start justify-between gap-2">
        <BackChip to="/">공원으로</BackChip>
        <CoinChip />
      </div>

      <GamePanel className="space-y-6 px-[17px] pb-6 pt-5">
        <header className="flex items-start justify-between gap-3">
          <div>
            <GameLabel tone="gold">사진 미션 결과</GameLabel>
            {/* 성공·실패 같은 배치 (2026-11-25): 큰 제목 = 점수, 아래 = 같은 글꼴로 작게.
                성공 "100점!" / "(장소) 발견!", 실패 "29점" / "아쉬워요!" (실패는 장소 이름을 알려 주지 않는다) */}
            <h1 className="mt-3 font-jua text-[38px] leading-tight">{passed ? `${result.score}점!` : `${result.score}점`}</h1>
            <p className="mt-1 font-jua text-[24px] leading-tight">{passed ? `${place} 발견!` : '아쉬워요!'}</p>
          </div>
          <HoyaPlaceholder pose={passed ? 'happy' : 'sad'} />
        </header>

        {/* 사진을 누르면 크게 (원본은 장소 설명 포함) */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            aria-label="원본 사진 크게 보기"
            onClick={() => setViewing({ src: missionPhotoSrc(mission.photo), title: '원본 사진', place: passed ? place : '', description: passed ? mission.description : '' })}
            className="text-left transition active:translate-y-[2px]"
          >
            {/* 성공하면 카드 이름 = 장소 이름. 실패하면 답을 알려 주지 않게 '원본 사진' */}
            <PhotoCard src={missionPhotoSrc(mission.photo)} alt="원본 사진" title={passed ? place : '원본 사진'} size="compare" />
          </button>
          <button
            type="button"
            aria-label="내가 찍은 사진 크게 보기"
            onClick={() => photoUrl && setViewing({ src: photoUrl, title: '내가 찍은 사진' })}
            className="text-left transition active:translate-y-[2px]"
          >
            <PhotoCard src={photoUrl || undefined} alt="내가 찍은 사진" title="내가 찍은 사진" size="compare" />
          </button>
        </div>

        {passed ? (
          <>
            {reward > 0 && <CoinReward coins={reward} coinRef={coinRef} />}
            {reward > 0 && !result.coinsEarned && <CoinFlight fromRef={coinRef} onArrive={earnCoins} />}

            {/* 기록으로 남기기: 점수 바로 아래 (2026-11-25). 고르지 않고 떠나면 팝업으로 묻는다 */}
            {result.diaryId && (
              share.status === 'shared' ? (
                <p role="status" className="text-center text-sm font-bold">
                  🌿 시민 기록에 남겼어요 · <Link to={`/community/${mission.id}`} className="text-forest underline underline-offset-4">시민 기록 보기</Link>
                </p>
              ) : share.status === 'declined' ? null : (
                <div>
                  {/* 안내는 버튼 위에 한 줄로 (2026-11-25) */}
                  {/* 좁은 휴대폰(360px)에서도 한 줄에 들어가게 화면 폭에 맞춰 글자 크기를 줄인다 */}
                  <p className="mb-1.5 whitespace-nowrap text-center text-[min(11px,2.75vw)] text-moss">다른 탐험가도 볼 수 있어요 · 위치는 공유하지 않아요</p>
                  <GameButton variant="white" onClick={share.accept} disabled={share.status === 'uploading'}>
                    {share.status === 'uploading' ? '올리는 중…' : share.status === 'failed' ? '기록으로 남기기 (다시 시도)' : '기록으로 남기기'}
                  </GameButton>
                  {share.status === 'failed' && <p role="alert" className="mt-1.5 text-center text-xs text-[#a84735]">{share.error}</p>}
                </div>
              )
            )}

            {reward === 0 && (
              <p className="rounded-[15px] bg-mint px-4 py-3 text-center text-[13px] font-medium">이미 코인을 받은 장소예요. 다른 장소를 찾아 코인을 모아 보세요!</p>
            )}
            {coinError && <p role="alert" className="text-center text-xs text-[#a84735]">{coinError}</p>}

            <div className="space-y-3">
              <GameButton onClick={nextMission}>다음 모험</GameButton>
              <Link to={`/diary/${mission.id}`} className="block text-center font-jua text-[17px] text-forest">{place} 앨범 보기</Link>
            </div>
          </>
        ) : (
          <>
            <RetryHint hint={result.hint} />
            <div className="space-y-3">
              <GameButton onClick={retake}>다시 찍기</GameButton>
              <GameButton variant="white" to="/game">미션으로</GameButton>
            </div>
          </>
        )}
      </GamePanel>

      {viewing && <PhotoViewer photo={viewing} onClose={() => setViewing(null)} />}
      {leaveTo && <LeaveSharePrompt share={share} onYes={shareAndLeave} onNo={skipAndLeave} onCancel={() => setLeaveTo(null)} />}
    </ParkScreen>
  )
}
