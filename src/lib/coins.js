// 탐험 코인 (H). 휴대폰 안(localStorage)에만 저장한다. 서버 없음.
// 설계: docs/coins.md
//
// - 저장하는 것은 '내역'뿐이다. 보유 코인은 내역을 더해서 구한다 → 잔액과 내역이 어긋날 일이 없다.
// - 받기: 미션 성공 (F 결과 화면), 첫 방문 기념 / 쓰기: 상점 구매 (I), '다른 사진' 보기
// - 금액 규칙은 아래 값들만 바꾸면 된다 (2026-11-26 회의).

const STORAGE_KEY = 'photoquest.coins'
const CHANGE_EVENT = 'photoquest:coins'

/** 시작 코인 (2026-11-25 결정: 0). 첫 방문 기념 코인은 내역에 따로 넣는다 (WELCOME_COINS) */
export const START_COINS = 0

/** 미션 성공 코인: 점수와 상관없이 고정 (2026-11-26 회의: 점수 = 코인 → 고정 10코인, 같은 날 20코인으로 올림) */
export const MISSION_REWARD = 20

/** 첫 방문 기념 코인 (2026-11-26 회의). 이 휴대폰·브라우저에서 한 번 */
export const WELCOME_COINS = 10

/** '다른 사진' 한 번에 드는 코인 (2026-11-26 회의: 마구 넘기지 않게) */
export const SKIP_COST = 1

/** 성공 점수 → 받을 코인. 성공(점수 > 0)이면 항상 MISSION_REWARD */
export function coinsForScore(score) {
  const n = Number(score)
  return Number.isFinite(n) && n > 0 ? MISSION_REWARD : 0
}

/**
 * 같은 장소를 다시 성공해도 코인을 주나? ⚠ 아직 정하지 않음 → 임시로 '처음 성공할 때만'
 * (같은 곳을 반복해 찍어 코인을 무한히 모으는 것을 막는다)
 */
export const REWARD_FIRST_SUCCESS_ONLY = true

// ---------------------------------------------------------------- 저장소

function storage() {
  return globalThis.localStorage
}

function readHistory() {
  try {
    const raw = storage()?.getItem(STORAGE_KEY)
    if (!raw) return []
    const data = JSON.parse(raw)
    return Array.isArray(data?.history) ? data.history.filter(isValidEntry) : []
  } catch {
    return []   // 저장소를 못 쓰거나 내용이 깨졌으면 빈 내역으로 본다
  }
}

function writeHistory(history) {
  try {
    storage().setItem(STORAGE_KEY, JSON.stringify({ version: 1, history }))
  } catch (cause) {
    throw new Error('코인을 저장하지 못했어요. 브라우저의 저장 설정을 확인해 주세요.', { cause })
  }
  notify()
}

function isValidEntry(e) {
  return e && (e.type === 'earn' || e.type === 'spend') && Number.isInteger(e.amount) && e.amount > 0
}

function sum(history) {
  return history.reduce((total, e) => total + (e.type === 'earn' ? e.amount : -e.amount), START_COINS)
}

function newId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

// ---------------------------------------------------------------- 읽기

/** 보유 코인 */
export function getCoins() {
  return sum(readHistory())
}

/**
 * 코인 내역 (최신순)
 * @returns {Array<{ id: string, type: 'earn' | 'spend', amount: number, label: string, missionId?: string, itemId?: string, createdAt: string }>}
 */
