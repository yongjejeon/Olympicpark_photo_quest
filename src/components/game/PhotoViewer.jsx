import GameButton from './GameButton.jsx'
import GameModal from './GameModal.jsx'

/**
 * 사진 크게 보기 팝업 (미션 결과, 사진일기 장소 상세·시민기록에서 같이 쓴다, #56).
 * 원본 사진이면 아래에 장소 이름과 설명을 함께 보여준다.
 * @param {{ photo: { src: string, title: string, place?: string, description?: string }, onClose: () => void }} props
 */
export default function PhotoViewer({ photo, onClose }) {
  return (
    <GameModal label={photo.title} onClose={onClose} className="space-y-4 p-4">
      <img src={photo.src} alt={photo.title} className="max-h-[55vh] w-full rounded-2xl border-2 border-line bg-mint object-contain" />
      <div className="px-1">
        <p className="font-jua text-lg text-forest">{photo.title}</p>
        {photo.place && <h2 className="mt-1 font-jua text-2xl">{photo.place}</h2>}
        {photo.description && <p className="mt-1 text-sm leading-6">{photo.description}</p>}
      </div>
      <GameButton variant="white" onClick={onClose}>닫기</GameButton>
    </GameModal>
  )
}
