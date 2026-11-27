import { useState } from 'react'
import hoyaExplore from '../../assets/images/hoya-explore.svg'
import springPark from '../../assets/images/bg-park-spring.jpg'
import { items } from '../../lib/items.js'
import OriginalPhotoCredit from '../diary/OriginalPhotoCredit.jsx'
import { CharacterPreview, ItemArtwork } from '../game/CustomizationPreview.jsx'
import GameButton from '../game/GameButton.jsx'
import GameModal from '../game/GameModal.jsx'
import Icon from '../game/Icon.jsx'

function PhotoPrint({ src, className }) {
  return (
    <div className={`absolute rounded-[4px] border border-line bg-white p-1.5 pb-3 shadow-card ${className}`}>
      <img src={src} alt="" draggable={false} className="size-full rounded-[2px] object-cover" />
    </div>
  )
}

const steps = [
  {
    topic: '사진 미션', icon: 'camera', title: '옛 사진 속 장소를 찾아요',
    text: '호야와 함께 올림픽공원의 옛 사진을 따라 걸어요. 홈에서 ‘탐험 시작’을 누르고, 힌트 지도를 보며 같은 구도로 찍어 보세요.',
    hasArchivePhoto: true,
    art: <>
      <PhotoPrint src="/photos/m020.jpg" className="left-[7%] top-[12%] h-[73%] w-[65%] -rotate-6" />
      <img src={hoyaExplore} alt="" className="absolute right-[3%] bottom-[1%] h-[74%] w-[43%] object-contain" />
    </>,
  },
  {
    topic: '사진일기 · 마이페이지', icon: 'journal', title: '오늘의 탐험을 기록해요',
    text: '성공한 사진은 사진일기에 모여요. 원하면 시민 기록으로 공유할 수 있어요. 마이페이지 달력에서는 탐험한 날의 사진을 다시 볼 수 있어요.',
    hasArchivePhoto: true,
    art: <>
      <div className="absolute inset-x-[6%] inset-y-[13%] rotate-[-3deg] rounded-xl border-2 border-line bg-cream shadow-card">
        <span className="absolute inset-y-0 left-1/2 border-l-2 border-divider" />
      </div>
      <PhotoPrint src="/photos/m141.jpg" className="left-[9%] top-[21%] h-[59%] w-[42%] -rotate-6" />
      <PhotoPrint src="/photos/m043.jpg" className="right-[8%] top-[17%] h-[59%] w-[42%] rotate-3" />
    </>,
  },
  {
    topic: '상점 · 꾸미기', icon: 'decorate', title: '호야와 내 공원을 꾸며요',
    text: '새 미션에 성공하면 탐험 코인을 받아요. 상점에서 옷과 장식, 계절 배경을 고른 뒤 꾸미기 탭에서 호야를 입히고 장식을 놓아 보세요.',
    art: <>
      <img src={springPark} alt="" className="absolute inset-0 size-full object-cover object-[center_64%]" />
      <div className="absolute right-[14%] bottom-[10%] h-[48%] w-[34%]">
        <ItemArtwork item={items.find((item) => item.id === 'bench')} />
      </div>
      <div className="absolute bottom-[7%] left-[15%]">
        <CharacterPreview compact width="clamp(75px, 25vw, 108px)" character={{ hat: 'straw-hat' }} items={items} />
      </div>
    </>,
  },
]

export default function ParkTutorial({ onFinish, onClose }) {
  const [page, setPage] = useState(0)
  const step = steps[page]
  const last = page === steps.length - 1

  return (
    <GameModal label="호야의 탐험 가이드" dimBackground={Boolean(onClose)} onClose={onClose} className="px-4 py-4">
      <div className="flex min-h-8 items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 font-jua text-lg"><Icon name="hoyaFace" size={26} />호야의 탐험 가이드</p>
        {onClose && <button type="button" onClick={onClose} className="min-h-11 px-2 text-sm font-bold text-forest">닫기</button>}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <div aria-hidden="true" className="flex flex-1 gap-1">
          {steps.map(({ topic }, i) => <span key={topic} className={`h-1.5 flex-1 rounded-full ${i <= page ? 'bg-forest' : 'bg-divider'}`} />)}
        </div>
        <span aria-hidden="true" className="font-num text-xs font-extrabold tabular-nums text-moss">{page + 1} / {steps.length}</span>
      </div>
      <div key={step.topic} className="mt-3 motion-safe:animate-rise-in">
        <div aria-hidden="true" className="relative aspect-[16/9] max-h-[22dvh] w-full select-none overflow-hidden rounded-game border-2 border-line bg-mint">
          {step.art}
        </div>
        {step.hasArchivePhoto && <div className="mt-1"><OriginalPhotoCredit /></div>}
      </div>
      <div aria-live="polite" aria-atomic="true" className="mt-4 min-h-[120px]">
        <p className="flex items-center gap-1.5 text-xs font-bold text-forest">
          <span className="sr-only">{steps.length}단계 중 {page + 1}단계. </span><Icon name={step.icon} size={17} />{step.topic}
        </p>
        <h2 className="mt-1.5 font-jua text-[clamp(22px,6.5vw,26px)] leading-tight">{step.title}</h2>
        <p className="mt-2 text-sm leading-6 text-moss">{step.text}</p>
      </div>
      <div className="mt-4 flex gap-2">
        {page > 0 && <GameButton variant="white" className="max-w-20" onClick={() => setPage(page - 1)}>이전</GameButton>}
        <GameButton onClick={last ? onFinish : () => setPage(page + 1)}>
          {last ? '가이드 마치기' : '다음'}<Icon name="arrow" size={18} className="ml-1" />
        </GameButton>
      </div>
    </GameModal>
  )
}
