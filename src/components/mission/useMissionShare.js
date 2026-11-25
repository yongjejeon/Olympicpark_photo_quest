import { useRef, useState } from 'react'
import { sharePhoto } from '../../lib/api.js'
import { createPhotoShareSession } from '../../lib/photoSharing.js'
import { updateDiaryShared } from '../../lib/records.js'

/**
 * 성공 사진을 시민 기록으로 남기기 (#20). '예'를 누를 때만 업로드한다.
 * @returns {{ status: 'idle' | 'uploading' | 'shared' | 'declined' | 'failed', error: string,
 *             accept: () => Promise<boolean>, decline: () => void, undecided: boolean }}
 *   undecided: 아직 예·아니오를 고르지 않음 (이 화면을 떠날 때 물어봐야 함)
 */
export function useMissionShare({ missionId, diaryId, photo, initialStatus = 'idle' }) {
  const sessionRef = useRef(null)
  const [status, setStatus] = useState(initialStatus)
  const [error, setError] = useState('')
  const decided = initialStatus === 'shared' || initialStatus === 'declined'

  // 이미 고른 사진(뒤로 가기로 다시 온 경우)은 세션을 만들지 않는다 → 다시 올라가지 않는다
  if (!sessionRef.current && !decided && missionId && diaryId && photo) {
    sessionRef.current = createPhotoShareSession({ missionId, photoBlob: photo, diaryId, sharePhoto, updateDiaryShared })
  }

  async function accept() {
    if (!sessionRef.current || status === 'uploading') return false
    if (status === 'shared') return true
    setStatus('uploading')
    setError('')
    try {
      await sessionRef.current.accept()
      setStatus('shared')
      return true
    } catch (e) {
      setStatus('failed')
      setError(e?.message || '업로드에 실패했어요. 다시 시도해 주세요.')
      return false
    }
  }

  function decline() {
    // '아니오'는 화면 상태만 바꾼다. sharePhoto / updateDiaryShared는 부르지 않는다.
    if (sessionRef.current?.decline()) setStatus('declined')
  }

  return {
    status,
    error,
    accept,
    decline,
    undecided: Boolean(sessionRef.current) && (status === 'idle' || status === 'failed'),
  }
}
