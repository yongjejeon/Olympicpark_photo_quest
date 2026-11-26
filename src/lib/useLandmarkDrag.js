import { useRef, useState } from 'react'

const BASE_WIDTH = 24 // 공원 너비에 대한 백분율
const ASPECT_RATIO = 4 / 3

export function landmarkStyle({ x, y, scale }) {
    return {
        left: x + '%', top: y + '%',
        width: BASE_WIDTH * scale + '%', aspectRatio: ASPECT_RATIO,
        transform: 'translate(-' + x + '%, -' + y + '%)',
    }
}

// x/y는 그림을 제외한 이동 가능 거리의 백분율이다. 양 끝에 놓아도 그림 전체가 공원 안에 남는다.
export function placementAt(bounds, clientX, clientY, scale, grabX = 0.5, grabY = 0.5) {
    const width = bounds.width * BASE_WIDTH * scale / 100
    const height = width / ASPECT_RATIO
    const percent = (distance, travel) => Math.max(0, Math.min(100, distance / Math.max(1, travel) * 100))
    return {
        x: percent(clientX - bounds.left - width * grabX, bounds.width - width),
        y: percent(clientY - bounds.top - height * grabY, bounds.height - height),
        scale,
    }
}

export function useLandmarkDrag(stageRef, onDrop) {
    const gesture = useRef(null)
    const suppressClick = useRef(false)
    const [preview, setPreview] = useState(null)

    function start(event, id, scale, fromPark) {
        if (!event.isPrimary || event.button !== 0) return
        const rect = event.currentTarget.getBoundingClientRect()
        gesture.current = {
            pointerId: event.pointerId, id, scale, fromPark, moved: false,
            startX: event.clientX, startY: event.clientY,
            grabX: fromPark ? (event.clientX - rect.left) / rect.width : 0.5,
            grabY: fromPark ? (event.clientY - rect.top) / rect.height : 0.5,
        }
        suppressClick.current = false
        event.currentTarget.setPointerCapture(event.pointerId)
    }

    function position(event, drag) {
        const rect = stageRef.current.getBoundingClientRect()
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
        preview, start,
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
