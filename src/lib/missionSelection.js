/**
 * 확정된 미션 중에서 다음 사진을 고른다.
 * 이전 구역이 지정되면 해당 구역은 반드시 제외한다.
 */
export function pickNextMission(missions, previousMission = null, random = Math.random) {
    const available = missions.filter((mission) => (
        mission.status === 'confirmed'
        && typeof mission.zone === 'string'
        && /^[A-K]$/.test(mission.zone)
        && typeof mission.photo === 'string'
        && mission.photo.length > 0
        && (!previousMission || mission.zone !== previousMission.zone)
    ))

    if (available.length === 0) return null

    // 사진 수가 많은 구역으로만 몰리지 않도록 구역을 먼저 균등하게 고른다.
    const zones = [...new Set(available.map((mission) => mission.zone))]
    const zoneIndex = Math.min(zones.length - 1, Math.max(0, Math.floor(random() * zones.length)))
    const photosInZone = available.filter((mission) => mission.zone === zones[zoneIndex])
    const photoIndex = Math.min(
        photosInZone.length - 1,
        Math.max(0, Math.floor(random() * photosInZone.length)),
    )

    return photosInZone[photoIndex]
}
