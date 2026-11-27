import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import BackChip from '../components/game/BackChip.jsx'
import CoinChip from '../components/game/CoinChip.jsx'
import GameButton from '../components/game/GameButton.jsx'
import EmptyState from '../components/game/EmptyState.jsx'
import GamePanel from '../components/game/GamePanel.jsx'
import { CharacterPreview } from '../components/game/CustomizationPreview.jsx'
import Icon from '../components/game/Icon.jsx'
import ParkScreen from '../components/game/ParkScreen.jsx'
import { missionsById } from '../lib/missionPhotos.js'
import { EXPLORER_TITLES, TITLE_LOADING, titleProgress } from '../lib/explorerTitle.js'
import { getDiary, getSuccessCount } from '../lib/records.js'
import { useCoins } from '../lib/useCoins.js'
import { useOwnedItems, useSavedCustomization } from '../lib/useCustomization.js'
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
} from '../lib/myPage.js'

const TOTAL_PLACES = [...missionsById.values()].filter((mission) => mission.status === 'confirmed').length
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

function SummaryTile({ label, value, unit }) {
    return (
        <div className="min-w-0 rounded-game border-2 border-line bg-white px-1 py-3 text-center shadow-card">
            <p className="flex flex-wrap items-baseline justify-center gap-0.5 font-num leading-none text-ink">
                <span className="text-[24px] font-extrabold tabular-nums">{value}</span>
                <span className="text-sm font-extrabold">{unit}</span>
            </p>
            <p className="mt-2 text-[11px] font-bold text-moss">{label}</p>
        </div>
    )
}

function Calendar({ month, selectedDay, days, today, onMonthChange, onDayChange, touring }) {
    const [year, monthNumber] = month.split('-').map(Number)
    const titleRef = useRef(null)
    useLayoutEffect(() => {
        if (!touring) return
        const centerCalendar = () => titleRef.current?.scrollIntoView({ block: 'center', behavior: 'instant' })
        centerCalendar()
        window.addEventListener('resize', centerCalendar)
        return () => {
            window.removeEventListener('resize', centerCalendar)
            window.scrollTo(0, 0)
        }
    }, [touring])
    return (
        <section aria-labelledby="calendar-title" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
                <h2 ref={titleRef} id="calendar-title" data-tour-target className="rounded-game font-jua text-[22px]">탐험 달력</h2>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-moss">
                    <span aria-hidden="true" className="h-3 w-3 rounded-full border border-forest bg-mint" />
                    탐험한 날
                </span>
            </div>
            <div className="rounded-game border-2 border-line bg-white p-2.5 shadow-card">
                <div className="mb-2 flex items-center justify-between">
                    <button type="button" onClick={() => onMonthChange(-1)} aria-label="이전 달"
                        className="flex h-10 w-10 items-center justify-center rounded-game border border-line bg-cream active:bg-mint">
                        <Icon name="back" size={22} />
                    </button>
                    <p aria-live="polite" className="font-jua text-[21px]">{year}년 {monthNumber}월</p>
                    <button type="button" onClick={() => onMonthChange(1)} aria-label="다음 달"
                        className="flex h-10 w-10 items-center justify-center rounded-game border border-line bg-cream active:bg-mint">
                        <Icon name="arrow" size={22} />
                    </button>
                </div>
                <div className="grid grid-cols-7 gap-1 text-center" aria-label={`${year}년 ${monthNumber}월 달력`}>
                    {WEEKDAYS.map((day) => (
                        <span key={day} className="py-2 text-[11px] font-bold text-moss">{day}</span>
                    ))}
                    {calendarDays(month).map((day, index) => {
                        if (!day) return <span key={`blank-${index}`} aria-hidden="true" />
                        const explored = days.has(day)
                        const selected = selectedDay === day
                        const isToday = today === day
                        return (
                            <button key={day} type="button" onClick={() => onDayChange(day)}
                                aria-label={`${diaryDayLabel(day)}${explored ? ', 탐험 기록 ' + days.get(day).length + '장' : ', 기록 없음'}`}
                                aria-pressed={selected} aria-current={isToday ? 'date' : undefined}
                                className={`relative flex min-h-9 min-w-0 flex-col items-center justify-center rounded-[11px] border-2 font-num text-[15px] font-extrabold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest ${selected ? 'border-line bg-cta text-ink' : explored ? 'border-forest bg-mint text-forest' : 'border-transparent bg-white text-ink'} ${isToday && !selected ? 'underline decoration-forest underline-offset-4' : ''}`}>
                                {Number(day.slice(-2))}
                                {explored && <span aria-hidden="true" className="h-1 w-1 rounded-full bg-forest" />}
                            </button>
                        )
                    })}
                </div>
            </div>
        </section>
    )
}

