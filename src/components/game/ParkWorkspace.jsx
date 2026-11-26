import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { DEFAULT_PLACEMENT, equipItem, normalizeCustomization, placeLandmark, saveCustomization } from '../../lib/customization.js'
import { useOwnedItems, useSavedCustomization } from '../../lib/useCustomization.js'
import { placementAt, useLandmarkDrag } from '../../lib/useLandmarkDrag.js'
import DecorationTray from './DecorationTray.jsx'
import HomeDecorations from './HomeDecorations.jsx'
import Icon from './Icon.jsx'

const initialEditor = { draft: null, selectedId: null, tab: 'park', message: '' }

export default function ParkWorkspace({ editing, placeCount, children }) {
    const items = useOwnedItems()
    const saved = useSavedCustomization()
    const [editor, setEditor] = useState(initialEditor)
    if (!editing && editor !== initialEditor) setEditor(initialEditor)
    const { draft, selectedId, tab, message } = editor
    const stageRef = useRef(null)
    const state = editing && draft ? normalizeCustomization(draft, items) : saved
    const dirty = editing && JSON.stringify(state) !== JSON.stringify(saved)
    const canMove = editing && tab === 'park'

    function updateEditor(changes) {
        setEditor((current) => ({ ...current, message: '', ...changes }))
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
            updateEditor({ draft: null, message: '꾸미기를 저장했어요!' })
        } catch (error) {
            updateEditor({ message: error.message })
        }
    }

    const drag = useLandmarkDrag(stageRef, changePlacement)
    const preview = canMove && drag.preview
    const home = preview ? { ...state.home, [preview.id]: preview.placement } : state.home
    const speech = !editing ? '오늘은 어디를 탐험해볼까?' : message || (canMove ? '어디에 놓아 볼까?' : '뭘 입어 볼까?')

    return (
        <div className="flex flex-1 flex-col" {...(canMove ? drag.events : {})}>
            <div className="relative z-10 mt-4 flex items-center justify-between">
                <div className={editing ? 'invisible' : ''}>{placeCount}</div>
                {!editing && <Link to="/field-test" className="rounded-full border-2 border-line bg-white px-3 py-1.5 font-num text-sm font-extrabold tracking-wider shadow-game active:shadow-none">TEST</Link>}
                {editing && (
                    <div className="absolute inset-0 flex items-center justify-between gap-2 motion-safe:animate-rise-in">
                        <h1 className="inline-flex min-h-9 items-center gap-1.5 rounded-full border-2 border-line bg-cream py-1 pl-1 pr-3 font-jua text-lg leading-none shadow-card">
                            <span className="grid size-7 place-items-center rounded-full bg-mint"><Icon name="decorate" size={20} /></span>
                            {canMove ? '내 공원 꾸미기' : '호야 꾸미기'}
                        </h1>
                        <button onClick={save} type="button" disabled={!dirty}
                            className="min-h-10 rounded-full border-2 border-line bg-cta px-5 font-jua text-lg shadow-card active:translate-y-0.5 active:shadow-none disabled:bg-cream disabled:text-moss">저장</button>
                    </div>
                )}
            </div>
            <HomeDecorations stageRef={stageRef} items={items} character={state.character} home={home}
                speech={speech} editing={editing} canMove={canMove} selectedId={preview ? preview.id : selectedId}
                onSelect={selectItem} onPlace={changePlacement} onDragStart={drag.start}
                onParkClick={(event) => {
                    if (!canMove || !state.home[selectedId] || event.target !== event.currentTarget) return
                    const rect = event.currentTarget.getBoundingClientRect()
                    changePlacement(selectedId, placementAt(rect, event.clientX, event.clientY, state.home[selectedId].scale))
                }} />
            <div className="relative z-10 h-[156px] shrink-0">
                {editing ? (
                    <DecorationTray tab={tab} items={items} state={state} selectedId={selectedId}
                        onSelect={selectItem} onPlace={changePlacement} onDragStart={drag.start}
                        onTab={(next) => updateEditor({ tab: next, selectedId: null })}
                        onEquip={(type, id) => updateEditor({ draft: equipItem(state, type, id, items) })} />
                ) : (
                    <div className="absolute inset-x-0 bottom-0 space-y-4">{children}</div>
                )}
            </div>
        </div>
    )
}
