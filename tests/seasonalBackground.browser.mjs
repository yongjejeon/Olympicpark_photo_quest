// 선택 실행: node tests/seasonalBackground.browser.mjs
// 설치된 Chrome의 임시 프로필 + 임시 개발 서버에서 실제 UI를 검증한다.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'vite'
import { finishGuide } from './tutorial.flow.mjs'

const chromePaths = {
    darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    win32: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
}
const chromePath = process.env.CHROME_PATH || chromePaths[process.platform] || '/usr/bin/google-chrome'
assert.ok(existsSync(chromePath), 'CHROME_PATH에 설치된 Chrome 실행 파일을 지정해 주세요.')
const profile = await mkdtemp(join(tmpdir(), 'photoquest-season-'))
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
    await waitFor(() => evaluate('Boolean(document.querySelector(' + JSON.stringify(selector) + '))'), '요소 없음: ' + selector)
    await evaluate('document.querySelector(' + JSON.stringify(selector) + ').click()')
}

async function tap(selector) {
    const point = await waitFor(() => evaluate(`(() => {
        const button = document.querySelector(${JSON.stringify(selector)})
        if (!button) return null
        const rect = button.getBoundingClientRect()
        const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2
        return button.contains(document.elementFromPoint(x, y)) ? { x, y } : null
    })()`), '화면에서 누를 수 없음: ' + selector)
    for (const type of ['mousePressed', 'mouseReleased']) {
        await command('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 })
    }
}

async function selectBackground(id) {
    await tap(`header details[open] button[data-background-option="${id}"]`)
    await waitFor(() => evaluate(`document.querySelector('[data-park-background]')?.dataset.parkBackground === ${JSON.stringify(id)} && !document.querySelector('header details[open]')`), '공원 배경 미리보기 실패: ' + id)
}

async function saveAndReturnHome(id) {
    await clickText('저장')
    await waitText('꾸미기를 저장했어요!')
    assert.equal(await evaluate('location.pathname'), '/decorate')
    await clickText('확인')
    await waitFor(() => evaluate(`location.pathname === '/' && document.querySelector('[data-park-background]')?.dataset.parkBackground === ${JSON.stringify(id)}`), '저장한 배경으로 홈 복귀 실패: ' + id)
}

async function clickText(label) {
    await waitFor(() => evaluate(`[...document.querySelectorAll('button')].some(button => button.innerText.trim() === ${JSON.stringify(label)})`), '버튼 없음: ' + label)
    await evaluate(`[...document.querySelectorAll('button')].find(button => button.innerText.trim() === ${JSON.stringify(label)}).click()`)
}

async function shopIds() {
    return evaluate('[...document.querySelectorAll("main ul button")].map(button => button.dataset.itemId)')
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
    const seasons = ['spring', 'summer', 'autumn', 'winter']
    const purchasableSeasons = ['spring', 'autumn', 'winter']
    for (const season of seasons) assert.ok(existsSync('src/assets/images/bg-park-' + season + '.jpg'), season + ' 배경 에셋 누락')
    await command('Page.navigate', { url: origin + '/decorate' })
    await finishGuide(evaluate, waitText)
    await waitText('방문 기념 10코인!')
    await clickText('받기')
    await waitText('공원 배경')
    await tap('header summary')
    assert.deepEqual(await evaluate('[...document.querySelectorAll("[data-background-option]")].map(e => e.dataset.backgroundOption)'), ['default'])
    assert.equal(await evaluate('document.querySelector("[data-park-background]").dataset.parkBackground'), 'default')
    assert.ok(await evaluate('document.querySelector("[data-park-background]").style.backgroundImage.includes("bg-park-summer.jpg")'))
    await waitText('푸르른 여름 공원')
    await waitText('다른 계절은 상점에서 구매할 수 있어요.')
    await command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape' })
    assert.equal(await evaluate('document.querySelector("header details").open'), false)

    await click('nav a[href="/shop"]')
    await clickText('공원 배경')
    assert.deepEqual(await shopIds(), purchasableSeasons.map(season => 'background-' + season))
    const art = await evaluate('[...document.querySelectorAll("main [data-background-art]")].map(e => ({ id: e.dataset.backgroundArt, image: e.style.backgroundImage }))')
    for (const entry of art) {
        assert.ok(entry.image.includes('bg-park-summer.jpg'), '여름 기본 배경 대체 레이어 없음')
        assert.ok(entry.image.includes('bg-park-' + entry.id.slice(11) + '.jpg'), '계절별 이미지 URL 누락')
    }
    for (const season of seasons) {
        assert.deepEqual(await evaluate(`(async () => {
            const img = new Image()
            img.src = '/src/assets/images/bg-park-${season}.jpg'
            await img.decode()
            return [img.naturalWidth, img.naturalHeight]
        })()`), [864, 1536])
    }
    console.log('PASS: 무료 여름 기본 배경 및 판매 상품 3종, 4개 이미지 디코딩')

    await click('button[data-item-id="background-winter"]')
    await waitText('코인이 부족해요.')
    assert.ok(!(await evaluate('[...document.querySelectorAll("main button")].some(e => e.innerText === "100코인으로 구매")')))
    await clickText('목록으로')
    await waitFor(() => evaluate('location.pathname === "/shop"'), '상점 목록 복귀 실패')
    await evaluate(`(async () => {
        const { earnCoins } = await import('/src/lib/coins.js')
        const { purchaseItem } = await import('/src/lib/items.js')
        const { getCustomization, saveCustomization, placeLandmark, equipItem } = await import('/src/lib/customization.js')
        earnCoins({ amount: 500, label: '테스트' })
        await purchaseItem('bench')
        await purchaseItem('straw-hat')
        let state = getCustomization()
        const { getOwnedItems } = await import('/src/lib/items.js')
        state = placeLandmark(state, 'bench', { x: 35, y: 71, scale: 1.4 }, getOwnedItems())
        state = equipItem(state, 'hat', 'straw-hat', getOwnedItems())
        saveCustomization(state)
        return true
    })()`)
    await click('button[data-item-id="background-spring"]')
    await waitText('100코인으로 구매')
    assert.ok(await evaluate('Boolean(document.querySelector(\'[data-background-art="background-spring"]\'))'))
    await clickText('100코인으로 구매')
    await waitText('구매할까요?')
    await clickText('취소')
    assert.equal(await evaluate(`import('/src/lib/coins.js').then(m => m.getCoins())`),460)
    await clickText('100코인으로 구매')
    await clickText('구매하기')
    await waitFor(() => evaluate('location.pathname === "/shop" && document.querySelector(\'button[data-item-id="background-spring"]\')?.disabled'), '봄 배경 구매 실패')
    await buyItem('background-winter',100)
    await buyItem('background-autumn',100)
    assert.equal(await evaluate(`import('/src/lib/coins.js').then(m => m.getCoins())`),160)
    console.log('PASS: 코인 부족, 구매 취소, 실제 구매 및 보유 표시')

    await click('nav a[href="/decorate"]')
    await clickText('호야 꾸미기')
    await tap('header summary')
    assert.deepEqual(await evaluate('[...document.querySelectorAll("[data-background-option]")].map(e => e.dataset.backgroundOption)'), ['default','background-spring','background-autumn','background-winter'])
    await selectBackground('background-autumn')
    await click('nav a[href="/"]')
    // 저장하지 않고 떠나면 "저장하시겠습니까?" → 아니오 (미리보기는 버려진다)
    await waitText('저장하시겠습니까?')
    await clickText('아니오')
    await waitFor(() => evaluate('location.pathname === "/" && !document.querySelector("header summary")'), '편집 종료 실패')
    assert.equal(await evaluate('document.querySelector("[data-park-background]").dataset.parkBackground'), 'default')

    await click('nav a[href="/decorate"]')
    await tap('header summary')
    await selectBackground('background-spring')
    assert.ok(await evaluate('document.querySelector("[data-park-background]").style.backgroundImage.includes("bg-park-spring.jpg")'))
    assert.equal(await evaluate('JSON.parse(localStorage.getItem("photoquest.customization")).backgroundId'), null)
    await saveAndReturnHome('background-spring')
    assert.ok(await evaluate('Boolean(document.querySelector(\'[data-landmark="bench"]\'))'))
    assert.ok(await evaluate('Boolean(document.querySelector(\'[data-equipped="straw-hat"]\'))'))
    await command('Page.reload')
    await waitFor(() => evaluate('document.querySelector("[data-park-background]")?.dataset.parkBackground === "background-spring"'), '새로고침 복원 실패')
    await click('nav a[href="/me"]')
    await waitFor(() => evaluate('location.pathname === "/me" && document.querySelector("[data-park-background]")?.dataset.parkBackground === "background-spring"'), '마이페이지 공통 배경 반영 실패')
    console.log('PASS: 미리보기/저장 분리, 게임 홈 및 다른 공통 화면 반영, 장식·착용 보존, 새로고침 복원')

    await click('nav a[href="/decorate"]')
    await tap('header summary')
    await selectBackground('background-winter')
    await saveAndReturnHome('background-winter')
    await click('nav a[href="/decorate"]')
    await tap('header summary')
    await selectBackground('default')
    assert.equal(await evaluate('JSON.parse(localStorage.getItem("photoquest.customization")).backgroundId'), 'background-winter')
    await saveAndReturnHome('default')
    const saved = await evaluate('JSON.parse(localStorage.getItem("photoquest.customization"))')
    assert.equal(saved.backgroundId, null)
    assert.deepEqual(saved.home.bench, { x: 35, y: 71, scale: 1.4 })
    assert.equal(saved.character.hat, 'straw-hat')
    assert.equal(await evaluate(`import('/src/lib/coins.js').then(m => m.getCoins())`), 160)
    assert.ok(await evaluate('document.querySelector("[data-park-background]").style.backgroundImage.includes("bg-park-summer.jpg")'))

    await click('nav a[href="/decorate"]')
    await tap('header summary')
    for (const width of [320,375,390,430]) {
        await command('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true })
        await sleep(100)
        assert.equal(await evaluate('document.documentElement.scrollWidth <= window.innerWidth'), true, width + 'px 꾸미기 가로 넘침')
        assert.equal(await evaluate('getComputedStyle(document.querySelector("[data-park-background]")).position'), 'fixed')
        assert.ok(await evaluate(`(() => {
            const picker = document.querySelector('header summary').getBoundingClientRect()
            const save = document.querySelector('header details + button').getBoundingClientRect()
            const options = document.querySelector('header details [role="group"]').getBoundingClientRect()
            return picker.left < innerWidth / 2 && picker.right <= save.left && Math.abs(picker.top - save.top) <= 1
                && options.left === picker.left && options.right <= innerWidth
        })()`), width + 'px에서 왼쪽 위 배경 선택과 저장 버튼 배치')
    }
    await click('nav a[href="/shop"]')
    await clickText('공원 배경')
    for (const width of [320,375,390,430]) {
        await command('Emulation.setDeviceMetricsOverride', { width, height: 640, deviceScaleFactor: 1, mobile: true })
        await sleep(100)
        assert.equal(await evaluate('document.documentElement.scrollWidth <= window.innerWidth'), true, width + 'px 상점 가로 넘침')
        assert.equal(await evaluate('getComputedStyle(document.querySelector("main ul")).overflowY'), 'auto')
    }
    console.log('PASS: 겨울 변경, 기본 배경 복원, 추가 차감 없음, 320/375/390/430px 반응형 및 고정 배경·목록 스크롤')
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
