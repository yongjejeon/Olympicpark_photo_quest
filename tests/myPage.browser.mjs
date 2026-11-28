// 선택 실행: node tests/myPage.browser.mjs
// 설치된 Chrome의 임시 프로필 + 임시 개발 서버에서 실제 UI를 검증한다.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'vite'
import { clickGuideButton, finishGuide } from './tutorial.flow.mjs'
import missions from '../data/missions.json' with { type: 'json' }
import { isPlayableMission } from '../src/lib/missionSelection.js'

// 게임에 쓰는 확정 미션 수 (라벨링으로 바뀔 수 있어서 데이터에서 센다)
const PLAYABLE = missions.filter(isPlayableMission).length

const chromePath = process.env.CHROME_PATH || (process.platform === 'win32'
    ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
    : '/usr/bin/google-chrome')
assert.ok(existsSync(chromePath), 'CHROME_PATH에 설치된 Chrome 실행 파일을 지정해 주세요.')
const profile = await mkdtemp(join(tmpdir(), 'photoquest-ui-'))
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
    await command('Emulation.setGeolocationOverride', { latitude: 37.52, longitude: 127.12, accuracy: 10 })
    await command('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true })
    await command('Page.navigate', { url: origin })
    await waitText('START')
    await click('button')
    await waitText('이용 약관 동의')
    await evaluate(`[...document.querySelectorAll('label')].filter(label => label.innerText.includes('(필수)')).forEach(label => label.click())`)
    await click('button')
    await command('Browser.grantPermissions', { origin, permissions: ['geolocation'] })
    await waitText('1 / 5')
    const balance = () => evaluate("import('/src/lib/coins.js').then(m => m.getCoins())")
    assert.equal(await balance(), 0)
    assert.equal(await evaluate('document.querySelectorAll(\'[aria-label="첫 방문 기념 코인"]\').length'), 0)
    const homePhoto = await evaluate('document.querySelector(\'[aria-label="오늘의 사진 미션 보러 가기"] img\').src')
    const historyLength = await evaluate('history.length')
    await clickGuideButton(evaluate, '탐험 시작')
    await waitFor(() => evaluate(`location.pathname === '/game'
        && !!document.querySelector('[aria-label="미션 사진 크게 보기"]')
        && !document.querySelector('[aria-label="호야의 탐험 가이드"]')`), '말풍선보다 실제 미션 화면이 먼저 보여야 함')
    await waitText('2 / 5')
    assert.equal(await evaluate('document.querySelector(\'img[alt="이번 미션의 옛 올림픽공원 사진"]\').src'), homePhoto)
    await command('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 1, mobile: true })
    await evaluate('document.fonts.ready.then(() => true)')
    const missionLayout = () => evaluate(`(() => {
        const rect = node => {
            const { x, y, width, height } = node.getBoundingClientRect()
            return [x, y, width, height].map(Math.round)
        }
        return {
            bubbleHeight: document.querySelector('[role="dialog"] section:not([aria-hidden])').getBoundingClientRect().height,
            content: [...document.querySelectorAll('main section, main h1, [aria-label="미션 사진 크게 보기"], main button, [data-tour-action], nav')].map(rect),
        }
    })()`)
    const firstLine = await missionLayout()
    assert.deepEqual(await evaluate(`(() => {
        const shade = getComputedStyle(document.querySelector('.park-guide-dim'), '::before')
        return [shade.position, shade.backgroundColor, shade.pointerEvents, shade.width, shade.height]
    })()`), ['fixed', 'rgba(21, 24, 27, 0.54)', 'none', '320px', '568px'])
    await clickGuideButton(evaluate, '다음으로')
    await waitText('2번째 문장, 전체 4문장')
    await waitFor(() => evaluate(`(() => {
        const line = document.querySelector('.park-guide-sentence')
        return getComputedStyle(line.firstElementChild).opacity === '1' && getComputedStyle(line.lastElementChild).opacity === '0'
    })()`), '현재 문장의 글자가 순서대로 나타나야 함')
    const secondLine = await missionLayout()
    assert.ok(secondLine.bubbleHeight > firstLine.bubbleHeight)
    assert.deepEqual(secondLine.content, firstLine.content, '말풍선이 커져도 미션 사진과 버튼의 위치와 크기 유지')
    await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    assert.ok(await evaluate(`[...document.querySelectorAll('.park-guide-sentence > span')].every(letter => {
        const style = getComputedStyle(letter)
        return style.animationName === 'none' && style.opacity === '1'
    })`), '동작 줄이기에서는 전체 문장을 즉시 표시')
    await command('Emulation.setEmulatedMedia', { features: [] })
    await waitFor(() => evaluate(`(() => {
        const guide = document.querySelector('[role="dialog"]')
        const bubble = guide.getBoundingClientRect()
        const title = document.querySelector('main h1').getBoundingClientRect()
        const photo = document.querySelector('[aria-label="미션 사진 크게 보기"]').getBoundingClientRect()
        const hint = [...document.querySelectorAll('main button')].find(button => button.textContent === '힌트 보기').getBoundingClientRect()
        const shoot = document.querySelector('a[href="/game/shoot"]').getBoundingClientRect()
        return guide.scrollHeight <= guide.clientHeight + 1 && document.documentElement.scrollWidth <= innerWidth
            && bubble.bottom <= title.top && title.bottom <= photo.top && photo.height > 0 && photo.bottom <= hint.top
            && hint.bottom <= shoot.top && shoot.bottom <= document.querySelector('nav').getBoundingClientRect().top
            && document.elementFromPoint(shoot.x + shoot.width / 2, shoot.y + shoot.height / 2)?.getAttribute('aria-label') === '촬영하러 가기'
    })()`), '320×568에서 말풍선이 미션 제목·사진·힌트를 가리지 않고 촬영 버튼을 누를 수 있어야 함')
    await command('Emulation.setDeviceMetricsOverride', { width: 320, height: 420, deviceScaleFactor: 1, mobile: true })
    await command('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 160, y: 310, deltaX: 0, deltaY: 300 })
    await waitFor(() => evaluate(`(() => {
        const photo = document.querySelector('[aria-label="미션 사진 크게 보기"]').getBoundingClientRect()
        const shoot = document.querySelector('[data-tour-action]').getBoundingClientRect()
        return photo.height >= 96 && document.querySelector('.park-tour-layout').scrollTop > 0
            && document.elementFromPoint(shoot.x + shoot.width / 2, shoot.y + shoot.height / 2)?.getAttribute('aria-label') === '촬영하러 가기'
    })()`), '세로 420px에서는 사진 크기를 유지하고 촬영 버튼까지 스크롤')
    const duringTour = await evaluate('performance.timeOrigin')
    await command('Page.reload')
    await waitFor(() => evaluate(`performance.timeOrigin !== ${duringTour} && !!document.querySelector('[aria-label="호야의 탐험 가이드"]')`), '새로고침 후 안내 복원')
    assert.equal(await evaluate('location.pathname'), '/game')
    await waitText('2번째 문장, 전체 4문장')
    assert.equal(await evaluate('localStorage.getItem("photoquest.currentMissionId")'), null)
    await command('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true })
    await clickGuideButton(evaluate, '이전')
    await waitText('1번째 문장, 전체 4문장')
    await clickGuideButton(evaluate, '이전')
    await waitText('2번째 문장, 전체 2문장')
    await clickGuideButton(evaluate, '이전')
    await finishGuide(evaluate, waitText)
    await waitText('방문 기념 10코인!')
    assert.equal(await evaluate('location.pathname'), '/')
    assert.equal(await evaluate(`document.querySelector('[role="dialog"] p').innerText`),
        '올림픽공원 탐험을 시작해 볼까요?\n사진 속 장소를 찾으면 코인을 더 받아요.')
    assert.ok(await evaluate(`!!document.querySelector('[inert] nav a[href="/"][aria-current="page"]')`), '보상 뒤의 홈은 보이지만 조작할 수 없어야 함')
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-park-greeting]')).visibility`), 'visible')
    assert.match(await evaluate(`getComputedStyle(document.querySelector('[role="dialog"]').parentElement).backdropFilter`), /blur\(/)
    assert.equal(await balance(), 0)
    assert.deepEqual(await evaluate("import('/src/lib/records.js').then(m => m.getDiaryMissionIds())"), [])
    assert.deepEqual(await evaluate("import('/src/lib/items.js').then(m => m.getOwnedItems())"), [])
    assert.equal(await evaluate('history.length'), historyLength)
    const beforeReload = await evaluate('performance.timeOrigin')
    await command('Page.reload')
    await waitFor(() => evaluate(`performance.timeOrigin !== ${beforeReload} && !!document.querySelector('[aria-label="첫 방문 기념 코인"]')`), '수령 전에 다시 열면 코인 받기 화면이 보여야 함')
    assert.equal(await balance(), 0)
    await clickGuideButton(evaluate, '받기')
    await waitFor(() => evaluate(`!document.querySelector('[role="dialog"]') && !!document.querySelector('a[aria-label="탐험 코인 10개, 내역 보기"]')`), '수령 후 홈에 10코인 표시')
    assert.equal(await balance(), 10)
    await click('nav a[href="/me"]')
    await waitText('이날의 탐험 기록이 없어요.')
    await command('Page.navigate', { url: origin + '/me?date=2026-11-24' })
    await waitText('탐험 가이드 다시 보기')
    await evaluate(`[...document.querySelectorAll('button')].find(button => button.textContent === '탐험 가이드 다시 보기').click()`)
    await waitText('1 / 5')
    await clickGuideButton(evaluate, '다음으로')
    await waitText('2번째 문장, 전체 2문장')
    await clickGuideButton(evaluate, '다음으로')
    await waitText('2 / 5')
    await clickGuideButton(evaluate, '닫기')
    await waitText('탐험 가이드 다시 보기')
    assert.equal(await evaluate('location.pathname + location.search'), '/me?date=2026-11-24')
    await command('Page.navigate', { url: origin + '/me' })
    await waitText('탐험 가이드 다시 보기')
    const savedMission = await evaluate('localStorage.getItem("photoquest.currentMissionId")')
    await evaluate(`[...document.querySelectorAll('button')].find(button => button.textContent === '탐험 가이드 다시 보기').click()`)
    await finishGuide(evaluate, waitText)
    await waitFor(() => evaluate(`location.pathname === '/me' && !document.querySelector('[role="dialog"]')`), '사진일기 안내를 마친 뒤 마이페이지 복귀')
    assert.equal(await balance(), 10)
    assert.equal(await evaluate('localStorage.getItem("photoquest.currentMissionId")'), savedMission)
    // 이전 버전의 사용자는 튜토리얼 완료 표시 없이 방문 코인 내역만 있다.
    await evaluate('localStorage.removeItem("photoquest.tutorialCompleted")')
    console.log('PASS: 실제 다섯 화면 안내·이전·새로고침·마이페이지로 복귀, 완료 후 10코인 한 번 수령')
    assert.match(await evaluate('document.body.innerText'), /0\s*곳/)
    assert.match(await evaluate('document.body.innerText'), /0\s*장/)
    assert.match(await evaluate('document.body.innerText'), /0\s*점/)
    console.log('PASS: 빈 기록 0곳/0장/0점')

    await evaluate(`(async () => {
        const { saveDiary } = await import('/src/lib/records.js')
        const { earnMissionCoins } = await import('/src/lib/coins.js')
        const myPhoto = await (await fetch('/mock/diary/d001.jpg')).blob()
        const entry = { myPhoto, shared: false, location: { lat: 37.52, lng: 127.12 } }
        await saveDiary({ ...entry, missionId: 'm001', score: 84, capturedAt: '2026-11-24T05:32:00Z' })
        await saveDiary({ ...entry, missionId: 'm001', score: 92, capturedAt: '2026-11-24T06:32:00Z' })
        await saveDiary({ ...entry, missionId: 'm003', score: 75, capturedAt: '2026-11-24T15:10:00Z' })
        earnMissionCoins({ missionId: 'm001', score: 84, label: '테스트' })
        return true
    })()`)
    await command('Page.reload')
    await waitText('촬영 1장')
    const body = await evaluate('document.body.innerText')
    assert.match(body, /2\s*곳/)
    assert.match(body, /3\s*장/)
    assert.match(body, /92\s*점/)
    assert.match(body, new RegExp(`2\\s*/\\s*${PLAYABLE}`))
    assert.match(body, /보유 탐험 코인\s*30/)   // 첫 방문 10코인 + 미션 성공 20코인
    assert.match(body, /내 장소 앨범/)
    assert.doesNotMatch(body, /호야와 함께한 공원 모험을 돌아봐요|나만의 올림픽공원 탐험 기록/)
    console.log(`PASS: 실제 IndexedDB·코인 요약 및 확정 미션 ${PLAYABLE}개`)

    await evaluate(`[...document.querySelectorAll('button[aria-label]')].find((button) => button.getAttribute('aria-label').includes('11월 24일') && button.getAttribute('aria-label').includes('탐험 기록 2장')).click()`)
    await waitText('촬영 2장')
    assert.equal(await evaluate("document.querySelectorAll('a[href^=\"/diary/entry/\"]').length"), 2)
    await click('a[href^="/diary/entry/"]')
    await waitText('사진일기 상세')
    await waitText('92점')
    assert.ok(await evaluate('location.pathname.startsWith("/diary/entry/")'))
    await click('a[href^="/me?date="]')
    await waitText('촬영 2장')
    console.log('PASS: 날짜 선택 → 정확한 기록 상세 → 선택 날짜 복원')

    for (const width of [320, 375, 390, 430]) {
        await command('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true })
        await sleep(100)
        assert.equal(await evaluate('document.documentElement.scrollWidth <= window.innerWidth'), true, width + 'px 가로 오버플로')
    }
    await click('button[aria-label="이전 달"]')
    await waitText('2026년 10월')
    await click('button[aria-label="다음 달"]')
    await waitText('2026년 11월')
    await click('a[href="/coins"]')
    await waitText('코인 내역')
    console.log('PASS: 320/375/390/430px 가로 오버플로 없음, 월 이동, 코인 내역 이동')
    if (process.env.MYPAGE_PREVIEW === '1') {
        await command('Page.navigate', { url: origin + '/me?date=2026-11-24' })
        await waitText('촬영 2장')
        await sleep(500)
        const shot = await command('Page.captureScreenshot', { format: 'jpeg', quality: 32, captureBeyondViewport: false })
        console.log('PREVIEW:' + shot.data)
    }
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
