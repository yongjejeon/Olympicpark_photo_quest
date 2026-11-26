/**
 * 큰 분류 탭 (둥근 알약 모양, 고른 탭은 코인색으로 튀어나와 있다). 상점의 호야 꾸미기/공원 장식과
 * 꾸미기의 홈/캐릭터가 같은 모양을 쓴다. 누르면 게임 버튼처럼 쑥 눌린다.
 * @param {{ options: { id: string, label: import('react').ReactNode, buttonProps?: import('react').ComponentProps<'button'> }[], value: string, onChange: (id: string) => void, label: string }} props
 *   label: 화면 읽기 프로그램이 읽을 묶음 이름
 */
export default function CategoryTabs({ options, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-full border-2 border-line bg-tab p-1">
      {options.map((option) => (
        <button key={option.id} {...option.buttonProps} type="button" aria-pressed={value === option.id} onClick={() => onChange(option.id)}
          className={`min-h-10 min-w-0 flex-1 rounded-full border-2 font-jua text-lg transition-[transform,box-shadow,background-color] duration-75 active:translate-y-[2px] active:shadow-none ${value === option.id ? 'border-line bg-coin shadow-game' : 'border-transparent text-moss active:bg-cream'}`}>
          {option.label}
        </button>
      ))}
    </div>
  )
}
