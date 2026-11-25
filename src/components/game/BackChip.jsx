import { Link } from 'react-router-dom'
import Icon from './Icon.jsx'

/**
 * 뒤로 가기 칩 (Figma '게임 버튼 / 뒤로', 103 × 42). 예: `< 공원으로`, `< 미션으로`, `< 앨범 목록`
 * @param {{ to?: string, onClick?: () => void, children?: React.ReactNode }} props
 */
export default function BackChip({ to, onClick, children = '공원으로' }) {
  const classes = [
    'inline-flex h-[42px] items-center gap-0.5 rounded-game border-2 border-line bg-white pl-1.5 pr-3.5',
    'font-jua text-[17px] leading-none text-ink shadow-game',
    'transition-[transform,box-shadow] duration-75 active:translate-y-[3px] active:shadow-none',
  ].join(' ')
  const content = (
    <>
      <Icon name="back" size={22} />
      {children}
    </>
  )

  if (to) return <Link to={to} className={classes}>{content}</Link>
  return <button type="button" onClick={onClick} className={classes}>{content}</button>
}
