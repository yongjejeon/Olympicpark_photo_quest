import assert from 'node:assert/strict'
import { test } from 'node:test'
import { items, getOwnedItems, purchaseItem } from '../src/lib/items.js'
import { earnMissionCoins, getCoins, getCoinHistory } from '../src/lib/coins.js'
import { chooseBackground, emptyCustomization, getCustomization, normalizeCustomization, saveCustomization, placeLandmark, equipItem } from '../src/lib/customization.js'

function makeStorage() {
    const values = new Map()
    return {
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, String(value)),
    }
}

const backgroundIds = ['background-spring', 'background-autumn', 'background-winter']
const backgrounds = items.filter((item) => item.category === 'background')

test('계절 판매 상품 3종의 ID·가격·에셋 규약과 무료 여름 기본 배경 분리', () => {
    assert.deepEqual(backgrounds.map((item) => item.id), backgroundIds)
    assert.ok(backgrounds.every((item) => item.price === 100 && item.type === 'background' && item.image === 'bg-park-' + item.id.slice(11) + '.jpg'))
    assert.equal(emptyCustomization().backgroundId, null)
})

test('기존 저장 데이터를 마이그레이션할 때 장식·착용 상태 유지 및 기본 배경 적용', () => {
    const owned = items.filter((item) => ['bench', 'straw-hat', 'background-winter'].includes(item.id))
    const legacy = { version: 1, home: { slot1: 'bench' }, character: { hat: 'straw-hat' } }
    const restored = normalizeCustomization(legacy, owned)
    assert.equal(restored.backgroundId, null)
    assert.equal(restored.version, 2)
    assert.deepEqual(restored.home, { bench: { x: 7, y: 44, scale: 1 } })
    assert.equal(restored.character.hat, 'straw-hat')
    assert.deepEqual(normalizeCustomization({ ...legacy, backgroundId: 'background-winter' }, owned), { ...restored, backgroundId: 'background-winter' })
    const freePlacement = { version: 2, home: { bench: { x: 21, y: 68, scale: 1.6 } }, character: restored.character }
    assert.deepEqual(normalizeCustomization(freePlacement, owned), { ...freePlacement, backgroundId: null })
    const legacySummer = normalizeCustomization({ ...restored, backgroundId: 'background-summer' }, owned)
    assert.deepEqual(legacySummer, restored)
    assert.deepEqual(chooseBackground({ ...restored, backgroundId: 'background-winter' }, 'background-summer', owned), restored)
})

test('미구매·잘못된 아이템 ID는 배경으로 선택하거나 복원할 수 없음', () => {
    const state = emptyCustomization()
    const owned = items.filter((item) => ['bench', 'background-winter'].includes(item.id))
    for (const id of ['background-spring', 'bench', 'nonexistent']) {
        assert.equal(chooseBackground(state, id, owned), state)
        assert.equal(normalizeCustomization({ ...state, backgroundId: id }, owned).backgroundId, null)
    }
    assert.equal(chooseBackground(state, 'background-winter', owned).backgroundId, 'background-winter')
    assert.equal(normalizeCustomization({ ...state, backgroundId: 'background-winter' }, []).backgroundId, null)
})

test('미리보기와 저장 분리, 저장/복원/기본 배경 전환 및 기존 꾸미기 보존', () => {
    const storage = makeStorage()
    const owned = items.filter((item) => ['bench', 'straw-hat', 'background-spring', 'background-winter'].includes(item.id))
    const initial = equipItem(placeLandmark(emptyCustomization(), 'bench', { x: 35, y: 71, scale: 1.4 }, owned), 'hat', 'straw-hat', owned)
    saveCustomization(initial, owned, storage)
    const draft = chooseBackground(initial, 'background-spring', owned)
    assert.equal(getCustomization(owned, storage).backgroundId, null)
    const saved = saveCustomization(draft, owned, storage)
    assert.deepEqual(getCustomization(owned, storage), saved)
    assert.deepEqual(saved.home, initial.home)
    assert.deepEqual(saved.character, initial.character)
    const winter = chooseBackground(saved, 'background-winter', owned)
    assert.equal(winter.backgroundId, 'background-winter')
    const reset = saveCustomization(chooseBackground(winter, null, owned), owned, storage)
    assert.deepEqual(reset, initial)
})

test('실제 구매 함수로 계절 배경 구매, 중복 구매 및 잔액 부족 방지, 적용 시 추가 차감 없음', async () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: makeStorage() })
    try {
        await assert.rejects(purchaseItem('background-summer'), /판매 중인 아이템/)
        await assert.rejects(purchaseItem('background-winter'), /코인이 부족해요/)
        assert.equal(getCoins(), 0)
        earnMissionCoins({ missionId: 'season-test', score: 200, label: 'test' })
        await purchaseItem('background-spring')
        assert.equal(getCoins(), 100)
        await assert.rejects(purchaseItem('background-spring'), /이미 보유/)
        await purchaseItem('background-winter')
        assert.equal(getCoins(), 0)
        const owned = getOwnedItems()
        assert.deepEqual(owned.map((item) => item.id), ['background-spring', 'background-winter'])
        assert.equal(getCoinHistory().filter((entry) => entry.type === 'spend').length, 2)
        const state = chooseBackground(getCustomization(), 'background-winter', owned)
        saveCustomization(state)
        assert.equal(getCustomization().backgroundId, 'background-winter')
        assert.equal(getCoins(), 0)
    } finally {
        if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
        else delete globalThis.localStorage
    }
})
