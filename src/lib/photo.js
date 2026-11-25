// 사진 처리 (브라우저 전용: canvas 사용)

/**
 * 판정 서버로 보내기 전에 긴 변 1280px JPEG로 줄인다 (#18). 사진일기에도 이 크기로 저장한다.
 * @param {Blob} file  카메라에서 찍은 사진 또는 기본 카메라 앱에서 받은 파일
 * @returns {Promise<Blob>}
 */
export async function resizePhoto(file) {
  if (!file?.type?.startsWith('image/')) {
    throw new Error('사진 파일만 선택할 수 있어요')
  }

  let source
  let imageUrl
  try {
    if (typeof createImageBitmap === 'function') {
      source = await createImageBitmap(file)
    } else {
      imageUrl = URL.createObjectURL(file)
      source = await new Promise((resolve, reject) => {
        const image = new Image()
        image.onload = () => resolve(image)
        image.onerror = () => reject(new Error('사진을 열 수 없어요'))
        image.src = imageUrl
      })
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
 * @returns {Promise<Blob>}
 */
export async function captureVideoFrame(video) {
  const width = video.videoWidth
  const height = video.videoHeight
  if (!width || !height) throw new Error('카메라가 아직 준비되지 않았어요. 잠시 후 다시 눌러 주세요')
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('사진을 찍지 못했어요')
  context.drawImage(video, 0, 0, width, height)
  return canvasToJpeg(canvas, 0.92)
}

function canvasToJpeg(canvas, quality = 0.85) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('사진 크기를 줄이지 못했어요'))), 'image/jpeg', quality)
  })
}
