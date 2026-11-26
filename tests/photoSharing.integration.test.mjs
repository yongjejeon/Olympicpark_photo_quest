// records.js는 브라우저의 IndexedDB에 저장한다 (#19). Node에는 IndexedDB가 없어서 테스트용 가짜를 먼저 붙인다.
import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { createPhotoShareSession } from '../src/lib/photoSharing.js'

const apiUrl = 'https://share.example.test'
process.env.VITE_API_URL = apiUrl
const vite = await createServer({
    configFile: false,
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, ws: false },
    appType: 'custom',
})
const { sharePhoto, getCommunityPhotos, getCommunityPhotoPage } = await vite.ssrLoadModule('/src/lib/api.js')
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

test('시민기록은 마지막 사진의 시각과 ID를 보내고 이전 서버의 목록도 읽는다', async (t) => {
    const cursor = { createdAt: '2026-11-25T21:00:00+09:00', id: '00000000-0000-4000-8000-000000000001' }
    const fetchMock = t.mock.method(globalThis, 'fetch', async (url) => {
        const query = new URL(url).searchParams
        assert.equal(query.get('paged'), 'true')
        if (!query.has('before')) return Response.json([{ photoUrl: '/one.jpg' }])
        assert.equal(query.get('before'), cursor.createdAt)
        assert.equal(query.get('before_id'), cursor.id)
        return Response.json({ photos: [], nextCursor: null, total: null })
    })
    assert.deepEqual(await getCommunityPhotoPage(missionId), { photos: [{ photoUrl: '/one.jpg' }], nextCursor: null, total: 1 })
    assert.deepEqual(await getCommunityPhotoPage(missionId, cursor), { photos: [], nextCursor: null, total: null })
    assert.equal(fetchMock.mock.callCount(), 2)
})

test('공유를 거절하면 요청을 보내지 않고 일기를 비공개로 유지한다', async (t) => {
    const fetchMock = t.mock.method(globalThis, 'fetch', async () => {
        throw new Error('공유 거절 중 요청이 발생했습니다')
    })
    const entry = makeEntry()
    const diaryId = await saveDiary(entry)

    const session = createPhotoShareSession({
        missionId,
        photoBlob: entry.myPhoto,
        diaryId,
        sharePhoto,
        updateDiaryShared,
    })

    assert.equal(session.decline(), true)
    const diary = await getDiary()

    assert.equal(fetchMock.mock.callCount(), 0)
    assert.equal(diary.find((item) => item.id === diaryId)?.shared, false)
})

test('동의하면 서버에 사진을 보내고 저장된 주소와 시민 기록을 읽는다', async (t) => {
    const entry = makeEntry()
    const diaryId = await saveDiary(entry)
    const photoUrl = 'https://storage.example.test/citizen-photo.jpg'
    const photos = [{ photoUrl, createdAt: entry.capturedAt }]
    const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
        if (options.method === 'POST') {
            assert.equal(url, `${apiUrl}/photos`)
            assert.deepEqual([...options.body.keys()], ['missionId', 'photo'])
            assert.equal(options.body.get('missionId'), missionId)
            assert.equal(await options.body.get('photo').text(), await entry.myPhoto.text())
            return Response.json({ photoUrl })
        }
        assert.equal(url, `${apiUrl}/missions/${missionId}/photos`)
        return Response.json(photos)
    })

    const session = createPhotoShareSession({
        missionId,
        photoBlob: entry.myPhoto,
        diaryId,
        sharePhoto,
        updateDiaryShared,
    })

    assert.deepEqual(await session.accept(), { photoUrl })
    assert.deepEqual(await getCommunityPhotos(missionId), photos)
    const diary = await getDiary()

    assert.equal(fetchMock.mock.callCount(), 2)
    assert.equal(diary.find((item) => item.id === diaryId)?.shared, true)
})
