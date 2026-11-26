import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import missions from '../../data/missions.json'
import BackChip from '../components/game/BackChip.jsx'
import GameButton from '../components/game/GameButton.jsx'
import GamePanel from '../components/game/GamePanel.jsx'
import ParkScreen from '../components/game/ParkScreen.jsx'
import { PRIORITY, deleteTestPhoto, forgetPasscode, getCounts, getPasscode, savePasscode, uploadTestPhoto } from '../lib/fieldTest.js'
import { missionPhotoSrc } from '../lib/missionPhotos.js'
import { isPlayableMission } from '../lib/missionSelection.js'
import { resizePhoto } from '../lib/photo.js'
import { zoneCenter } from '../lib/zoneMap.js'
import zoneMap from '../assets/images/zone-map.jpg'

// TEST: 판정 기준을 다시 맞추려고 공원에서 미션마다 사진을 모으는 화면 (docs/judge-season-test.md 4장).
// 미션 원본을 보고 찍은 뒤, 내가 보기에 통과해야 하면 '통과 가능', 아니면 '통과 불가'로 표시해 올린다. 먼저 찍을 ★ 미션 42개, 미션마다 8장
// (맞는 각도 2 · 한두 걸음 옆 2 · 45° 돌림 1 · 반대 방향 1 · 근처 다른 자리 1 · 대충 1).
// 시험이 끝나면 이 화면, 홈의 TEST 버튼, src/lib/fieldTest.js, server/field_test_photos.py 를 지운다.

const SEASONS = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' }
// 구역(A~K) → 랜드마크 → 번호 순. 구역별로 걸어 다니며 끝낼 수 있게
const PLAYABLE = missions.filter(isPlayableMission)
  .sort((a, b) => a.zone.localeCompare(b.zone) || (a.landmark || '힣').localeCompare(b.landmark || '힣', 'ko') || a.id.localeCompare(b.id))
const ZONES = [...new Set(PLAYABLE.map((m) => m.zone))]
const GOAL = 8   // 미션마다 목표 장수 (docs/judge-season-test.md 6장)

/** 구역의 대표 장소 (미션이 많은 랜드마크 3개) */
function zonePlaces(zone) {
  const n = {}
  for (const m of PLAYABLE) if (m.zone === zone && m.landmark) n[m.landmark] = (n[m.landmark] ?? 0) + 1
  return Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name]) => name)
}

/** 구역 진행: 목표를 채운 미션 수 / 미션 수 (starOnly면 ★ 미션만) */
function zoneProgress(zone, counts, starOnly) {
  const list = PLAYABLE.filter((m) => m.zone === zone && (!starOnly || PRIORITY.has(m.id)))
  const done = list.filter((m) => (counts[m.id]?.pass ?? 0) + (counts[m.id]?.fail ?? 0) >= GOAL).length
  return { done, total: list.length }
}

function ZoneMap({ zone }) {
  const center = zoneCenter(zone)
  return (
    <div className="relative overflow-hidden rounded-game border-2 border-line bg-white">
      <img src={zoneMap} alt={`올림픽공원 구역 지도${zone ? `, ${zone} 구역 표시` : ''}`} className="block h-auto w-full" />
      {center && (
        <span aria-hidden="true" style={{ left: `${center.x}%`, top: `${center.y}%` }}
          className="absolute h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-bark bg-bark/15 motion-safe:animate-pulse" />
      )}
    </div>
  )
}

function PasscodeForm({ error, onSubmit }) {
  const [value, setValue] = useState('')
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (value.trim()) onSubmit(value.trim()) }}>
      <p className="text-sm leading-6 text-moss">시험 사진을 저장하려면 암호가 필요해요. 한 번 넣으면 이 휴대폰에 기억해요.</p>
      <input type="password" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" aria-label="시험 사진 암호"
        className="h-12 w-full rounded-game border-2 border-line bg-white px-4 text-lg" placeholder="암호" />
      {error && <p role="alert" className="text-sm font-bold text-bark">{error}</p>}
      <GameButton type="submit">확인</GameButton>
    </form>
  )
}

