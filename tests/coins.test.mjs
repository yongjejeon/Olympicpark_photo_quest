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
const { getCoins, getCoinHistory, earnMissionCoins, spendCoins, previewMissionCoins, coinsForScore, subscribeCoins, START_COINS,
    MISSION_REWARD, WELCOME_COINS, SKIP_COST, grantWelcomeCoins, hasReceivedWelcomeCoins, spendSkipCoins, earnCoins } = coins

beforeEach(() => store.clear())

test('처음에는 시작 코인 0, 내역 없음', () => {
    assert.equal(START_COINS, 0)
    assert.equal(getCoins(), 0)
    assert.deepEqual(getCoinHistory(), [])
})

test('미션 성공 코인은 점수와 상관없이 고정 20코인 (2026-11-26 회의)', () => {
    assert.equal(MISSION_REWARD, 20)
    const r = earnMissionCoins({ missionId: 'm185', score: 84, label: '몽촌토성 사진 미션' })
    assert.deepEqual(r, { earned: 20, balance: 20, alreadyEarned: false })
    assert.equal(getCoins(), 20)
    const [entry] = getCoinHistory()
    assert.equal(entry.type, 'earn')
    assert.equal(entry.amount, 20)
    assert.equal(entry.label, '몽촌토성 사진 미션')
    assert.equal(entry.missionId, 'm185')
})

test('같은 미션은 두 번 받지 않는다 (버튼 두 번 누름, 다시 성공)', () => {
    earnMissionCoins({ missionId: 'm185', score: 84, label: 'a' })
    const again = earnMissionCoins({ missionId: 'm185', score: 95, label: 'a' })
    assert.deepEqual(again, { earned: 0, balance: 20, alreadyEarned: true })
    assert.equal(getCoinHistory().length, 1)
    assert.equal(previewMissionCoins('m185', 95), 0)
    assert.equal(previewMissionCoins('m003', 70), 20)
})

test('코인을 쓰면 줄고, 모자라면 쓰지 않고 이유를 알려준다', () => {
    earnCoins({ amount: 50, label: 'a' })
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

test('점수 → 코인: 성공 점수면 항상 20, 0 이하·숫자 아님은 0', () => {
    assert.equal(coinsForScore(84.6), 20)
    assert.equal(coinsForScore(50), 20)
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

test('첫 방문 기념 10코인은 한 번만 (2026-11-26 회의)', () => {
    assert.equal(WELCOME_COINS, 10)
    assert.equal(hasReceivedWelcomeCoins(), false)
    assert.deepEqual(grantWelcomeCoins(), { earned: 10, balance: 10 })
    assert.equal(hasReceivedWelcomeCoins(), true)
    assert.deepEqual(grantWelcomeCoins(), { earned: 0, balance: 10 })
    const [entry] = getCoinHistory()
    assert.equal(entry.label, '첫 방문 기념')
    assert.equal(entry.reason, 'welcome')
    // 미션 성공 코인과 따로 센다
    earnMissionCoins({ missionId: 'm1', score: 90, label: 'a' })
    assert.equal(getCoins(), 30)   // 첫 방문 10 + 성공 20
})

test('다른 사진 보기는 1코인, 모자라면 쓰지 않는다 (2026-11-26 회의)', () => {
    assert.equal(SKIP_COST, 1)
    assert.throws(() => spendSkipCoins(), /코인이 부족해요. 1코인이 더 필요해요/)
    assert.equal(getCoinHistory().length, 0)
    earnCoins({ amount: 2, label: 't' })
    assert.deepEqual(spendSkipCoins(), { balance: 1 })
    const skip = getCoinHistory().find((e) => e.type === 'spend')
    assert.equal(skip.reason, 'skip')
    assert.equal(skip.itemId, undefined)   // 꾸미기 보유 목록에 섞이지 않게
})