// 날짜별 기록은 처음 PREVIEW_COUNT장만 보이고, 더 있으면 '더보기'로 펼친다 (#47, 기록이 쌓여도 화면이 너무 길어지지 않게)
const PREVIEW_COUNT = 3

function DailyRecords({ day, entries, loading }) {
    // 다른 날짜를 고르면 다시 접힌 상태로 (부모가 key={day}로 새로 만든다)
    const [expanded, setExpanded] = useState(false)
    const hidden = Math.max(0, entries.length - PREVIEW_COUNT)
    const visible = expanded ? entries : entries.slice(0, PREVIEW_COUNT)
    return (
        <section aria-labelledby="daily-title" className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
                <h2 id="daily-title" className="font-jua text-[21px]">{diaryDayLabel(day)}</h2>
                <span className="text-[11px] font-bold text-moss">촬영 {entries.length}장</span>
            </div>
            {loading ? (
                <p role="status" className="rounded-game border border-line bg-white p-4 text-center text-sm text-moss">탐험 기록을 불러오는 중이에요.</p>
            ) : entries.length === 0 ? (
                <EmptyState title="이날의 탐험 기록이 없어요.">다른 날짜를 선택하거나 사진 미션에 도전해 보세요.</EmptyState>
            ) : (
                <>
                <ul id="daily-records" className="space-y-2">
                    {visible.map((entry) => {
                        const mission = missionsById.get(entry.missionId)
                        const place = mission?.landmark || mission?.title || '장소 정보 없음'
                        return (
                            <li key={entry.id}>
                                <Link to={`/diary/entry/${encodeURIComponent(entry.id)}?from=me&date=${day}`}
                                    className="flex min-h-[62px] items-center gap-2 rounded-game border border-line bg-white px-3 py-2 text-ink active:bg-mint">
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-mint"><Icon name="camera" size={23} /></span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block font-jua text-[17px] leading-tight">{place}</span>
                                        <span className="mt-1 block font-num text-xs font-extrabold text-moss">{diaryTime(entry.capturedAt)}</span>
                                    </span>
                                    <span className="shrink-0 font-num text-lg font-extrabold text-forest">{entry.score ?? 0}<span className="text-xs">점</span></span>
                                    <Icon name="arrow" size={16} />
                                </Link>
                            </li>
                        )
                    })}
                </ul>
                {hidden > 0 && (
                    // 글자 + 화살표 (앱에서 흔한 더보기 모양). 목록 사이에서 튀지 않게 버튼 틀 없이
                    <div className="flex justify-center">
                        <button type="button" onClick={() => setExpanded((open) => !open)} aria-expanded={expanded} aria-controls="daily-records"
                            className="inline-flex min-h-10 items-center gap-0.5 px-3 font-jua text-[15px] text-forest active:opacity-60">
                            {expanded ? '접기' : '더보기'}
                            <Icon name="arrow" size={18} className={expanded ? '-rotate-90' : 'rotate-90'} />
                        </button>
                    </div>
                )}
                </>
            )}
        </section>
    )
}

/**
 * 이름표: 칭호 + 호야 + 다음 칭호까지 진행 막대 (#88).
 * @param {{ found: number | null }} props  found: 찾은 장소 수 (불러오는 중이면 null → 칭호·막대 자리만 비워 둔다)
 */
