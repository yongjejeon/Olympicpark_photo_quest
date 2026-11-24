import { Link } from 'react-router-dom'

export default function CommunityRecordsLink({ missionId }) {
  return (
    <Link
      to={`/community/${missionId}`}
      className="block rounded-2xl border border-[#dbe5d8] bg-white px-4 py-3 text-center text-sm font-bold text-[#356648] hover:bg-[#e6f0e2]"
    >
      이 장소의 시민 기록 보기
    </Link>
  )
}
