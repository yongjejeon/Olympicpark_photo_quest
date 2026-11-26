import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import missions from '../data/missions.json' with { type: 'json' }

class MemoryStorage {
    constructor() { this.data = new Map() }
    getItem(k) { return this.data.has(k) ? this.data.get(k) : null }
    setItem(k, v) { this.data.set(k, String(v)) }
    clear() { this.data.clear() }
}
const store = new MemoryStorage()
Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true })

const flow = await import('../src/lib/missionFlow.js')
const { judgeShot, locationErrorMessage } = await import('../src/lib/judgeShot.js')

beforeEach(() => { store.clear(); flow.clearMissionResult() })

test('지금 미션을 저장하고 다시 불러온다 (확정 미션만)', () => {
    const m = missions.find((x) => x.status === 'confirmed')
    flow.saveCurrentMission(m)
    assert.equal(flow.loadCurrentMission(missions).id, m.id)
    store.setItem(flow.CURRENT_MISSION_KEY, 'nope')
    assert.equal(flow.loadCurrentMission(missions), null)
})

test('힌트는 구역과 장소 이름', () => {
    assert.deepEqual(flow.missionHint({ zone: 'G', landmark: '세계평화의문', title: 't' }), { zone: 'G 구역', place: '세계평화의문' })
    assert.deepEqual(flow.missionHint({ zone: 'K', title: '몽촌토성 산책로' }), { zone: 'K 구역', place: '몽촌토성 산책로' })
    assert.equal(flow.placeName(null), '이 장소')
})

test('확정 미션은 모두 힌트(구역·장소)가 있다', () => {
    for (const m of missions.filter((x) => x.status === 'confirmed')) {
        const h = flow.missionHint(m)
        assert.ok(h.zone && h.place, m.id)
    }
})

test('받침에 맞춰 을/를을 붙인다', () => {
    assert.equal(flow.withObjectParticle('몽촌토성'), '몽촌토성을')
    assert.equal(flow.withObjectParticle('나홀로나무'), '나홀로나무를')
    assert.equal(flow.withObjectParticle('세계평화의문'), '세계평화의문을')
    assert.equal(flow.withObjectParticle('88호수'), '88호수를')
    assert.equal(flow.withObjectParticle('KSPO DOME'), 'KSPO DOME을(를)')
})

test('촬영 시각은 현지 시각 + 시간대', () => {
    assert.match(flow.formatCapturedAt(new Date('2026-11-25T05:32:05Z')), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/)
})

test('판정 결과는 같은 미션일 때만 꺼낼 수 있다', () => {
    flow.setMissionResult({ missionId: 'm1', score: 70, passed: true })
    assert.equal(flow.getMissionResult('m1').score, 70)
    assert.equal(flow.getMissionResult('m2'), null)
    flow.clearMissionResult()
    assert.equal(flow.getMissionResult('m1'), null)
})

test('판정 대기 문구는 시간이 지나면 서버 깨우기 안내로 바뀐다', () => {
    assert.match(flow.judgingMessage(1), /비교/)
    assert.match(flow.judgingMessage(10), /깨우고/)
    assert.match(flow.judgingMessage(40), /1분/)
})

// ------------------------------------------------ judgeShot
function fakeDeps(over = {}) {
    const calls = { saved: [] }
    return {
        calls,
        deps: {
            getCurrentLocation: async () => ({ lat: 37.52, lng: 127.12 }),
            resizePhoto: async (f) => ({ resized: f }),
            judge: async () => ({ score: 72, passed: true, hint: null }),
            saveDiary: async (entry) => { calls.saved.push(entry); return 'diary-1' },
            now: () => new Date('2026-11-25T05:00:00Z'),
            ...over,
        },
    }
}

