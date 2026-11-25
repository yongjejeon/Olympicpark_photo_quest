// 작은 라벨 알약 (Figma '사진 미션' = mint, '올림픽공원' = cream, '사진 미션 결과' = gold). 높이 30, 모서리 14, 테두리 1.4px 진한 초록
const TONES = {
  mint: 'bg-mint text-[13px]',
  cream: 'bg-cream text-[15px]',
  gold: 'bg-[#fff0b7] text-[13px]',
}

/** @param {{ tone?: 'mint' | 'cream' | 'gold', children: React.ReactNode }} props */
export default function GameLabel({ tone = 'mint', children }) {
  return (
    <span className={`inline-flex h-[30px] items-center rounded-[14px] border-[1.4px] border-forest px-3 font-jua leading-none text-forest ${TONES[tone] ?? TONES.mint}`}>
      {children}
    </span>
  )
}
