import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import test from 'node:test'
import { getDiary, getDiaryMissionIds, getSuccessCount, saveDiary } from '../src/lib/records.js'

test('앨범은 미션별로 한 칸을 쓰고 상세는 그 미션의 모든 촬영 기록을 최신순으로 읽는다', async () => {
  const entry = {
    missionId: 'm003',
    myPhoto: new Blob(['first'], { type: 'image/jpeg' }),
    score: 84,
    location: { lat: 37.52, lng: 127.12 },
    capturedAt: '2026-11-23T05:32:00Z',
  }
  const first = await saveDiary(entry)
  // m003과 m041은 모두 몽촌토성 미션이다.
  await saveDiary({ ...entry, missionId: 'm041' })
  const latest = await saveDiary({ ...entry, capturedAt: '2026-11-24T06:40:00Z', score: 90 })

  assert.deepEqual(await getDiaryMissionIds(), ['m003', 'm041'])
  assert.equal(await getSuccessCount(), 2)
  assert.equal((await getDiary()).length, 3)
  const atPlace = await getDiary('m003')
  assert.deepEqual(atPlace.map(record => record.id), [latest, first])
  assert.equal(await atPlace[1].myPhoto.text(), 'first')
  assert.deepEqual(await getDiary('m195'), [])
})
