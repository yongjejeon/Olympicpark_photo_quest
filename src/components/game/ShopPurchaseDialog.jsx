import { useState } from 'react'
import bgPark from '../../assets/images/bg-park.jpg'
import { items, purchaseItem } from '../../lib/items.js'
import { withObjectParticle } from '../../lib/missionFlow.js'
import { useCoins } from '../../lib/useCoins.js'
import { useSavedCustomization } from '../../lib/useCustomization.js'
import { CharacterPreview, ItemArtwork } from './CustomizationPreview.jsx'
import GameButton from './GameButton.jsx'
import GameModal from './GameModal.jsx'
import Icon from './Icon.jsx'

export default function ShopPurchaseDialog({ item, owned, onClose, onPurchased }) {
  const coins = useCoins()
  const { character } = useSavedCustomization()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const remaining = coins - item.price
  const question = `${withObjectParticle(item.name)} 살까요?`

  async function buy() {
    setPending(true)
    try {
      await purchaseItem(item.id)
      onPurchased()
    } catch (cause) {
      setError(cause.message)
      setPending(false)
    }
  }

  return (
    <GameModal label={question} onClose={pending ? undefined : onClose} className="space-y-4">
      <h2 className="font-jua text-[26px] leading-tight">{question}</h2>
      <div className="flex aspect-[5/3] items-center justify-center overflow-hidden rounded-game border-2 border-line bg-mint bg-cover bg-position-[center_76%]"
        style={{ backgroundImage: `url(${bgPark})` }}>
        {item.category === 'character' ? (
          <CharacterPreview character={{ ...character, [item.type]: item.id }} items={items} compact />
        ) : (
          <span className="block h-[78px] w-[110px]"><ItemArtwork item={item} /></span>
        )}
      </div>
      <div>
        <p className="flex items-center gap-2 font-jua text-2xl">
          <Icon name="coin" size={26} /><span>{item.price} 탐험 코인</span>
        </p>
        <p className="mt-1 text-sm text-moss">
          {owned ? '이미 보유한 아이템이에요.' : remaining < 0
            ? `코인이 부족해요. ${-remaining}코인이 더 필요해요.`
            : `구매하면 ${remaining}코인이 남아요.`}
        </p>
      </div>
      {error && <p role="alert" className="text-sm font-bold text-bark">{error}</p>}
      <div className="space-y-2">
        {!owned && (remaining < 0 ? (
          <GameButton to="/game">모험으로 코인 모으기</GameButton>
        ) : (
          <GameButton variant="yellow" disabled={pending} onClick={buy}>{item.price}코인으로 구매</GameButton>
        ))}
        <GameButton variant="white" disabled={pending} onClick={onClose}>{owned ? '닫기' : '취소'}</GameButton>
      </div>
    </GameModal>
  )
}