function NameTag({ found }) {
    const progress = found === null ? null : titleProgress(found)
    const currentIndex = progress ? EXPLORER_TITLES.findIndex((step) => step.title === progress.title) : -1
    const nextText = !progress ? TITLE_LOADING
        : progress.next ? `${progress.next.replace(' 탐험가', '')}까지 ${progress.remaining}곳` : '최고 칭호 달성!'
    // 박스 없이 베이지 카드 위에 바로: 칭호 / 호야 / 6칸 단계 막대(칭호마다 한 칸, 지금 칸 위에 호야 얼굴) / 다음 칭호까지
    return (
        <div className="mb-3 min-w-0 flex-1 self-center pt-1">
            <p className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-bold text-moss">{progress ? progress.title : TITLE_LOADING}</span>
                <span className="shrink-0 text-[11px] font-bold text-forest">{nextText}</span>
            </p>
            <p className="mt-1 font-jua text-[28px] leading-none">호야</p>
            <ol
                aria-label={progress ? `칭호 단계: ${progress.title}${progress.next ? `, ${progress.next}까지 ${progress.remaining}곳 남음` : ', 최고 칭호'}` : '칭호 단계'}
                className="mt-1 grid grid-cols-6 gap-1"
            >
                {EXPLORER_TITLES.map((step, i) => {
                    // 도달한 칭호(지금 칭호까지)는 가득, 다음 목표 칸은 진행한 만큼, 그 뒤는 비움
                    // 불러오는 중(progress 없음)이면 모두 비움
                    const fill = !progress ? 0 : i <= currentIndex ? 1 : i === currentIndex + 1 ? progress.ratio : 0
                    const current = progress && i === currentIndex
                    return (
                        <li key={step.title} aria-hidden="true" className="flex min-w-0 flex-col items-center">
                            {/* 여기가 나: 지금 칭호 칸 위에 초록 ▼ (다른 칸은 같은 높이 빈칸) */}
                            <span className="mb-0.5 flex h-2.5 items-end justify-center">
                                {current && (
                                    <svg viewBox="0 0 12 8" className="h-2 w-3 text-forest">
                                        <path d="M1 1h10L6 7z" fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                                    </svg>
                                )}
                            </span>
                            <div className="h-2.5 w-full overflow-hidden rounded-full border-[1.5px] border-line/40 bg-white">
                                <div className="h-full bg-cta transition-[width] duration-700" style={{ width: `${fill * 100}%` }} />
                            </div>
                            <p className="mt-1 text-center text-[11px] font-bold leading-none text-moss">
                                {step.title.replace(' 탐험가', '')}
                            </p>
                        </li>
                    )
                })}
            </ol>
        </div>
    )
}

