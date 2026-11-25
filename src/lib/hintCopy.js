// 실패 화면의 다시 찍는 방법을 호야 말투로 (2026-11-25).
// 판정 서버(server/judge_core.py HINTS)는 실패 이유에 따라 세 문구 중 하나를 보낸다. 앱이 그 문구를 알아보고 바꿔 보여준다.
// 서버 문구를 바꾸려면 서버를 다시 배포해야 해서, 화면에 보일 말은 앱에서 정한다. 모르는 문구는 서버 문구 그대로.
const HOYA_HINTS = {
  // direction: 장소는 맞는데 바라보는 방향이 다름
  '장소는 맞는 것 같아요! 원본 사진과 같은 방향을 보고 찍어 보세요.': '장소는 맞았어! 원본이랑 같은 쪽을 보고 찍어봐',
  // other_place: 비슷하게 생긴 다른 곳
  '비슷하게 생긴 다른 곳 같아요. 원본 사진을 다시 보고 주변을 둘러보세요.': '음… 여기가 아닌 것 같아. 주변을 더 둘러볼까?',
  // composition: 거의 맞는데 서 있는 위치가 조금 다름
  '원본 사진과 비교해서 서 있는 위치를 조금 옮겨 보세요.': '거의 다 왔어! 한두 걸음만 옮겨볼래?',
}

const FALLBACK = '조금만 더! 원본이랑 같은 자리에서 찍어봐'

/** 서버 힌트 → 호야가 말할 문구 */
export function hoyaHint(serverHint) {
  if (!serverHint) return FALLBACK
  return HOYA_HINTS[serverHint.trim()] ?? serverHint
}
