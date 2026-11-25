import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getDiary, getSuccessCount, saveDiary } from '../src/lib/records.js'
import {
    calendarDays,
    diaryDay,
    diaryDayLabel,
    diaryTime,
    groupDiaryByDay,
    isDiaryDay,
    moveMonth,
    selectMonthDay,
    summarizeDiary,
} from '../src/lib/myPage.js'

test('기록이 없을 때 촬영과 최고 점수는 0, 달력은 빈 기록으로 표시한다', () => {
    assert.deepEqual(summarizeDiary([]), { photos: 0, bestScore: 0 })
    assert.equal(groupDiaryByDay([]).size, 0)
    assert.equal(selectMonthDay('2026-11', new Map(), '2026-11-25'), '2026-11-25')
})

test('한국 시간 자정 경계에 따라 기록 날짜를 구분한다', () => {
    assert.equal(diaryDay('2026-11-24T14:59:59Z'), '2026-11-24')
    assert.equal(diaryDay('2026-11-24T15:00:00Z'), '2026-11-25')
    assert.equal(diaryDay('2026-11-25T00:00:00+09:00'), '2026-11-25')
    assert.equal(diaryTime('2026-11-24T15:00:00Z'), '00:00')
    assert.equal(diaryTime('2026-11-24T05:32:00Z'), '14:32')
    assert.match(diaryDayLabel('2026-11-24'), /11월 24일/)
})

test('날짜가 다른 기록을 분리하고 같은 날의 기록을 최신순으로 정렬한다', () => {
    const entries = [
        { id: '1', capturedAt: '2026-11-24T05:32:00Z' },
        { id: '2', capturedAt: '2026-11-24T15:00:00Z' },
        { id: '3', capturedAt: '2026-11-24T06:32:00Z' },
    ]
    const days = groupDiaryByDay(entries)
    assert.deepEqual(days.get('2026-11-24').map((entry) => entry.id), ['3', '1'])
    assert.deepEqual(days.get('2026-11-25').map((entry) => entry.id), ['2'])
    assert.equal(selectMonthDay('2026-11', days, '2026-11-30'), '2026-11-25')
    assert.equal(selectMonthDay('2026-10', days, '2026-11-30'), '2026-10-01')
})

test('달력은 일요일~토요일 배열이며 윤년 및 연도 경계를 처리한다', () => {
    const november = calendarDays('2026-11')
    assert.equal(november[0], '2026-11-01')
    assert.equal(november.filter(Boolean).length, 30)
    assert.equal(november.length % 7, 0)
    const february = calendarDays('2024-02')
    assert.equal(february[0], null)
    assert.equal(february[4], '2024-02-01')
    assert.equal(february.filter(Boolean).length, 29)
    assert.equal(calendarDays('2025-02').filter(Boolean).length, 28)
    assert.equal(moveMonth('2026-12', 1), '2027-01')
    assert.equal(moveMonth('2026-01', -1), '2025-12')
})

test('유효하지 않은 날짜는 탐험 달력에 표시하지 않으며 최고 점수도 안전하게 계산한다', () => {
    assert.equal(isDiaryDay('2026-02-30'), false)
    assert.equal(isDiaryDay('2024-02-29'), true)
    assert.equal(isDiaryDay(null), false)
    assert.equal(diaryDay(null), null)
    assert.equal(diaryDay('invalid'), null)
    assert.equal(diaryTime('invalid'), '시간 미상')
    assert.equal(groupDiaryByDay([{ capturedAt: 'invalid' }]).size, 0)
    assert.deepEqual(summarizeDiary([{ score: 84 }, { score: 92 }, { score: NaN }]), { photos: 3, bestScore: 92 })
})

test('IndexedDB 연동: 같은 미션을 두 번 성공하면 장소 2곳, 촬영 3장, 최고 점수 92점이다', async () => {
    const before = await getDiary()
    assert.equal(before.length, 0)
    assert.equal(await getSuccessCount(), 0)
    const photo = new Blob(['test photo'], { type: 'image/jpeg' })
    const base = { myPhoto: photo, shared: false, location: { lat: 37.52, lng: 127.12 } }
    const first = await saveDiary({ ...base, missionId: 'm001', score: 84, capturedAt: '2026-11-24T05:32:00Z' })
    await saveDiary({ ...base, missionId: 'm001', score: 92, capturedAt: '2026-11-24T06:32:00Z' })
    await saveDiary({ ...base, missionId: 'm003', score: 75, capturedAt: '2026-11-24T15:10:00Z' })
    const entries = await getDiary()
    const count = await getSuccessCount()
    assert.equal(count, 2)
    assert.deepEqual(summarizeDiary(entries), { photos: 3, bestScore: 92 })
    const days = groupDiaryByDay(entries)
    assert.equal(days.get('2026-11-24').length, 2)
    assert.equal(days.get('2026-11-25').length, 1)
    assert.equal(entries.find((entry) => entry.id === first)?.score, 84)
    // IndexedDB를 다시 열어 조회해도 같은 값
    assert.equal(await getSuccessCount(), 2)
    assert.deepEqual(summarizeDiary(await getDiary()), { photos: 3, bestScore: 92 })
})
