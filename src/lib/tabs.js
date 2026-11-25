// 아래 탭 5칸 (Figma '게임 도구 모음'). 가운데 = 홈 (docs/ui-design.md 9장)
// match: 이 주소들에 있을 때 이 탭을 '지금 탭'으로 표시한다.
//   사진 미션(/game)은 홈의 '모험 시작'으로 들어가므로 홈, 시민 기록(/community/…)은 사진일기에서 들어가므로 사진일기.
export const TABS = [
  { to: '/shop', label: '상점', icon: 'shop', match: ['/shop'] },
  { to: '/decorate', label: '꾸미기', icon: 'decorate', match: ['/decorate'] },
  { to: '/', label: '홈', icon: 'home', match: ['/', '/game', '/coins'] },
  { to: '/diary', label: '사진일기', icon: 'journal', match: ['/diary', '/community'] },
  { to: '/me', label: '마이페이지', icon: null, match: ['/me'] },   // 아이콘 자리에 호야 얼굴
]

/** 지금 주소에 해당하는 탭 (없으면 undefined, 예: /ui) */
export function activeTab(pathname) {
  return TABS.find((tab) =>
    tab.match.some((path) => (path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(path + '/'))),
  )
}
