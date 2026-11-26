import assert from 'node:assert/strict'
import { test } from 'node:test'
import { emptyCustomization, normalizeCustomization, placeLandmark, equipItem, getCustomization, saveCustomization, CUSTOMIZATION_KEY } from '../src/lib/customization.js'
import { ownedItemsFromHistory } from '../src/lib/customizationInventory.js'
import { earnMissionCoins, spendCoins, getCoins, getCoinHistory } from '../src/lib/coins.js'

const makeStorage = () => {
    const data = new Map()
    return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)) }
}
const owned = ownedItemsFromHistory(['peace-gate', 'bench', 'straw-hat', 'explorer-vest', 'round-glasses'].map((itemId) => ({ type: 'spend', itemId })))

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
        const next = placeLandmark(emptyCustomization(), 'slot1', 'peace-gate', owned)
        saveCustomization(next, owned)
        assert.equal(getCoins(), 70)
    } finally {
        Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: old })
    }
})

test('고정 칸에 배치하고 이동할 때 중복 배치하지 않으며 기존 아이템을 교체할 수 있음', () => {
    let state = placeLandmark(emptyCustomization(), 'slot1', 'peace-gate', owned)
    state = placeLandmark(state, 'slot2', 'bench', owned)
    state = placeLandmark(state, 'slot2', 'peace-gate', owned)
    assert.deepEqual(state.home, { slot1: null, slot2: 'peace-gate', slot3: null, slot4: null })
    state = placeLandmark(state, 'slot2', null, owned)
    assert.deepEqual(state, emptyCustomization())
})

test('미보유 아이템, 잘못된 칸, 캐릭터 아이템을 랜드마크에 배치하지 않음', () => {
    const state = emptyCustomization()
    assert.equal(placeLandmark(state, 'slot5', 'peace-gate', owned), state)
    assert.equal(placeLandmark(state, 'slot1', 'lone-tree', owned), state)
    assert.equal(placeLandmark(state, 'slot1', 'straw-hat', owned), state)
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
    let state = placeLandmark(emptyCustomization(), 'slot4', 'bench', owned)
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
    assert.equal(state.home.slot1, 'bench')
    assert.equal(state.home.slot2, null)
    assert.equal(state.home.slot3, null)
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
    assert.equal(restored.home.slot1, null)
    assert.equal(restored.home.slot2, 'bench')
    assert.equal(restored.character.accessory, null)
})
