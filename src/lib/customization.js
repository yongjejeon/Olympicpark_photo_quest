import { getOwnedItems } from './customizationInventory.js'

export const CUSTOMIZATION_KEY = 'photoquest.customization'
const EVENT = 'photoquest:customization'
export const CHARACTER_TYPES = ['hat', 'clothes', 'accessory']
export const MIN_SCALE = 0.5
export const MAX_SCALE = 2.5
export const DEFAULT_PLACEMENT = { x: 24, y: 67, scale: 1 }

// 예전에 사용한 네 칸의 위치. 이제 각 장식은 이동 가능한 폭과 높이에 대한 백분율로 저장한다.
const oldSlots = {
    slot1: { x: 7, y: 44, scale: 1 }, slot2: { x: 93, y: 44, scale: 1 },
    slot3: { x: 7, y: 78, scale: 1 }, slot4: { x: 93, y: 78, scale: 1 },
}

function boundedPlacement(placement) {
    if (!placement || ![placement.x, placement.y, placement.scale].every(Number.isFinite)) return null
    return {
        x: Math.max(0, Math.min(100, placement.x)),
        y: Math.max(0, Math.min(100, placement.y)),
        scale: Math.max(MIN_SCALE, Math.min(MAX_SCALE, placement.scale)),
    }
}

export function emptyCustomization() {
    return {
        version: 2,
        backgroundId: null,
        home: {},
        character: { hat: null, clothes: null, accessory: null },
    }
}

export function normalizeCustomization(value, ownedItems) {
    const result = emptyCustomization()
    if (!value || ![1, 2].includes(value.version)) return result
    const byId = new Map(ownedItems.map((item) => [item.id, item]))
    const background = byId.get(value.backgroundId)
    if (background?.category === 'background' && background.type === 'background') result.backgroundId = background.id
    const placements = value.version === 1
        ? Object.entries(oldSlots).map(([slot, position]) => [value.home?.[slot], position])
        : Object.entries(value.home ?? {})
    for (const [id, placement] of placements) {
        if (byId.get(id)?.category !== 'landmark' || Object.hasOwn(result.home, id)) continue
        const position = boundedPlacement(placement)
        if (position) result.home[id] = position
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

export function placeLandmark(state, id, placement, ownedItems) {
    if (!ownedItems.some((item) => item.id === id && item.category === 'landmark')) return state
    const home = { ...state.home }
    if (placement === null) {
        delete home[id]
    } else {
        const position = boundedPlacement(placement)
        if (!position) return state
        home[id] = position
    }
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
