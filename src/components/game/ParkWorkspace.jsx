import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLeaveGuard } from '../mission/useLeaveGuard.js'
import { DEFAULT_PLACEMENT, chooseBackground, equipItem, normalizeCustomization, placeLandmark, saveCustomization } from '../../lib/customization.js'
import { useOwnedItems, useSavedCustomization } from '../../lib/useCustomization.js'
import { useLandmarkDrag } from '../../lib/useLandmarkDrag.js'
import CoinChip from './CoinChip.jsx'
import DecorationTray from './DecorationTray.jsx'
import ExplorerChip from './ExplorerChip.jsx'
import GameButton from './GameButton.jsx'
import GameModal from './GameModal.jsx'
import HomeDecorations from './HomeDecorations.jsx'
import ParkBackgroundPicker from './ParkBackgroundPicker.jsx'
import ParkScreen from './ParkScreen.jsx'
import WelcomeCoins from './WelcomeCoins.jsx'

const initialEditor = { draft: null, selectedId: null, tab: 'park', saveResult: null }

function headerRow(active) {
    return `col-start-1 row-start-1 flex items-start justify-between gap-2 motion-safe:transition-[opacity,translate,visibility] motion-safe:duration-150 ${active ? 'visible opacity-100 motion-safe:delay-100' : 'invisible pointer-events-none opacity-0 motion-safe:-translate-y-1'}`
}

export default function ParkWorkspace({ editing, title, placeCount, children }) {
    const navigate = useNavigate()
    const items = useOwnedItems()
    const saved = useSavedCustomization()
    const [editor, setEditor] = useState(initialEditor)
    if (!editing && editor !== initialEditor) setEditor(initialEditor)
    const { draft, selectedId, tab, saveResult } = editor
    const stageRef = useRef(null)
    const state = editing && draft ? normalizeCustomization(draft, items) : saved
    const dirty = editing && JSON.stringify(state) !== JSON.stringify(saved)
    const canMove = editing && tab === 'park'
    // 저장하지 않은 채 다른 화면으로 가려 하면 "저장하시겠습니까?" (탭바·공원으로 등 화면 안의 링크)
    const [leaveTo, setLeaveTo] = useState(null)
    useLeaveGuard(dirty && !leaveTo && !saveResult, setLeaveTo)
    // 새로고침·창 닫기는 브라우저 기본 확인창으로
    useEffect(() => {
        if (!dirty) return undefined
        const onBeforeUnload = (event) => { event.preventDefault(); event.returnValue = '' }
        window.addEventListener('beforeunload', onBeforeUnload)
        return () => window.removeEventListener('beforeunload', onBeforeUnload)
    }, [dirty])

    function updateEditor(changes) {
        setEditor((current) => ({ ...current, saveResult: null, ...changes }))
    }

    function changePlacement(id, position) {
        updateEditor({ draft: placeLandmark(state, id, position, items), selectedId: position ? id : null })
    }

    function selectItem(id) {
        if (!state.home[id]) changePlacement(id, DEFAULT_PLACEMENT)
        else updateEditor({ selectedId: id })
    }

    function save() {
        try {
            saveCustomization(state, items)
            updateEditor({ draft: null, saveResult: { success: true, message: '꾸미기를 저장했어요!' } })
        } catch (error) {
            updateEditor({ saveResult: { success: false, message: error.message } })
        }
    }

    // 떠나기 전 팝업: 예 = 저장하고 이동 (실패하면 남아서 이유를 보여줌), 아니오 = 저장하지 않고 이동
    function saveAndLeave() {
        const to = leaveTo
        setLeaveTo(null)
        try {
            saveCustomization(state, items)
        } catch (error) {
            updateEditor({ saveResult: { success: false, message: error.message } })
            return
        }
        setEditor(initialEditor)
        navigate(to)
    }

    function leaveWithoutSaving() {
        const to = leaveTo
        setLeaveTo(null)
        setEditor(initialEditor)
        navigate(to)
    }

    function closeSaveMessage() {
        updateEditor({ saveResult: null })
    }

    function confirmSave() {
        closeSaveMessage()
        if (saveResult.success) navigate('/', { replace: true })
    }

    const drag = useLandmarkDrag(stageRef, canMove, changePlacement)
    const preview = canMove && drag.preview
    const home = preview ? { ...state.home, [preview.id]: preview.placement } : state.home

    return (
        <ParkScreen className="flex flex-col" previewBackgroundId={editing ? state.backgroundId : undefined} {...(canMove ? drag.events : {})}>
            {editing && <h1 className="sr-only">꾸미기</h1>}
            <header className="relative z-20 grid">
                <div className={headerRow(!editing)} inert={editing} aria-hidden={editing}>
                    <ExplorerChip to="/me" title={title} />
                    <CoinChip />
                </div>
                <div className={headerRow(editing)} inert={!editing} aria-hidden={!editing}>
                    {editing && <ParkBackgroundPicker items={items} backgroundId={state.backgroundId}
                        onSelect={(id) => updateEditor({ draft: chooseBackground(state, id, items) })} />}
                    <button onClick={save} type="button" disabled={!dirty}
                        className="ml-auto h-11 min-w-[114px] rounded-game border-2 border-line bg-cta px-5 font-jua text-xl shadow-game active:translate-y-0.5 active:shadow-none disabled:bg-cream disabled:text-moss">저장</button>
                </div>
            </header>
            <div inert={editing} aria-hidden={editing} className="relative z-10 mt-4 flex items-center justify-between motion-safe:transition-[opacity,visibility] motion-safe:duration-150 aria-hidden:invisible aria-hidden:opacity-0">
                <div>{placeCount}</div>
                <Link to="/field-test" className="rounded-full border-2 border-line bg-white px-3 py-1.5 font-num text-sm font-extrabold tracking-wider shadow-game active:shadow-none">TEST</Link>
            </div>
            <HomeDecorations stageRef={stageRef} items={items} character={state.character} home={home}
                editing={editing} canMove={canMove} selectedId={preview ? preview.id : selectedId}
                onSelect={selectItem} onPlace={changePlacement} onDragStart={drag.start} onResizeStart={drag.startResize} />
            <div className="relative z-10 h-[156px] shrink-0">
                {editing ? (
                    <DecorationTray tab={tab} items={items} state={{ ...state, home }} selectedId={selectedId}
                        onSelect={selectItem} onDragStart={drag.start}
                        onTab={(next) => updateEditor({ tab: next, selectedId: null })}
                        onEquip={(type, id) => updateEditor({ draft: equipItem(state, type, id, items) })} />
                ) : (
                    <div className="absolute inset-x-0 bottom-0 space-y-4">{children}</div>
                )}
            </div>
            {!editing && <WelcomeCoins />}
            {editing && leaveTo && (
                <GameModal label="저장하시겠습니까?" onClose={() => setLeaveTo(null)} className="space-y-5 text-center">
                    <h2 className="font-jua text-[26px] leading-8">저장하시겠습니까?</h2>
                    <div className="grid grid-cols-2 gap-3">
                        <GameButton variant="white" onClick={leaveWithoutSaving}>아니오</GameButton>
                        <GameButton onClick={saveAndLeave}>예</GameButton>
                    </div>
                </GameModal>
            )}
            {editing && saveResult && (
                <GameModal label={saveResult.message} dimBackground={false} onClose={closeSaveMessage} className="space-y-5 text-center">
                    <h2 className="text-balance break-keep font-jua text-[26px] leading-8">{saveResult.message}</h2>
                    <GameButton onClick={confirmSave}>확인</GameButton>
                </GameModal>
            )}
        </ParkScreen>
    )
}
