import assert from 'node:assert/strict'

export async function clickGuideButton(evaluate, label) {
    await evaluate(`[...document.querySelectorAll('[role="dialog"] button')].find(button => button.textContent.trim() === ${JSON.stringify(label)}).click()`)
}

export async function finishGuide(evaluate, waitText) {
    const screens = [
        ['/', '[href="/game"]'],
        ['/game', '[aria-label="미션 사진 크게 보기"]'],
        ['/decorate', '[aria-label="꾸미기 도구"]'],
        ['/shop', '[aria-label="상점 아이템"]'],
        ['/me', '#calendar-title'],
    ]
    for (const [index, [path, target]] of screens.entries()) {
        await waitText(`${index + 1} / ${screens.length}`)
        assert.equal(await evaluate('location.pathname'), path)
        assert.ok(await evaluate(`document.querySelector('[inert] [data-tour-target]')?.matches(${JSON.stringify(target)})`), path + ' 실제 화면의 안내 대상')
        const message = await evaluate('document.querySelector("#park-guide-description p").innerText')
        assert.ok(message.trim())
        assert.doesNotMatch(message, /[.!?](?!\n|$)/u, path + ' 안내 문장 사이에 줄바꿈')
        if (path === '/me') {
            assert.ok(await evaluate(`(() => {
                const heading = document.querySelector('#calendar-title').getBoundingClientRect()
                const day = document.querySelector('[aria-labelledby="calendar-title"] button[aria-pressed]').getBoundingClientRect()
                return heading.top >= document.querySelector('[role="dialog"]').getBoundingClientRect().bottom
                    && day.bottom <= document.querySelector('nav').getBoundingClientRect().top
            })()`), '달력 제목과 날짜가 말풍선과 하단 탭 사이에 보여야 함')
        }
        await clickGuideButton(evaluate, index === screens.length - 1 ? '가이드 마치기' : '다음으로')
    }
}
