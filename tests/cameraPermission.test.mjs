import assert from 'node:assert/strict'
import { test } from 'node:test'
import { requestCameraPermission } from '../src/lib/cameraPermission.js'
import { acquireCamera, releaseCamera, stopCamera } from '../src/lib/cameraStream.js'

function fakeDevices(result) {
  const stopped = []
  const devices = {
    stopped,
    requests: 0,
    getUserMedia: async () => {
      devices.requests += 1
      if (result instanceof Error) throw result
      const track = { readyState: 'live', stop: () => { track.readyState = 'ended'; stopped.push('video') } }
      return { getTracks: () => [track] }
    },
  }
  return devices
}

function named(name) {
  const error = new Error(name)
  error.name = name
  return error
}

test('허용하면 granted, 받은 카메라는 바로 끄지 않고 잠시 켜 둔다 (#60)', async () => {
  const devices = fakeDevices('ok')
  assert.equal(await requestCameraPermission(devices), 'granted')
  assert.deepEqual(devices.stopped, [])
  stopCamera()
  assert.deepEqual(devices.stopped, ['video'])
})

test('켜진 카메라가 있으면 다시 요청하지 않고 그대로 쓴다 (아이폰 허용 창 줄이기, #60)', async () => {
  const devices = fakeDevices('ok')
  const first = await acquireCamera(devices)
  releaseCamera()
  const again = await acquireCamera(devices)
  assert.equal(again, first)
  assert.equal(devices.requests, 1)
  stopCamera()
  await acquireCamera(devices)   // 꺼진 뒤에는 새로 요청
  assert.equal(devices.requests, 2)
  stopCamera()
})

test('잠시 켜 둔 카메라는 시간이 지나면 꺼진다', async () => {
  const devices = fakeDevices('ok')
  await acquireCamera(devices)
  releaseCamera(10)
  await new Promise((resolve) => setTimeout(resolve, 30))
  assert.deepEqual(devices.stopped, ['video'])
})

test('거부하면 denied (앱은 막지 않는다)', async () => {
  assert.equal(await requestCameraPermission(fakeDevices(named('NotAllowedError'))), 'denied')
  assert.equal(await requestCameraPermission(fakeDevices(named('SecurityError'))), 'denied')
})

test('카메라 기능이 없거나 열 수 없으면 unsupported', async () => {
  assert.equal(await requestCameraPermission(undefined), 'unsupported')
  assert.equal(await requestCameraPermission({}), 'unsupported')
  assert.equal(await requestCameraPermission(fakeDevices(named('NotFoundError'))), 'unsupported')
  assert.equal(await requestCameraPermission(fakeDevices(named('NotReadableError'))), 'unsupported')
})
