import assert from 'node:assert/strict'
import { test } from 'node:test'
import { photoError, resizePhoto } from '../src/lib/photo.js'

const blob = (type) => new Blob(['x'], { type })

test('사진이 아닌 파일·그림은 한국어 안내 + kind=photo', async () => {
  for (const type of ['', 'text/plain', 'image/svg+xml', 'image/gif']) {
    await assert.rejects(resizePhoto(blob(type)), (error) => {
      assert.equal(error.kind, 'photo', type)
      assert.match(error.message, /사진 파일이 아니에요/)
      return true
    })
  }
})

test('사진을 열지 못하면 브라우저 영어 오류 대신 한국어 안내 + kind=photo (#96)', async () => {
  const original = globalThis.createImageBitmap
  globalThis.createImageBitmap = async () => { throw new Error('The source image could not be decoded.') }
  try {
    await assert.rejects(resizePhoto(blob('image/jpeg')), (error) => {
      assert.equal(error.kind, 'photo')
      assert.equal(error.message, '사진이 깨졌거나 앱이 읽을 수 없는 형식이에요. 카메라로 다시 찍어 주세요')
      assert.match(error.cause?.message ?? '', /could not be decoded/)   // 원래 오류는 cause로 남긴다
      return true
    })
  } finally {
    globalThis.createImageBitmap = original
  }
})

test('photoError: kind=photo, cause 유지', () => {
  const cause = new Error('원인')
  const error = photoError('안내', cause)
  assert.equal(error.kind, 'photo')
  assert.equal(error.message, '안내')
  assert.equal(error.cause, cause)
  assert.equal(photoError('안내').cause, undefined)
})