function CountBadge({ count }) {
  const pass = count?.pass ?? 0
  const fail = count?.fail ?? 0
  const done = pass + fail >= GOAL
  return (
    <span className={`shrink-0 rounded-full px-2 py-0.5 font-num text-xs font-extrabold tabular-nums ${done ? 'bg-cta' : 'bg-tab'}`}>
      ✅{pass} ❌{fail}
    </span>
  )
}

function MissionRow({ m, count, onOpen }) {
  return (
    <li>
      <button type="button" onClick={() => onOpen(m.id)}
        className="flex w-full items-center gap-3 rounded-game border-2 border-line bg-white p-2 text-left shadow-card active:translate-y-0.5 active:shadow-none">
        <img src={missionPhotoSrc(m.photo)} alt="" loading="lazy" className="h-14 w-20 shrink-0 rounded-lg object-cover" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-jua text-base">{PRIORITY.has(m.id) && <span className="text-bark">★ </span>}{m.landmark || m.title}</span>
          <span className="block text-xs text-moss">{m.id} · {SEASONS[m.season] ?? m.season} · {m.takenAt?.slice(0, 4)}</span>
        </span>
        <CountBadge count={count} />
      </button>
    </li>
  )
}

function MissionList({ counts, zone, starOnly, onZone, onStarOnly, onOpen }) {
  const [query, setQuery] = useState('')
  const q = query.trim()
  const total = Object.values(counts).reduce((sum, c) => sum + c.pass + c.fail, 0)
  const zones = (zone ? [zone] : ZONES).filter((z) => zoneProgress(z, counts, starOnly).total > 0)
  return (
    <div className="space-y-3">
      <p className="text-sm text-moss">지금까지 <b className="text-ink">{total}장</b> · 목표 미션마다 {GOAL}장 (초록 = 다 찍은 미션)</p>
      {/* ★ 먼저 찍을 미션만 / 전체 */}
      <div role="group" aria-label="보기" className="grid grid-cols-2 gap-1 rounded-full border-2 border-line bg-tab p-1">
        {[[true, `★ 먼저 찍을 ${PRIORITY.size}개`], [false, `전체 ${PLAYABLE.length}개`]].map(([value, label]) => (
          <button key={label} type="button" aria-pressed={starOnly === value} onClick={() => onStarOnly(value)}
            className={`min-h-9 rounded-full font-jua text-sm ${starOnly === value ? 'bg-coin shadow-card' : 'text-moss'}`}>{label}</button>
        ))}
      </div>

      {/* 구역 고르기: 구역마다 다 찍은 미션 수 / 미션 수 */}
      <div role="group" aria-label="구역" className="flex flex-wrap gap-1.5">
        <button type="button" aria-pressed={!zone} onClick={() => onZone(null)}
          className={`min-h-9 rounded-full border-2 border-line px-3 font-jua text-sm ${!zone ? 'bg-forest text-white' : 'bg-white shadow-game'}`}>전체</button>
        {ZONES.map((z) => {
          const { done, total: n } = zoneProgress(z, counts, starOnly)
          if (!n) return null
          return (
            <button key={z} type="button" aria-pressed={zone === z} onClick={() => onZone(z)} aria-label={`${z} 구역, ${n}개 중 ${done}개 다 찍음`}
              className={`min-h-9 rounded-full border-2 border-line px-2.5 font-jua text-sm ${zone === z ? 'bg-forest text-white' : done === n ? 'bg-cta shadow-game' : 'bg-white shadow-game'}`}>
              {z} <span className="font-num text-xs font-extrabold">{done}/{n}</span>
            </button>
          )
        })}
      </div>
      {zone && <ZoneMap zone={zone} />}

      <input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="미션 찾기" placeholder="장소, 미션 번호, 계절로 찾기 (예: 나홀로나무, 겨울)"
        className="h-11 w-full rounded-game border-2 border-line bg-white px-3" />

      {zones.map((z) => {
        const list = PLAYABLE.filter((m) => m.zone === z && (!starOnly || PRIORITY.has(m.id)) && (!q || `${m.id} ${m.landmark ?? ''} ${m.title} ${SEASONS[m.season] ?? ''}`.includes(q)))
        if (!list.length) return null
        const { done, total: n } = zoneProgress(z, counts, starOnly)
        return (
          <section key={z} aria-label={`${z} 구역`} className="space-y-2">
            <h2 className="flex items-baseline justify-between gap-2 border-b-2 border-line/20 pb-1 pt-2">
              <span className="font-jua text-xl">{z} 구역 <span className="text-sm text-moss">{zonePlaces(z).join(' · ')}</span></span>
              <span className="shrink-0 font-num text-sm font-extrabold">{done}/{n}</span>
            </h2>
            <ul className="space-y-2">
              {list.map((m) => <MissionRow key={m.id} m={m} count={counts[m.id]} onOpen={onOpen} />)}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function MissionShoot({ mission, count, onSaved, onUndone, onMove }) {
  const inputRef = useRef(null)
  const [shot, setShot] = useState(null)            // { blob, url }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [last, setLast] = useState(null)            // { path, label } 방금 올린 사진 (되돌리기)

  useEffect(() => () => { if (shot?.url) URL.revokeObjectURL(shot.url) }, [shot?.url])

  async function onFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    try {
      const blob = await resizePhoto(file)
      setShot({ blob, url: URL.createObjectURL(blob) })
    } catch (e) {
      setError(e.message)
    }
  }

  async function save(label) {
    if (!shot || busy) return
    setBusy(true); setError('')
    try {
      const { path } = await uploadTestPhoto(mission.id, label, shot.blob)
      setLast({ path, label })
      setShot(null)
      onSaved(mission.id, label)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function undo() {
    if (!last || busy) return
    setBusy(true); setError('')
    try {
      await deleteTestPhoto(last.path)
      onUndone(mission.id, last.label)
      setLast(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-jua text-2xl">{mission.landmark || mission.title}</p>
          <p className="text-xs text-moss">{mission.zone} 구역 · {mission.id} · {SEASONS[mission.season] ?? mission.season} · {mission.takenAt}</p>
        </div>
        <CountBadge count={count} />
      </div>

      {shot ? (
        <>
          <p className="text-sm font-bold">방금 찍은 사진. 원본과 비교해서 표시해 주세요.</p>
          <div className="grid grid-cols-2 gap-2">
            <figure><img src={missionPhotoSrc(mission.photo)} alt="원본" className="w-full rounded-xl border-2 border-line" /><figcaption className="mt-1 text-center text-xs">원본</figcaption></figure>
            <figure><img src={shot.url} alt="찍은 사진" className="w-full rounded-xl border-2 border-line" /><figcaption className="mt-1 text-center text-xs">찍은 사진</figcaption></figure>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <GameButton onClick={() => save('pass')} disabled={busy} className="text-[19px]">✅ 통과 가능</GameButton>
            <GameButton variant="yellow" onClick={() => save('fail')} disabled={busy} className="text-[19px]">❌ 통과 불가</GameButton>
          </div>
          <GameButton variant="white" onClick={() => setShot(null)} disabled={busy}>버리고 다시 찍기</GameButton>
        </>
      ) : (
        <>
          <img src={missionPhotoSrc(mission.photo)} alt={`${mission.id} 원본`} className="w-full rounded-2xl border-2 border-line" />
          <GameButton onClick={() => inputRef.current?.click()} disabled={busy}>📷 사진 찍기</GameButton>
          <input ref={inputRef} type="file" accept="image/*" capture="environment" onChange={onFile} className="sr-only" aria-label="시험 사진 찍기" />
          {last && (
            <div className="flex items-center justify-between gap-2 rounded-game bg-tab px-3 py-2 text-sm">
              <span>저장했어요 ({last.label === 'pass' ? '✅ 통과 가능' : '❌ 통과 불가'})</span>
              <button type="button" onClick={undo} disabled={busy} className="shrink-0 font-bold text-bark underline underline-offset-4">되돌리기</button>
            </div>
          )}
        </>
      )}
      {busy && <p role="status" className="text-center text-sm text-moss">처리 중…</p>}
      {error && <p role="alert" className="rounded-xl bg-white px-3 py-2 text-sm font-bold text-bark">{error}</p>}

      <div className="grid grid-cols-2 gap-2 pt-2">
        <GameButton variant="white" onClick={() => onMove(-1)} disabled={busy || !!shot} className="text-[17px]">‹ 이전 미션</GameButton>
        <GameButton variant="white" onClick={() => onMove(1)} disabled={busy || !!shot} className="text-[17px]">다음 미션 ›</GameButton>
      </div>
    </div>
  )
}

export default function FieldTestPage() {
  const [params, setParams] = useSearchParams()
  const missionId = params.get('m')
  const mission = useMemo(() => PLAYABLE.find((m) => m.id === missionId), [missionId])
  const [passcode, setPasscode] = useState(getPasscode)
  const [counts, setCounts] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!passcode) return undefined
    let active = true
    getCounts(passcode)
      .then((c) => { if (active) { setCounts(c); setError('') } })
      .catch((e) => {
        if (!active) return
        if (e.status === 401) { forgetPasscode(); setPasscode('') }
        setError(e.message)
      })
    return () => { active = false }
  }, [passcode])

  function bump(id, label, by) {
    setCounts((c) => {
      const cur = c?.[id] ?? { pass: 0, fail: 0 }
      return { ...c, [id]: { ...cur, [label]: Math.max(0, cur[label] + by) } }
    })
  }

  // 고른 구역(?z=A)은 미션을 열고 돌아와도 남는다. 이전·다음 미션은 그 구역 안에서만
  const zone = ZONES.includes(params.get('z')) ? params.get('z') : null
  const starOnly = params.get('all') !== '1'   // 기본은 ★ 먼저 찍을 미션만

  function open(id, z = zone, star = starOnly) {
    setParams({ ...(z ? { z } : {}), ...(star ? {} : { all: '1' }), ...(id ? { m: id } : {}) })
    window.scrollTo(0, 0)
  }

  function move(step) {
    const list = PLAYABLE.filter((m) => (!zone || m.zone === zone) && (!starOnly || PRIORITY.has(m.id)))
    const i = list.findIndex((m) => m.id === missionId)
    open(list[(i + step + list.length) % list.length].id)
  }

  return (
    <ParkScreen className="space-y-4">
      <div className="flex items-center justify-between">
        {mission ? <BackChip onClick={() => open(null)}>미션 목록</BackChip> : <BackChip to="/" />}
      </div>
      <GamePanel className="space-y-4 px-3.5 py-5">
        <h1 className="font-jua text-[26px] leading-tight">TEST · 판정 시험 사진 모으기</h1>
        {!passcode || (!counts && error) ? (
          <PasscodeForm error={error} onSubmit={(value) => { savePasscode(value); setError(''); setCounts(null); setPasscode(value) }} />
        ) : !counts ? (
          <p role="status" className="text-sm text-moss">불러오는 중…</p>
        ) : mission ? (
          <MissionShoot key={mission.id} mission={mission} count={counts[mission.id]}
            onSaved={(id, label) => bump(id, label, 1)} onUndone={(id, label) => bump(id, label, -1)} onMove={move} />
        ) : (
          <MissionList counts={counts} zone={zone} starOnly={starOnly}
            onZone={(z) => open(null, z)} onStarOnly={(star) => open(null, zone, star)} onOpen={(id) => open(id)} />
        )}
      </GamePanel>
    </ParkScreen>
  )
}
