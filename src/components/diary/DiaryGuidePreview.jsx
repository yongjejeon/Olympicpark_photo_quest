import Icon from '../game/Icon.jsx'
import PhotoCard from '../game/PhotoCard.jsx'
import DiaryScreen from './DiaryScreen.jsx'
import OriginalPhotoCredit from './OriginalPhotoCredit.jsx'

// 앱에 들어 있는 예시 사진을 실제 미션별로 짝지었다.
const examples = [
  { place: '몽촌토성', mine: '/mock/diary/d001.jpg', shared: '/mock/community/c002.jpg' },
  { place: '88호수', mine: '/mock/diary/d003.jpg', shared: '/mock/community/c003.jpg' },
]

export default function DiaryGuidePreview() {
  return (
    <DiaryScreen guidePreview>
      <header className="mb-1 flex flex-wrap items-center justify-between gap-x-1 gap-y-0.5">
        <h1 className="flex items-center gap-1 font-jua text-[26px] leading-tight [@media(max-height:38rem)]:text-[21px]"><Icon name="journal" />호야의 사진일기</h1>
        <span className="text-xs font-bold text-moss">예시 기록</span>
      </header>
      {examples.map(({ place, mine, shared }, index) => (
        <section key={place} className={index === 0 ? '' : 'mt-auto hidden pt-2 [@media(min-height:50rem)]:block'}>
          <h2 className="mb-1 font-jua text-base leading-5 text-forest">{place}</h2>
          <div className="grid grid-cols-2 gap-2.5">
            <PhotoCard size="record" src={mine} alt={`${place}에서 찍은 내 사진 예시`} title="내가 찍은 사진" />
            <PhotoCard size="record" src={shared} alt={`다른 탐험가가 공유한 ${place} 사진 예시`} title="시민 기록" />
          </div>
        </section>
      ))}
      <div className="mt-auto pt-2"><OriginalPhotoCredit /></div>
    </DiaryScreen>
  )
}
