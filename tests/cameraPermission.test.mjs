import assert from 'node:assert/strict'
import { test } from 'node:test'
import { requestCameraPermission } from '../src/lib/cameraPermission.js'

function fakeDevices(result) {
  const stopped = []
  return {
    stopped,
    getUserMedia: async () => {
      if (result instanceof Error) throw result
      return { getTracks: () => [{ stop: () => stopped.push('video') }] }
    },
  }
}

function named(name) {
  const error = new Error(name)
  error.name = name
  return error
}

test('허용하면 granted, 받은 카메라는 바로 끈다', async () => {
  const devices = fakeDevices('ok')
  assert.equal(await requestCameraPermission(devices), 'granted')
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
