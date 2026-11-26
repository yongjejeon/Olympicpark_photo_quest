import missions from '../../data/missions.json'

export const missionsById = new Map(missions.map((mission) => [mission.id, mission]))

/**
 * 미션 원본 사진의 주소. missions.json의 photo("photos/m003.jpg") → "/photos/m003.jpg".
 * 사진은 public/photos/ 에 있다 (scripts/build_public_photos.py, 사용 사진만 긴 변 1600px).
 * 개발 서버와 배포 앱 모두 같은 주소로 열린다. photo가 외부 주소(https://...)면 그대로 쓴다.
 */
export function missionPhotoSrc(photo) {
  if (!photo) return ''
  if (/^https?:\/\//.test(photo)) return photo
  return '/' + photo.replace(/^\/+/, '').replace(/^data\//, '')
}

const koreanDate = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'long',
  timeZone: 'Asia/Seoul',
})

const timeOptions = {
  timeStyle: 'short',
  hourCycle: 'h23',
  timeZone: 'Asia/Seoul',
}
const koreanTime = new Intl.DateTimeFormat('ko-KR', timeOptions)
const koreanDateTime = new Intl.DateTimeFormat('ko-KR', { ...timeOptions, dateStyle: 'medium' })

function formatDate(value, formatter, fallback) {
  const date = new Date(value)
  return !value || Number.isNaN(date.getTime()) ? fallback : formatter.format(date)
}

export function formatPhotoDate(value, withTime = false) {
  return formatDate(value, withTime ? koreanDateTime : koreanDate, '날짜 미상')
}

export function formatPhotoTime(value) {
  return formatDate(value, koreanTime, '')
}
