import { Link } from 'react-router-dom'
import HoyaPlaceholder from './HoyaPlaceholder.jsx'
import Icon from './Icon.jsx'

/**
 * 탐험가 칩 (Figma '게임 HUD / 탐험가', 153 × 46). 화면 위 왼쪽.
 * @param {{ title?: string, name?: string, to?: string }} props  to가 있으면 누를 수 있다 (마이페이지로)
 */
export default function ExplorerChip({ title = '초보 탐험가', name = '호야', to }) {
  const classes = [
    'inline-flex h-[46px] min-w-[153px] items-center gap-2 rounded-game border-2 border-line bg-cream pl-1 pr-1',
    'text-left shadow-game',
    to ? 'transition-[transform,box-shadow] duration-75 active:translate-y-[3px] active:shadow-none' : '',
  ].join(' ')
  const content = (
    <>
      <span className="flex h-[38px] w-[38px] items-center justify-center rounded-[13px] bg-mint">
        <HoyaPlaceholder pose="face" size={34} />
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-body text-[10px] font-bold tracking-[-0.02em] text-moss">{title}</span>
        <span className="mt-0.5 font-jua text-[20px] text-ink">{name}</span>
      </span>
      {to && <Icon name="arrow" size={16} className="ml-auto" />}
    </>
  )

  if (to) return <Link to={to} className={classes} aria-label={`${title} ${name}, 내 정보 보기`}>{content}</Link>
  return <div className={classes}>{content}</div>
}
