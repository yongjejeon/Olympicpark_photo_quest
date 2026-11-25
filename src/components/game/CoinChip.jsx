import { Link } from 'react-router-dom'
import Icon from './Icon.jsx'

/**
 * 탐험 코인 칩 (Figma '게임 HUD / 탐험 코인', 114 × 44). 화면 위 오른쪽.
 * to가 있으면 누를 수 있다 (코인 내역 화면으로).
 * @param {{ amount?: number, to?: string }} props
 */
export default function CoinChip({ amount = 0, to }) {
  const classes = [
    'inline-flex h-[44px] min-w-[114px] items-center gap-1.5 rounded-game border-2 border-line bg-cream pl-1.5 pr-1',
    'text-left shadow-game',
    to ? 'transition-[transform,box-shadow] duration-75 active:translate-y-[3px] active:shadow-none' : '',
  ].join(' ')
  const content = (
    <>
      <Icon name="coin" size={29} />
      <span className="flex flex-col leading-none">
        <span className="font-body text-[10px] font-bold tracking-[-0.02em] text-bark">탐험 코인</span>
        <span className="mt-0.5 font-num text-[19px] font-extrabold text-ink">{amount.toLocaleString('ko-KR')}</span>
      </span>
      {to && <Icon name="arrow" size={16} className="ml-auto" />}
    </>
  )

  if (to) return <Link to={to} className={classes} aria-label={`탐험 코인 ${amount}개, 내역 보기`}>{content}</Link>
  return <div className={classes} aria-label={`탐험 코인 ${amount}개`}>{content}</div>
}
