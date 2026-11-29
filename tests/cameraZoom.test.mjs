import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DIGITAL_MAX, availablePresets, clampZoom, cropForZoom, pinchZoom, zoomLabel, zoomRange } from '../src/lib/cameraZoom.js'

const track = (caps) => ({ getCapabilities: () => caps })

test('카메라가 zoom을 알려 주면 카메라 자체 줌, 1배 아래(광각)는 쓰지 않는다', () => {
  assert.deepEqual(zoomRange(track({ zoom: { min: 1, max: 8, step: 0.1 } })), { kind: 'hardware', min: 1, max: 8, step: 0.1 })
  assert.equal(zoomRange(track({ zoom: { min: 0.5, max: 10, step: 0.1 } })).min, 1)
})

test('zoom이 없거나 알 수 없으면 화면 확대 줌 (1~4배)', () => {
  for (const t of [null, undefined, {}, track({}), track({ zoom: { min: 1, max: 1 } }), { getCapabilities: () => { throw new Error('x') } }]) {
    assert.deepEqual(zoomRange(t), { kind: 'digital', min: 1, max: DIGITAL_MAX, step: 0.1 })
  }
})

test('배율은 범위 안, step 단위로', () => {
  const r = { kind: 'digital', min: 1, max: 4, step: 0.1 }
  assert.equal(clampZoom(0.3, r), 1)
  assert.equal(clampZoom(9, r), 4)
  assert.equal(clampZoom(1.234, r), 1.2)
  assert.equal(clampZoom(NaN, r), 1)
})

test('두 손가락 벌리기: 거리 비율만큼 배율이 바뀐다', () => {
  const r = { kind: 'digital', min: 1, max: 4, step: 0.1 }
  assert.equal(pinchZoom(1, 100, 200, r), 2)
  assert.equal(pinchZoom(2, 100, 50, r), 1)
  assert.equal(pinchZoom(3, 100, 400, r), 4)
  assert.equal(pinchZoom(1.5, 0, 200, r), 1.5)
})

test('빠른 선택 버튼은 카메라가 낼 수 있는 배율만', () => {
  assert.deepEqual(availablePresets({ min: 1, max: 4 }), [1, 2, 3])
  assert.deepEqual(availablePresets({ min: 1, max: 2 }), [1, 2])
  assert.deepEqual(availablePresets({ min: 1, max: 1.5 }), [1])
})

test('화면 확대 줌으로 찍으면 가운데를 같은 비율로 자른다 (보이는 것 = 찍히는 것)', () => {
  assert.deepEqual(cropForZoom(1920, 1440, 1), { sx: 0, sy: 0, sw: 1920, sh: 1440 })
  assert.deepEqual(cropForZoom(1920, 1440, 2), { sx: 480, sy: 360, sw: 960, sh: 720 })
  assert.deepEqual(cropForZoom(1440, 1920, 4), { sx: 540, sy: 720, sw: 360, sh: 480 })
  assert.deepEqual(cropForZoom(1000, 800, 0.5), { sx: 0, sy: 0, sw: 1000, sh: 800 })
})

test('배율 글자', () => {
  assert.equal(zoomLabel(1), '1x')
  assert.equal(zoomLabel(1.74), '1.7x')
  assert.equal(zoomLabel(2.0), '2x')
})
