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

test('다른 구역에 confirmed 미션이 없으면 null을 반환한다', () => {
    const input = [
        { id: 'm1', zone: 'A', photo: 'photos/m1.jpg', status: 'confirmed' },
        { id: 'm2', zone: 'A', photo: 'photos/m2.jpg', status: 'confirmed' },
        { id: 'm3', zone: 'B', photo: 'photos/m3.jpg', status: 'excluded' },
        { id: 'm4', zone: null, photo: 'photos/m4.jpg', status: 'confirmed' },
    ]
    assert.equal(pickNextMission(input, input[0]), null)
    assert.equal(pickNextMission(input, null, () => 0).id, 'm1')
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
