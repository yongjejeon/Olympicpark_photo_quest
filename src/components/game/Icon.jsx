import arrow from '../../assets/icons/arrow.svg'
import back from '../../assets/icons/back.svg'
import camera from '../../assets/icons/camera.svg'
import coin from '../../assets/icons/coin.svg'
import decorate from '../../assets/icons/decorate.svg'
import home from '../../assets/icons/home.svg'
import hoyaFace from '../../assets/icons/hoyaFace.svg'
import journal from '../../assets/icons/journal.svg'
import shop from '../../assets/icons/shop.svg'

const ICONS = { arrow, back, camera, coin, decorate, home, hoyaFace, journal, shop }   // hoyaFace: 호야 얼굴 (탐험가 칩, 탭바 마이페이지)

/**
 * 게임 아이콘 (Figma '게임 아이콘 / …'에서 내보낸 SVG).
 * 꾸밈용이라 화면 읽기 프로그램에는 숨긴다. 뜻은 옆 글자로 전한다.
 * @param {{ name: keyof typeof ICONS, size?: number, className?: string }} props
 */
export default function Icon({ name, size = 25, className = '' }) {
  return (
    <img
      src={ICONS[name]}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      draggable={false}
      className={`inline-block shrink-0 select-none ${className}`}
    />
  )
}
