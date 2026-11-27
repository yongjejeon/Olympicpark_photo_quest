export async function clickGuideButton(evaluate, label) {
    await evaluate(`[...document.querySelectorAll('[role="dialog"] button')].find(button => button.textContent.trim() === ${JSON.stringify(label)}).click()`)
}

export async function finishGuide(evaluate, waitText) {
    for (const [title, button] of [
        ['옛 사진 속 장소를 찾아요', '다음'],
        ['오늘의 탐험을 기록해요', '다음'],
        ['호야와 내 공원을 꾸며요', '가이드 마치기'],
    ]) {
        await waitText(title)
        await clickGuideButton(evaluate, button)
    }
}
