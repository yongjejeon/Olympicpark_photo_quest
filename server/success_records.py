"""성공 기록 보관: 미션에 성공한 사진 + 찍은 위치 + 미션·점수·시각 (판정 개선·운영 통계용).

앱의 '사진·위치 보관'(선택)에 동의한 사람만 보낸다 (src/lib/photoConsent.js 버전 2, src/lib/judgeShot.js).
- 저장: Supabase Storage 비공개 버킷 success-records
    <미션>/<id>.jpg   사진 (긴 변 1280px, 사진 속 촬영 정보(EXIF) 제거)
    <미션>/<id>.json  { missionId, score, lat, lng, accuracy, capturedAt, receivedAt }
  이름·기기 id 등 사람을 알아볼 수 있는 값은 받지 않는다.
- 다른 사람에게 보이지 않는다 (시민 기록 공유와 별개). 서비스를 마치면 버킷을 지운다.
"""

import json
import math
from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from shared_photos import MAX_BYTES, MISSIONS, prepare_jpeg, request_supabase, supabase_client

BUCKET = "success-records"

router = APIRouter()


def put(client, path: str, content: bytes, content_type: str):
    """버킷이 없으면 (첫 기록) 비공개로 만들고 다시 올린다."""
    response = client.post(f"/storage/v1/object/{BUCKET}/{path}", content=content, headers={"content-type": content_type})
    if response.status_code in (400, 404) and "bucket" in response.text.lower():
        request_supabase(client, "POST", "/storage/v1/bucket", json={"id": BUCKET, "name": BUCKET, "public": False})
        response = client.post(f"/storage/v1/object/{BUCKET}/{path}", content=content, headers={"content-type": content_type})
    if response.is_error:
        raise HTTPException(502, "기록을 저장하지 못했어요.")


def finite(value: float, low: float, high: float, name: str) -> float:
    if not math.isfinite(value) or not low <= value <= high:
        raise HTTPException(422, f"{name} 값이 올바르지 않아요.")
    return value


@router.post("/records")
def add_record(
    mission_id: str = Form(alias="missionId"),
    score: int = Form(...),
    lat: float = Form(...),
    lng: float = Form(...),
    accuracy: float | None = Form(default=None),
    captured_at: str = Form(alias="capturedAt", max_length=40),
    photo: UploadFile = File(...),
):
    mission = MISSIONS.get(mission_id)
    if not mission or mission["status"] != "confirmed" or not mission["zone"]:
        raise HTTPException(404, "기록할 수 있는 미션이 아니에요.")
    if not 50 <= score <= 100:            # 성공(50점 이상)만 보관한다
        raise HTTPException(422, "성공한 사진만 기록해요.")
    finite(lat, -90, 90, "위도")
    finite(lng, -180, 180, "경도")
    if accuracy is not None:
        finite(accuracy, 0, 100_000, "위치 정확도")
    data = photo.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "사진이 너무 커요. 최대 5MB까지 올릴 수 있어요.")
    jpeg = prepare_jpeg(data)

    record_id = uuid4().hex
    meta = {
        "missionId": mission_id, "score": score, "lat": lat, "lng": lng, "accuracy": accuracy,
        "capturedAt": captured_at, "receivedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }
    with supabase_client() as client:
        put(client, f"{mission_id}/{record_id}.jpg", jpeg, "image/jpeg")
        put(client, f"{mission_id}/{record_id}.json", json.dumps(meta, ensure_ascii=False).encode(), "application/json")
    return {"id": record_id}
