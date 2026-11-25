import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'

// 테스트용 localStorage (브라우저 대신)
class MemoryStorage {
    constructor() { this.data = new Map() }
    getItem(k) { return this.data.has(k) ? this.data.get(k) : null }
    setItem(k, v) { this.data.set(k, String(v)) }
    removeItem(k) { this.data.delete(k) }
    clear() { this.data.clear() }
}
const store = new MemoryStorage()
Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true })

const coins = await import('../src/lib/coins.js')
const { getCoins, getCoinHistory, earnMissionCoins, spendCoins, previewMissionCoins, coinsForScore, subscribeCoins, START_COINS } = coins

beforeEach(() => store.clear())

test('처음에는 시작 코인 0, 내역 없음', () => {
    assert.equal(START_COINS, 0)
    assert.equal(getCoins(), 0)
    assert.deepEqual(getCoinHistory(), [])
})

test('미션 성공 코인을 받으면 잔액과 내역이 늘어난다 (임시 비율: 점수 = 코인)', () => {
    const r = earnMissionCoins({ missionId: 'm185', score: 84, label: '몽촌토성 사진 미션' })
    assert.deepEqual(r, { earned: 84, balance: 84, alreadyEarned: false })
    assert.equal(getCoins(), 84)
    const [entry] = getCoinHistory()
    assert.equal(entry.type, 'earn')
    assert.equal(entry.amount, 84)
    assert.equal(entry.label, '몽촌토성 사진 미션')
    assert.equal(entry.missionId, 'm185')
})

test('같은 미션은 두 번 받지 않는다 (버튼 두 번 누름, 다시 성공)', () => {
    earnMissionCoins({ missionId: 'm185', score: 84, label: 'a' })
    const again = earnMissionCoins({ missionId: 'm185', score: 95, label: 'a' })
    assert.deepEqual(again, { earned: 0, balance: 84, alreadyEarned: true })
    assert.equal(getCoinHistory().length, 1)
    assert.equal(previewMissionCoins('m185', 95), 0)
    assert.equal(previewMissionCoins('m003', 70), 70)
})

test('코인을 쓰면 줄고, 모자라면 쓰지 않고 이유를 알려준다', () => {
    earnMissionCoins({ missionId: 'm1', score: 50, label: 'a' })
    assert.deepEqual(spendCoins({ amount: 30, itemId: 'peace-gate', label: '평화의문 미니어처' }), { balance: 20 })
    assert.throws(() => spendCoins({ amount: 30, itemId: 'bench', label: '벤치' }), /코인이 부족해요. 10코인이 더 필요해요/)
    assert.equal(getCoins(), 20)
    assert.equal(getCoinHistory().length, 2)
})

test('내역은 최신순', () => {
    store.setItem('photoquest.coins', JSON.stringify({ version: 1, history: [
        { id: '1', type: 'earn', amount: 10, label: '먼저', createdAt: '2026-11-24T00:00:00Z' },
        { id: '2', type: 'spend', amount: 5, label: '나중', createdAt: '2026-11-25T00:00:00Z' },
    ] }))
    assert.deepEqual(getCoinHistory().map((e) => e.label), ['나중', '먼저'])
    assert.equal(getCoins(), 5)
})

test('저장 내용이 깨졌으면 0으로 보고, 이상한 항목은 무시한다', () => {
    store.setItem('photoquest.coins', '{깨진')
    assert.equal(getCoins(), 0)
    store.setItem('photoquest.coins', JSON.stringify({ history: [{ type: 'earn', amount: -50 }, { type: 'earn', amount: 7, createdAt: '2026-11-25T00:00:00Z' }] }))
    assert.equal(getCoins(), 7)
})

test('점수 → 코인: 소수는 반올림, 0 이하·숫자 아님은 0', () => {
    assert.equal(coinsForScore(84.6), 85)
    assert.equal(coinsForScore(0), 0)
    assert.equal(coinsForScore(-3), 0)
    assert.equal(coinsForScore('abc'), 0)
})

test('잘못된 사용은 에러', () => {
    assert.throws(() => earnMissionCoins({ score: 80 }), /missionId/)
    assert.throws(() => spendCoins({ amount: 0, itemId: 'x' }), /amount/)
    assert.throws(() => spendCoins({ amount: 10 }), /itemId/)
})

test('받기·쓰기를 하면 구독한 화면에 알린다', () => {
    const target = new EventTarget()
    const saved = { add: globalThis.addEventListener, remove: globalThis.removeEventListener, dispatch: globalThis.dispatchEvent }
    globalThis.addEventListener = target.addEventListener.bind(target)
    globalThis.removeEventListener = target.removeEventListener.bind(target)
    globalThis.dispatchEvent = target.dispatchEvent.bind(target)
    try {
        let calls = 0
        const unsubscribe = subscribeCoins(() => { calls += 1 })
        earnMissionCoins({ missionId: 'm1', score: 40, label: 'a' })
        spendCoins({ amount: 10, itemId: 'x', label: 'b' })
        unsubscribe()
        earnMissionCoins({ missionId: 'm2', score: 40, label: 'a' })
        assert.equal(calls, 2)
    } finally {
        globalThis.addEventListener = saved.add
        globalThis.removeEventListener = saved.remove
        globalThis.dispatchEvent = saved.dispatch
    }
})
