import assert from 'node:assert/strict'

export async function clickGuideButton(evaluate, label) {
    await evaluate(`[...document.querySelectorAll('[role="dialog"] button')].find(button => (button.getAttribute('aria-label') || button.textContent.trim()) === ${JSON.stringify(label)}).click()`)
}

export async function finishGuide(evaluate, waitText) {
    const screens = [
        ['/', '[href="/game"]', '탐험 시작', 2],
        ['/game', '[href="/game/shoot"]', '촬영하러 가기', 4],
        ['/shop', 'section[aria-label="꾸미기 상점"]', '다음으로', 2],
        ['/decorate', '[data-tour-target="items"]', '다음으로', 2],
        ['/diary', 'section[aria-label="사진일기 수첩"]', '가이드 마치기', 2],
    ]
    for (const [index, [path, target, button, count]] of screens.entries()) {
        await waitText(`${index + 1} / ${screens.length}`)
        assert.equal(await evaluate('location.pathname'), path)
        const marker = path === '/game' ? '[data-tour-action]' : '[data-tour-target]'
        assert.ok(await evaluate(`document.querySelector('[inert] ${marker}')?.matches(${JSON.stringify(target)})`), path + ' 실제 화면의 안내 대상')
        assert.equal(await evaluate("getComputedStyle(document.querySelector('.park-tour-frame')).boxShadow !== 'none'"), path !== '/game', path + ' 강조 표시')
        const markedTab = await evaluate(`document.querySelector('.park-guide-tabs a[aria-current="page"]')?.getAttribute('href') ?? null`)
        assert.equal(markedTab, path === '/game' ? null : path, path + ' 하단 탭 강조')
        assert.equal(await evaluate("!!document.querySelector('.park-guide-dim')"), path === '/game')
        if (path === '/diary') {
            await waitText('예시 기록')
            const photos = await evaluate(`Promise.all([...document.querySelectorAll('[data-tour-target] figure img')].filter(img => img.getClientRects().length).map(async img => {
                await img.decode()
                return img.naturalWidth
            }))`)
            assert.ok(photos.length >= 2)
            assert.ok(photos.every(width => width > 0), '내 사진과 시민 기록 예시 표시')
        }
        for (let line = 1; line <= count; line++) {
            await waitText(`${line}번째 문장, 전체 ${count}문장`)
            assert.equal(await evaluate('location.pathname'), path)
            const message = await evaluate('document.querySelector("#park-guide-description [aria-live]").textContent')
            assert.match(message, /^[^.!?\n]+[.!?]$/u, path + ' 한 문장씩 안내')
            assert.deepEqual(await evaluate(`[...document.querySelectorAll('.park-guide-sentence')].map(node => node.textContent)`), [message])
            if (path === '/game' && line === 1) assert.equal(message, '탐험 시작을 눌러서 들어온 화면이야.')
            if (line < count) await clickGuideButton(evaluate, '다음으로')
        }
        await clickGuideButton(evaluate, button)
    }
}
