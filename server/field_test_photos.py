"""판정 기준을 다시 맞추기 위한 현장 시험 사진 모으기 (docs/judge-season-test.md 4장).

앱의 TEST 화면에서 미션마다 사진을 찍고 '통과 가능 / 통과 불가'로 표시해 올린다.
- 저장: Supabase Storage 비공개 버킷 field-test, 경로 = <미션 id>/<pass|fail>/<무작위 id>.jpg (폴더 이름이 곧 표시)
- 잠금: 요청 헤더 X-Test-Passcode 가 환경변수 FIELD_TEST_PASSCODE (GCP Secret Manager) 와 같아야 한다.
  암호가 설정되지 않았으면 모든 요청을 막는다.
- PC로 받기: server/field_download.py 가 /field-test/list 와 /field-test/photo 로 받아 server/field/collected/ 에 둔다.
시험이 끝나면 이 파일과 앱의 TEST 화면을 지운다.
"""

import hmac
import os
import re
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

from fastapi import APIRouter, File, Form, Header, HTTPException, Response, UploadFile

from shared_photos import MAX_BYTES, MISSIONS, prepare_jpeg, request_supabase, supabase_client

BUCKET = "field-test"
LABELS = ("pass", "fail")
PATH_RE = re.compile(r"^m\d{3}/(pass|fail)/[0-9a-f]{32}\.jpg$")
LIST_WORKERS = 16        # 폴더 목록을 동시에 읽는 수

router = APIRouter(prefix="/field-test")


def check_passcode(passcode: str | None):
    expected = os.getenv("FIELD_TEST_PASSCODE")
    if not expected:
        raise HTTPException(503, "시험 사진 저장이 설정되지 않았어요.")
    if not passcode or not hmac.compare_digest(passcode.encode(), expected.encode()):
        raise HTTPException(401, "암호가 맞지 않아요.")


def check_path(path: str):
    if not PATH_RE.match(path):
        raise HTTPException(422, "사진 경로가 올바르지 않아요.")


def upload(client, path: str, jpeg: bytes):
    """버킷이 없으면 (첫 업로드) 비공개로 만들고 다시 올린다."""
    response = client.post(f"/storage/v1/object/{BUCKET}/{path}", content=jpeg, headers={"content-type": "image/jpeg"})
    if response.status_code in (400, 404) and "bucket" in response.text.lower():
        request_supabase(client, "POST", "/storage/v1/bucket", json={"id": BUCKET, "name": BUCKET, "public": False})
        response = client.post(f"/storage/v1/object/{BUCKET}/{path}", content=jpeg, headers={"content-type": "image/jpeg"})
    if response.is_error:
        raise HTTPException(502, "사진을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.")


def list_folder(client, prefix: str) -> list[dict]:
    """한 폴더 안의 항목 (파일과 하위 폴더). 폴더는 id가 없다."""
    items, offset = [], 0
    while True:
        response = client.post(f"/storage/v1/object/list/{BUCKET}", json={"prefix": prefix, "limit": 1000, "offset": offset})
        if response.status_code in (400, 404):
            return items          # 아직 버킷이 없음 (사진을 한 장도 안 올림)
        if response.is_error:
            raise HTTPException(502, "사진 목록을 읽지 못했어요.")
        page = response.json()
        items += page
        if len(page) < 1000:
            return items
        offset += 1000


def list_all(client) -> list[str]:
    """모든 사진 경로. 폴더(미션 × pass/fail)마다 목록 요청이 하나씩 필요해서 (180개 미션이면 360번, 한 번에 약 0.2초)
    차례로 읽으면 1분이 넘는다 → 16개씩 동시에 읽는다."""
    prefixes = [
        f"{mission['name']}/{label}/"
        for mission in list_folder(client, "")
        if not mission.get("id") and mission["name"] in MISSIONS
        for label in LABELS
    ]
    with ThreadPoolExecutor(max_workers=LIST_WORKERS) as pool:
        listed = pool.map(lambda prefix: (prefix, list_folder(client, prefix)), prefixes)
        return [prefix + f["name"] for prefix, files in listed for f in files if f.get("id")]


@router.post("/photos")
def add_photo(
    mission_id: str = Form(alias="missionId"),
    label: str = Form(...),
    photo: UploadFile = File(...),
    passcode: str | None = Header(default=None, alias="X-Test-Passcode"),
):
    check_passcode(passcode)
    if mission_id not in MISSIONS:
        raise HTTPException(404, "미션을 찾을 수 없어요.")
    if label not in LABELS:
        raise HTTPException(422, "표시는 pass 또는 fail 이어야 해요.")
    data = photo.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "사진이 너무 커요. 최대 5MB까지 올릴 수 있어요.")
    path = f"{mission_id}/{label}/{uuid4().hex}.jpg"
    with supabase_client() as client:
        upload(client, path, prepare_jpeg(data))      # 긴 변 1280px JPEG, 위치 등 촬영 정보 제거
    return {"path": path}


@router.post("/photos/delete")
def delete_photo(path: str = Form(...), passcode: str | None = Header(default=None, alias="X-Test-Passcode")):
    """방금 올린 사진 되돌리기 (잘못 찍었거나 잘못 표시했을 때)"""
    check_passcode(passcode)
    check_path(path)
    with supabase_client() as client:
        request_supabase(client, "DELETE", f"/storage/v1/object/{BUCKET}", json={"prefixes": [path]})
    return {"deleted": path}


@router.get("/counts")
def counts(passcode: str | None = Header(default=None, alias="X-Test-Passcode")):
    """미션별 장수 {미션 id: {pass: n, fail: m}}. 앱이 암호 확인에도 쓴다"""
    check_passcode(passcode)
    result: dict[str, dict[str, int]] = {}
    with supabase_client() as client:
        for path in list_all(client):
            mission_id, label, _ = path.split("/")
            result.setdefault(mission_id, {"pass": 0, "fail": 0})[label] += 1
    return result


@router.get("/list")
def list_photos(passcode: str | None = Header(default=None, alias="X-Test-Passcode")):
    check_passcode(passcode)
    with supabase_client() as client:
        return {"paths": list_all(client)}


@router.get("/photo")
def get_photo(path: str, passcode: str | None = Header(default=None, alias="X-Test-Passcode")):
    check_passcode(passcode)
    check_path(path)
    with supabase_client() as client:
        response = request_supabase(client, "GET", f"/storage/v1/object/{BUCKET}/{path}")
    return Response(response.content, media_type="image/jpeg")
