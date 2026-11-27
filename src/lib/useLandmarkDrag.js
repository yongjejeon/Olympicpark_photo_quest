import { useEffect, useRef, useState } from 'react'
import { MAX_SCALE, MIN_SCALE } from './customization.js'

const BASE_WIDTH = 24 // 공원 너비에 대한 백분율
const ASPECT_RATIO = 4 / 3

export function landmarkStyle({ x, y, scale }) {
    return {
        left: x + '%', top: y + '%',
        width: BASE_WIDTH * scale + '%', aspectRatio: ASPECT_RATIO,
        transform: 'translate(-' + x + '%, -' + y + '%)',
    }
}

// 장식 원화(110 × 78)에서 땅에 닿는 선을 실제 공원 좌표로 옮긴다.
export function landmarkDepth({ y, scale }, park, groundY = 66) {
    const width = park.width * BASE_WIDTH * scale / 100
    const height = width / ASPECT_RATIO
    const top = (park.height - height) * y / 100
    const artScale = Math.min(width / 110, height / 78)
    return Math.round(top + height / 2 + (groundY - 78 / 2) * artScale)
}

// x/y는 그림을 제외한 이동 가능 거리의 백분율이다. 양 끝에 놓아도 그림 전체가 공원 안에 남는다.
export function placementAt(bounds, clientX, clientY, scale, grabX = 0.5, grabY = 0.5) {
    const width = bounds.width * BASE_WIDTH * scale / 100
    const height = width / ASPECT_RATIO
    const percent = (distance, travel) => travel > 0 ? Math.max(0, Math.min(100, distance / travel * 100)) : 0
    return {
        x: percent(clientX - bounds.left - width * grabX, bounds.width - width),
        y: percent(clientY - bounds.top - height * grabY, bounds.height - height),
        scale,
    }
}

// 잡은 모서리의 반대편은 공원의 같은 지점에 고정한다.
export function resizeFromCorner(bounds, placement, corner, requestedScale) {
    const unitWidth = bounds.width * BASE_WIDTH / 100
    const unitHeight = unitWidth / ASPECT_RATIO
    const width = unitWidth * placement.scale
    const height = unitHeight * placement.scale
    const east = corner.x > 0
    const south = corner.y > 0
    const anchorX = (bounds.width - width) * placement.x / 100 + (east ? 0 : width)
    const anchorY = (bounds.height - height) * placement.y / 100 + (south ? 0 : height)
    const roomX = east ? bounds.width - anchorX : anchorX
    const roomY = south ? bounds.height - anchorY : anchorY
    const scale = Math.max(MIN_SCALE, Math.min(requestedScale, MAX_SCALE, roomX / unitWidth, roomY / unitHeight))
    return placementAt(bounds, bounds.left + anchorX, bounds.top + anchorY, scale, east ? 0 : 1, south ? 0 : 1)
}

export function useLandmarkDrag(stageRef, enabled, onDrop) {
    const gesture = useRef(null)
    const suppressClick = useRef(false)
    const [preview, setPreview] = useState(null)

    useEffect(() => {
        if (!enabled) return
        // 드래그 도중 탭이 닫히면 손잡이도 사라져 pointerup이 도착하지 않을 수 있다.
        return () => {
            suppressClick.current = false
            if (gesture.current) {
                gesture.current = null
                setPreview(null)
            }
        }
    }, [enabled])

    function capture(event, details) {
        if (!event.isPrimary || event.button !== 0 || gesture.current) return
        gesture.current = {
            ...details, pointerId: event.pointerId, moved: false, startX: event.clientX, startY: event.clientY,
        }
        suppressClick.current = false
        event.currentTarget.setPointerCapture(event.pointerId)
    }

    function start(event, id, scale, fromPark) {
        const rect = event.currentTarget.getBoundingClientRect()
        capture(event, {
            id, scale, fromPark,
            grabX: fromPark ? (event.clientX - rect.left) / rect.width : 0.5,
            grabY: fromPark ? (event.clientY - rect.top) / rect.height : 0.5,
        })
    }

    function startResize(event, id, placement, corner) {
        capture(event, { id, placement, corner })
    }

    function position(event, drag) {
        const rect = stageRef.current.getBoundingClientRect()
        if (drag.corner) {
            const unitWidth = rect.width * BASE_WIDTH / 100
            const unitHeight = unitWidth / ASPECT_RATIO
            const dx = (event.clientX - drag.startX) * drag.corner.x
            const dy = (event.clientY - drag.startY) * drag.corner.y
            // 드래그를 그림의 대각선 방향에 투영해 가로세로 비율을 유지한다.
            const delta = (dx * unitWidth + dy * unitHeight) / (unitWidth ** 2 + unitHeight ** 2)
            return resizeFromCorner(rect, drag.placement, drag.corner, drag.placement.scale + delta)
        }
        if (!drag.fromPark && (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom)) return null
        return placementAt(rect, event.clientX, event.clientY, drag.scale, drag.grabX, drag.grabY)
    }

    function move(event) {
        const drag = gesture.current
        if (drag?.pointerId !== event.pointerId) return
        if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 5) return
        drag.moved = true
        const placement = position(event, drag)
        setPreview(placement ? { id: drag.id, placement } : null)
    }

    function finish(event) {
        const drag = gesture.current
        if (drag?.pointerId !== event.pointerId) return
        if (drag.moved && event.type === 'pointerup') {
            suppressClick.current = true
            const placement = position(event, drag)
            if (placement) onDrop(drag.id, placement)
        }
        gesture.current = null
        setPreview(null)
    }

    return {
        preview, start, startResize,
        events: {
            onPointerMove: move, onPointerUp: finish, onPointerCancel: finish, onLostPointerCapture: finish,
            onClickCapture(event) {
                if (suppressClick.current && event.detail > 0) {
                    event.stopPropagation()
                    event.preventDefault()
                }
                suppressClick.current = false
            },
            onPointerDownCapture() { suppressClick.current = false },
        },
    }
}
