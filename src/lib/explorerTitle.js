// 탐험가 칭호 (#88): 찾은 장소 수(getSuccessCount, 같은 장소는 1번만)에 따라 6단계.
// 기준: 초반에는 금방 오르고 갈수록 어려워진다. 기준을 바꿀 때는 아래 표만 고친다.

/** 낮은 칭호부터. min: 이 칭호가 되는 최소 장소 수 */
export const EXPLORER_TITLES = [
  { min: 0, title: '입문 탐험가' },
  { min: 1, title: '초보 탐험가' },
  { min: 5, title: '견습 탐험가' },
  { min: 15, title: '숙련 탐험가' },
  { min: 40, title: '정예 탐험가' },
  { min: 100, title: '전설 탐험가' },
]

/** 찾은 장소 수를 불러오기 전에 칭호 자리에 넣는 빈칸 (줄 높이는 유지, 낮은 칭호가 잠깐 보이지 않게) */
export const TITLE_LOADING = '\u00a0'

/**
 * 찾은 장소 수 → 칭호. 숫자가 아니거나 음수면 가장 낮은 칭호.
 * @param {number} found
 * @returns {string}
 */
export function explorerTitle(found) {
  return titleProgress(found).title
}

/**
 * 지금 칭호와 다음 칭호까지 (마이페이지 이름표의 진행 막대).
 * @param {number} found  찾은 장소 수
 * @returns {{ title: string, next: string | null, remaining: number, ratio: number }}
 *   next: 다음 칭호 (최고 칭호면 null), remaining: 다음 칭호까지 남은 장소 수,
 *   ratio: 지금 칭호 구간에서 얼마나 왔는지 0~1 (최고 칭호면 1)
 */
export function titleProgress(found) {
  const count = Number.isFinite(found) && found > 0 ? Math.floor(found) : 0
  let index = 0
  EXPLORER_TITLES.forEach((step, i) => { if (count >= step.min) index = i })
  const current = EXPLORER_TITLES[index]
  const next = EXPLORER_TITLES[index + 1]
  if (!next) return { title: current.title, next: null, remaining: 0, ratio: 1 }
  return {
    title: current.title,
    next: next.title,
    remaining: next.min - count,
    ratio: (count - current.min) / (next.min - current.min),
  }
}
