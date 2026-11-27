// 선택 실행: node tests/customization.browser.mjs
// 설치된 Chrome의 임시 프로필 + 임시 개발 서버에서 실제 UI를 검증한다.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'vite'

const chromePaths = {
    darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    win32: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
}
const chromePath = process.env.CHROME_PATH || chromePaths[process.platform] || '/usr/bin/google-chrome'
assert.ok(existsSync(chromePath), 'CHROME_PATH에 설치된 Chrome 실행 파일을 지정해 주세요.')
const profile = await mkdtemp(join(tmpdir(), 'photoquest-decorate-'))
const server = await createServer({ server: { host: '127.0.0.1', port: 0, strictPort: false } })
let chrome
let socket
let nextId = 0
const pending = new Map()
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function waitFor(fn, message, timeout = 15000) {
    const start = Date.now()
    while (Date.now() - start < timeout) {
        try {
            const result = await fn()
            if (result) return result
        } catch {
            // 준비 중에 발생할 수 있는 연결 오류는 제한 시간 동안 다시 확인한다.
        }
        await sleep(100)
    }
    throw new Error(message)
}

function command(method, params = {}) {
    return new Promise((resolve, reject) => {
        const id = ++nextId
        const timer = setTimeout(() => {
            pending.delete(id)
            reject(new Error('CDP timeout: ' + method))
        }, 12000)
        pending.set(id, { resolve, reject, timer })
        socket.send(JSON.stringify({ id, method, params }))
    })
}

async function evaluate(expression) {
    const result = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text)
    return result.result.value
}

async function waitText(text) {
    await waitFor(() => evaluate('document.body.innerText.includes(' + JSON.stringify(text) + ')'), '문구를 찾지 못함: ' + text)
}

async function click(selector) {
    await evaluate('document.querySelector(' + JSON.stringify(selector) + ').click()')
}

async function clickText(label) {
    await evaluate(`[...document.querySelectorAll('button')].find(button => button.innerText.trim() === ${JSON.stringify(label)}).click()`)
}

async function pressKey(key, modifiers = 0) {
    await command('Input.dispatchKeyEvent', { type: 'keyDown', key, modifiers })
    await command('Input.dispatchKeyEvent', { type: 'keyUp', key, modifiers })
}

async function point(selector, x = 0.5, y = 0.5) {
    return evaluate(`(() => {
        const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect()
        return { x: r.left + r.width * ${x}, y: r.top + r.height * ${y} }
    })()`)
}

// 투명한 편집 버튼 아래에 실제 그림이 어떤 순서로 칠해졌는지 읽는다.
async function artOrderAt({ x, y }) {
    return evaluate(`(() => {
        const style = document.createElement('style')
        style.textContent = '[aria-label="내 공원"] img { pointer-events: auto }'
        document.head.append(style)
        const images = document.elementsFromPoint(${x}, ${y}).filter(node => node.tagName === 'IMG')
        style.remove()
        return [...new Set(images.map(img => img.closest('[data-landmark]')?.dataset.landmark ?? 'hoya'))]
    })()`)
}

async function dragBetween(start, end, touch = false) {
    if (touch) {
        await command('Emulation.setTouchEmulationEnabled', { enabled: true })
        await command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
        for (const fraction of [0.15, 0.5, 1]) {
            await command('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{
                x: start.x + (end.x - start.x) * fraction, y: start.y + (end.y - start.y) * fraction,
            }] })
        }
        await command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await command('Emulation.setTouchEmulationEnabled', { enabled: false })
    } else {
        await command('Input.dispatchMouseEvent', { type: 'mousePressed', ...start, button: 'left', clickCount: 1 })
        await command('Input.dispatchMouseEvent', { type: 'mouseMoved', ...end, buttons: 1 })
        await command('Input.dispatchMouseEvent', { type: 'mouseReleased', ...end, button: 'left', clickCount: 1 })
    }
}

async function shopIds() {
    return evaluate('[...document.querySelectorAll("main ul button")].map(button => button.dataset.itemId)')
}

async function checkDetailPreview(selector, itemName) {
    const layout = await evaluate(`(() => {
        const heading = document.querySelector('main h1')
        const preview = heading.nextElementSibling
        const gap = preview.getBoundingClientRect().top - heading.getBoundingClientRect().bottom
        const name = preview.nextElementSibling.querySelector('h2:first-child')
        return [heading.textContent, Boolean(preview.querySelector(${JSON.stringify(selector)})), Math.round(gap), name?.innerText]
    })()`)
    assert.deepEqual(layout, ['꾸미기 상점', true, 12, itemName], '상세 제목, 미리보기, 상품명 순서로 보여야 합니다.')
}

async function checkShopArt() {
    await waitFor(() => evaluate(`[...document.querySelectorAll('main ul button')].every(button => {
        const images = button.firstElementChild.querySelectorAll('img')
        return images.length > 0 && [...images].every(img => img.complete && img.naturalWidth > 0 &&
            (img.currentSrc.startsWith('data:image/svg+xml') || new URL(img.currentSrc).pathname.endsWith('.svg')))
    })`), '상품 또는 착용 호야의 벡터 그림이 열리지 않음')
}

async function buyItem(id, price) {
    const selector = `button[data-item-id="${id}"]`
    await click(selector)
    await waitText(price + '코인으로 구매')
    await clickText(price + '코인으로 구매')
    await waitText('구매할까요?')
    await clickText('구매하기')
    await waitFor(() => evaluate(`location.pathname === '/shop' && document.querySelector(${JSON.stringify(selector)})?.disabled`), id + ' 구매 실패')
}

// 목록으로 돌아온 뒤 화면에 그려진 잔액을 프레임 단위로 읽는다.
async function confirmAndReadBalances(finalBalance) {
    return evaluate(`(async () => {
        const confirm = [...document.querySelectorAll('[role="dialog"] button')].find(button => button.textContent === '구매하기')
        confirm.click()
        confirm.click()
        const balances = []
        const deadline = performance.now() + 4000
        while (performance.now() < deadline) {
            await new Promise(requestAnimationFrame)
            if (location.pathname !== '/shop') continue
            const amount = document.querySelector('header a[href="/coins"] .tabular-nums')
            if (!amount) continue
            const box = amount.getBoundingClientRect()
            if (box.top < 0 || box.bottom > innerHeight) continue
            balances.push(Number(amount.textContent.replaceAll(',', '')))
            if (balances.at(-1) === ${finalBalance}) break
        }
        return balances
    })()`)
}

