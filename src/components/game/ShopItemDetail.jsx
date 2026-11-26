import { useEffect, useRef, useState } from 'react'
import { parkBackgroundStyle } from '../../lib/parkBackgrounds.js'
import { items, purchaseItem } from '../../lib/items.js'
import { useCoins } from '../../lib/useCoins.js'
import { useSavedCustomization } from '../../lib/useCustomization.js'
import { CharacterPreview, ItemArtwork } from './CustomizationPreview.jsx'
import GameButton from './GameButton.jsx'
import GameModal from './GameModal.jsx'
import GamePanel from './GamePanel.jsx'
import Icon from './Icon.jsx'

function ShopPreview({ item, wearable }) {
  const { character, backgroundId } = useSavedCustomization()
  if (item.category === 'background') {
    return (
      <div className="mt-3 flex justify-center rounded-[22px] border-2 border-line bg-owned p-2">
        <div className="aspect-[9/16] w-full max-w-[180px] overflow-hidden rounded-xl border border-line">
          <ItemArtwork item={item} />
        </div>
      </div>
    )
  }
  return (
    <div className={`relative mx-0.5 mt-3 overflow-hidden rounded-[22px] border-2 border-line bg-mint ${wearable ? 'aspect-[334/262]' : 'aspect-[334/216]'}`}>
      <div className="absolute inset-px rounded-[19px] bg-cover bg-center" style={parkBackgroundStyle(backgroundId)} />
      {wearable ? (
        <>
          {/* 호야 발밑 그림자. 공원 장식은 그림 안에 그림자가 있어서 따로 그리지 않는다 */}
          <span aria-hidden="true" className="absolute left-1/2 top-[82%] h-[6%] w-1/3 -translate-x-1/2 rounded-[50%] bg-park-shade/25" />
          <div className="absolute left-1/2 top-[49%] w-1/2 -translate-1/2">
            <CharacterPreview character={{ ...character, [item.type]: item.id }} items={items} compact width="100%" />
          </div>
          <span className="absolute left-3 top-3 rounded-xl border border-line bg-lemon px-2.5 py-0.5 text-xs font-bold text-ink">입어보는 중</span>
        </>
      ) : (
        <div role="img" aria-label={`${item.name} 배치 미리보기`} className="absolute left-1/2 top-[55%] aspect-[110/78] w-1/3 -translate-1/2">
          <ItemArtwork item={item} />
        </div>
      )}
    </div>
  )
}

export default function ShopItemDetail({ item, owned, onBack, onPurchased }) {
  const wearable = item.category === 'character'
  const background = item.category === 'background'
  const remaining = useCoins() - item.price
  const heading = useRef(null)
  const [purchaseStep, setPurchaseStep] = useState('idle')
  const pending = purchaseStep === 'buying'
  const [error, setError] = useState('')

  useEffect(() => {
    window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [])

  async function buy() {
    if (purchaseStep !== 'confirming') return
    setPurchaseStep('buying')
    try {
      await purchaseItem(item.id)
      if (heading.current) onPurchased()
    } catch (cause) {
      setError(cause.message)
      setPurchaseStep('idle')
    }
  }

  return (
    <>
      <GamePanel className={`flex flex-1 flex-col px-[11px] pt-[19px] ${wearable ? 'pb-[21px]' : 'pb-[29px]'}`}>
        <h1 ref={heading} tabIndex={-1} className="mx-1 flex items-center gap-[11px] font-jua text-[31px] leading-10 outline-none">
          <Icon name="shop" />꾸미기 상점
        </h1>
        <ShopPreview item={item} wearable={wearable} />
        <div className="mx-[5px]">
          <h2 className="mt-8 font-jua text-[25px] leading-8">
            {wearable || background ? item.name : `${item.name} 미니어처`}
          </h2>
          <p className={`whitespace-pre-line text-sm text-moss ${wearable ? 'mt-4 min-h-[34px] leading-[17px]' : 'mt-[18px] leading-[22px]'}`}>
            {item.description}
            {!wearable && <><br />{background ? '구매한 뒤 꾸미기에서 배경을 선택하고 저장할 수 있어요.' : '구매한 뒤 호야 옆에 배치할 수 있어요.'}</>}
          </p>
          <p className={`flex items-center gap-1.5 ${wearable ? 'mt-6' : 'mt-5'}`}>
            <Icon name="coin" size={29} />
            <strong className="font-num text-[23px] leading-7">{item.price}</strong>
            <span className="text-sm font-bold text-bark">탐험 코인</span>
          </p>
          {!owned && (remaining < 0 || wearable || background) && (
            <p className="mt-2 text-[12.5px] leading-4 text-moss">
              {remaining < 0 ? `코인이 부족해요. ${-remaining}코인이 더 필요해요.` : `구매하면 ${remaining}코인이 남아요.`}
            </p>
          )}
          {error && <p role="alert" className="mt-2 text-sm font-bold text-bark">{error}</p>}
        </div>
        <div className="mt-auto space-y-[14px] pt-[19px]">
          {!owned && remaining < 0 ? (
            <GameButton to="/game">모험으로 코인 모으기</GameButton>
          ) : (
            <GameButton variant="yellow" disabled={owned || pending} onClick={() => {
              setError('')
              setPurchaseStep('confirming')
            }}>
              {owned ? '보유 중' : `${item.price}코인으로 구매`}
            </GameButton>
          )}
          <GameButton variant="white" disabled={pending} onClick={onBack}>목록으로</GameButton>
        </div>
      </GamePanel>
      {purchaseStep !== 'idle' && !owned && (
        <GameModal label="구매할까요?" onClose={pending ? undefined : () => setPurchaseStep('idle')} className="space-y-4">
          <h2 className="text-center font-jua text-[26px] leading-8">구매할까요?</h2>
          <dl className="rounded-2xl border border-divider bg-lemon px-4 py-3">
            <div className="flex items-center justify-between gap-3 font-jua text-xl">
              <dt>{item.name}</dt>
              <dd className="shrink-0">{item.price}코인</dd>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3 border-t border-divider pt-2 text-sm">
              <dt className="text-moss">{remaining < 0 ? '부족한 코인' : '구매 후 남는 코인'}</dt>
              <dd className="font-bold text-forest">{Math.abs(remaining).toLocaleString('ko-KR')}코인</dd>
            </div>
          </dl>
          <div className="grid grid-cols-2 gap-3">
            <GameButton variant="white" disabled={pending} onClick={() => setPurchaseStep('idle')}>취소</GameButton>
            <GameButton variant="yellow" disabled={pending || remaining < 0} onClick={buy}>구매하기</GameButton>
          </div>
        </GameModal>
      )}
    </>
  )
}
