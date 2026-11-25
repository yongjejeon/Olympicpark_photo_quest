// 올림픽공원 구역 지도 (A~K). 그림: src/assets/images/zone-map.jpg (#3 댓글의 구역 일러스트, 1000 × 807)
// 각 구역 알파벳 배지의 중심 위치 (지도 왼쪽 위 기준 %, 가로 x · 세로 y). 힌트 팝업에서 이 위치를 표시한다.
// 8개는 지도 그림에서 배지를 자동으로 찾아 잰 값, H·D·I는 색이 연해 그림을 보고 읽은 값.
export const ZONE_CENTERS = {
  A: { x: 61.4, y: 45.9 },
  B: { x: 49.0, y: 28.3 },
  C: { x: 30.7, y: 30.5 },
  D: { x: 45.8, y: 50.2 },
  E: { x: 28.8, y: 51.8 },
  F: { x: 14.3, y: 39.7 },
  G: { x: 12.9, y: 60.5 },
  H: { x: 30.1, y: 9.4 },
  I: { x: 50.0, y: 69.0 },
  J: { x: 32.5, y: 75.3 },
  K: { x: 61.6, y: 80.7 },
}

/** 구역 글자(A~K)의 지도 위 위치. 모르는 구역이면 null */
export function zoneCenter(zone) {
  return ZONE_CENTERS[zone] ?? null
}
