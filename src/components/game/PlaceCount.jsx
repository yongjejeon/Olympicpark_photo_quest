import { useCountUp } from '../../lib/useCountUp.js'
import Icon from './Icon.jsx'

/**
 * 찾은 장소 수 칩 (게임 홈 왼쪽 위, 사진일기 앨범 오른쪽). 수가 바뀌면 숫자가 올라가고 칩이 살짝 튄다.
 * @param {{ found?: number, total: number, label?: string, icon?: boolean, className?: string }} props
 *   found: 아직 불러오는 중이면 undefined → '…'
 *   icon: 수첩 그림 (사진일기에서는 제목에 같은 그림이 있어서 뺀다)
 */
export default function PlaceCount({ found, total, label = '내 장소', icon = true, className = '' }) {
  const { value, bumped } = useCountUp(found ?? 0)
  return (
    <div className={`inline-flex items-center gap-1.5 rounded-[14px] border-2 border-line bg-cream py-1.5 pr-3 shadow-game transition-transform duration-200 ${icon ? 'pl-2' : 'pl-3'} ${bumped ? 'scale-105' : ''} ${className}`}>
      {icon && <Icon name="journal" size={20} />}
      <div className="leading-none">
        <p className="font-body text-[10px] font-bold tracking-[-0.02em] text-moss">{label}</p>
        <p className="mt-0.5 font-num text-[19px] font-extrabold tabular-nums">
          {found === undefined ? '…' : value} / {total}
          <span className="sr-only">곳 찾음</span>
        </p>
      </div>
    </div>
  )
}
