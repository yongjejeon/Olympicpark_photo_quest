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

const koreanDateTime = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  hourCycle: 'h23',
  timeZone: 'Asia/Seoul',
})

export function formatPhotoDate(value, withTime = false) {
  const date = new Date(value)
  if (!value || Number.isNaN(date.getTime())) return '날짜 미상'
  return (withTime ? koreanDateTime : koreanDate).format(date)
}
