import { useLayoutEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import BackChip from '../components/game/BackChip.jsx'
import CoinChip from '../components/game/CoinChip.jsx'
import { ItemArtwork } from '../components/game/CustomizationPreview.jsx'
import GamePanel from '../components/game/GamePanel.jsx'
import Icon from '../components/game/Icon.jsx'
import ParkScreen from '../components/game/ParkScreen.jsx'
import ShopItemDetail from '../components/game/ShopItemDetail.jsx'
import { items } from '../lib/items.js'
import { useOwnedItems } from '../lib/useCustomization.js'

const categories = { character: '호야 꾸미기', landmark: '공원 장식' }
const types = { all: '전체', hat: '모자', clothes: '옷', accessory: '소품' }

function ShopCard({ item, owned, onSelect }) {
  return (
    <button type="button" disabled={owned} onClick={onSelect} data-item-id={item.id}
      className="flex h-full w-full flex-col items-center gap-1.5 rounded-game border-2 border-line bg-white p-1.5 text-center shadow-card enabled:active:translate-y-0.5 enabled:active:shadow-none">
      <span className="flex aspect-[94/84] w-full items-center justify-center overflow-hidden rounded-xl bg-mint p-1">
        <ItemArtwork item={item} />
      </span>
      <span className="font-jua text-base leading-tight">{item.name}</span>
      {owned ? (
        <span className="mt-auto rounded-full bg-owned px-2 py-0.5 text-xs font-bold text-forest">보유 중</span>
      ) : (
        <span className="mt-auto inline-flex items-center gap-1 font-num font-extrabold">
          <Icon name="coin" size={17} />{item.price}<span className="sr-only">코인</span>
        </span>
      )}
    </button>
  )
}

export default function ShopPage() {
  const { itemId } = useParams()
  const selected = items.find((item) => item.id === itemId)
  const location = useLocation()
  const navigate = useNavigate()
  const [category, setCategory] = useState(selected?.category ?? 'character')
  const [type, setType] = useState(location.state?.shopFilter ?? 'all')
  const [message, setMessage] = useState('')
  const listRef = useRef(null)
  const returnScrollTop = useRef(location.state?.shopScrollTop ?? 0)
  const ownedItems = useOwnedItems()
  const ownedIds = new Set(ownedItems.map((item) => item.id))

  useLayoutEffect(() => {
    if (!listRef.current) return
    if (returnScrollTop.current !== null) {
      listRef.current.scrollTop = returnScrollTop.current
      return
    }
    // 구매 후에는 목록 맨 위와 코인 잔액을 함께 보여 준다.
    const frame = requestAnimationFrame(() => window.scrollTo(0, 0))
    return () => cancelAnimationFrame(frame)
  }, [selected])

  function openItem(item) {
    returnScrollTop.current = listRef.current.scrollTop
    navigate(`/shop/${item.id}`, {
      state: { fromShop: true, shopFilter: type, shopScrollTop: returnScrollTop.current },
    })
  }

  function backToList() {
    if (location.state?.fromShop) navigate(-1)
    else navigate('/shop', { replace: true })
  }

  if (itemId && !selected) return <Navigate to="/shop" replace />

  const characterTab = category === 'character'
  const visibleItems = items.filter((item) =>
    item.category === category &&
    (!characterTab || type === 'all' || item.type === type)
  ).sort((a, b) => a.price - b.price)

  return (
    <ParkScreen className={`flex flex-col ${selected ? 'gap-[25px]' : 'h-[max(100dvh,30rem)] gap-5'}`}>
      <header className="flex items-center justify-between">
        {selected?.category === 'character' ? <BackChip onClick={backToList}>상점으로</BackChip> : <BackChip to="/" />}
        <CoinChip />
      </header>
      {selected ? (
        <ShopItemDetail key={selected.id} item={selected} owned={ownedIds.has(selected.id)} onBack={backToList}
          onPurchased={() => {
            returnScrollTop.current = null
            setMessage(`${selected.name} 구매 완료`)
            backToList()
          }} />
      ) : (
        <GamePanel className="flex min-h-0 flex-1 flex-col gap-4 px-3.5 py-5">
          <h1 className="flex items-center gap-2 font-jua text-[28px]">
            <Icon name="shop" />꾸미기 상점
          </h1>
          <p className="text-sm text-moss">
            {characterTab ? '탐험 코인으로 호야의 옷을 골라요.' : '탐험 코인으로 공원에 놓을 장식을 골라요.'}
          </p>
          <div role="group" aria-label="상점 분류" className="flex gap-1 rounded-full border-2 border-line bg-tab p-1">
            {Object.entries(categories).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={category === id} onClick={() => setCategory(id)}
                className={`min-h-10 flex-1 rounded-full border-2 font-jua text-lg ${category === id ? 'border-line bg-coin shadow-card' : 'border-transparent text-moss'}`}>
                {label}
              </button>
            ))}
          </div>
          {characterTab && (
            <div role="group" aria-label="호야 아이템 종류" className="flex flex-wrap gap-2">
              {Object.entries(types).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={type === id} onClick={() => setType(id)}
                  className={`min-h-9 rounded-full border-2 border-line px-3 font-jua text-sm ${type === id ? 'bg-forest text-white' : 'bg-white'}`}>
                  {label}
                </button>
              ))}
            </div>
          )}
          <ul key={`${category}-${type}`} ref={listRef} tabIndex={0} aria-label="상점 아이템"
            className="relative -m-1 grid min-h-0 flex-1 grid-cols-3 content-start gap-2.5 overflow-y-auto overscroll-y-contain p-1 focus-visible:outline-2 focus-visible:outline-forest">
            {visibleItems.map((item) => (
              <li key={item.id} className="min-w-0">
                <ShopCard item={item} owned={ownedIds.has(item.id)} onSelect={() => openItem(item)} />
              </li>
            ))}
          </ul>
          <p role="status" className="sr-only">{message}</p>
        </GamePanel>
      )}
    </ParkScreen>
  )
}
