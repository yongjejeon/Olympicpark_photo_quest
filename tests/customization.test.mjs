import assert from 'node:assert/strict'
import { test } from 'node:test'
import { emptyCustomization, normalizeCustomization, placeLandmark, equipItem, getCustomization, saveCustomization, CUSTOMIZATION_KEY } from '../src/lib/customization.js'
import { ownedItemsFromHistory } from '../src/lib/customizationInventory.js'
import { resizeFromCorner, placementAt } from '../src/lib/useLandmarkDrag.js'
import { earnMissionCoins, spendCoins, getCoins, getCoinHistory } from '../src/lib/coins.js'

const makeStorage = () => {
    const data = new Map()
    return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)) }
}
const owned = ownedItemsFromHistory(['peace-gate', 'bench', 'straw-hat', 'explorer-vest', 'round-glasses'].map((itemId) => ({ type: 'spend', itemId })))
const position = { x: 22.5, y: 73, scale: 1.25 }

test('구매 기록 없는 사용자는 보유 아이템 없음; 같은 구매 ID를 중복 반환하지 않음', () => {
    assert.deepEqual(ownedItemsFromHistory([{ type: 'earn', itemId: 'bench' }]), [])
    assert.deepEqual(ownedItemsFromHistory([{ type: 'spend', itemId: 'unknown' }]), [])
    assert.equal(ownedItemsFromHistory([{ type: 'spend', itemId: 'peace-gate' }, { type: 'spend', itemId: 'peace-gate' }]).length, 1)
})

test('기존 코인 구매 내역을 보유 목록으로 사용하고 추가 코인 차감하지 않음', () => {
    const old = globalThis.localStorage
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: makeStorage() })
    try {
        earnMissionCoins({ missionId: 'm001', score: 100, label: 'test' })
        spendCoins({ amount: 30, itemId: 'peace-gate', label: '평화의 문' })
        assert.equal(getCoins(), 70)
        assert.equal(ownedItemsFromHistory(getCoinHistory())[0].id, 'peace-gate')
        const next = placeLandmark(emptyCustomization(), 'peace-gate', position, owned)
        saveCustomization(next, owned)
        assert.equal(getCoins(), 70)
    } finally {
        Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: old })
    }
})

test('같은 장식은 이동하고 크기가 바뀌며 겹친 다른 장식은 보존한다', () => {
    let state = placeLandmark(emptyCustomization(), 'peace-gate', position, owned)
    state = placeLandmark(state, 'bench', position, owned)
    const moved = { x: 66, y: 20, scale: 1.6 }
    state = placeLandmark(state, 'peace-gate', moved, owned)
    assert.deepEqual(state.home, { 'peace-gate': moved, bench: position })
    assert.deepEqual(placeLandmark(state, 'peace-gate', null, owned).home, { bench: position })
})

test('미보유 아이템과 잘못된 좌표를 거르고 크기와 위치를 공원 안으로 제한한다', () => {
    const state = emptyCustomization()
    assert.equal(placeLandmark(state, 'bench', { ...position, x: NaN }, owned), state)
    assert.equal(placeLandmark(state, 'lone-tree', position, owned), state)
    assert.equal(placeLandmark(state, 'straw-hat', position, owned), state)
    assert.deepEqual(placeLandmark(state, 'bench', { x: -10, y: 130, scale: 4 }, owned).home.bench, { x: 0, y: 100, scale: 2.5 })
})

test('네 모서리에서 반대 꼭짓점을 고정하고 공원 경계까지만 확대한다', () => {
    const bounds = { left: 37, top: 21, width: 400, height: 300 }
    const start = { x: 50, y: 50, scale: 1 }
    // 기본 장식 96 × 72. 공원 중앙에 놓였을 때 화면 좌표는 (189,135) ~ (285,207)이다.
    for (const x of [-1, 1]) {
        for (const y of [-1, 1]) {
            const corner = { x, y }
            const enlarged = resizeFromCorner(bounds, start, corner, 5)
            const expected = placementAt(bounds, x > 0 ? 189 : 285, y > 0 ? 135 : 207, 2.5, x > 0 ? 0 : 1, y > 0 ? 0 : 1)
            assert.deepEqual(enlarged, expected)
        }
    }
    const edge = { x: 100, y: 100, scale: 1 }
    assert.deepEqual(resizeFromCorner(bounds, edge, { x: 1, y: 1 }, 2.5), edge)
})

