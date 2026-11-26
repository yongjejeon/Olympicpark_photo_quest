import bgSummer from '../assets/images/bg-park-summer.jpg'
import { items } from './items.js'

// 파일 이름은 상품 데이터와 일치해야 한다. 누락된 에셋은 기본 이미지로 대체한다.
const seasonal = import.meta.glob('../assets/images/bg-park-*.jpg', { eager: true, import: 'default', query: '?url' })

export const DEFAULT_BACKGROUND = { id: null, name: '푸르른 여름 공원', image: 'bg-park-summer.jpg' }

export function parkBackgroundSrc(id) {
    const item = items.find((candidate) => candidate.id === id && candidate.category === 'background')
    return seasonal[`../assets/images/${item?.image}`] || bgSummer
}

export function parkBackgroundStyle(id) {
    const src = parkBackgroundSrc(id)
    // 네트워크 오류로 계절 이미지가 열리지 않을 때도 뒤의 기본 배경이 보인다.
    return { backgroundImage: src === bgSummer ? `url("${bgSummer}")` : `url("${src}"), url("${bgSummer}")` }
}
