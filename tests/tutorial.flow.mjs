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
        ['/me', '[aria-label="탐험 요약"]'],
    ]
    for (const [index, [path, target]] of screens.entries()) {
        await waitText(`${index + 1} / ${screens.length}`)
        assert.equal(await evaluate('location.pathname'), path)
        assert.ok(await evaluate(`document.querySelector('[inert] [data-tour-target]')?.matches(${JSON.stringify(target)})`), path + ' 실제 화면의 안내 대상')
        const message = await evaluate('document.querySelector("#park-guide-description p").innerText')
        assert.ok(message.trim())
        assert.doesNotMatch(message, /[.!?](?!\n|$)/u, path + ' 안내 문장 사이에 줄바꿈')
        await clickGuideButton(evaluate, index === screens.length - 1 ? '가이드 마치기' : '다음으로')
    }
}