test('서로 다른 보유 장식은 네 개보다 많이 배치할 수 있다', () => {
    const ids = ['bench', 'flower-bed', 'peace-gate', 'lone-tree', 'rose-arch']
    const items = ownedItemsFromHistory(ids.map((itemId) => ({ type: 'spend', itemId })))
    const state = ids.reduce((next, id) => placeLandmark(next, id, position, items), emptyCustomization())
    assert.deepEqual(Object.keys(normalizeCustomization(state, items).home), ids)
})

test('모자·옷·소품은 종류별 한 개 착용하며 다른 종류/미보유 아이템을 거부', () => {
    let state = equipItem(emptyCustomization(), 'hat', 'straw-hat', owned)
    state = equipItem(state, 'clothes', 'explorer-vest', owned)
    state = equipItem(state, 'accessory', 'round-glasses', owned)
    assert.deepEqual(state.character, { hat: 'straw-hat', clothes: 'explorer-vest', accessory: 'round-glasses' })
    assert.equal(equipItem(state, 'hat', 'round-glasses', owned), state)
    assert.equal(equipItem(state, 'accessory', 'winter-scarf', owned), state)
    assert.equal(equipItem(state, 'hat', null, owned).character.hat, null)
})

test('저장과 새로고침 복원, 저장 이전에는 원본 변경 없음', () => {
    const storage = makeStorage()
    let state = placeLandmark(emptyCustomization(), 'bench', position, owned)
    state = equipItem(state, 'hat', 'straw-hat', owned)
    assert.deepEqual(getCustomization(owned, storage), emptyCustomization())
    assert.deepEqual(saveCustomization(state, owned, storage), state)
    assert.deepEqual(getCustomization(owned, storage), state)
    assert.deepEqual(getCustomization([], storage), emptyCustomization())
})

test('깨진 저장 데이터/중복 배치/잘못된 착용 ID 정리', () => {
    const storage = makeStorage()
    storage.setItem(CUSTOMIZATION_KEY, 'broken JSON')
    assert.deepEqual(getCustomization(owned, storage), emptyCustomization())
    assert.deepEqual(normalizeCustomization({ version: 99 }, owned), emptyCustomization())
    const state = normalizeCustomization({ version: 1, home: { slot1: 'bench', slot2: 'bench', slot3: 'straw-hat' }, character: { hat: 'bench', clothes: 'explorer-vest' } }, owned)
    assert.deepEqual(state.home, { bench: { x: 7, y: 44, scale: 1 } })
    assert.equal(state.character.hat, null)
    assert.equal(state.character.clothes, 'explorer-vest')
})

test('저장 실패 시 명시적인 오류를 표시할 수 있음', () => {
    assert.throws(() => saveCustomization(emptyCustomization(), owned, { setItem() { throw new Error('blocked') } }), /꾸미기를 저장하지 못했어요/)
})

test('예전에 구매한 카메라와 놀이터는 꾸미기 보유 목록과 저장한 배치에서 제외한다', () => {
    const items = ownedItemsFromHistory(['camera', 'playground', 'bench'].map((itemId) => ({ type: 'spend', itemId })))
    const saved = { version: 1, home: { slot1: 'playground', slot2: 'bench' }, character: { accessory: 'camera' } }
    assert.deepEqual(items.map((item) => item.id), ['bench'])
    const restored = normalizeCustomization(saved, items)
    assert.deepEqual(restored.home, { bench: { x: 93, y: 44, scale: 1 } })
    assert.equal(restored.character.accessory, null)
})