test('성공이면 위치와 함께 사진일기에 저장하고 결과를 돌려준다', async () => {
    const { deps, calls } = fakeDeps()
    const r = await judgeShot({ mission: { id: 'm185' }, file: 'raw', deps })
    assert.equal(r.passed, true)
    assert.equal(r.diaryId, 'diary-1')
    assert.deepEqual(r.photo, { resized: 'raw' })
    assert.equal(calls.saved.length, 1)
    assert.deepEqual(calls.saved[0].location, { lat: 37.52, lng: 127.12 })
    assert.equal(calls.saved[0].score, 72)
    assert.equal(calls.saved[0].shared, false)
})

test('사진·위치 보관에 동의했으면 성공 사진 + 위치를 서버에 보낸다', async () => {
    const uploaded = []
    const { deps } = fakeDeps({ hasPhotoStorageConsent: () => true, uploadSuccessRecord: async (r) => { uploaded.push(r) } })
    await judgeShot({ mission: { id: 'm185' }, file: 'raw', deps })
    assert.equal(uploaded.length, 1)
    assert.equal(uploaded[0].missionId, 'm185')
    assert.equal(uploaded[0].score, 72)
    assert.deepEqual(uploaded[0].location, { lat: 37.52, lng: 127.12 })
    assert.deepEqual(uploaded[0].photo, { resized: 'raw' })
    assert.ok(uploaded[0].capturedAt)
})

test('동의하지 않았거나 실패한 사진은 서버에 보내지 않는다', async () => {
    const uploaded = []
    const upload = async (r) => { uploaded.push(r) }
    await judgeShot({ mission: { id: 'm1' }, file: 'raw', deps: fakeDeps({ hasPhotoStorageConsent: () => false, uploadSuccessRecord: upload }).deps })
    await judgeShot({ mission: { id: 'm1' }, file: 'raw', deps: fakeDeps({
        hasPhotoStorageConsent: () => true, uploadSuccessRecord: upload, judge: async () => ({ score: 40, passed: false, hint: '방향' }),
    }).deps })
    assert.equal(uploaded.length, 0)
})

test('서버 보관이 실패해도 결과와 사진일기는 그대로', async () => {
    const { deps, calls } = fakeDeps({ hasPhotoStorageConsent: () => true, uploadSuccessRecord: async () => { throw new Error('서버 꺼짐') } })
    const r = await judgeShot({ mission: { id: 'm185' }, file: 'raw', deps })
    assert.equal(r.passed, true)
    assert.equal(calls.saved.length, 1)
})

test('실패면 저장하지 않고 점수와 힌트를 돌려준다', async () => {
    const { deps, calls } = fakeDeps({ judge: async () => ({ score: 45, passed: false, hint: '방향' }) })
    const r = await judgeShot({ mission: { id: 'm185' }, file: 'raw', deps })
    assert.deepEqual([r.passed, r.score, r.hint, r.diaryId], [false, 45, '방향', undefined])
    assert.equal(calls.saved.length, 0)
})

test('위치를 못 받으면 판정하지 않고 위치 문구로 알린다', async () => {
    let judged = false
    const { deps } = fakeDeps({
        getCurrentLocation: async () => { throw Object.assign(new Error('x'), { code: 1 }) },
        judge: async () => { judged = true; return { score: 90, passed: true } },
    })
    await assert.rejects(judgeShot({ mission: { id: 'm1' }, file: 'raw', deps }), (e) => e.kind === 'location' && /위치 권한/.test(e.message))
    assert.equal(judged, false)
})

test('판정 서버 오류는 그 문구 그대로 전달된다', async () => {
    const { deps } = fakeDeps({ judge: async () => { throw new Error('판정 서버가 응답하지 않아요') } })
    await assert.rejects(judgeShot({ mission: { id: 'm1' }, file: 'raw', deps }), /응답하지 않아요/)
})

test('위치 오류 문구', () => {
    assert.match(locationErrorMessage({ code: 1 }), /권한/)
    assert.match(locationErrorMessage({ code: 3 }), /확인할 수 없어요/)
    assert.equal(locationErrorMessage(new Error('x')), '')
})
