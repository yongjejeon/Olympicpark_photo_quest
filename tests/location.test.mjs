import assert from 'node:assert/strict'
import { test } from 'node:test'
import { decideLocationGate, permissionFromResult } from '../src/lib/location.js'

test('처음 열면(허용 기록 없음) 위치 안내 화면을 보여준다', () => {
    assert.equal(decideLocationGate('prompt', false), 'ask')
    assert.equal(decideLocationGate('unknown', false), 'ask')
})

test('브라우저가 허용 상태면 기록이 없어도 바로 앱으로 들어간다', () => {
    assert.equal(decideLocationGate('granted', false), 'allowed')
    assert.equal(decideLocationGate('granted', true), 'allowed')
})

test('한 번 허용했으면 브라우저가 다시 물을 상태여도 안내 화면을 다시 띄우지 않는다', () => {
    // iOS Safari 등은 권한을 오래 기억하지 않는다 → 촬영할 때 브라우저가 알아서 묻는다
    assert.equal(decideLocationGate('prompt', true), 'allowed')
    assert.equal(decideLocationGate('unknown', true), 'allowed')
})

test('거절했거나 설정에서 끄면 허용 기록이 있어도 막는다', () => {
    assert.equal(decideLocationGate('denied', false), 'denied')
    assert.equal(decideLocationGate('denied', true), 'denied')
})

test('위치 요청 결과: 성공·신호 없음·시간 초과는 허용, 거절은 거절', () => {
    assert.equal(permissionFromResult(null), 'allowed')
    assert.equal(permissionFromResult({ code: 1 }), 'denied')
    assert.equal(permissionFromResult({ code: 2 }), 'allowed')
    assert.equal(permissionFromResult({ code: 3 }), 'allowed')
    assert.equal(permissionFromResult(new Error('HTTPS 아님')), 'error')
})
