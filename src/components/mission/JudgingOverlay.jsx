import { useEffect, useState } from 'react'
import GameButton from '../game/GameButton.jsx'
import GamePanel from '../game/GamePanel.jsx'
import HoyaPlaceholder from '../game/HoyaPlaceholder.jsx'
import { judgingMessage } from '../../lib/missionFlow.js'

/**
 * 판정 중 화면 (#23 E, docs/ui-design.md 4.6): 원형 진행 표시 + 기다린 시간에 맞춘 안내.
 * 오류가 나면 같은 사진으로 다시 판정하거나 다시 찍는다 (다시 찍지 않아도 되게, docs/judge-connect.md 2장 4번).
 * 사진 자체를 못 읽은 경우(photoProblem)에는 같은 사진으로 다시 판정해도 소용없으므로 '다시 찍기'만 보여준다 (#96).
 * @param {{ error?: string, photoProblem?: boolean, previewUrl?: string, onRetry: () => void, onRetake: () => void }} props
 */
export default function JudgingOverlay({ error, photoProblem = false, previewUrl, onRetry, onRetake }) {
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    if (error) return undefined
    const started = Date.now()
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 500)
    return () => clearInterval(timer)
  }, [error])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#173e32]/75 px-5 backdrop-blur-[2px]">
      <GamePanel className="w-full max-w-[364px] text-center" role={error ? 'alert' : 'status'} aria-live="polite">
        {error ? (
          <>
            <HoyaPlaceholder pose="sad" className="mx-auto" />
            <h2 className="mt-4 font-jua text-2xl">{photoProblem ? '사진을 열 수 없어요' : '판정하지 못했어요'}</h2>
            <p className="mt-2 text-sm leading-6 text-moss">{error}</p>
            {/* 못 읽은 사진은 미리보기도 깨져 보이므로 보여주지 않는다 */}
            {previewUrl && !photoProblem && <img src={previewUrl} alt="방금 찍은 사진" className="mx-auto mt-4 max-h-40 rounded-xl object-contain" />}
            <div className="mt-5 space-y-3">
              {photoProblem ? (
                <GameButton onClick={onRetake}>다시 찍기</GameButton>
              ) : (
                <>
                  <GameButton onClick={onRetry}>같은 사진으로 다시 판정</GameButton>
                  <GameButton variant="white" onClick={onRetake}>다시 찍기</GameButton>
                </>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="relative mx-auto flex h-[150px] w-[150px] items-center justify-center">
              <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full animate-spin [animation-duration:1.4s]" aria-hidden="true">
                <circle cx="50" cy="50" r="44" fill="none" className="stroke-mint" strokeWidth="8" />
                <circle cx="50" cy="50" r="44" fill="none" className="stroke-cta" strokeWidth="8" strokeLinecap="round" strokeDasharray="80 200" />
              </svg>
              <HoyaPlaceholder pose="shooting" />
            </div>
            <h2 className="mt-4 font-jua text-2xl">사진 확인 중</h2>
            <p className="mt-2 text-sm leading-6 text-moss">{judgingMessage(seconds)}</p>
          </>
        )}
      </GamePanel>
    </div>
  )
}
