import { useSyncExternalStore } from 'react'
import { getCoins, subscribeCoins } from './coins.js'

/**
 * 보유 코인 (화면용). 코인을 받거나 쓰면 자동으로 다시 그려진다.
 *   const coins = useCoins()
 */
export function useCoins() {
  return useSyncExternalStore(subscribeCoins, getCoins, () => 0)
}
