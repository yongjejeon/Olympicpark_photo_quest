import { getOwnedItems } from './customizationInventory.js'

// #39: 저장되는 것은 보유 아이템 ID와 고정 칸/착용 상태뿐이다.
export const CUSTOMIZATION_KEY = 'photoquest.customization'
const EVENT = 'photoquest:customization'
export const HOME_SLOTS = ['slot1', 'slot2', 'slot3', 'slot4']
export const CHARACTER_TYPES = ['hat', 'clothes', 'accessory']

export function emptyCustomization() {
    return {
        version: 1,
        backgroundId: null,
        home: { slot1: null, slot2: null, slot3: null, slot4: null },
        character: { hat: null, clothes: null, accessory: null },
    }
}

export function normalizeCustomization(value, ownedItems) {
    const result = emptyCustomization()
    if (!value || value.version !== 1) return result
    const byId = new Map(ownedItems.map((item) => [item.id, item]))
    const background = byId.get(value.backgroundId)
    if (background?.category === 'background' && background.type === 'background') result.backgroundId = background.id
    const used = new Set()
    for (const slot of HOME_SLOTS) {
        const id = value.home?.[slot]
        if (byId.get(id)?.category === 'landmark' && !used.has(id)) {
            result.home[slot] = id
            used.add(id)
        }
    }
    for (const type of CHARACTER_TYPES) {
        const id = value.character?.[type]
        const item = byId.get(id)
        if (item?.category === 'character' && item.type === type) result.character[type] = id
    }
    return result
}

export function getCustomization(ownedItems = getOwnedItems(), storage) {
    try {
        return normalizeCustomization(JSON.parse((storage ?? globalThis.localStorage)?.getItem(CUSTOMIZATION_KEY) ?? 'null'), ownedItems)
    } catch {
        return emptyCustomization()
    }
}

export function saveCustomization(state, ownedItems = getOwnedItems(), storage) {
    const next = normalizeCustomization(state, ownedItems)
    try {
        (storage ?? globalThis.localStorage).setItem(CUSTOMIZATION_KEY, JSON.stringify(next))
    } catch (cause) {
        throw new Error('꾸미기를 저장하지 못했어요. 브라우저 저장 설정을 확인해 주세요.', { cause })
    }
    globalThis.dispatchEvent?.(new Event(EVENT))
    return next
}

// 여름은 무료 기본 배경(null). 이전 여름 상품 ID도 같은 기본 배경으로 처리한다.
export function chooseBackground(state, id, ownedItems) {
    if (id === 'background-summer') return { ...state, backgroundId: null }
    if (id !== null && !ownedItems.some((item) => item.id === id && item.category === 'background' && item.type === 'background')) return state
    return { ...state, backgroundId: id }
}

export function placeLandmark(state, slot, id, ownedItems) {
    if (!HOME_SLOTS.includes(slot)) return state
    if (id !== null && !ownedItems.some((item) => item.id === id && item.category === 'landmark')) return state
    const home = { ...state.home }
    // 이미 배치한 아이템은 이동한다. 하나의 아이템을 여러 칸에 복제하지 않는다.
    if (id !== null) {
        for (const key of HOME_SLOTS) {
            if (home[key] === id) home[key] = null
        }
    }
    home[slot] = id
    return { ...state, home }
}

export function equipItem(state, type, id, ownedItems) {
    if (!CHARACTER_TYPES.includes(type)) return state
    if (id !== null && !ownedItems.some((item) => item.id === id && item.category === 'character' && item.type === type)) return state
    return { ...state, character: { ...state.character, [type]: id } }
}

export function subscribeCustomization(listener) {
    const onStorage = (event) => {
        if (event.key === CUSTOMIZATION_KEY || event.key === null) listener()
    }
    globalThis.addEventListener?.(EVENT, listener)
    globalThis.addEventListener?.('storage', onStorage)
    return () => {
        globalThis.removeEventListener?.(EVENT, listener)
        globalThis.removeEventListener?.('storage', onStorage)
    }
}
