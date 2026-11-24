/**
 * #14 공유 동의 한 건의 실행 상태.
 *
 * fake-functions.md 2.1의 공개 API를 주입받는다.
 * UI는 '네'를 누를 때만 accept()를 호출한다.
 * 업로드까지 성공하고 일기 상태 갱신만 실패한 경우에는
 * 재시도 시 사진을 중복 업로드하지 않도록 진행 상태를 보존한다.
 */
export function createPhotoShareSession({
    missionId,
    photoBlob,
    diaryId,
    sharePhoto,
    updateDiaryShared,
}) {
    if (!missionId || !diaryId || !(photoBlob instanceof Blob)) {
        throw new Error('공유할 미션·사진·일기 ID가 필요해요')
    }

    let uploaded = false
    let diaryUpdated = false
    let declined = false
    let inFlight = null
    let uploadedPhotoUrl = ''

    async function run() {
        if (!uploaded) {
            const { photoUrl } = await sharePhoto(missionId, photoBlob)
            uploaded = true
            uploadedPhotoUrl = photoUrl
        }

        if (!diaryUpdated) {
            await updateDiaryShared(diaryId, true)
            diaryUpdated = true
        }

        return { photoUrl: uploadedPhotoUrl }
    }

    return {
        accept() {
            if (declined) {
                return Promise.reject(new Error('공유하지 않기로 선택한 사진이에요'))
            }

            if (inFlight) return inFlight
            if (diaryUpdated) return Promise.resolve({ photoUrl: uploadedPhotoUrl })

            // Promise 체인으로 지연 실행해 동기 예외에서도 중복 클릭 잠금이 풀린다.
            inFlight = Promise.resolve().then(run).finally(() => {
                inFlight = null
            })
            return inFlight
        },
        decline() {
            if (uploaded || inFlight) return false
            declined = true
            return true
        },
        getStatus() {
            return { uploaded, diaryUpdated, declined }
        },
    }
}
