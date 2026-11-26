import items from '../../data/items.json' with { type: 'json' }
import { getCoinHistory } from './coins.js'

export { items }
export { subscribeCoins as subscribeOwnedItems } from './coins.js'

export function ownedItemsFromHistory(history) {
  const ids = new Set(history.filter((entry) => entry.type === 'spend').map((entry) => entry.itemId))
  return items.filter((item) => ids.has(item.id)).map((item) => ({ ...item }))
}

export function getOwnedItems() {
  return ownedItemsFromHistory(getCoinHistory())
}
