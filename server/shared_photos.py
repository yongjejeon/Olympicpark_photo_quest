"""공유에 동의한 시민 사진을 저장하고 조회하는 API."""

from datetime import datetime
from hashlib import sha256
from io import BytesIO
import json
import os
from pathlib import Path
from uuid import NAMESPACE_URL, UUID, uuid5

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
import httpx
from PIL import Image, ImageOps

BUCKET = "shared-photos"
MAX_BYTES = 5 * 1024 * 1024
MAX_PIXELS = 24_000_000
PAGE_SIZE = 20
MISSIONS_PATH = Path(__file__).resolve().parents[1] / "data" / "missions.json"
MISSIONS = {mission["id"]: mission for mission in json.loads(MISSIONS_PATH.read_text(encoding="utf-8"))}

router = APIRouter()


def supabase_client():
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_SECRET_KEY")
    if not url or not key:
        raise HTTPException(503, "시민 기록 서버 설정을 확인해 주세요.")
    return httpx.Client(base_url=url, headers={"apikey": key}, timeout=15.0)


def request_supabase(client, method, path, **options):
    try:
        return client.request(method, path, **options).raise_for_status()
    except httpx.HTTPError as error:
        raise HTTPException(502, "시민 기록을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.") from error


def prepare_jpeg(data):
    # 실제로 디코딩한 뒤 위치 등 촬영 정보가 없는 JPEG로 저장한다.
    try:
        with Image.open(BytesIO(data)) as image:
            if image.width * image.height > MAX_PIXELS:
                raise HTTPException(413, "사진 해상도가 너무 커요.")
            ImageOps.exif_transpose(image, in_place=True)
            image.thumbnail((1280, 1280))
            with BytesIO() as output, image.convert("RGB") as rgb:
                rgb.save(output, "JPEG", quality=85)
                return output.getvalue()
    except Image.DecompressionBombError as error:
        raise HTTPException(413, "사진 해상도가 너무 커요.") from error
    except (OSError, SyntaxError, ValueError) as error:
        raise HTTPException(415, "이미지 파일이 아닙니다.") from error


@router.post("/photos")
def share_photo(mission_id: str = Form(alias="missionId"), photo: UploadFile = File(...)):
    mission = MISSIONS.get(mission_id)
    if not mission or mission["status"] != "confirmed" or not mission["zone"]:
        raise HTTPException(404, "공유할 수 있는 미션이 아니에요.")

    data = photo.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "사진이 너무 커요. 최대 5MB까지 올릴 수 있어요.")
    jpeg = prepare_jpeg(data)

    # 같은 미션의 같은 파일은 재시도와 동시 요청에서도 같은 경로와 행을 사용한다.
    photo_id = str(uuid5(NAMESPACE_URL, f"photoquest:{mission_id}:{sha256(data).hexdigest()}"))
    object_path = f"{BUCKET}/{mission_id}/{photo_id}.jpg"
    with supabase_client() as client:
        photo_url = f"{str(client.base_url).rstrip('/')}/storage/v1/object/public/{object_path}"
        request_supabase(
            client, "POST", f"/storage/v1/object/{object_path}",
            content=jpeg, headers={"content-type": "image/jpeg", "x-upsert": "true"},
        )
        request_supabase(
            client, "POST", "/rest/v1/shared_photos",
            json={"id": photo_id, "mission_id": mission_id, "zone": mission["zone"], "photo_url": photo_url},
            headers={"Prefer": "resolution=ignore-duplicates,return=minimal"},
        )
    return {"photoUrl": photo_url}


@router.get("/missions/{mission_id}/photos")
def get_community_photos(mission_id: str, paged: bool = False, before: datetime | None = None, before_id: UUID | None = None):
    if mission_id not in MISSIONS:
        raise HTTPException(404, "미션을 찾을 수 없어요.")
    if (before is None) != (before_id is None):
        raise HTTPException(422, "다음 사진을 읽을 시각과 ID가 함께 필요해요.")

    params = {
        "mission_id": f"eq.{mission_id}",
        "select": "id,photo_url,created_at",
        "order": "created_at.desc,id.desc",
        "limit": PAGE_SIZE + 1 if paged else PAGE_SIZE,
    }
    if before is not None:
        # 같은 시각에 올라온 사진도 마지막으로 본 행 다음에서 이어 읽는다.
        stamp = before.isoformat()
        params["or"] = f'(created_at.lt."{stamp}",and(created_at.eq."{stamp}",id.lt.{before_id}))'
    with supabase_client() as client:
        response = request_supabase(
            client, "GET", "/rest/v1/shared_photos", params=params,
            headers={"Prefer": "count=exact"} if paged and before is None else {},
        )
    rows = response.json()
    photos = [{"photoUrl": row["photo_url"], "createdAt": row["created_at"]} for row in rows[:PAGE_SIZE]]
    if not paged:
        return photos

    next_cursor = None
    if len(rows) > PAGE_SIZE:
        last = rows[PAGE_SIZE - 1]
        next_cursor = {"createdAt": last["created_at"], "id": last["id"]}
    count = response.headers.get("content-range", "").partition("/")[2]
    return {"photos": photos, "nextCursor": next_cursor, "total": int(count) if count.isdigit() else None}
