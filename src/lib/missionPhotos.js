import missions from '../../data/missions.json'

export const missionsById = new Map(missions.map((mission) => [mission.id, mission]))

const koreanDate = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'long',
  timeZone: 'Asia/Seoul',
})

export function formatPhotoDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '날짜 미상' : koreanDate.format(date)
}
