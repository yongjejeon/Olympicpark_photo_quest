import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import BackChip from '../components/game/BackChip.jsx'
import GameButton from '../components/game/GameButton.jsx'
import GamePanel from '../components/game/GamePanel.jsx'
import ParkScreen from '../components/game/ParkScreen.jsx'
import PhotoCard from '../components/game/PhotoCard.jsx'
import { missionsById, missionPhotoSrc } from '../lib/missionPhotos.js'
import { getDiary, photoSrc } from '../lib/records.js'
import { diaryDay, diaryDayLabel, diaryTime, isDiaryDay } from '../lib/myPage.js'

// #40 날짜별 기록에서 선택한 정확한 일기 ID로 이동한다.
// #37 앨범 개편과 충돌하지 않도록 /diary/entry/:entryId 경로를 별도로 둔다.
function DetailPhoto({ src, title, alt }) {
    if (src) return <PhotoCard src={src} title={title} alt={alt} size="compare" />
    return (
        <div className="rounded-game border-2 border-line bg-white p-2 shadow-card">
            <div className="flex aspect-[145/108] items-center justify-center rounded-[13px] bg-mint p-2 text-center text-xs text-moss">
                사진을 볼 수 없어요
            </div>
            <p className="px-1 pt-2 font-jua text-base">{title}</p>
        </div>
    )
}

export default function DiaryEntryPage() {
    const { entryId } = useParams()
    const [params] = useSearchParams()
    const fromMe = params.get('from') === 'me'
    const date = params.get('date')
    const backTo = fromMe ? (isDiaryDay(date) ? '/me?date=' + date : '/me') : '/diary'
    const [state, setState] = useState({ entryId: null, loading: true, entry: null, photoUrl: '', error: '' })

    useEffect(() => {
        let active = true
        let objectUrl = ''
        getDiary().then((entries) => {
            if (!active) return
            const entry = entries.find((item) => item.id === entryId)
            const photoUrl = entry?.myPhoto ? photoSrc(entry.myPhoto) : ''
            if (entry?.myPhoto instanceof Blob) objectUrl = photoUrl
            setState({ entryId, loading: false, entry, photoUrl, error: '' })
        }).catch((error) => {
            if (active) setState({ entryId, loading: false, entry: null, photoUrl: '', error: error?.message || '기록을 읽지 못했어요.' })
        })
        return () => {
            active = false
            if (objectUrl) URL.revokeObjectURL(objectUrl)
        }
    }, [entryId])

    const { loading, entry, photoUrl, error } = state.entryId === entryId
        ? state
        : { loading: true, entry: null, photoUrl: '', error: '' }
    const mission = entry ? missionsById.get(entry.missionId) : null
    const place = mission?.landmark || mission?.title || '장소 정보 없음'

    return (
        <ParkScreen className="space-y-[21px]">
            <BackChip to={backTo}>{fromMe ? '내 탐험 정보' : '앨범 목록'}</BackChip>
            <GamePanel className="space-y-5 px-3.5 pb-6 pt-5">
                <h1 className="font-jua text-[28px]">사진일기 상세</h1>
                {loading ? <p role="status" className="text-sm text-moss">기록을 불러오는 중이에요.</p> : error ? (
                    <p role="alert" className="text-sm text-ink">{error}</p>
                ) : !entry ? (
                    <p className="rounded-game border border-line bg-white p-4 text-sm text-moss">해당 사진일기 기록을 찾지 못했어요.</p>
                ) : (
                    <>
                        <header className="rounded-game border-2 border-line bg-mint p-3">
                            <p className="text-xs font-bold text-moss">{diaryDayLabel(diaryDay(entry.capturedAt))} · {diaryTime(entry.capturedAt)}</p>
                            <div className="mt-2 flex items-center justify-between gap-2">
                                <h2 className="min-w-0 font-jua text-[24px]">{place}</h2>
                                <span className="shrink-0 font-num text-2xl font-extrabold text-forest">{entry.score ?? 0}점</span>
                            </div>
                            <p className="mt-2 text-xs text-moss">{entry.shared ? '시민 기록에 공유됨' : '나만 보는 기록'}</p>
                        </header>
                        <div className="grid grid-cols-2 gap-2.5">
                            <DetailPhoto src={missionPhotoSrc(mission?.photo)} alt={place + ' 원본 사진'} title="원본 사진" />
                            <DetailPhoto src={photoUrl} alt={place + ' 내가 찍은 사진'} title="내 사진" />
                        </div>
                        {mission?.description && <p className="rounded-game border border-line bg-white p-3 text-sm leading-6 text-ink">{mission.description}</p>}
                        {mission && <GameButton to={`/community/${encodeURIComponent(mission.id)}`} variant="white">이 장소의 시민 기록</GameButton>}
                        <p className="text-[10px] leading-5 text-moss">원본 사진 제공 · 한국체육산업개발(주) 올림픽공원 생태공원 갤러리 (공공누리 제2유형)</p>
                    </>
                )}
                <GameButton to={backTo} variant="white">{fromMe ? '내 탐험 정보로 돌아가기' : '앨범 목록으로'}</GameButton>
            </GamePanel>
        </ParkScreen>
    )
}
