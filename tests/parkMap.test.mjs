import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CONTROL_POINTS, isInPark, locateOnMap, projectToMap } from '../src/lib/parkMap.js'
import { ZONE_CENTERS } from '../src/lib/zoneMap.js'

// 실제 위치 (OpenStreetMap)
const PLACES = {
  세계평화의문: [37.5183, 127.1154],
  나홀로나무: [37.52274, 127.12038],
  '88호수': [37.5223, 127.1259],
  '88잔디마당': [37.519, 127.125],
  장미광장: [37.5129, 127.1276],
  한성백제박물관: [37.5155, 127.1207],
  KSPO돔: [37.5192, 127.1275],
}

function nearestZone({ x, y }) {
  // 지도 그림은 1000 × 807 → 가로·세로 %를 같은 길이로 맞춰 거리 비교
  return Object.entries(ZONE_CENTERS)
    .map(([zone, c]) => [zone, Math.hypot((x - c.x) * 1000, (y - c.y) * 807)])
    .sort((a, b) => a[1] - b[1])[0][0]
}

test('공원 안 장소는 안, 공원 밖은 밖', () => {
  for (const [name, [lat, lng]] of Object.entries(PLACES)) assert.ok(isInPark(lat, lng), name)
  assert.equal(isInPark(37.4979, 127.0276), false)   // 강남역
  assert.equal(isInPark(37.5133, 127.1001), false)   // 잠실역
  assert.equal(isInPark(37.5162, 127.1309 + 0.003), false)   // 올림픽공원역 동쪽 아파트
  assert.equal(isInPark(NaN, 127.12), false)
})

test('공원 밖이면 지도 위치 없이 inPark: false', () => {
  assert.deepEqual(locateOnMap(37.4979, 127.0276), { inPark: false })
})

test('기준점은 그림의 정한 자리에 정확히 놓인다', () => {
  for (const p of CONTROL_POINTS) {
    const { x, y } = projectToMap(...p.at)
    assert.ok(Math.abs(x - p.map.x) < 0.01 && Math.abs(y - p.map.y) < 0.01, p.name)
  }
})

test('대표 장소는 지도에서 제 구역 배지에 가장 가깝다', () => {
  const expected = { 세계평화의문: 'G', 나홀로나무: 'C', '88호수': 'B', '88잔디마당': 'D', 장미광장: 'K', 한성백제박물관: 'J', KSPO돔: 'A' }
  for (const [name, zone] of Object.entries(expected)) {
    assert.equal(nearestZone(projectToMap(...PLACES[name])), zone, name)
  }
})

test('공원 안 위치는 항상 지도 그림 안쪽(2~98%)', () => {
  for (let lat = 37.512; lat <= 37.527; lat += 0.0005) {
    for (let lng = 127.113; lng <= 127.132; lng += 0.0005) {
      const spot = locateOnMap(lat, lng)
      if (!spot.inPark) continue
      assert.ok(spot.x >= 2 && spot.x <= 98 && spot.y >= 2 && spot.y <= 98, `${lat},${lng}`)
    }
  }
})
