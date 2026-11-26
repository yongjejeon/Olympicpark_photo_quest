/** 게임에 쓸 수 있는 미션인지 (확정, 구역 A~K, 사진 있음). */
export function isPlayableMission(mission) {
    return Boolean(
        mission
        && mission.status === 'confirmed'
        && typeof mission.zone === 'string'
        && /^[A-K]$/.test(mission.zone)
        && typeof mission.photo === 'string'
        && mission.photo.length > 0,
    )
}

/**
 * 저장해 둔 미션 id로 미션을 다시 찾는다. 라벨링이 바뀌어 더 이상 쓸 수 없는 미션이면 null.
 */
export function restoreMission(missions, missionId) {
    if (!missionId) return null
    const mission = missions.find((item) => item.id === missionId)
    return isPlayableMission(mission) ? mission : null
}

/**
 * 확정된 미션 중에서 다음 사진을 고른다.
 * - 이미 찾은 미션(사진일기에 있는 미션, found)과 지금 미션은 고르지 않는다 (사진 단위, 2026-11-26)
 * - 이전 미션과 다른 구역에서 고른다. 다른 구역에 남은 미션이 없을 때만 같은 구역에서 고른다
 * - 남은 미션이 없으면 (모두 찾음) null
 * @param {Set<string>} [found]  찾은 미션 id
 */
export function pickNextMission(missions, previousMission = null, random = Math.random, found = new Set()) {
    const left = missions.filter((mission) => (
        isPlayableMission(mission)
        && !found.has(mission.id)
        && mission.id !== previousMission?.id
    ))
    const otherZones = previousMission ? left.filter((mission) => mission.zone !== previousMission.zone) : left
    const available = otherZones.length > 0 ? otherZones : left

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
