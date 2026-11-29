import hoyaDefault from '../../assets/icons/hoya.svg'
import hoyaFace from '../../assets/icons/hoyaFace.svg'
import hoyaBase from '../../assets/images/shop/hoya-base.svg?no-inline'
import hoyaHappy from '../../assets/images/hoya-happy.png'
import hoyaShooting from '../../assets/images/hoya-photo.svg'   // 찰칵: 카메라를 얼굴 앞에 든 호야 (벡터)
import hoyaSad from '../../assets/icons/hoya-sad.svg'   // 아쉬움: 미션 실패, 오류 (#96)

// 마스코트 호야. 그 포즈의 그림이 있으면 그림, 없으면 점선 자리 표시 (2026-11-25: "호야 그림이 있으면 넣는다").
// 크기는 Figma 시안에서 호야가 차지하는 크기 (docs/ui-figma.md 7장). 그림은 그 크기 안에 비율대로 맞춘다.
// 새 포즈 그림을 받으면 ART에 한 줄 추가하면 쓰는 쪽은 고칠 필요가 없다. 같은 파일 이름으로 덮어쓰면 그림만 바뀐다.
const POSES = {
  dressing: { width: 120, height: 137, label: '호야' },
  default: { width: 168, height: 195, label: '호야' },   // 기본 포즈: 게임 홈, 꾸미기, 마이페이지
  happy: { width: 88, height: 99, label: '신남' },       // 미션 성공
  sad: { width: 88, height: 99, label: '아쉬움' },       // 미션 실패, 오류
  curious: { width: 88, height: 99, label: '갸웃' },     // 미션 제시, 준비 중 — 그림 없음
  shooting: { width: 58, height: 78, label: '찰칵' },    // 사진 미션, 판정 중
  face: { width: 34, height: 34, label: '' },            // 탐험가 칩, 탭바, 프로필, 말풍선 옆
}

const ART = {
  dressing: hoyaBase,
  default: hoyaDefault,
  face: hoyaFace,
  happy: hoyaHappy,
  shooting: hoyaShooting,
  sad: hoyaSad,
}

/**
 * @param {{ pose?: keyof typeof POSES, size?: number, scale?: number, className?: string }} props
 *   size: 얼굴(face)처럼 정사각형일 때 크기를 바꾼다
 *   scale: 포즈 기본 크기를 비율 그대로 키운다 (예: 1.4)
 */
export default function HoyaPlaceholder({ pose = 'default', size, scale = 1, className = '' }) {
  const p = POSES[pose] ?? POSES.default
  const width = size ?? Math.round(p.width * scale)
  const height = size ?? Math.round(p.height * scale)
  const art = ART[pose]

  if (art) {
    return (
      <img
        src={art}
        alt=""
        aria-hidden="true"
        draggable={false}
        style={{ width, height }}
        className={`shrink-0 select-none object-contain ${className}`}
      />
    )
  }

  const round = pose === 'face' ? 'rounded-full' : 'rounded-[28%]'
  return (
    <div
      aria-hidden="true"
      style={{ width, height }}
      className={`flex shrink-0 items-center justify-center border-2 border-dashed border-[#f29a4a] bg-[#fff3e0]/85 ${round} ${className}`}
    >
      {p.label && <span className="font-jua text-xs text-[#c9772f]">{p.label}</span>}
    </div>
  )
}
