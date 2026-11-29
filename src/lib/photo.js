// 사진 처리 (브라우저 전용: canvas 사용)
import { cropForZoom } from './cameraZoom.js'

// 사진이 아닌 그림 형식 (판정할 수 없음)
const NOT_PHOTO_TYPES = ['image/svg+xml', 'image/gif']

/**
 * 사진 자체를 쓸 수 없을 때의 오류 (error.kind = 'photo').
 * 같은 사진으로 다시 판정해도 소용없으므로 판정 오류 창은 '다시 찍기'만 보여준다 (#96).
 */
export function photoError(message, cause) {
  return Object.assign(new Error(message, cause ? { cause } : undefined), { kind: 'photo' })
}

/**
 * 판정 서버로 보내기 전에 긴 변 1280px JPEG로 줄인다 (#18). 사진일기에도 이 크기로 저장한다.
 * @param {Blob} file  카메라에서 찍은 사진 또는 기본 카메라 앱에서 받은 파일
 * @returns {Promise<Blob>}
 */
export async function resizePhoto(file) {
  // 사진이 아닌 그림(SVG 등)은 판정할 수 없다. accept="image/*"는 아이폰에서 카메라를 바로 열기 위해 그대로 둔다 (#96)
  if (!file?.type?.startsWith('image/') || NOT_PHOTO_TYPES.includes(file.type)) {
    throw photoError('사진 파일이 아니에요. 카메라로 다시 찍어 주세요')
  }

  let source
  let imageUrl
  try {
    try {
      if (typeof createImageBitmap === 'function') {
        source = await createImageBitmap(file)
      } else {
        imageUrl = URL.createObjectURL(file)
        source = await new Promise((resolve, reject) => {
          const image = new Image()
          image.onload = () => resolve(image)
          image.onerror = () => reject(new Error('image decode failed'))
          image.src = imageUrl
        })
      }
    } catch (cause) {
      // 브라우저 오류("The source image could not be decoded." 등)를 그대로 보여주지 않는다 (#96)
      throw photoError('사진이 깨졌거나 앱이 읽을 수 없는 형식이에요. 카메라로 다시 찍어 주세요', cause)
    }

    const scale = Math.min(1, 1280 / Math.max(source.width, source.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(source.width * scale))
    canvas.height = Math.max(1, Math.round(source.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('사진을 변환할 수 없어요')
    context.drawImage(source, 0, 0, canvas.width, canvas.height)
    return await canvasToJpeg(canvas)
  } finally {
    if (typeof source?.close === 'function') source.close()
    if (imageUrl) URL.revokeObjectURL(imageUrl)
  }
}

/**
 * 카메라 영상의 지금 장면을 JPEG로 찍는다 (앱 안 카메라의 셔터).
 * @param {HTMLVideoElement} video
 * @param {number} [digitalZoom]  화면 확대 줌 배율 (카메라 자체 줌이면 1: 영상이 이미 확대되어 있다)
 * @returns {Promise<Blob>}
 */
export async function captureVideoFrame(video, digitalZoom = 1) {
  const width = video.videoWidth
  const height = video.videoHeight
  if (!width || !height) throw new Error('카메라가 아직 준비되지 않았어요. 잠시 후 다시 눌러 주세요')
  // 화면 확대 줌이면 화면에 보이는 가운데만 잘라 저장한다 (보이는 것 = 찍히는 것, src/lib/cameraZoom.js)
  const { sx, sy, sw, sh } = cropForZoom(width, height, digitalZoom)
  const canvas = document.createElement('canvas')
  canvas.width = sw
  canvas.height = sh
  const context = canvas.getContext('2d')
  if (!context) throw new Error('사진을 찍지 못했어요')
  context.drawImage(video, sx, sy, sw, sh, 0, 0, sw, sh)
  return canvasToJpeg(canvas, 0.92)
}

function canvasToJpeg(canvas, quality = 0.85) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('사진 크기를 줄이지 못했어요'))), 'image/jpeg', quality)
  })
}
