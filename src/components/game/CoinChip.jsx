import { Link } from 'react-router-dom'
import { useCoins } from '../../lib/useCoins.js'
import { useCountUp } from '../../lib/useCountUp.js'
import Icon from './Icon.jsx'

/**
 * 탐험 코인 칩 (Figma '게임 HUD / 탐험 코인', 114 × 44). 화면 위 오른쪽.
 * 기본은 실제 보유 코인을 보여주고, 누르면 코인 내역(/coins)으로 간다.
 * 코인이 바뀌면 숫자가 올라가고(내려가고) 칩이 살짝 튄다.
 * 날아오는 코인 애니메이션의 도착점: data-coin-target (CoinFlight가 찾는다)
 * @param {{ amount?: number, to?: string | null }} props
 *   amount: 정해진 숫자를 보여줄 때만 (견본 화면 등). to={null}이면 누를 수 없다.
 */
export default function CoinChip({ amount: fixedAmount, to = '/coins' }) {
  const liveAmount = useCoins()
  const amount = fixedAmount ?? liveAmount
  const { value, bumped } = useCountUp(amount)
  const classes = [
    'inline-flex h-[44px] min-w-[114px] items-center gap-1.5 rounded-game border-2 border-line bg-cream pl-1.5 pr-1',
    'text-left shadow-game transition-transform duration-200',
    bumped ? 'scale-110' : '',
    to ? 'active:translate-y-[3px] active:shadow-none' : '',
  ].join(' ')
  const content = (
    <>
      <span data-coin-target className="inline-flex">
        <Icon name="coin" size={29} className={bumped ? 'animate-bounce' : ''} />
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-body text-[10px] font-bold tracking-[-0.02em] text-bark">탐험 코인</span>
        <span className="mt-0.5 font-num text-[19px] font-extrabold tabular-nums text-ink">{value.toLocaleString('ko-KR')}</span>
      </span>
      {to && <Icon name="arrow" size={16} className="ml-auto" />}
    </>
  )

  if (to) return <Link to={to} className={classes} aria-label={`탐험 코인 ${amount}개, 내역 보기`}>{content}</Link>
  return <div className={classes} aria-label={`탐험 코인 ${amount}개`}>{content}</div>
}
