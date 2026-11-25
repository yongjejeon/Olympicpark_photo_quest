import { Link } from 'react-router-dom'

// Figma '게임 버튼 / cta·equip' = green, 'alt' = white, 'claim·buy' = yellow
const VARIANTS = {
  green: 'bg-cta',
  white: 'bg-white',
  yellow: 'bg-coin',
}

/**
 * 큰 게임 버튼 (338 × 52, Jua 22). 누르면 그림자가 사라지며 3px 내려간다.
 * to가 있으면 화면 이동 링크, 없으면 버튼.
 * @param {{ variant?: 'green' | 'white' | 'yellow', to?: string, className?: string }} props
 *   나머지 props(onClick, disabled, type …)는 그대로 전달된다.
 */
export default function GameButton({ variant = 'green', to, className = '', children, ...props }) {
  const classes = [
    'flex h-[52px] w-full items-center justify-center rounded-game border-2 border-line px-4',
    'font-jua text-[22px] leading-none text-ink shadow-game',
    'transition-[transform,box-shadow] duration-75 active:translate-y-[3px] active:shadow-none',
    'disabled:pointer-events-none disabled:opacity-50',
    VARIANTS[variant] ?? VARIANTS.green,
    className,
  ].join(' ')

  if (to) {
    return <Link to={to} className={classes} {...props}>{children}</Link>
  }
  return <button type="button" className={classes} {...props}>{children}</button>
}
