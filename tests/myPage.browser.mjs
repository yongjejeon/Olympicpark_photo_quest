// 선택 실행: node tests/myPage.browser.mjs
// 설치된 Chrome의 임시 프로필 + 임시 개발 서버에서 실제 UI를 검증한다.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'vite'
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
    await command('Browser.grantPermissions', { origin, permissions: ['geolocation'] })
    await command('Emulation.setGeolocationOverride', { latitude: 37.52, longitude: 127.12, accuracy: 10 })
    await command('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true })
    await command('Page.navigate', { url: origin + '/me' })
    await waitText('이날의 탐험 기록이 없어요.')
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
    assert.match(body, /보유 탐험 코인\s*20/)   // 미션 성공 = 고정 20코인 (2026-11-26 회의)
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
