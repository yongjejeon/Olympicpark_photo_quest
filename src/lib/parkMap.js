// 현재 위치(위도·경도) → 구역 지도 그림(src/assets/images/zone-map.jpg) 위 위치 (힌트 팝업에 '내 위치' 점, 2026-11-26 회의)
//
// 구역 지도는 실제 축척이 아닌 그림이라 위도·경도를 그대로 옮길 수 없다. 그래서
//   1) 기준점: 실제 위치를 아는 곳(공원 모서리, 각 구역 가운데)이 그림의 어디에 있는지 짝지어 두고
//   2) 기준점 전체에 가장 잘 맞는 1차 변환(affine)으로 옮긴 뒤
//   3) 기준점마다 남는 어긋남을 가까운 기준점일수록 크게 반영해(역거리 가중) 그림의 찌그러짐을 따라가게 한다.
// → 기준점 위에서는 정확히 맞고, 그 사이는 '대략 이쯤' 수준이다. 현장에서 어긋나면 CONTROL_POINTS만 고치면 된다.
//
// 공원 경계: OpenStreetMap '올림픽공원'(relation 6185423) 외곽선. © OpenStreetMap contributors, ODbL

/** 공원 외곽선 [위도, 경도] (OpenStreetMap) */
export const PARK_BOUNDARY = [
  [37.51833, 127.11352], [37.51822, 127.11383], [37.51818, 127.11384], [37.5179, 127.11397], [37.51757, 127.11412],
  [37.51753, 127.11414], [37.51736, 127.11405], [37.51431, 127.12269], [37.51241, 127.12734], [37.51232, 127.12747],
  [37.51231, 127.1277], [37.51241, 127.12801], [37.51255, 127.1282], [37.51593, 127.13044], [37.51706, 127.13117],
  [37.5173, 127.13134], [37.51777, 127.13022], [37.51797, 127.12988], [37.51821, 127.12969], [37.51855, 127.1295],
  [37.52, 127.12921], [37.52058, 127.12892], [37.5207, 127.12887], [37.5213, 127.1285], [37.5218, 127.1281],
  [37.52223, 127.12795], [37.52289, 127.12784], [37.52303, 127.12775], [37.52319, 127.12766], [37.52336, 127.1277],
  [37.52351, 127.1278], [37.52359, 127.12791], [37.52363, 127.12807], [37.52383, 127.12763], [37.52406, 127.12709],
  [37.52544, 127.12393], [37.52559, 127.12307], [37.52565, 127.12167], [37.52558, 127.12105], [37.52538, 127.12001],
  [37.52531, 127.11972], [37.52527, 127.11942], [37.52524, 127.11912], [37.52524, 127.11883], [37.52526, 127.11841],
  [37.52532, 127.118], [37.52512, 127.11761],
]

/**
 * 기준점: 실제 [위도, 경도] ↔ 지도 그림 위 { x, y } (왼쪽 위 기준 %, src/lib/zoneMap.js와 같은 단위)
 * 구역 기준점은 그 구역의 대표 장소(OpenStreetMap 위치)를 구역 배지 자리에 맞췄다.
 */
export const CONTROL_POINTS = [
  // 공원 모서리 (OSM 외곽선 꼭짓점 ↔ 그림의 공원 테두리)
  { name: '서쪽 끝 (몽촌토성역 쪽)', at: [37.51833, 127.11352], map: { x: 2.2, y: 60.0 } },
  { name: '남서쪽 테두리 (남2문 쪽)', at: [37.51431, 127.12269], map: { x: 41.0, y: 86.5 } },
  { name: '남쪽 끝 (장미광장 아래)', at: [37.51232, 127.12747], map: { x: 64.5, y: 96.5 } },
  { name: '동쪽 끝 (올림픽공원역 쪽)', at: [37.5173, 127.13134], map: { x: 77.5, y: 65.5 } },
  { name: '북동 모서리', at: [37.52363, 127.12807], map: { x: 61.0, y: 25.0 } },
  { name: '북쪽 (북1문 위)', at: [37.52559, 127.12307], map: { x: 40.0, y: 9.0 } },
  { name: '북서 모서리', at: [37.52512, 127.11761], map: { x: 22.0, y: 8.0 } },
  // 구역 가운데 (zoneMap.js 배지 위치)
  { name: 'A 체조·수영경기장 쪽', at: [37.5205, 127.1272], map: { x: 61.4, y: 45.9 } },
  { name: 'B 88호수 서쪽', at: [37.5225, 127.1245], map: { x: 49.0, y: 28.3 } },
  { name: 'C 나홀로나무·내성농장', at: [37.5228, 127.1205], map: { x: 30.7, y: 30.5 } },
  { name: 'D 88잔디마당', at: [37.519, 127.125], map: { x: 45.8, y: 50.2 } },
  { name: 'E 몽촌토성 안쪽', at: [37.5195, 127.121], map: { x: 28.8, y: 51.8 } },
  { name: 'F 곰말다리 서쪽', at: [37.5208, 127.1162], map: { x: 14.3, y: 39.7 } },
  { name: 'G 세계평화의문', at: [37.5183, 127.1158], map: { x: 12.9, y: 60.5 } },
  { name: 'H 북쪽 성내천 옆', at: [37.5248, 127.1205], map: { x: 30.1, y: 9.4 } },
  { name: 'I 벨로드롬·핸드볼경기장', at: [37.5168, 127.1245], map: { x: 50.0, y: 69.0 } },
  { name: 'J 한성백제박물관', at: [37.5158, 127.12], map: { x: 32.5, y: 75.3 } },
  { name: 'K 장미광장·만남의광장', at: [37.5145, 127.1275], map: { x: 61.6, y: 80.7 } },
]

