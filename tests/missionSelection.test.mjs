import assert from 'node:assert/strict'
import { test } from 'node:test'
import missions from '../data/missions.json' with { type: 'json' }
import { pickNextMission } from '../src/lib/missionSelection.js'

test('첫 사진은 confirmed 상태이며 유효한 구역/사진을 가진다', () => {
    for (let n = 0; n < 50; n += 1) {
        const result = pickNextMission(missions, null, () => n / 50)
        assert.equal(result.status, 'confirmed')
        assert.match(result.zone, /^[A-K]$/)
        assert.ok(result.photo)
    }
})

test('다른 사진을 반복해도 바로 전 사진과 같은 구역이 나오지 않는다', () => {
    let previous = pickNextMission(missions, null, () => 0.2)
    for (let n = 0; n < 1000; n += 1) {
        const current = pickNextMission(missions, previous, () => (n % 101) / 101)
        assert.ok(current)
        assert.notEqual(current.zone, previous.zone)
        previous = current
    }
})

test('사진 개수가 치우쳐도 구역부터 균등하게 선택한다', () => {
    const input = [
        ...Array.from({ length: 100 }, (_, index) => ({
            id: 'a' + index,
            zone: 'A',
            photo: 'photos/a' + index + '.jpg',
            status: 'confirmed',
        })),
        { id: 'b', zone: 'B', photo: 'photos/b.jpg', status: 'confirmed' },
    ]
    const result = pickNextMission(input, null, () => 0.75)
    assert.equal(result.zone, 'B')
})

test('다른 구역에 남은 미션이 없으면 같은 구역에서 고르고, 지금 미션은 다시 고르지 않는다', () => {
    const input = [
        { id: 'm1', zone: 'A', photo: 'photos/m1.jpg', status: 'confirmed' },
        { id: 'm2', zone: 'A', photo: 'photos/m2.jpg', status: 'confirmed' },
        { id: 'm3', zone: 'B', photo: 'photos/m3.jpg', status: 'excluded' },
        { id: 'm4', zone: null, photo: 'photos/m4.jpg', status: 'confirmed' },
    ]
    assert.equal(pickNextMission(input, input[0]).id, 'm2')
    assert.equal(pickNextMission(input, null, () => 0).id, 'm1')
    assert.equal(pickNextMission([input[0]], input[0]), null)
})

test('이미 찾은 미션(사진일기)은 다시 나오지 않는다', () => {
    const found = new Set(missions.filter((m) => m.status === 'confirmed').slice(0, 150).map((m) => m.id))
    let previous = null
    for (let n = 0; n < 500; n += 1) {
        const current = pickNextMission(missions, previous, () => (n % 97) / 97, found)
        assert.ok(current)
        assert.ok(!found.has(current.id), `${current.id}는 이미 찾은 미션`)
        previous = current
    }
})

test('모두 찾으면 null', () => {
    const found = new Set(missions.map((m) => m.id))
    assert.equal(pickNextMission(missions, null, Math.random, found), null)
})

test('한 장만 남으면 그 미션이 나온다 (같은 구역이어도)', () => {
    const playable = missions.filter((m) => m.status === 'confirmed' && m.zone)
    const last = playable.at(-1)
    const previous = playable.find((m) => m.zone === last.zone && m.id !== last.id)
    const found = new Set(playable.filter((m) => m.id !== last.id).map((m) => m.id))
    assert.equal(pickNextMission(missions, previous, Math.random, found).id, last.id)
})

test('저장해 둔 미션 id로 같은 미션을 다시 찾는다 (탭 이동·새로고침 후 유지)', async () => {
    const { restoreMission } = await import('../src/lib/missionSelection.js')
    const first = pickNextMission(missions, null, () => 0.3)
    assert.equal(restoreMission(missions, first.id), first)
})

test('저장된 미션이 없거나 더 이상 쓸 수 없으면 null (새로 고르게)', async () => {
    const { restoreMission } = await import('../src/lib/missionSelection.js')
    assert.equal(restoreMission(missions, null), null)
    assert.equal(restoreMission(missions, 'm999'), null)
    const excluded = missions.find((mission) => mission.status !== 'confirmed')
    assert.equal(restoreMission(missions, excluded.id), null)
})
