import assert from 'node:assert/strict'
import { test } from 'node:test'
import missions from '../data/missions.json' with { type: 'json' }
import { ZONE_CENTERS, zoneCenter } from '../src/lib/zoneMap.js'

test('A~K 11개 구역 모두 지도 위치가 있고, 지도 안쪽이다', () => {
    assert.deepEqual(Object.keys(ZONE_CENTERS).sort(), 'ABCDEFGHIJK'.split(''))
    for (const [zone, { x, y }] of Object.entries(ZONE_CENTERS)) {
        assert.ok(x > 0 && x < 100 && y > 0 && y < 100, zone)
    }
})

test('확정 미션의 구역은 모두 지도에서 찾을 수 있다', () => {
    for (const m of missions.filter((x) => x.status === 'confirmed')) {
        assert.ok(zoneCenter(m.zone), `${m.id} ${m.zone}`)
    }
    assert.equal(zoneCenter('Z'), null)
})
