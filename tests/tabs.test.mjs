import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TABS, activeTab, showsTabBar } from '../src/lib/tabs.js'

test('미션 카메라에서만 탭바를 숨긴다', () => {
    assert.equal(showsTabBar('/game/shoot'), false)
    assert.equal(showsTabBar('/game'), true)
    assert.equal(showsTabBar('/game/result'), true)
    assert.equal(showsTabBar('/'), true)
    assert.equal(activeTab('/game/result').label, '홈')
})

test('탭은 5칸이고 가운데가 홈이다', () => {
    assert.deepEqual(TABS.map((t) => t.label), ['상점', '꾸미기', '홈', '사진일기', '마이페이지'])
    assert.equal(TABS[2].to, '/')
})

test('각 탭 주소에서 그 탭이 지금 탭이다', () => {
    for (const tab of TABS) assert.equal(activeTab(tab.to), tab)
})

test('사진 미션·코인 내역은 홈, 시민 기록은 사진일기 탭으로 표시한다', () => {
    assert.equal(activeTab('/game').label, '홈')
    assert.equal(activeTab('/coins').label, '홈')
    assert.equal(activeTab('/community/m003').label, '사진일기')
})

test('홈(/)은 다른 주소의 앞부분과 헷갈리지 않는다', () => {
    assert.equal(activeTab('/ui'), undefined)
    assert.equal(activeTab('/shopping'), undefined)
    assert.equal(activeTab('/diary/123').label, '사진일기')
})
