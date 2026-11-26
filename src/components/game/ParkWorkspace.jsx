import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { DEFAULT_PLACEMENT, equipItem, normalizeCustomization, placeLandmark, saveCustomization } from '../../lib/customization.js'
import { useOwnedItems, useSavedCustomization } from '../../lib/useCustomization.js'
import { placementAt, useLandmarkDrag } from '../../lib/useLandmarkDrag.js'
import CoinChip from './CoinChip.jsx'
import DecorationTray from './DecorationTray.jsx'
import ExplorerChip from './ExplorerChip.jsx'
import GameButton from './GameButton.jsx'
import GameModal from './GameModal.jsx'
import HomeDecorations from './HomeDecorations.jsx'

const initialEditor = { draft: null, selectedId: null, tab: 'park', saveError: '' }

function headerRow(active) {
    return `col-start-1 row-start-1 flex items-start justify-between gap-2 motion-safe:transition-[opacity,translate,visibility] motion-safe:duration-150 ${active ? 'visible opacity-100 motion-safe:delay-100' : 'invisible pointer-events-none opacity-0 motion-safe:-translate-y-1'}`
}

export default function ParkWorkspace({ editing, placeCount, children }) {
    const navigate = useNavigate()
    const location = useLocation()
    const items = useOwnedItems()
    const saved = useSavedCustomization()
    const [editor, setEditor] = useState(initialEditor)
    if (!editing && editor !== initialEditor) setEditor(initialEditor)
    const { draft, selectedId, tab, saveError } = editor
    const savedOnHome = !editing && location.state?.customizationSaved === true
    const saveMessage = savedOnHome ? '꾸미기를 저장했어요!' : saveError
    const stageRef = useRef(null)
    const state = editing && draft ? normalizeCustomization(draft, items) : saved
    const dirty = editing && JSON.stringify(state) !== JSON.stringify(saved)
    const canMove = editing && tab === 'park'

    function updateEditor(changes) {
        setEditor((current) => ({ ...current, saveError: '', ...changes }))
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
        } catch (error) {
            updateEditor({ saveError: error.message })
            return
        }
        navigate('/', { replace: true, state: { customizationSaved: true } })
    }

    function closeSaveMessage() {
        if (savedOnHome) navigate('/', { replace: true })
        else updateEditor({ saveError: '' })
    }

    const drag = useLandmarkDrag(stageRef, canMove, changePlacement)
    const preview = canMove && drag.preview
    const home = preview ? { ...state.home, [preview.id]: preview.placement } : state.home

    return (
        <div className="flex flex-1 flex-col" {...(canMove ? drag.events : {})}>
            {editing && <h1 className="sr-only">꾸미기</h1>}
            <header className="relative z-10 grid">
                <div className={headerRow(!editing)} inert={editing} aria-hidden={editing}>
                    <ExplorerChip to="/me" />
                    <CoinChip />
                </div>
                <div className={headerRow(editing)} inert={!editing} aria-hidden={!editing}>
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
                onSelect={selectItem} onPlace={changePlacement} onDragStart={drag.start} onResizeStart={drag.startResize}
                onParkClick={(event) => {
                    if (!canMove || !state.home[selectedId] || event.target !== event.currentTarget) return
                    const rect = event.currentTarget.getBoundingClientRect()
                    changePlacement(selectedId, placementAt(rect, event.clientX, event.clientY, state.home[selectedId].scale))
                }} />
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
            {saveMessage && (
                <GameModal label={saveMessage} dimBackground={false} onClose={closeSaveMessage} className="space-y-5 text-center">
                    <h2 className="text-balance break-keep font-jua text-[26px] leading-8">{saveMessage}</h2>
                    <GameButton onClick={closeSaveMessage}>확인</GameButton>
                </GameModal>
            )}
        </div>
    )
}
