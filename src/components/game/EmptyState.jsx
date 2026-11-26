import Icon from './Icon.jsx'

/**
 * 비어 있을 때 안내 (보유 아이템 없음, 그날 탐험 기록 없음 등). 테두리 없는 베이지 칸 + 호야 얼굴.
 * @param {{ title: string, children?: React.ReactNode, className?: string }} props  children: 아래 작은 설명
 */
export default function EmptyState({ title, children, className = '' }) {
  return (
    <div className={`flex flex-col items-center rounded-game bg-tab px-4 py-5 text-center ${className}`}>
      <Icon name="hoyaFace" size={40} />
      <p className="mt-2 font-jua text-lg">{title}</p>
      {children && <p className="mt-1 text-xs leading-5 text-moss">{children}</p>}
    </div>
  )
}
