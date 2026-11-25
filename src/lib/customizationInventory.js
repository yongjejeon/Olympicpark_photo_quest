import { getCoinHistory, subscribeCoins } from './coins.js'

// #38의 정식 getOwnedItems()가 생기면 이 어댑터만 교체한다.
// 아이템 ID/분류는 잠정 규약이며 실제 구매 내역에 있는 아이템만 반환한다.
const catalog = [
    { id: 'peace-gate', name: '평화의 문', category: 'landmark', type: 'landmark', price: 30, image: 'landmark-peace-gate.svg' },
    { id: 'lone-tree', name: '나홀로 나무', category: 'landmark', type: 'landmark', price: 50, image: null },
    { id: 'bench', name: '벤치', category: 'landmark', type: 'landmark', price: 20, image: null },
    { id: 'flower-bed', name: '꽃밭', category: 'landmark', type: 'landmark', price: 20, image: null },
    { id: 'playground', name: '놀이터', category: 'landmark', type: 'landmark', price: 60, image: null },
    { id: 'straw-hat', name: '밀짚모자', category: 'character', type: 'hat', price: 30, image: null },
    { id: 'explorer-vest', name: '탐험 조끼', category: 'character', type: 'clothes', price: 50, image: null },
    { id: 'camera', name: '카메라', category: 'character', type: 'accessory', price: 40, image: null },
    { id: 'winter-scarf', name: '겨울 목도리', category: 'character', type: 'accessory', price: 60, image: null },
    { id: 'rose-pin', name: '장미 핀', category: 'character', type: 'accessory', price: null, image: null },
]

export function ownedItemsFromHistory(history) {
    const ids = new Set(history.filter((entry) => entry.type === 'spend').map((entry) => entry.itemId))
    return catalog.filter((item) => ids.has(item.id)).map((item) => ({ ...item }))
}

export function getOwnedItems() {
    return ownedItemsFromHistory(getCoinHistory())
}

export function subscribeOwnedItems(listener) {
    return subscribeCoins(listener)
}
