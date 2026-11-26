import { useState } from 'react'
import CategoryTabs from '../components/game/CategoryTabs.jsx'
import GameButton from '../components/game/GameButton.jsx'
import GamePanel from '../components/game/GamePanel.jsx'
import EmptyState from '../components/game/EmptyState.jsx'
import ParkScreen from '../components/game/ParkScreen.jsx'
import { BackgroundArtwork, CharacterStage, ItemCard, ParkPreview } from '../components/game/CustomizationPreview.jsx'
import { chooseBackground, equipItem, getCustomization, normalizeCustomization, placeLandmark, saveCustomization } from '../lib/customization.js'
import { useOwnedItems } from '../lib/useCustomization.js'
import { DEFAULT_BACKGROUND } from '../lib/parkBackgrounds.js'

const characterTabs = [
    { id: 'hat', label: '모자' },
    { id: 'clothes', label: '옷' },
    { id: 'accessory', label: '소품' },
]

function Segment({ options, value, onChange, label }) {
    return (
        <div aria-label={label} role="group" className="flex gap-1 rounded-game border-2 border-line bg-tab p-1">
            {options.map((option) => (
                <button type="button" key={option.id} aria-pressed={value === option.id}
                    onClick={() => onChange(option.id)}
                    className={`min-h-10 min-w-0 flex-1 rounded-[13px] px-1 font-jua text-[17px] ${value === option.id ? 'border border-line bg-lemon shadow-card' : 'border border-transparent text-moss'}`}>
                    {option.label}
                </button>
            ))}
        </div>
    )
}

