import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPhotoShareSession } from '../src/lib/photoSharing.js'

const args = () => ({
    missionId: 'm003',
    photoBlob: new Blob(['test image'], { type: 'image/jpeg' }),
    diaryId: 'diary-123',
})

test('기본 상태와 [아니요]에서는 업로드·기록 수정 함수를 호출하지 않는다', async () => {
    const called = []
    const session = createPhotoShareSession({
        ...args(),
        sharePhoto: async () => { called.push('share') },
        updateDiaryShared: async () => { called.push('update') },
    })

    assert.deepEqual(called, [])
    assert.equal(session.decline(), true)
    assert.deepEqual(called, [])
    await assert.rejects(session.accept(), /공유하지 않기로/)
    assert.deepEqual(called, [])
})

test('[네]는 sharePhoto 성공 후 updateDiaryShared(id,true)를 호출한다', async () => {
    const called = []
    const input = args()
    const session = createPhotoShareSession({
        ...input,
        sharePhoto: async (...params) => {
            called.push(['share', ...params])
            return { photoUrl: 'blob:shared' }
        },
        updateDiaryShared: async (...params) => called.push(['update', ...params]),
    })

    const outcome = await session.accept()
    assert.deepEqual(called, [
        ['share', input.missionId, input.photoBlob],
        ['update', input.diaryId, true],
    ])
    assert.equal(outcome.photoUrl, 'blob:shared')
    assert.deepEqual(session.getStatus(), { uploaded: true, diaryUpdated: true, declined: false })
})

test('업로드 실패 후 재시도하면 재업로드하고 성공할 때만 기록을 수정한다', async () => {
    let uploads = 0
    let updates = 0
    const session = createPhotoShareSession({
        ...args(),
        sharePhoto: async () => {
            uploads += 1
            if (uploads === 1) throw new Error('업로드 실패')
            return { photoUrl: 'blob:retry' }
        },
        updateDiaryShared: async () => { updates += 1 },
    })

    await assert.rejects(session.accept(), /업로드 실패/)
    assert.equal(updates, 0)
    const outcome = await session.accept()
    assert.equal(outcome.photoUrl, 'blob:retry')
    assert.equal(uploads, 2)
    assert.equal(updates, 1)
})

test('업로드 성공 후 일기 수정 실패 시 재시도에 사진 중복 업로드가 없다', async () => {
    let uploads = 0
    let updates = 0
    const session = createPhotoShareSession({
        ...args(),
        sharePhoto: async () => {
            uploads += 1
            return { photoUrl: 'blob:already-uploaded' }
        },
        updateDiaryShared: async () => {
            updates += 1
            if (updates === 1) throw new Error('일기 업데이트 실패')
        },
    })

    await assert.rejects(session.accept(), /일기 업데이트 실패/)
    const outcome = await session.accept()
    assert.equal(uploads, 1)
    assert.equal(updates, 2)
    assert.equal(outcome.photoUrl, 'blob:already-uploaded')
})

test('연속 클릭으로 accept를 여러 번 호출해도 공유는 한 번만 진행한다', async () => {
    let uploads = 0
    let updates = 0
    const session = createPhotoShareSession({
        ...args(),
        sharePhoto: async () => {
            uploads += 1
            await new Promise((resolve) => setTimeout(resolve, 10))
            return { photoUrl: 'blob:once' }
        },
        updateDiaryShared: async () => { updates += 1 },
    })

    const [first, second] = await Promise.all([session.accept(), session.accept()])
    assert.deepEqual(first, second)
    assert.equal(uploads, 1)
    assert.equal(updates, 1)

    await session.accept()
    assert.equal(uploads, 1)
    assert.equal(updates, 1)
})