export default function MyPage({ onReplay, touring }) {
    const coins = useCoins()
    const ownedItems = useOwnedItems()
    const savedLook = useSavedCustomization()
    const [searchParams] = useSearchParams()
    const requestedDay = searchParams.get('date')
    const [today] = useState(() => diaryDay(new Date()))
    const [selectedDay, setSelectedDay] = useState(() => isDiaryDay(requestedDay) ? requestedDay : today)
    const [month, setMonth] = useState(() => selectedDay.slice(0, 7))
    const [entries, setEntries] = useState([])
    const [successCount, setSuccessCount] = useState(0)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [attempt, setAttempt] = useState(0)

    useEffect(() => {
        let active = true
        Promise.all([getDiary(), getSuccessCount()])
            .then(([items, count]) => {
                if (!active) return
                setEntries(items)
                setSuccessCount(count)
                // 상세 화면에서 돌아온 날짜를 우선하고, 최초 진입 시 최근 탐험일을 보여준다.
                const days = groupDiaryByDay(items)
                const latest = [...days.keys()].sort().at(-1)
                const day = isDiaryDay(requestedDay) ? requestedDay : latest ?? today
                setSelectedDay(day)
                setMonth(day.slice(0, 7))
            })
            .catch((cause) => {
                if (active) setError(cause?.message || '탐험 기록을 읽지 못했어요.')
            })
            .finally(() => {
                if (active) setLoading(false)
            })
        return () => { active = false }
    }, [attempt, requestedDay, today])

    const days = useMemo(() => groupDiaryByDay(entries), [entries])
    const { photos, bestScore } = summarizeDiary(entries)
    const selectedEntries = days.get(selectedDay) ?? []

    function changeMonth(delta) {
        const next = moveMonth(month, delta)
        setMonth(next)
        setSelectedDay(selectMonthDay(next, days, today))
    }

    function retry() {
        setError('')
        setLoading(true)
        setAttempt((value) => value + 1)
    }

    return (
        <ParkScreen className="space-y-[21px]">
            <div className="flex items-start justify-between gap-2">
                <BackChip to="/">공원으로</BackChip>
                <CoinChip />
            </div>
            <GamePanel className="space-y-5 px-3.5 pb-6 pt-5 sm:px-[17px]">
                <header className="flex flex-wrap items-center justify-between gap-2">
                    <h1 className="font-jua text-[30px] leading-tight">내 탐험 정보</h1>
                    <button type="button" aria-haspopup="dialog" onClick={onReplay}
                        className="min-h-11 rounded-game px-2 text-sm font-bold text-forest underline underline-offset-4">탐험 가이드 다시 보기</button>
                </header>

                {/* 프로필: 옅은 갈색 바탕에 꾸미기에서 저장한 옷을 입은 호야(왼쪽) + 이름표(남은 폭 전부) */}
                <div className="flex items-end gap-3 overflow-hidden rounded-game border-2 border-line bg-tab px-4 pt-3 shadow-card">
                    <div className="-mb-1 shrink-0">
                        <CharacterPreview character={savedLook.character} items={ownedItems} compact width={78} />
                    </div>
                    <NameTag found={loading || error ? null : successCount} />
                </div>

                <section aria-label="탐험 요약" className="space-y-2.5 rounded-game">
                    <h2 className="font-jua text-[22px]">탐험 요약</h2>
                    {error ? (
                        <div role="alert" className="space-y-2 rounded-game border border-line bg-white p-3 text-sm">
                            <p>{error}</p>
                            <GameButton variant="white" onClick={retry}>다시 불러오기</GameButton>
                        </div>
                    ) : loading ? (
                        <p role="status" className="text-sm text-moss">요약을 불러오는 중이에요.</p>
                    ) : (
                        <div className="grid grid-cols-3 gap-2">
                            <SummaryTile label="찾은 장소" value={successCount} unit="곳" />
                            <SummaryTile label="촬영" value={photos} unit="장" />
                            <SummaryTile label="최고 점수" value={bestScore} unit="점" />
                        </div>
                    )}
                </section>

                {(touring || !error) && (
                    <Calendar month={month} selectedDay={selectedDay} days={days} today={today} touring={touring && !loading}
                        onMonthChange={changeMonth} onDayChange={setSelectedDay} />
                )}
                {!error && <DailyRecords key={selectedDay} day={selectedDay} entries={selectedEntries} loading={loading} />}

                <section aria-labelledby="progress-title" className="space-y-2.5">
                    <h2 id="progress-title" className="font-jua text-[22px]">탐험 기록</h2>
                    <Link to="/diary" className="flex min-h-[70px] items-center gap-3 rounded-game border-2 border-line bg-white p-3 shadow-card active:translate-y-[3px] active:shadow-none">
                        <Icon name="journal" size={28} />
                        <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-moss">내 장소 앨범</p>
                            <p className="mt-0.5 font-num text-[23px] font-extrabold leading-tight">{error || loading ? '–' : successCount}<span className="text-sm text-moss"> / {TOTAL_PLACES}</span></p>
                            <progress className="mt-1 block h-1.5 w-full accent-forest" max={TOTAL_PLACES || 1} value={error || loading ? 0 : Math.min(successCount, TOTAL_PLACES)} aria-label="장소 탐험 진행률" />
                        </div>
                        <Icon name="arrow" size={19} />
                    </Link>
                    <Link to="/coins" className="flex min-h-[65px] items-center gap-3 rounded-game border-2 border-line bg-coin/40 p-3 shadow-card active:translate-y-[3px] active:shadow-none">
                        <Icon name="coin" size={32} />
                        <span className="min-w-0 flex-1">
                            <span className="block text-xs font-bold text-bark">보유 탐험 코인</span>
                            <span className="block font-num text-[24px] font-extrabold leading-tight tabular-nums">{coins.toLocaleString('ko-KR')}</span>
                        </span>
                        <Icon name="arrow" size={19} />
                    </Link>
                </section>
                <GameButton to="/" variant="white">공원으로 돌아가기</GameButton>
            </GamePanel>
        </ParkScreen>
    )
}
