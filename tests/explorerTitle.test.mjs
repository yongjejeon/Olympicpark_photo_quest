import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EXPLORER_TITLES, explorerTitle, titleProgress } from '../src/lib/explorerTitle.js'

test('다음 칭호까지 남은 장소 수와 진행 비율', () => {
  assert.deepEqual(titleProgress(0), { title: '입문 탐험가', next: '초보 탐험가', remaining: 1, ratio: 0 })
  assert.deepEqual(titleProgress(5), { title: '견습 탐험가', next: '숙련 탐험가', remaining: 10, ratio: 0 })
  assert.deepEqual(titleProgress(10), { title: '견습 탐험가', next: '숙련 탐험가', remaining: 5, ratio: 0.5 })
  assert.deepEqual(titleProgress(99), { title: '정예 탐험가', next: '전설 탐험가', remaining: 1, ratio: 59 / 60 })
})

test('최고 칭호면 다음 칭호가 없고 막대는 가득', () => {
  assert.deepEqual(titleProgress(100), { title: '전설 탐험가', next: null, remaining: 0, ratio: 1 })
  assert.deepEqual(titleProgress(187), { title: '전설 탐험가', next: null, remaining: 0, ratio: 1 })
})

test('찾은 장소 수 경계값마다 칭호가 바뀐다', () => {
  const cases = [
    [0, '입문 탐험가'],
    [1, '초보 탐험가'], [4, '초보 탐험가'],
    [5, '견습 탐험가'], [14, '견습 탐험가'],
    [15, '숙련 탐험가'], [39, '숙련 탐험가'],
    [40, '정예 탐험가'], [99, '정예 탐험가'],
    [100, '전설 탐험가'], [187, '전설 탐험가'],
  ]
  for (const [found, title] of cases) assert.equal(explorerTitle(found), title, `${found}곳`)
})

test('숫자가 아니거나 음수면 가장 낮은 칭호', () => {
  for (const value of [undefined, null, NaN, -3]) assert.equal(explorerTitle(value), '입문 탐험가')
})

test('기준표는 낮은 칭호부터 6단계, 0곳에서 시작한다', () => {
  assert.equal(EXPLORER_TITLES.length, 6)
  assert.equal(EXPLORER_TITLES[0].min, 0)
  for (let i = 1; i < EXPLORER_TITLES.length; i += 1) {
    assert.ok(EXPLORER_TITLES[i].min > EXPLORER_TITLES[i - 1].min)
  }
})
