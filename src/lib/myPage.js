// 마이페이지(K, #40): 기기 날짜가 아닌 한국 시간으로 일기를 묶는다.
const dayFormat = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
})
const timeFormat = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
})
const labelFormat = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'UTC',
    month: 'long',
    day: 'numeric',
    weekday: 'short',
})

export function diaryDay(value) {
    if (value == null || value === '') return null
    const date = new Date(value)
    if (!Number.isFinite(date.getTime())) return null
    const parts = Object.fromEntries(dayFormat.formatToParts(date).map(({ type, value: part }) => [type, part]))
    return `${parts.year}-${parts.month}-${parts.day}`
}

export function diaryTime(value) {
    if (value == null || value === '') return '시간 미상'
    const date = new Date(value)
    return Number.isFinite(date.getTime()) ? timeFormat.format(date) : '시간 미상'
}

export function isDiaryDay(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
    const date = new Date(value + 'T00:00:00Z')
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function diaryDayLabel(day) {
    if (!isDiaryDay(day)) return '날짜 미상'
    return labelFormat.format(new Date(day + 'T00:00:00Z'))
}

export function summarizeDiary(entries) {
    return {
        photos: entries.length,
        bestScore: entries.reduce((best, entry) => (
            typeof entry.score === 'number' && Number.isFinite(entry.score)
                ? Math.max(best, entry.score)
                : best
        ), 0),
    }
}

export function groupDiaryByDay(entries) {
    const days = new Map()
    for (const entry of entries) {
        const day = diaryDay(entry.capturedAt)
        if (!day) continue
        if (!days.has(day)) days.set(day, [])
        days.get(day).push(entry)
    }
    for (const items of days.values()) {
        items.sort((a, b) => new Date(b.capturedAt) - new Date(a.capturedAt))
    }
    return days
}

// 달력 계산은 UTC 날짜만 다뤄 브라우저 시간대가 바뀌어도 일요일~토요일 배치가 동일하다.
export function moveMonth(month, delta) {
    const [year, number] = month.split('-').map(Number)
    return new Date(Date.UTC(year, number - 1 + delta, 1)).toISOString().slice(0, 7)
}

export function calendarDays(month) {
    const [year, number] = month.split('-').map(Number)
    const first = new Date(Date.UTC(year, number - 1, 1))
    const length = new Date(Date.UTC(year, number, 0)).getUTCDate()
    const cells = Array(first.getUTCDay()).fill(null)
    for (let day = 1; day <= length; day += 1) {
        cells.push(`${month}-${String(day).padStart(2, '0')}`)
    }
    while (cells.length % 7) cells.push(null)
    return cells
}

export function selectMonthDay(month, days, today) {
    const explored = [...days.keys()].filter((day) => day.startsWith(month + '-')).sort().reverse()
    return explored[0] ?? (today.startsWith(month + '-') ? today : month + '-01')
}
