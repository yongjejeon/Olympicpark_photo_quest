import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { hoyaHint } from '../src/lib/hintCopy.js'

// 판정 서버가 보내는 힌트 문구 (server/judge_core.py HINTS). 서버 문구가 바뀌면 이 테스트가 알려 준다.
const serverHints = [...readFileSync(new URL('../server/judge_core.py', import.meta.url), 'utf8')
    .matchAll(/"(direction|other_place|composition)":\s*"([^"]+)"/g)].map((m) => m[2])

test('서버 힌트 세 가지가 모두 호야 말투로 바뀐다', () => {
    assert.equal(serverHints.length, 3)
    for (const hint of serverHints) {
        const hoya = hoyaHint(hint)
        assert.notEqual(hoya, hint, hint)
        assert.doesNotMatch(hoya, /세요/, '호야는 반말')
    }
})

test('힌트가 없으면 기본 문구, 모르는 문구는 그대로', () => {
    assert.match(hoyaHint(null), /찍어봐/)
    assert.equal(hoyaHint('새 문구'), '새 문구')
})
