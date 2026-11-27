import assert from 'node:assert/strict'

export async function clickGuideButton(evaluate, label) {
    await evaluate(`[...document.querySelectorAll('[role="dialog"] button')].find(button => button.textContent.trim() === ${JSON.stringify(label)}).click()`)
}

export async function finishGuide(evaluate, waitText) {
    for (const [path, target, button] of [
        ['/', '[href="/game"]', '미션 보기'],
        ['/game', '[aria-label="미션 사진 크게 보기"]', '꾸미기 보기'],
        ['/decorate', '[aria-label="꾸미기 도구"]', '상점 보기'],
        ['/shop', '[aria-label="상점 아이템"]', '마이페이지 보기'],
        ['/me', '[aria-label="탐험 요약"]', '가이드 마치기'],
    ]) {
        await waitText(button)
        assert.equal(await evaluate('location.pathname'), path)
        assert.ok(await evaluate(`document.querySelector('[inert] [data-tour-target]')?.matches(${JSON.stringify(target)})`), path + ' 실제 화면의 안내 대상')
        await clickGuideButton(evaluate, button)
    }
}
