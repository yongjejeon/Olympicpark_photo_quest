import hoyaExplore from '../../assets/images/hoya-explore.svg'
import GameButton from '../game/GameButton.jsx'
import Icon from '../game/Icon.jsx'
import GateScreen from './GateScreen.jsx'

// 시작 화면 (#35, docs/ui-design.md 4.1). Figma 완성 시안이 없어 게임 홈 분위기에 맞춰 만들었다.
// 옛 올림픽공원 사진(실제 미션 사진)을 폴라로이드처럼 겹치고, 돋보기를 든 호야가 살펴보는 모습으로 "사진 한 장 들고 떠나는 탐험"을 보여준다.

function Polaroid({ src, caption, captionAlign = 'text-center', className = '' }) {
  return (
    <figure className={`absolute w-[176px] rounded-[6px] border-2 border-line bg-white p-2 pb-1.5 shadow-game ${className}`}>
      <img src={src} alt="" className="aspect-[4/3] w-full rounded-[3px] bg-mint object-cover" draggable={false} />
      <figcaption className={`px-1 pt-1.5 font-jua text-[15px] leading-none text-moss ${captionAlign}`}>{caption}</figcaption>
    </figure>
  )
}

export default function StartScreen({ onStart }) {
  return (
    <GateScreen>
      <div className="space-y-4 pt-6">
        <p className="mx-auto w-fit rounded-full border-2 border-line bg-cream px-3.5 py-1 font-num text-[12px] font-extrabold tracking-[0.14em] text-forest shadow-game">
          OLYMPIC PARK PHOTO WALK
        </p>
        {/* 하늘 위 게임 제목: 흰 글자 + 진한 초록 테두리 */}
        <h1 className="text-center font-jua text-[42px] leading-[1.15] text-white [-webkit-text-stroke:7px_var(--color-line)] [paint-order:stroke_fill] [text-shadow:0_4px_0_rgb(31_59_43/0.72)]">
          올림픽공원
          <br />
          사진 속 장소 찾기
        </h1>
      </div>

      {/* 옛 미션 사진: 벚꽃 핀 올림픽공원(m141), 88호수의 가을(m043), 세계평화의문(m020) */}
      <div aria-hidden="true" className="flex flex-1 items-center justify-center py-4">
        <div className="relative h-[270px] w-full max-w-[340px]">
          <Polaroid src="/photos/m141.jpg" caption="2011. 봄" captionAlign="text-left" className="left-0 top-2 -rotate-[11deg]" />
          <Polaroid src="/photos/m043.jpg" caption="2011. 가을" captionAlign="text-right" className="right-0 top-0 rotate-[9deg]" />
          <Polaroid src="/photos/m020.jpg" caption="여기는 어디일까?" className="left-1/2 top-[60px] -translate-x-1/2 -rotate-[2deg]" />
          <span className="absolute left-1/2 top-[44px] ml-[58px] flex h-12 w-12 rotate-12 items-center justify-center rounded-full border-2 border-line bg-coin font-jua text-[28px] text-ink shadow-game">
            ?
          </span>
          {/* 돋보기로 사진을 살펴보는 호야 (벡터 그림) */}
          <img src={hoyaExplore} alt="" width={136} height={136} draggable={false} className="absolute -bottom-9 -right-4 h-[136px] w-[136px] select-none" />
        </div>
      </div>

      <div className="space-y-4">
        <p className="mx-auto w-fit rounded-full bg-cream/90 px-4 py-1.5 text-[15px] font-bold text-moss">
          사진 한 장 들고 떠나는 공원 탐험
        </p>
        {/* 누르고 싶게: 숨쉬기 + 빛줄기 + 화살표 톡톡 ('동작 줄이기' 설정이면 멈춤) */}
        <GameButton onClick={onStart} className="relative gap-1 overflow-hidden motion-safe:animate-breathe">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/4 -skew-x-12 bg-white/40 motion-safe:animate-shine motion-reduce:hidden"
          />
          <span className="relative">START</span>
          <Icon name="arrow" size={22} className="relative motion-safe:animate-nudge-x" />
        </GameButton>
        {/* 원본 사진은 공공누리 제2유형 → 출처 표시가 이용 조건 (docs/ui-design.md 9장 남은 질문 1) */}
        <p className="-mt-1 text-center text-[11px] leading-4 text-white [text-shadow:0_1px_2px_rgb(31_59_43/0.9)]">
          사진 출처: 한국체육산업개발(주) 올림픽공원 생태공원 갤러리
        </p>
      </div>
    </GateScreen>
  )
}