export function getCoinHistory() {
  return readHistory().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

/** 이 미션으로 이미 코인을 받았나 */
export function hasEarnedForMission(missionId) {
  return readHistory().some((e) => e.type === 'earn' && e.missionId === missionId)
}

function isWelcomeReward(entry) {
  return entry.type === 'earn' && entry.reason === 'welcome'
}

export function hasReceivedWelcomeCoins() {
  return readHistory().some(isWelcomeReward)
}

/**
 * 이 미션에 성공하면 받을 코인 (결과 화면에 'n코인 받기'로 보여줄 값).
 * 이미 받은 미션이고 '처음만' 규칙이면 0.
 */
export function previewMissionCoins(missionId, score) {
  if (REWARD_FIRST_SUCCESS_ONLY && hasEarnedForMission(missionId)) return 0
  return coinsForScore(score)
}

// ---------------------------------------------------------------- 받기 / 쓰기

/**
 * 미션 성공 코인 받기. F 결과 화면의 'n코인 받기' 버튼이 부른다.
 * 같은 미션을 두 번 눌러도(이미 받았으면) 두 번 주지 않는다.
 * @param {{ missionId: string, score: number, label: string }} p  label: 내역에 보일 이름 (예: '몽촌토성 사진 미션')
 * @returns {{ earned: number, balance: number, alreadyEarned: boolean }}
 */
export function earnMissionCoins({ missionId, score, label }) {
  if (!missionId) throw new Error('earnMissionCoins: missionId가 없습니다')
  const history = readHistory()
  const already = history.some((e) => e.type === 'earn' && e.missionId === missionId)
  const amount = REWARD_FIRST_SUCCESS_ONLY && already ? 0 : coinsForScore(score)
  if (amount === 0) return { earned: 0, balance: sum(history), alreadyEarned: already }

  const entry = { id: newId(), type: 'earn', amount, label: label || '사진 미션', missionId, createdAt: new Date().toISOString() }
  const next = [...history, entry]
  writeHistory(next)
  return { earned: amount, balance: sum(next), alreadyEarned: false }
}

/**
 * 코인 쓰기 (상점 구매). 모자라면 쓰지 않고 에러를 던진다 → 화면에 그대로 보여주면 된다.
 * @param {{ amount: number, itemId: string, label: string }} p
 * @returns {{ balance: number }}
 */
export function spendCoins({ amount, itemId, label }) {
  if (!itemId) throw new Error('spendCoins: itemId가 없습니다')
  return addSpend({ amount, label: label || '상점 구매', itemId })
}

/**
 * '다른 사진' 보기에 SKIP_COST코인 쓰기 (2026-11-26 회의). 모자라면 쓰지 않고 에러를 던진다.
 * 상품이 아니라서 itemId 없이 reason: 'skip'으로 남긴다 (꾸미기 보유 목록에 섞이지 않게).
 * @returns {{ balance: number }}
 */
export function spendSkipCoins() {
  return addSpend({ amount: SKIP_COST, label: '다른 사진 보기', reason: 'skip' })
}

function addSpend({ amount, label, ...extra }) {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('spendCoins: amount는 1 이상의 정수여야 합니다')
  const history = readHistory()
  const balance = sum(history)
  if (balance < amount) {
    throw new Error(`코인이 부족해요. ${amount - balance}코인이 더 필요해요.`)
  }
  const entry = { id: newId(), type: 'spend', amount, label, ...extra, createdAt: new Date().toISOString() }
  const next = [...history, entry]
  writeHistory(next)
  return { balance: sum(next) }
}

/**
 * 튜토리얼 뒤 '받기'를 누르면 첫 방문 기념 코인을 지급한다. 이 브라우저에서 이미 받았으면 중복 지급하지 않는다.
 * 저장소를 못 쓰면(일부 시크릿 모드) 조용히 넘어간다.
 * @returns {{ earned: number, balance: number }}  earned: 이번에 받은 코인 (이미 받았으면 0)
 */
export function grantWelcomeCoins() {
  const history = readHistory()
  if (history.some(isWelcomeReward)) return { earned: 0, balance: sum(history) }
  const entry = { id: newId(), type: 'earn', amount: WELCOME_COINS, label: '첫 방문 기념', reason: 'welcome', createdAt: new Date().toISOString() }
  const next = [...history, entry]
  try {
    writeHistory(next)
  } catch {
    return { earned: 0, balance: sum(history) }
  }
  return { earned: WELCOME_COINS, balance: sum(next) }
}

/**
 * 코인 넣기 (테스트·이벤트용). 미션 성공은 earnMissionCoins, 첫 방문은 grantWelcomeCoins를 쓴다.
 * @param {{ amount: number, label: string, reason?: string }} p
 * @returns {{ balance: number }}
 */
export function earnCoins({ amount, label, reason }) {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('earnCoins: amount는 1 이상의 정수여야 합니다')
  const history = readHistory()
  const entry = { id: newId(), type: 'earn', amount, label: label || '코인', ...(reason ? { reason } : {}), createdAt: new Date().toISOString() }
  const next = [...history, entry]
  writeHistory(next)
  return { balance: sum(next) }
}

// ---------------------------------------------------------------- 변화 알림 (화면의 코인 숫자를 바로 바꾸기)

function notify() {
  globalThis.dispatchEvent?.(new Event(CHANGE_EVENT))
}

/**
 * 코인이 바뀌면 listener를 부른다 (같은 탭에서 받기·쓰기, 다른 탭에서 바뀐 경우 모두). 해제 함수를 돌려준다.
 * 화면에서는 이 함수 대신 useCoins() 훅을 쓰면 된다.
 */
export function subscribeCoins(listener) {
  const onStorage = (e) => { if (e.key === STORAGE_KEY) listener() }
  globalThis.addEventListener?.(CHANGE_EVENT, listener)
  globalThis.addEventListener?.('storage', onStorage)
  return () => {
    globalThis.removeEventListener?.(CHANGE_EVENT, listener)
    globalThis.removeEventListener?.('storage', onStorage)
  }
}
