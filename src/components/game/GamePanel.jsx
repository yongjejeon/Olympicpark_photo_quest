/**
 * 게임 창 (Figma '게임 창', 364 × 654): 공원 배경 위에 올리는 크림색 큰 판.
 * 크기는 내용에 맞춘다. 사진 미션, 결과, 사진일기, 상점 등 대부분의 화면 내용이 이 안에 들어간다.
 */
export default function GamePanel({ className = '', children, ...props }) {
  return (
    <section
      className={`rounded-[24px] border-[2.4px] border-line bg-cream p-5 text-ink shadow-panel ${className}`}
      {...props}
    >
      {children}
    </section>
  )
}