// 위도·경도 → 공원 가운데 기준 m (동쪽 +x, 북쪽 +y). 공원 정도 넓이에서는 평면으로 봐도 된다
const LAT0 = 37.519
const LNG0 = 127.122
const M_PER_LAT = 111_000
const M_PER_LNG = 111_320 * Math.cos((LAT0 * Math.PI) / 180)

function toMeters([lat, lng]) {
  return [(lng - LNG0) * M_PER_LNG, (lat - LAT0) * M_PER_LAT]
}

/** 점이 다각형 안에 있나 (ray casting). poly: [[위도, 경도], ...] */
export function pointInPolygon([lat, lng], poly) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [yi, xi] = poly[i]
    const [yj, xj] = poly[j]
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** 현재 위치가 올림픽공원 안인가 */
export function isInPark(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && pointInPolygon([lat, lng], PARK_BOUNDARY)
}

// 최소제곱 1차 변환: [x, y, 1] · M = [mapX, mapY]. 3×3 정규방정식을 직접 푼다
function fitAffine(points) {
  const rows = points.map((p) => [...toMeters(p.at), 1])
  const ata = [0, 1, 2].map((i) => [0, 1, 2].map((j) => rows.reduce((s, r) => s + r[i] * r[j], 0)))
  const solve = (b) => {
    // 가우스 소거 (3×3)
    const m = ata.map((row, i) => [...row, b[i]])
    for (let c = 0; c < 3; c++) {
      let p = c
      for (let r = c + 1; r < 3; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
      [m[c], m[p]] = [m[p], m[c]]
      for (let r = 0; r < 3; r++) {
        if (r === c) continue
        const f = m[r][c] / m[c][c]
        for (let k = c; k < 4; k++) m[r][k] -= f * m[c][k]
      }
    }
    return [0, 1, 2].map((i) => m[i][3] / m[i][i])
  }
  const bx = [0, 1, 2].map((i) => rows.reduce((s, r, k) => s + r[i] * points[k].map.x, 0))
  const by = [0, 1, 2].map((i) => rows.reduce((s, r, k) => s + r[i] * points[k].map.y, 0))
  return { x: solve(bx), y: solve(by) }
}

const AFFINE = fitAffine(CONTROL_POINTS)
const applyAffine = ([mx, my]) => ({
  x: AFFINE.x[0] * mx + AFFINE.x[1] * my + AFFINE.x[2],
  y: AFFINE.y[0] * mx + AFFINE.y[1] * my + AFFINE.y[2],
})
const RESIDUALS = CONTROL_POINTS.map((p) => {
  const meters = toMeters(p.at)
  const a = applyAffine(meters)
  return { meters, dx: p.map.x - a.x, dy: p.map.y - a.y }
})

/**
 * 위도·경도 → 지도 그림 위 위치 (%). 공원 밖이어도 계산은 한다 (화면에서 isInPark로 먼저 거른다).
 * @returns {{ x: number, y: number }}
 */
export function projectToMap(lat, lng) {
  const meters = toMeters([lat, lng])
  const a = applyAffine(meters)
  let wSum = 0
  let dx = 0
  let dy = 0
  for (const r of RESIDUALS) {
    const d2 = (meters[0] - r.meters[0]) ** 2 + (meters[1] - r.meters[1]) ** 2
    if (d2 < 1) return { x: a.x + r.dx, y: a.y + r.dy }   // 기준점 바로 위
    const w = 1 / d2
    wSum += w
    dx += w * r.dx
    dy += w * r.dy
  }
  return { x: a.x + dx / wSum, y: a.y + dy / wSum }
}

/**
 * 힌트 지도에 보여줄 내 위치.
 * @returns {{ inPark: true, x: number, y: number } | { inPark: false }}
 */
export function locateOnMap(lat, lng) {
  if (!isInPark(lat, lng)) return { inPark: false }
  const { x, y } = projectToMap(lat, lng)
  // 그림 밖으로 나가지 않게 (경계 근처 오차)
  return { inPark: true, x: Math.min(98, Math.max(2, x)), y: Math.min(98, Math.max(2, y)) }
}
