import items from '../../data/items.json' with { type: 'json' }
import { getCoinHistory, spendCoins } from './coins.js'

export { items }
export { subscribeCoins as subscribeOwnedItems } from './coins.js'

export function ownedItemsFromHistory(history) {
  const ids = new Set(history.filter((entry) => entry.type === 'spend').map((entry) => entry.itemId))
  return items.filter((item) => ids.has(item.id)).map((item) => ({ ...item }))
}

export function getOwnedItems() {
  return ownedItemsFromHistory(getCoinHistory())
}

// 여러 탭에서 동시에 눌러도 보유 여부 확인과 결제를 한 번씩 처리한다.
export async function purchaseItem(id) {
  const item = items.find((candidate) => candidate.id === id)
  if (!item || item.price === null) throw new Error('판매 중인 아이템이 아니에요.')

  function buy() {
    if (getOwnedItems().some((owned) => owned.id === id)) throw new Error('이미 보유한 아이템이에요.')
    return spendCoins({ amount: item.price, itemId: id, label: item.name })
  }

  const locks = globalThis.window?.navigator.locks
  if (locks) return locks.request('photoquest.shop', buy)
  return buy()
}
