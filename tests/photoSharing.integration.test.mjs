// records.js는 브라우저의 IndexedDB에 저장한다 (#19). Node에는 IndexedDB가 없어서 테스트용 가짜를 먼저 붙인다.
import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { createPhotoShareSession } from '../src/lib/photoSharing.js'

// 가짜 함수는 Vite가 JSON 파일 import를 처리하는 방식으로 로드한다.
// 테스트 때문에 팀원이 관리하는 api.js / records.js의 공개 계약을 변경하지 않는다.
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
const { sharePhoto, getCommunityPhotos } = await vite.ssrLoadModule('/src/lib/api.js')
const { saveDiary, getDiary, updateDiaryShared } = await vite.ssrLoadModule('/src/lib/records.js')

after(async () => {
    await vite.close()
})

const missionId = 'm003'
const makeEntry = () => ({
    missionId,
    myPhoto: new Blob(['example JPEG image'], { type: 'image/jpeg' }),
    score: 84,
    shared: false,
    location: { lat: 37.51772, lng: 127.11921 },
    capturedAt: new Date().toISOString(),
})

test('실제 가짜 함수 연결: 동의 전/아니요는 비공개이고 시민 기록에 추가되지 않는다', async () => {
    const entry = makeEntry()
    const diaryId = await saveDiary(entry)
    const before = await getCommunityPhotos(missionId)

    const session = createPhotoShareSession({
        missionId,
        photoBlob: entry.myPhoto,
        diaryId,
        sharePhoto,
        updateDiaryShared,
    })

    assert.equal(session.decline(), true)
    const after = await getCommunityPhotos(missionId)
    const diary = await getDiary()

    assert.deepEqual(after, before)
    assert.equal(diary.find((item) => item.id === diaryId)?.shared, false)
})

test('실제 가짜 함수 연결: 동의 후 기록에 나타나고 일기 공유 상태가 true로 바뀐다', async () => {
    const entry = makeEntry()
    const diaryId = await saveDiary(entry)
    const before = await getCommunityPhotos(missionId)

    const session = createPhotoShareSession({
        missionId,
        photoBlob: entry.myPhoto,
        diaryId,
        sharePhoto,
        updateDiaryShared,
    })

    const { photoUrl } = await session.accept()
    const after = await getCommunityPhotos(missionId)
    const diary = await getDiary()

    assert.ok(photoUrl.startsWith('blob:'))
    assert.equal(after.length, before.length + 1)
    assert.ok(after.some((item) => item.photoUrl === photoUrl))
    assert.equal(diary.find((item) => item.id === diaryId)?.shared, true)

    URL.revokeObjectURL(photoUrl)
})
