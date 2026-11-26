import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { earnMissionCoins, getCoins, getCoinHistory } from '../src/lib/coins.js'
import { getOwnedItems, items, purchaseItem } from '../src/lib/items.js'

const store = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
  },
})
beforeEach(() => store.clear())

test('처음에는 모든 상품이 미보유이고 코인만 있으면 19종을 전부 구매할 수 있다', async () => {
  assert.deepEqual(getOwnedItems(), [])
  const total = items.reduce((sum, item) => sum + item.price, 0)
  store.set('photoquest.coins', JSON.stringify({ version: 1, history: [{ type: 'earn', amount: total }] }))
  for (const item of items) await purchaseItem(item.id)

  assert.equal(getOwnedItems().length, 19)
  assert.equal(getCoins(), 0)
})

test('가격만큼 코인이 있으면 잔액이 0이 되고 꾸미기 보유 목록에 들어간다', async () => {
  earnMissionCoins({ missionId: 'm1', score: 30 })
  assert.deepEqual(await purchaseItem('peace-gate'), { balance: 0 })
  assert.equal(getCoins(), 0)
  assert.deepEqual(getOwnedItems().map((item) => item.id), ['peace-gate'])
  assert.equal(getCoinHistory().find((entry) => entry.type === 'spend').label, '평화의문')
})

test('같은 상품을 두 번 동시에 사도 한 번만 차감한다', async () => {
  earnMissionCoins({ missionId: 'm1', score: 100 })
  const results = await Promise.allSettled([purchaseItem('bench'), purchaseItem('bench')])
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1)
  assert.match(results.find((result) => result.status === 'rejected').reason.message, /이미 보유/)
  assert.equal(getCoins(), 80)
  assert.equal(getCoinHistory().filter((entry) => entry.type === 'spend').length, 1)
})

test('코인이 모자라거나 판매 대상이 아니면 잔액과 구매 내역을 보존한다', async () => {
  earnMissionCoins({ missionId: 'm1', score: 10 })
  await assert.rejects(purchaseItem('knit-hat'), /30코인이 더 필요/)
  for (const id of ['camera', 'playground', 'background-summer', 'unknown']) {
    await assert.rejects(purchaseItem(id), /판매 중인 아이템/)
  }
  assert.equal(getCoins(), 10)
  assert.equal(getCoinHistory().length, 1)
  assert.deepEqual(getOwnedItems(), [])
})

test('저장에 실패하면 차감하지 않고 다시 구매할 수 있다', async (t) => {
  earnMissionCoins({ missionId: 'm1', score: 50 })
  const write = t.mock.method(globalThis.localStorage, 'setItem', () => { throw new Error('저장 공간 부족') })
  await assert.rejects(purchaseItem('bench'), /코인을 저장하지 못했어요/)
  assert.equal(getCoins(), 50)
  assert.deepEqual(getOwnedItems(), [])
  write.mock.restore()
  assert.deepEqual(await purchaseItem('bench'), { balance: 30 })
})

test('기존 목도리·장미 핀 구매 내역은 소품으로 복원한다', () => {
  const history = ['winter-scarf', 'rose-pin'].map((itemId) => ({ type: 'spend', itemId, amount: 1 }))
  store.set('photoquest.coins', JSON.stringify({ version: 1, history }))
  assert.deepEqual(Object.fromEntries(getOwnedItems().map(({ id, type }) => [id, type])), {
    'winter-scarf': 'accessory', 'rose-pin': 'accessory',
  })
})
