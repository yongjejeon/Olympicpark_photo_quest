import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hasPhotoStorageConsent, savePhotoStorageConsent } from '../src/lib/photoConsent.js'

function memoryStorage() {
  const data = new Map()
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) }
}

test('기록이 없으면 동의하지 않은 것으로 본다', () => {
  assert.equal(hasPhotoStorageConsent(memoryStorage()), false)
  assert.equal(hasPhotoStorageConsent(undefined), false)
})

test('동의·비동의를 저장하고 읽는다', () => {
  const storage = memoryStorage()
  savePhotoStorageConsent(true, storage)
  assert.equal(hasPhotoStorageConsent(storage), true)
  savePhotoStorageConsent(false, storage)
  assert.equal(hasPhotoStorageConsent(storage), false)
})

test('내용이 깨졌거나 저장소를 못 쓰면 동의하지 않은 것으로 본다', () => {
  const broken = { getItem: () => '{not json', setItem: () => { throw new Error('full') } }
  assert.equal(hasPhotoStorageConsent(broken), false)
  assert.doesNotThrow(() => savePhotoStorageConsent(true, broken))
})
