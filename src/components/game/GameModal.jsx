import { useEffect, useRef } from 'react'
import GamePanel from './GamePanel.jsx'

const positions = {
  center: 'items-center py-6',
  top: 'items-start pt-[max(70px,calc(env(safe-area-inset-top)+58px))] pb-3',
  bottom: 'game-modal-bottom',
}

/**
 * 사진 크게 보기, 확인 질문 등에 쓰는 게임 창. 기본값은 뒤 화면을 어둡게 흐린다.
 * 창 바깥을 누르거나 Esc를 누르면 onClose를 호출한다.
 * @param {{ label: string, descriptionId?: string, onClose?: () => void, dimBackground?: boolean, backdropClassName?: string, position?: 'center'|'top'|'bottom', dismissOnBackdrop?: boolean, children: React.ReactNode, className?: string }} props
 *   label: 화면 읽기 프로그램이 읽을 팝업 이름
 */
export default function GameModal({
  label, descriptionId, onClose, dimBackground = true,
  backdropClassName = dimBackground ? 'bg-[#173e32]/75 backdrop-blur-[2px]' : '',
  position = 'center', dismissOnBackdrop = true, className = '', children, visible = true, overlay,
}) {
  const panelRef = useRef(null)
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose }, [onClose])

  // 열릴 때 한 번만: 팝업에 포커스, Esc로 닫기, 뒤 화면 스크롤 막기. 닫히면 원래 포커스로
  useEffect(() => {
    if (!visible) return
    const previous = document.activeElement
    const panel = panelRef.current
    panel.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') closeRef.current?.()
      if (e.key !== 'Tab') return
      const controls = panel.querySelectorAll('button:enabled, a[href], input:enabled, select:enabled, textarea:enabled, [tabindex="0"]')
      const first = controls[0] ?? panel
      const last = controls[controls.length - 1] ?? panel
      const active = document.activeElement
      if (e.shiftKey ? active === first || active === panel : active === last) {
        e.preventDefault()
        const next = e.shiftKey ? last : first
        next.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'   // 뒤 화면이 스크롤되지 않게
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      previous?.focus?.()
    }
  }, [visible])

  return (
    <div
      inert={!visible} className={`fixed inset-0 z-50 flex justify-center px-4 ${positions[position]} ${backdropClassName} ${visible ? '' : 'invisible'}`}
      onClick={(e) => { if (dismissOnBackdrop && e.target === e.currentTarget) onClose?.() }}
    >
      <div ref={panelRef} role={visible ? 'dialog' : undefined} aria-modal={visible || undefined} aria-label={visible ? label : undefined} aria-describedby={descriptionId} tabIndex={-1} className={`max-h-full w-full max-w-[364px] overflow-y-auto outline-none ${position === 'center' ? '' : 'pb-1'}`}>
        {overlay}
        <GamePanel className={className}>{children}</GamePanel>
      </div>
    </div>
  )
}