try {
    await server.listen()
    const origin = 'http://127.0.0.1:' + server.httpServer.address().port
    chrome = spawn(chromePath, [
        '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
        '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank',
    ], { stdio: 'ignore', windowsHide: true })
    const port = await waitFor(async () => (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0].trim(), 'Chrome 실행 실패')
    const target = await waitFor(async () => (await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()).find((item) => item.type === 'page'), 'Chrome 페이지 연결 실패')
    socket = new WebSocket(target.webSocketDebuggerUrl)
    await new Promise((resolve, reject) => {
        socket.addEventListener('open', resolve, { once: true })
        socket.addEventListener('error', reject, { once: true })
    })
    socket.addEventListener('message', (event) => {
        const data = JSON.parse(event.data)
        const task = pending.get(data.id)
        if (!task) return
        pending.delete(data.id)
        clearTimeout(task.timer)
        if (data.error) task.reject(new Error(data.error.message))
        else task.resolve(data.result)
    })
    await command('Page.enable')
    await command('Browser.grantPermissions', { origin, permissions: ['geolocation'] })
    await command('Emulation.setGeolocationOverride', { latitude: 37.52, longitude: 127.12, accuracy: 10 })
    await command('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true })
    await command('Page.navigate', { url: origin + '/decorate' })
    await waitText('아직 보유한 아이템이 없어요')
    assert.equal(await evaluate("import('/src/lib/coins.js').then(m => m.getCoins())"), 0, '꾸미기에 직접 들어오면 홈 방문 보상이 지급됨')
    assert.equal(await evaluate('document.querySelector(\'main a[href="/shop"]\')'), null)
    assert.ok(!(await evaluate('document.body.innerText.includes("곧 열려요!")')))
    assert.ok(await evaluate('Boolean(document.querySelector(\'nav a[href="/shop"]\'))'))
    assert.equal(await evaluate('localStorage.getItem("photoquest.customization")'), null)
    console.log('PASS: 빈 보유 목록과 하단 탭의 상점 이동')

    await click('nav a[href="/shop"]')
    await waitText('꾸미기 상점')
    for (const width of [320, 375, 390, 430]) {
        await command('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 3, mobile: true })
        assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'), width + 'px 상점 가로 오버플로')
        assert.equal(await evaluate('getComputedStyle(document.querySelector("main ul")).gridTemplateColumns.split(" ").length'), 3)
    }
    assert.deepEqual(await shopIds(), ['round-glasses', 'straw-hat', 'knit-hat', 'explorer-hat', 'explorer-vest', 'winter-scarf', 'rose-pin'])
    await checkShopArt()
    assert.equal(await evaluate('document.querySelectorAll("main ul button:disabled").length'), 0)
    const wearables = await evaluate(`import('/src/lib/items.js').then(({ items }) => items.filter(item => item.category === 'character'))`)
    for (const { id, name } of wearables) {
        await click(`button[data-item-id="${id}"]`)
        await waitText('입어보는 중')
        await checkDetailPreview(`[data-equipped="${id}"]`, name)
        await clickText('목록으로')
        await waitText('호야 꾸미기')
    }
    await clickText('모자')
    assert.deepEqual(await shopIds(), ['straw-hat', 'knit-hat', 'explorer-hat'])
    await clickText('옷')
    assert.deepEqual(await shopIds(), ['explorer-vest'])
    await clickText('소품')
    assert.deepEqual(await shopIds(), ['round-glasses', 'winter-scarf', 'rose-pin'])
    await clickText('전체')
    await click('button[data-item-id="straw-hat"]')
    await waitText('입어보는 중')
    assert.ok(await evaluate('Boolean(document.querySelector(\'nav a[href="/shop"][aria-current="page"]\'))'))
    await waitText('30코인이 더 필요해요.')
    await click('main a[href="/game"]')
    await waitFor(() => evaluate('location.pathname === "/game"'), '코인 모으기 이동 실패')
    await click('nav a[href="/shop"]')
    await waitText('꾸미기 상점')

    // 테스트용 코인만 지급하고, 구매는 실제 상점 버튼으로 진행한다.
    await evaluate(`(async () => {
        const { earnCoins } = await import('/src/lib/coins.js')
        earnCoins({ amount: 300, label: '테스트' })
    })()`)
    await clickText('모자')
    await click('button[data-item-id="straw-hat"]')
    await waitText('구매하면 270코인이 남아요.')
    const previousLoad = await evaluate('performance.timeOrigin')
    await command('Page.reload')
    await waitFor(() => evaluate(`performance.timeOrigin !== ${previousLoad}`), '상품 상세 새로고침 실패')
    await waitText('입어보는 중')
    await clickText('목록으로')
    await waitText('호야 꾸미기')
    assert.deepEqual(await shopIds(), ['straw-hat', 'knit-hat', 'explorer-hat'])
    assert.equal(await evaluate('document.querySelector(\'button[data-item-id="straw-hat"]\').disabled'), false)
    await clickText('전체')
    await buyItem('explorer-hat', 45)
    await buyItem('explorer-vest', 50)
    await buyItem('rose-pin', 80)
    await buyItem('round-glasses', 20)
    await clickText('공원 장식')
    const landmarkOrder = ['bench', 'flower-bed', 'peace-gate', 'flag-plaza', 'mongchon-fortress', 'rose-arch', 'lone-tree', 'taegeuk-sphere', 'lake-bridge']
    assert.deepEqual(await shopIds(), landmarkOrder)
    await checkShopArt()
    assert.equal(await evaluate('document.querySelectorAll("main ul button:disabled").length'), 0)
    await click('button[data-item-id="peace-gate"]')
    await waitText('평화의문 미니어처')
    await waitText('양쪽 날개를 펼친 평화의문 장식이에요.')
    await checkDetailPreview('[role="img"][aria-label="평화의문 배치 미리보기"]', '평화의문 미니어처')
    await clickText('목록으로')
    await waitFor(() => evaluate('location.pathname === "/shop"'), '장식 목록 복귀 실패')
    assert.deepEqual(await shopIds(), landmarkOrder)
    await buyItem('lake-bridge', 60)
    await buyItem('bench', 20)
    assert.ok(await evaluate('Boolean(document.querySelector(\'a[aria-label="탐험 코인 25개, 내역 보기"]\'))'))
    const shopLoad = await evaluate('performance.timeOrigin')
    await command('Page.reload')
    await waitFor(() => evaluate(`performance.timeOrigin !== ${shopLoad}`), '상품 목록 새로고침 실패')
    await waitText('꾸미기 상점')
    await clickText('공원 장식')
    await waitFor(() => evaluate('document.querySelector(\'button[data-item-id="lake-bridge"]\')?.disabled'), '새로고침 후 보유 표시 실패')
    assert.deepEqual(await shopIds(), landmarkOrder)
    assert.equal(await evaluate('localStorage.getItem("photoquest.customization")'), null)
    console.log('PASS: 착용·장식 상품 16종의 가격순 정렬, 상세, 코인 부족, 구매·목록 복귀 및 새로고침')
    await click('nav a[href="/"]')
    await waitText('탐험 시작')
    await waitText('방문 기념 10코인!')
    await clickText('받기')
    await waitFor(() => evaluate(`document.querySelector('header a[href="/me"]')?.getAttribute('aria-label') === '입문 탐험가 호야, 내 정보 보기'`), '홈에 찾은 장소 수에 맞는 칭호가 표시되지 않음')
    const stage = '[role="group"][aria-label="내 공원"]'
    const before = await point(stage)
    // 첫 방문 코인을 받은 직후라 코인 칩이 튀는 중(scale-110)일 수 있다 → 멈춘 뒤 잰다
    await waitFor(() => evaluate(`!document.querySelector('header a[href="/coins"]').className.includes('scale-110')`), '코인 칩 애니메이션이 끝나지 않음')
    await sleep(300)
    const coinCorner = await point('header a[href="/coins"]', 1, 0)
    const hoyaTop = () => evaluate(`document.querySelector('[aria-label="호야 착용 미리보기"]').parentElement.parentElement.getBoundingClientRect().top`)
    const homeHoyaTop = await hoyaTop()
    await evaluate(`window.homeHoya = document.querySelector('[aria-label="호야 착용 미리보기"]');
        window.homeBackground = document.querySelector('main .fixed.bg-cover'); true`)
    await click('nav a[href="/decorate"]')
    await waitText('호수 다리')
    assert.ok(await evaluate(`window.homeHoya === document.querySelector('[aria-label="호야 착용 미리보기"]') &&
        window.homeBackground === document.querySelector('main .fixed.bg-cover')`))
    assert.deepEqual(await point(stage), before)
    await waitFor(async () => {
        const save = await point('header details + button', 1, 0)
        return save.x === coinCorner.x && save.y === coinCorner.y
    }, '상단 오른쪽에 저장 버튼이 나타나지 않음')
    const headerText = () => evaluate(`document.querySelector('header [aria-hidden="false"]').innerText.trim().split(/\\s+/).join(' ')`)
    assert.equal(await headerText(), '공원 배경 저장')
    assert.equal(await hoyaTop(), homeHoyaTop)
    assert.ok(await evaluate(`!document.querySelector('${stage}').innerText.includes('볼까?') &&
        !document.querySelector('${stage}').innerText.includes('탐험해볼까?') &&
        Boolean(document.querySelector('header a[href="/me"]').closest('[inert]'))`))
    const bridge = '[data-landmark="lake-bridge"]'
    const moveBridge = 'button[aria-label="호수 다리 이동"]'
    const bench = '[data-landmark="bench"]'
    await click('button[data-item-id="lake-bridge"]')
    await waitFor(() => evaluate('Boolean(document.querySelector("[data-landmark]"))'), '탭 배치 실패')
    await dragBetween(await point('button[data-item-id="bench"]'), await point(stage, 0.22, 0.69), true)
    const benchCenter = await point(bench)
    const touchTarget = await point(stage, 0.22, 0.69)
    assert.ok(Math.hypot(benchCenter.x - touchTarget.x, benchCenter.y - touchTarget.y) < 3, '터치 드롭 위치가 다름')
    // 겹친 장식도 보관함에서 다시 선택하면 잡을 수 있다.
    await click('button[data-item-id="lake-bridge"]')
    await waitFor(() => evaluate(`document.querySelector('${moveBridge}').getAttribute('aria-pressed') === 'true'`), '겹친 호수 다리 선택 실패')
    const bridgeTarget = await point(stage, 0.75, 0.72)
    await dragBetween(await point(bridge), bridgeTarget)
    await waitFor(async () => {
        const placed = await point(bridge)
        return Math.hypot(placed.x - bridgeTarget.x, placed.y - bridgeTarget.y) < 3
    }, '배치된 장식 이동 실패')
    const width = () => evaluate(`document.querySelector('${bridge}').getBoundingClientRect().width`)
    const initialWidth = await width()
    assert.equal(await evaluate('document.querySelectorAll("main input[type=range]").length'), 0)
    const handle = (label) => `[aria-label="호수 다리 ${label} 모서리 크기 조절"]`
    const firstGrip = await point(handle('왼쪽 위'))
    await command('Emulation.setTouchEmulationEnabled', { enabled: true })
    await command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [firstGrip] })
    await command('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: firstGrip.x - 32, y: firstGrip.y - 24 }] })
    await waitFor(async () => await width() > initialWidth + 20, '드래그 중 크기 미리보기 실패')
    await clickText('호야 꾸미기')
    await command('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
    await command('Emulation.setTouchEmulationEnabled', { enabled: false })
    await clickText('공원 장식')
    await click('button[data-item-id="lake-bridge"]')
    assert.ok(Math.abs(await width() - initialWidth) < 1, '도중에 그만둔 크기 조절이 반영됨')
    const fixedSE = await point(bridge, 1, 1)
    const nw = await point(handle('왼쪽 위'))
    await dragBetween(nw, { x: nw.x - initialWidth * 1.6, y: nw.y - initialWidth * 1.2 }, true)
    assert.ok(Math.abs(await width() - initialWidth * 2.5) < 1, '터치로 250%까지 확대 실패')
    const newSE = await point(bridge, 1, 1)
    assert.ok(Math.hypot(newSE.x - fixedSE.x, newSE.y - fixedSE.y) < 1, '확대 중 반대 모서리가 움직임')
    const fixedNW = await point(bridge, 0, 0)
    const se = await point(handle('오른쪽 아래'))
    await dragBetween(se, { x: se.x - initialWidth * 2.1, y: se.y - initialWidth * 1.6 })
    assert.ok(Math.abs(await width() - initialWidth / 2) < 1, '마우스로 50%까지 축소 실패')
    const newNW = await point(bridge, 0, 0)
    assert.ok(Math.hypot(newNW.x - fixedNW.x, newNW.y - fixedNW.y) < 1, '축소 중 반대 모서리가 움직임')
    await evaluate(`document.querySelector('${handle('오른쪽 아래')}').focus()`)
    await pressKey('End')
    await pressKey('ArrowLeft')
    assert.ok(Math.abs(await width() - initialWidth * 2.45) < 1, '키보드 크기 조절 실패')
    const finalX = await evaluate(`parseFloat(document.querySelector('${bridge}').style.left)`)
    await click('button[aria-label="공원 벤치 이동"]')
    const removeBench = 'button[aria-label="공원 벤치 배치 해제"]'
    assert.equal(await evaluate(`document.querySelector('${removeBench}').textContent`), '−')
    assert.equal(await evaluate(`document.querySelectorAll('${stage} [role="slider"]').length`), 3)
    assert.ok(await evaluate(`!/%|보관/.test(document.querySelector('[aria-label="꾸미기 도구"]').innerText)`))
    const corner = await point(bench, 1, 0)
    assert.ok(await evaluate(`document.elementFromPoint(${corner.x}, ${corner.y})?.closest('button') === document.querySelector('${removeBench}')`))
    await command('Emulation.setTouchEmulationEnabled', { enabled: true })
    await command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [corner] })
    await command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await command('Emulation.setTouchEmulationEnabled', { enabled: false })
    await waitFor(() => evaluate(`!document.querySelector('${bench}')`), '오른쪽 위 빼기 버튼으로 배치 해제 실패')
    await click('button[data-item-id="bench"]')
    await click(removeBench)
    assert.ok(await evaluate(`!document.querySelector('${bench}')`))
    assert.equal(await evaluate('localStorage.getItem("photoquest.customization")'), null)
    console.log('PASS: 홈 장면 유지, 손가락·마우스 자유 배치, 모서리 크기 조절과 배치 해제·재배치')

    await clickText('호야 꾸미기')
    assert.equal(await headerText(), '공원 배경 저장')
    assert.ok(await evaluate(`!document.querySelector('${stage}').innerText.includes('볼까?') &&
        document.querySelector('[aria-label="꾸미기 종류"] button[aria-pressed="true"]').getBoundingClientRect().height >= 40`))
    const trigger = '[aria-label="꾸미기 종류"] button[aria-controls]'
    const options = '[aria-label="캐릭터 아이템 종류"]'
    const inventoryIds = () => evaluate(`[...document.querySelectorAll('[aria-label="보유 아이템"] button')].map(button => button.dataset.itemId)`)
    const allWearables = ['explorer-hat', 'explorer-vest', 'rose-pin', 'round-glasses']
    assert.deepEqual(await inventoryIds(), allWearables)
    assert.equal(await evaluate(`document.querySelector('${options}').getClientRects().length`), 0)
    assert.ok(await evaluate(`!document.querySelector('[aria-label="꾸미기 도구"]').innerText.includes('종류 선택')`))
    await click('button[data-item-id="explorer-hat"]')
    await click('button[data-item-id="explorer-vest"]')
    await click('button[data-item-id="explorer-vest"]')
    assert.deepEqual(await evaluate(`[...document.querySelectorAll('[data-equipped]')].map(el => el.dataset.equipped)`), ['explorer-hat'])
    await clickText('공원 장식')
    await command('Emulation.setTouchEmulationEnabled', { enabled: true })
    const tap = async (selector, x = 0.5, y = 0.5) => {
        await command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [await point(selector, x, y)] })
        await command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    await tap(trigger)
    await waitFor(() => evaluate(`document.querySelector('${trigger}').getAttribute('aria-expanded') === 'false' &&
        document.querySelector('${trigger}').getAttribute('aria-pressed') === 'true'`), '호야 꾸미기 첫 터치로 보유 아이템 표시 실패')
    await tap(trigger)
    await waitFor(() => evaluate(`document.querySelector('${trigger}').getAttribute('aria-expanded') === 'true'`), '호야 꾸미기 두 번째 터치로 종류 목록 열기 실패')
    assert.ok(await evaluate(`document.querySelector('${options}').getBoundingClientRect().bottom <= document.querySelector('${trigger}').getBoundingClientRect().top`))
    await tap(options + ' button:nth-child(3)')
    await waitFor(async () => (await inventoryIds()).join() === 'explorer-vest', '옷 목록으로 전환 실패')
    assert.equal(await evaluate(`document.querySelector('${trigger}').getAttribute('aria-expanded')`), 'false')
    assert.equal(await evaluate(`document.querySelector('${trigger}').innerText.trim()`), '호야 꾸미기')
    await command('Emulation.setTouchEmulationEnabled', { enabled: false })
    await click('button[data-item-id="explorer-vest"]')
    await click(trigger)
    await clickText('소품')
    assert.deepEqual(await inventoryIds(), ['rose-pin', 'round-glasses'])
    await click('button[data-item-id="rose-pin"]')
    assert.equal(await evaluate('document.querySelectorAll("[data-equipped]").length'), 3)
    await click(trigger)
    await clickText('착용 해제')
    assert.equal(await evaluate('document.querySelectorAll("[data-equipped]").length'), 2)
    await click('button[data-item-id="round-glasses"]')
    await click(trigger)
    await clickText('전체')
    assert.deepEqual(await inventoryIds(), allWearables)
    const dialog = '[role="dialog"][aria-modal="true"]'
    const savedDialog = dialog + '[aria-label="꾸미기를 저장했어요!"]'
    const backdrop = () => evaluate(`(() => {
        const style = getComputedStyle(document.querySelector('${dialog}').parentElement)
        return [style.backgroundColor, style.backdropFilter]
    })()`)
    const clearBackdrop = ['rgba(0, 0, 0, 0)', 'none']
    await evaluate(`(() => {
        const write = Storage.prototype.setItem
        Storage.prototype.setItem = function(key, value) {
            if (key !== 'photoquest.customization') return write.call(this, key, value)
            Storage.prototype.setItem = write
            throw new DOMException('저장 공간 부족', 'QuotaExceededError')
        }
    })()`)
    await clickText('저장')
    await waitFor(() => evaluate(`document.querySelector('${dialog} h2')?.textContent.includes('꾸미기를 저장하지 못했어요')`), '저장 실패 안내 누락')
    assert.deepEqual(await backdrop(), clearBackdrop)
    assert.equal(await evaluate('location.pathname'), '/decorate', '실패 후 편집 화면이 닫힘')
    assert.equal(await evaluate('localStorage.getItem("photoquest.customization")'), null)
    await click(dialog + ' button')
    assert.ok(await evaluate(`location.pathname === '/decorate' && !document.querySelector("header details + button").disabled`))
    await clickText('저장')
    await waitFor(() => evaluate(`document.querySelector('${savedDialog} h2')?.textContent === '꾸미기를 저장했어요!'`), '저장 완료 팝업 누락')
    assert.deepEqual(await backdrop(), clearBackdrop)
    const saved = await evaluate('JSON.parse(localStorage.getItem("photoquest.customization"))')
    assert.equal(saved.home.bench, undefined)
    assert.ok(Math.abs(saved.home['lake-bridge'].scale - 2.45) < 0.001)
    assert.ok(Math.abs(saved.home['lake-bridge'].x - finalX) < 0.01)
    assert.deepEqual(saved.character, { hat: 'explorer-hat', clothes: 'explorer-vest', accessory: 'round-glasses' })
    await sleep(1700)
    assert.equal(await evaluate('location.pathname'), '/decorate', '확인을 누르기 전에 홈으로 이동함')
    assert.ok(await evaluate(`document.querySelector('${trigger}').getAttribute('aria-pressed') === 'true'`))
    assert.equal(await evaluate(`document.querySelector('${savedDialog} button')?.innerText`), '확인', '저장 완료 팝업이 확인 전에 닫힘')
    await click(savedDialog + ' button')
    await waitFor(() => evaluate(`!document.querySelector('${dialog}') && location.pathname === '/' &&
        Boolean(document.querySelector('nav a[href="/"][aria-current="page"]'))`), '저장 팝업 확인 후 홈 이동 실패')
    const firstHomeLoad = await evaluate('performance.timeOrigin')
    await command('Page.reload')
    await waitFor(() => evaluate(`performance.timeOrigin !== ${firstHomeLoad} && Boolean(document.querySelector('${bridge}'))`), '새로고침 배치 복원 실패')
    assert.equal(await evaluate(`document.querySelector('${savedDialog}')`), null, '닫은 팝업이 새로고침 뒤 다시 표시됨')
    assert.equal(await evaluate("import('/src/lib/coins.js').then(m => m.getCoinHistory().filter(entry => entry.reason === 'welcome').length)"), 1, '저장 후 홈으로 돌아오면 첫 방문 보상이 중복 지급됨')
    await click('nav a[href="/decorate"]')
    await waitText('호야 꾸미기')
    await clickText('호야 꾸미기')
    await waitFor(() => evaluate('document.querySelectorAll("[data-equipped]").length === 3'), '착용 복원 실패')
    console.log('PASS: 모자·옷·소품 착용, 저장 실패 후 재시도, 꾸미기 화면에서 저장 확인 후 홈 이동·새로고침 복원')

    const trayLayout = () => evaluate(`(async () => {
        const tray = document.querySelector('[aria-label="꾸미기 도구"]')
        await Promise.all(tray.getAnimations().map(animation => animation.finished))
        const tabs = document.querySelector('[aria-label="꾸미기 종류"]')
        const shelf = document.querySelector('[aria-label="보유 아이템"]')
        const rect = el => {
            const { x, y, width, height } = el.getBoundingClientRect()
            return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) }
        }
        return { buttons: [...tabs.querySelectorAll('button')].map(rect), shelf: rect(shelf),
            card: rect(shelf.querySelector('button')), artHeight: rect(shelf.querySelector('img')).height }
    })()`)
    for (const width of [320,375,390,430]) {
        await command('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true })
        await clickText('공원 장식')
        const parkLayout = await trayLayout()
        await clickText('호야 꾸미기')
        const wardrobe = await trayLayout()
        assert.deepEqual(wardrobe, parkLayout, width + 'px 탭을 바꿀 때 버튼이나 카드가 움직임')
        assert.equal(wardrobe.buttons.length, 2)
        assert.ok(Math.abs(wardrobe.buttons[0].width - wardrobe.buttons[1].width) < 1 && wardrobe.artHeight >= 56)
        assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'))
    }
    console.log('PASS: 두 꾸미기 탭의 동일한 너비와 카드 위치·크기')
    await evaluate(`document.querySelector('${trigger}').focus()`)
    const enter = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }
    await command('Input.dispatchKeyEvent', { type: 'keyDown', ...enter, text: '\r' })
    await command('Input.dispatchKeyEvent', { type: 'keyUp', ...enter })
    await waitFor(() => evaluate(`document.querySelector('${trigger}').getAttribute('aria-expanded') === 'true'`), '키보드로 아이템 종류 열기 실패')
    await pressKey('Tab')
    await pressKey('Escape')
    assert.ok(await evaluate(`document.querySelector('${options}').hidden && document.activeElement === document.querySelector('${trigger}')`))
    await clickText('호야 꾸미기')
    await clickText('모자')
    assert.deepEqual(await inventoryIds(), ['explorer-hat'])
    await clickText('공원 장식')
    await clickText('호야 꾸미기')
    assert.deepEqual(await inventoryIds(), allWearables, '옷장에 다시 들어오면 전체 보유품부터 보여야 함')
    await clickText('공원 장식')
    for (const [width, height] of [[320,568], [375,667], [390,844], [430,932]]) {
        await command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true })
        const bounds = await evaluate(`(() => {
            const park = document.querySelector('${stage}').getBoundingClientRect()
            const tray = document.querySelector('[aria-label="꾸미기 도구"]').getBoundingClientRect()
            return { overflow: document.documentElement.scrollWidth > innerWidth, parkEnd: park.bottom,
                trayTop: tray.top, trayEnd: tray.bottom, navTop: document.querySelector('nav').getBoundingClientRect().top }
        })()`)
        assert.equal(bounds.overflow, false, width + 'px 가로 넘침')
        assert.ok(bounds.parkEnd <= bounds.trayTop + 1 && bounds.trayEnd <= bounds.navTop, width + 'px 배치 영역 또는 보관함 가려짐')
    }
    await click(moveBridge)
    const bridgePosition = await point(bridge)
    const emptySpot = await point(stage, 0.1, 0.1)
    assert.ok(await evaluate(`document.elementFromPoint(${emptySpot.x}, ${emptySpot.y}) === document.querySelector('${stage}')`))
    for (const type of ['mousePressed', 'mouseReleased']) {
        await command('Input.dispatchMouseEvent', { type, ...emptySpot, button: 'left', clickCount: 1 })
    }
    assert.deepEqual(await point(bridge), bridgePosition, '빈 곳을 클릭하면 선택한 장식이 움직임')
    await command('Emulation.setTouchEmulationEnabled', { enabled: true })
    await tap(stage, 0.1, 0.1)
    await command('Emulation.setTouchEmulationEnabled', { enabled: false })
    assert.deepEqual(await point(bridge), bridgePosition, '빈 곳을 터치하면 선택한 장식이 움직임')
    assert.ok(await evaluate('document.querySelector("header details + button").disabled'), '빈 곳을 눌렀을 때 저장할 변경이 생김')
    await evaluate(`document.querySelector('${moveBridge}').focus()`)
    await pressKey('ArrowLeft')
    const unsavedX = await evaluate(`document.querySelector('${bridge}').style.left`)
    console.log('PASS: 작은 화면과 큰 화면에서 공원·보관함·탭바가 겹치지 않음')
    await click('nav a[href="/"]')
    // 저장하지 않은 이동이 있으면 "저장하시겠습니까?" → 아니오 (홈에는 저장된 위치 그대로)
    await waitText('저장하시겠습니까?')
    assert.equal(await evaluate('location.pathname'), '/decorate', '답하기 전에 화면을 떠나면 안 됨')
    await clickText('아니오')
    await waitText('탐험 시작')
    await waitFor(() => evaluate(`Boolean(document.querySelector('div${bridge}'))`), '게임 홈 장식 미반영')
    assert.notEqual(await evaluate(`document.querySelector('${bridge}').style.left`), unsavedX)
    assert.deepEqual(await evaluate('JSON.parse(localStorage.getItem("photoquest.customization"))'), saved)
    assert.equal(await evaluate('document.querySelectorAll("[data-equipped]").length'), 3)
    assert.equal(await evaluate(`(async () => (await import('/src/lib/coins.js')).getCoins())()`), 35)   // 홈에 처음 들어와 첫 방문 기념 10코인 (2026-11-26 회의)
    console.log('PASS: 게임 홈에 저장한 장식·착용 반영, 꾸미기 추가 코인 차감 없음')

    await command('Page.navigate', { url: origin + '/shop/rose-pin' })
    await waitText('입어보는 중')
    assert.deepEqual(await evaluate('[...document.querySelectorAll("[data-equipped]")].map(img => img.dataset.equipped)'), ['explorer-vest', 'explorer-hat', 'rose-pin'])
    assert.equal(await evaluate('document.querySelector("main section button:disabled").textContent'), '보유 중')
    await clickText('상점으로')
    await waitText('호야 꾸미기')
    assert.equal(await evaluate('location.pathname'), '/shop')
    assert.deepEqual(await evaluate('JSON.parse(localStorage.getItem("photoquest.customization"))'), saved)
    await command('Page.navigate', { url: origin + '/shop/lake-bridge' })
    await waitText('호수 다리 미니어처')
    await clickText('목록으로')
    await waitFor(() => evaluate('location.pathname === "/shop" && Boolean(document.querySelector("main ul"))'), '직접 연 장식의 목록 복귀 실패')
    assert.deepEqual(await shopIds(), landmarkOrder)
    const beforeUnknown = await evaluate('performance.timeOrigin')
    await command('Page.navigate', { url: origin + '/shop/unknown-item' })
    await waitFor(() => evaluate(`performance.timeOrigin !== ${beforeUnknown} && location.pathname === "/shop" && Boolean(document.querySelector("main ul"))`), '알 수 없는 상품의 목록 복귀 실패')
    console.log('PASS: 직접 연 상세에서 중복 구매 방지·미리보기 후 착장 보존, 없는 상품의 목록 복귀')

    // 남은 35코인(첫 방문 기념 10 포함)에 65코인을 더해 100 → 70 구매를 확인한다.
    await evaluate(`import('/src/lib/coins.js').then(m => m.earnCoins({ amount: 65, label: '테스트' }))`)
    await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
    await command('Emulation.setDeviceMetricsOverride', { width: 360, height: 640, deviceScaleFactor: 1, mobile: true })
    const catalog = 'document.querySelector("main ul")'
    await evaluate(`${catalog}.scrollTop = ${catalog}.scrollHeight`)
    assert.ok(await evaluate(`${catalog}.scrollTop > 0`))
    await click('button[data-item-id="straw-hat"]')
    await waitText('구매하면 70코인이 남아요.')
    const walletBefore = await evaluate('localStorage.getItem("photoquest.coins")')
    await clickText('30코인으로 구매')
    await waitText('구매할까요?')
    const [shopColor, shopBlur] = await backdrop()
    assert.notEqual(shopColor, clearBackdrop[0])
    assert.notEqual(shopBlur, clearBackdrop[1])
    assert.deepEqual(await evaluate(`[...document.querySelectorAll('[role="dialog"] dt, [role="dialog"] dd')].map(e => e.textContent)`),
        ['밀짚모자', '30코인', '구매 후 남는 코인', '70코인'])
    await pressKey('Tab', 8)
    assert.equal(await evaluate('document.activeElement.textContent'), '구매하기')
    await pressKey('Tab')
    assert.equal(await evaluate('document.activeElement.textContent'), '취소')
    await pressKey('Escape')
    assert.equal(await evaluate('document.querySelector(\'[role="dialog"]\') === null'), true)
    await clickText('30코인으로 구매')
    await clickText('취소')
    assert.equal(await evaluate('location.pathname'), '/shop/straw-hat')
    assert.equal(await evaluate('localStorage.getItem("photoquest.coins")'), walletBefore)
    await clickText('30코인으로 구매')
    await evaluate(`(() => {
        const write = Storage.prototype.setItem
        Storage.prototype.setItem = function(key, value) {
            if (key !== 'photoquest.coins') return write.call(this, key, value)
            Storage.prototype.setItem = write
            throw new Error('테스트용 저장 실패')
        }
    })()`)
    await clickText('구매하기')
    await waitText('코인을 저장하지 못했어요.')
    assert.equal(await evaluate('localStorage.getItem("photoquest.coins")'), walletBefore)

    await clickText('30코인으로 구매')
    const balances = await confirmAndReadBalances(70)
    assert.ok(balances.some(n => n > 70 && n < 100), '목록에서 차감 애니메이션이 보이지 않음')
    assert.equal(balances.at(-1), 70)
    assert.equal(await evaluate(`${catalog}.scrollTop`), 0)
    assert.equal(await evaluate(`document.querySelector('button[data-item-id="straw-hat"]').disabled`), true)
    assert.equal(await evaluate(`import('/src/lib/coins.js').then(m => m.getCoinHistory().filter(e => e.itemId === 'straw-hat').length)`), 1)

    await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    await clickText('공원 장식')
    await click('button[data-item-id="flower-bed"]')
    await clickText('20코인으로 구매')
    const reducedBalances = await confirmAndReadBalances(50)
    assert.deepEqual([...new Set(reducedBalances)], [50])
    assert.equal(await evaluate(`import('/src/lib/coins.js').then(m => m.getCoins())`), 50)
    console.log('PASS: 구매 확인·취소·저장 실패·중복 클릭, 목록에서 코인 차감 애니메이션 및 동작 줄이기')

    // 이 브라우저에서만 각 탭에 30종을 더해 실제 상품 카드가 여러 화면을 채우도록 한다.
    await clickText('호야 꾸미기')
    await evaluate(`import('/src/lib/items.js').then(({ items }) => {
        for (const id of ['straw-hat', 'bench']) {
            const item = items.find(item => item.id === id)
            for (let i = 0; i < 30; i++) items.push({ ...item, id: id + '-test-' + i, price: 100 + i })
        }
    })`)
    await command('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 })
    for (const tab of ['공원 장식', '호야 꾸미기']) {
        await clickText(tab)
        const start = await evaluate(`(() => {
            const list = ${catalog}
            const box = list.getBoundingClientRect()
            return { x: box.x + box.width / 2, y: box.y + box.height / 2,
                top: list.scrollTop, end: list.scrollHeight - list.clientHeight, height: list.clientHeight }
        })()`)
        assert.equal(start.top, 0, tab + ' 첫 상품부터 표시')
        assert.ok(start.height > 0 && start.end > start.height, tab + ' 긴 목록')
        await command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: start.x, y: start.y + 50 }] })
        await command('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: start.x, y: start.y - 50 }] })
        await command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await waitFor(() => evaluate(`${catalog}.scrollTop > 0`), tab + ' 터치 스크롤 실패')
        // 터치 관성 중에는 첫 휠 입력이 멈춤 동작으로 소비될 수 있다.
        await waitFor(async () => {
            if (await evaluate(`Math.abs(${catalog}.scrollTop - ${start.end}) <= 1`)) return true
            await command('Input.dispatchMouseEvent', { type: 'mouseWheel', x: start.x, y: start.y, deltaX: 0, deltaY: start.end + 10 })
            return false
        }, tab + ' 스크롤 끝 도달 실패')
        const end = await evaluate(`(() => {
            const list = ${catalog}
            const button = list.lastElementChild.querySelector('button')
            const box = button.getBoundingClientRect()
            const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
            return { pageY: scrollY, pageHeight: document.documentElement.scrollHeight, viewport: innerHeight,
                listBottom: list.getBoundingClientRect().bottom, navTop: document.querySelector('nav').getBoundingClientRect().top,
                hitId: hit?.closest('button')?.dataset.itemId, lastId: button.dataset.itemId }
        })()`)
        assert.equal(end.pageY, 0)
        assert.ok(end.pageHeight <= end.viewport + 1, tab + ' 페이지 높이 ' + end.pageHeight + ' / ' + end.viewport)
        assert.ok(end.listBottom <= end.navTop, tab + ' 목록 하단 ' + end.listBottom + ' / 탭바 상단 ' + end.navTop)
        assert.equal(end.hitId, end.lastId, tab + ' 마지막 상품 선택')
        await click('main ul li:last-child button')
        await waitFor(() => evaluate('location.pathname === ' + JSON.stringify('/shop/' + end.lastId)), '마지막 상품 상세 이동 실패')
        await clickText('목록으로')
        await waitFor(() => evaluate(`Math.abs(${catalog}?.scrollTop - ${start.end}) <= 1`), '목록 위치 복원 실패')
    }
    await clickText('옷')
    assert.ok(await evaluate(`${catalog}.scrollTop === 0 && ${catalog}.scrollHeight === ${catalog}.clientHeight`), '한 줄 필터 결과')
    await clickText('전체')
    assert.equal(await evaluate(`${catalog}.scrollTop`), 0, '필터 변경 후 첫 상품부터 표시')
    console.log('PASS: 긴 상점 목록 두 탭의 독립 스크롤, 마지막 상품 선택·복귀, 짧은 필터 결과')

    await clickText('공원 장식')
    await buyItem('peace-gate', 30)
    await command('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 1, mobile: true })
    await click('nav a[href="/decorate"]')
    await waitFor(() => evaluate(`Boolean(document.querySelector('[aria-label="꾸미기 도구"]'))`), '꾸미기 도구 열기 실패')
    const shelf = '[aria-label="보유 아이템"]'
    assert.ok(await evaluate(`(() => {
        const row = document.querySelector('${shelf}')
        return row.scrollWidth > row.clientWidth && row.clientHeight === row.offsetHeight &&
            getComputedStyle(row).scrollbarWidth === 'none' && row.querySelector('img').getBoundingClientRect().height >= 48
    })()`))
    await dragBetween(await point(shelf, 0.85), await point(shelf, 0.15), true)
    await waitFor(() => evaluate(`(() => {
        const row = document.querySelector('${shelf}')
        return row.scrollLeft > 0 && row.lastElementChild.getBoundingClientRect().right <= row.getBoundingClientRect().right + 1
    })()`), '가로 스와이프로 마지막 보유 아이템까지 볼 수 없음')
    assert.equal(await evaluate('document.querySelectorAll("[data-landmark]").length'), 1)
    console.log('PASS: 작은 화면의 큰 아이템 그림, 스크롤바 없이 가로 스와이프')

    await command('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true })
    await click('button[data-item-id="lake-bridge"]')
    await click('button[aria-label="호수 다리 배치 해제"]')
    await click('button[data-item-id="flower-bed"]')
    const flower = '[data-landmark="flower-bed"]'
    await evaluate('document.fonts.ready.then(() => true)')
    const hoyaFeet = await point('[aria-label="호야 착용 미리보기"]', 0.46, 1)
    const overlap = { x: hoyaFeet.x, y: hoyaFeet.y - 10 }
    const flowerWidth = await evaluate(`document.querySelector('${flower}').getBoundingClientRect().width`)
    // 꽃밭 그림 가운데에서 흙 아랫선까지 원화 기준 27px. 발보다 5px 위/아래에 놓는다.
    const centerY = hoyaFeet.y - flowerWidth * 27 / 110
    const behind = { x: hoyaFeet.x, y: centerY - 5 }
    const front = { x: hoyaFeet.x, y: centerY + 5 }
    await command('Emulation.setTouchEmulationEnabled', { enabled: true })
    const touch = (type, position) => command('Input.dispatchTouchEvent', { type, touchPoints: position ? [position] : [] })
    await touch('touchStart', await point(flower))
    await touch('touchMove', behind)
    await waitFor(async () => Math.abs((await point(flower)).y - behind.y) < 1, '꽃밭이 발 뒤쪽으로 이동하지 않음')
    assert.deepEqual(await artOrderAt(overlap), ['hoya', 'flower-bed'], '선택한 꽃밭이 호야 뒤에 놓이지 않음')
    await touch('touchMove', front)
    await waitFor(async () => (await artOrderAt(overlap))[0] === 'flower-bed', '드래그 중 발 앞에서 순서가 바뀌지 않음')
    await touch('touchMove', behind)
    await touch('touchEnd')
    await command('Emulation.setTouchEmulationEnabled', { enabled: false })
    const grip = await point('[aria-label="꽃밭 오른쪽 아래 모서리 크기 조절"]')
    await dragBetween(grip, { x: grip.x + 28, y: grip.y + 21 }, true)
    assert.deepEqual(await artOrderAt(overlap), ['flower-bed', 'hoya'], '크기를 키운 꽃밭이 발 앞에 놓이지 않음')
    await dragBetween(await point(flower), { x: behind.x, y: behind.y - 10 })
    await clickText('저장')
    await waitFor(() => evaluate(`document.querySelector('${savedDialog}')?.contains(document.activeElement)`), '공원 장식 저장 완료 팝업 포커스 누락')
    await pressKey('Escape')
    await waitFor(() => evaluate(`!document.querySelector('${dialog}') && location.pathname === '/decorate'`), 'Esc로 닫은 뒤 꾸미기 화면 이탈')
    await click('button[data-item-id="bench"]')
    const benchStart = await waitFor(async () => {
        const start = await point(bench)
        const ready = await evaluate(`document.elementFromPoint(${start.x}, ${start.y})?.getAttribute('aria-label') === '공원 벤치 이동'`)
        return ready && start
    }, '배치한 벤치를 드래그할 수 없음')
    await dragBetween(benchStart, { x: hoyaFeet.x, y: hoyaFeet.y - flowerWidth * 25 / 110 - 2 })
    await waitFor(async () => (await artOrderAt(overlap)).includes('bench'), '호야 앞뒤 순서를 검사할 위치까지 벤치가 이동하지 않음')
    await click('button[data-item-id="flower-bed"]')
    assert.deepEqual(await artOrderAt(overlap), ['hoya', 'bench', 'flower-bed'], '뒤쪽 꽃밭을 선택하면 앞의 벤치가 가려짐')
    await clickText('저장')
    await waitFor(() => evaluate(`Boolean(document.querySelector('${savedDialog} button'))`), '공원 장식 저장 확인 버튼 누락')
    assert.equal(await evaluate('location.pathname'), '/decorate')
    await click(savedDialog + ' button')
    await waitText('탐험 시작')
    assert.equal(await evaluate('location.pathname'), '/', '공원 장식 저장 확인 후 홈 이동 실패')
    const homeLoad = await evaluate('performance.timeOrigin')
    await command('Page.reload')
    await waitFor(() => evaluate(`performance.timeOrigin !== ${homeLoad} && Boolean(document.querySelector('${flower}'))`), '홈에 꽃밭 복원 실패')
    await evaluate('document.fonts.ready.then(() => true)')
    assert.deepEqual(await artOrderAt(overlap), ['hoya', 'bench', 'flower-bed'], '홈에서 저장한 장식의 앞뒤가 달라짐')
    console.log('PASS: 꽃밭의 바닥과 호야의 발 위치에 따른 드래그·크기 조절·저장 후 그리기 순서')
} finally {
    socket?.close()
    if (chrome && chrome.exitCode === null) {
        chrome.kill()
        await new Promise((resolve) => {
            chrome.once('exit', resolve)
            setTimeout(resolve, 2000)
        })
    }
    await server.close()
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {})
}