export default function DecoratePage() {
    const ownedItems = useOwnedItems()
    const [tab, setTab] = useState('home')
    const [type, setType] = useState('hat')
    const [draft, setDraft] = useState(() => getCustomization(ownedItems))
    const [saved, setSaved] = useState(draft)
    const [selectedItem, setSelectedItem] = useState(null)
    const [message, setMessage] = useState('')
    const [error, setError] = useState('')
    const state = normalizeCustomization(draft, ownedItems)
    const savedState = normalizeCustomization(saved, ownedItems)
    const dirty = JSON.stringify(state) !== JSON.stringify(savedState)
    const landmarks = ownedItems.filter((item) => item.category === 'landmark')
    const backgrounds = [DEFAULT_BACKGROUND, ...ownedItems.filter((item) => item.category === 'background')]
    const characters = ownedItems.filter((item) => item.category === 'character' && item.type === type)
    const selectedLandmark = landmarks.find((item) => item.id === selectedItem)

    function changeTab(next) {
        setTab(next)
        setSelectedItem(null)
        setMessage('')
        setError('')
    }

    function update(next) {
        setDraft(next)
        setMessage('')
        setError('')
    }

    function place(slot, id) {
        if (!id || !landmarks.some((item) => item.id === id)) return
        update(placeLandmark(state, slot, id, ownedItems))
        setSelectedItem(null)
    }

    function handleSlot(slot) {
        if (selectedLandmark) {
            place(slot, selectedLandmark.id)
        } else if (state.home[slot]) {
            setSelectedItem(state.home[slot])
        } else {
            setMessage('아래 보유 아이템에서 놓을 장식을 먼저 선택해 주세요.')
        }
    }

    function save() {
        try {
            const next = saveCustomization(state, ownedItems)
            setSaved(next)
            setDraft(next)
            setSelectedItem(null)
            setError('')
            setMessage('꾸미기를 저장했어요!')
        } catch (cause) {
            setError(cause.message)
            setMessage('')
        }
    }

    const list = tab === 'home' ? landmarks : characters
    return (
        <ParkScreen className="space-y-4">
            <GamePanel className="flex flex-col gap-4 px-3.5 py-4">
                <header className="flex items-center justify-between gap-3">
                    <h1 className="font-jua text-[28px] leading-tight">{tab === 'home' ? '내 공원 꾸미기' : '호야 꾸미기'}</h1>
                    <button type="button" onClick={save} className="min-h-11 shrink-0 rounded-game border-2 border-line bg-cta px-5 font-jua text-xl shadow-game active:translate-y-[3px] active:shadow-none">저장</button>
                </header>
                <CategoryTabs options={[{ id: 'home', label: '홈' }, { id: 'character', label: '캐릭터' }]} value={tab} onChange={changeTab} label="꾸미기 탭" />
                {tab === 'home' ? (
                    <section aria-label="내 공원 미리보기" className="space-y-2">
                        <ParkPreview state={state} items={ownedItems} editing selectedItem={selectedLandmark?.id}
                            onSlotClick={handleSlot} onDropItem={place}
                            onRemove={(slot) => { update(placeLandmark(state, slot, null, ownedItems)); setSelectedItem(null) }} />
                        <p className="min-h-8 text-center text-xs leading-5 text-moss">
                            {selectedLandmark ? selectedLandmark.name + '을(를) 놓을 칸을 선택해 주세요.' : '장식을 끌어 놓거나, 장식 선택 후 칸을 눌러 배치해요.'}
                        </p>
                    </section>
                ) : (
                    <section aria-label="캐릭터 미리보기" className="space-y-3">
                        <CharacterStage character={state.character} items={ownedItems} backgroundId={state.backgroundId} />
                        <Segment options={characterTabs} value={type} onChange={setType} label="캐릭터 아이템 종류" />
                    </section>
                )}
                {tab === 'home' && (
                    <section aria-labelledby="background-title" className="space-y-2">
                        <div className="flex items-baseline justify-between gap-2">
                            <h2 id="background-title" className="font-jua text-[21px]">공원 배경</h2>
                            <span className="text-xs font-bold text-moss">보유 {backgrounds.length}개</span>
                        </div>
                        <div role="group" aria-label="공원 배경 선택" className="grid grid-cols-3 gap-2">
                            {backgrounds.map((background) => {
                                const active = state.backgroundId === background.id
                                return (
                                    <button key={background.id ?? 'default'} type="button" aria-pressed={active}
                                        data-background-option={background.id ?? 'default'}
                                        onClick={() => update(chooseBackground(state, background.id, ownedItems))}
                                        className={`flex min-w-0 flex-col gap-1 rounded-game border-2 p-1.5 text-center shadow-card ${active ? 'border-forest bg-equipped ring-1 ring-forest' : 'border-line bg-white'}`}>
                                        <span className="block aspect-[9/12] w-full overflow-hidden rounded-lg">
                                            <BackgroundArtwork id={background.id} name={background.name} />
                                        </span>
                                        <span className="break-words font-jua text-sm leading-tight">{background.name}</span>
                                        <span className="mt-auto text-[10px] font-bold text-moss">{background.id === null ? (active ? '기본 · 선택됨' : '무료 기본 배경') : active ? '선택됨' : '보유 중'}</span>
                                    </button>
                                )
                            })}
                        </div>
                        {backgrounds.length === 1 && <p className="text-xs leading-5 text-moss">상점에서 계절별 배경을 구매해 나만의 공원을 꾸며요.</p>}
                    </section>
                )}
                <section aria-labelledby="owned-title" className="space-y-3">
                    <div className="flex items-baseline justify-between gap-2">
                        <h2 id="owned-title" className="font-jua text-[21px]">보유 아이템</h2>
                        <span className="text-xs font-bold text-moss">{list.length}개</span>
                    </div>
                    {list.length ? (
                        <div className="grid grid-cols-3 gap-2 min-[390px]:grid-cols-4">
                            {list.map((item) => (
                                <ItemCard key={item.id} item={item}
                                    active={tab === 'home' ? Object.values(state.home).includes(item.id) : state.character[type] === item.id}
                                    selected={tab === 'home' && selectedItem === item.id}
                                    draggable={tab === 'home'}
                                    onClick={() => {
                                        if (tab === 'home') {
                                            setSelectedItem((current) => current === item.id ? null : item.id)
                                            setMessage('')
                                        } else {
                                            update(equipItem(state, type, state.character[type] === item.id ? null : item.id, ownedItems))
                                        }
                                    }} />
                            ))}
                        </div>
                    ) : (
                        <EmptyState title="아직 보유한 아이템이 없어요">탐험 코인으로 장식과 호야의 아이템을 구매해요.</EmptyState>
                    )}
                    {tab === 'character' && state.character[type] && (
                        <button type="button" onClick={() => update(equipItem(state, type, null, ownedItems))}
                            className="min-h-11 w-full rounded-game border-2 border-line bg-white font-jua text-[17px] shadow-card">착용 해제</button>
                    )}
                </section>
                <div aria-live="polite" className="min-h-5 text-center text-xs font-bold text-forest">
                    {error ? <span role="alert" className="text-ink">{error}</span> : message || (dirty ? '아직 저장하지 않은 변경사항이 있어요.' : '')}
                </div>
                {/* 창의 맨 아래 */}
                <GameButton to="/shop" variant="white" className="mt-auto">상점에서 구매하기</GameButton>
            </GamePanel>
        </ParkScreen>
    )
}
