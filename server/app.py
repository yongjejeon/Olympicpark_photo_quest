"""
사진 판정 및 시민 기록 서버 (#7, #13).

  server/.venv/Scripts/python.exe -m uvicorn app:app --app-dir server --port 8000

설정 (환경변수, 없으면 기본값)
  LAYOUT_MIN, LAYOUT_FULL   판정 기준 (judge_core.py, 배치만 본다)
  ALLOWED_ORIGINS  프론트 주소, 쉼표로 구분 (기본 http://localhost:5173)
  ALLOWED_ORIGIN_REGEX  프론트 주소 패턴 (선택). Vercel 미리보기 주소(PR마다 다름)를 허용할 때
                        예: ^https://olympicpark-photo-quest[a-z0-9-]*\.vercel\.app$
  MAX_UPLOAD_MB    사진 최대 크기 (기본 10)
  SUPABASE_URL, SUPABASE_SECRET_KEY    시민 기록 저장소 접속 설정

판정 API는 판정에 사용한 사진과 판정 기록을 저장하지 않는다.
판단 근거: docs/judge-decisions.md
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import UnidentifiedImageError

sys.path.insert(0, str(Path(__file__).parent))
from judge_core import (  # noqa: E402
    LAYOUT_FULL, LAYOUT_MIN, MODEL_NAME, Embedder, decide, layout_similarity_many, load_image,
)
from shared_photos import router as shared_photos_router  # noqa: E402
from field_test_photos import router as field_test_router  # noqa: E402  (현장 시험 사진 모으기, 시험 끝나면 지움)
from success_records import router as success_records_router  # noqa: E402  (성공 사진·위치 보관, 동의한 사람만)

MAX_UPLOAD = int(float(os.getenv("MAX_UPLOAD_MB", "10")) * 1024 * 1024)
ORIGINS = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",") if o.strip()]
ORIGIN_REGEX = os.getenv("ALLOWED_ORIGIN_REGEX") or None
REFS_PATH = Path(__file__).parent / "data" / "references.npz"

app = FastAPI(title="올림픽공원 사진 판정 및 시민 기록 서버")
app.add_middleware(CORSMiddleware, allow_origins=ORIGINS, allow_origin_regex=ORIGIN_REGEX,
                   allow_methods=["GET", "POST"], allow_headers=["*"])
app.include_router(shared_photos_router)
app.include_router(field_test_router)
app.include_router(success_records_router)


class References:
    def __init__(self, path: Path):
        if not path.exists():
            raise RuntimeError(f"{path} 가 없습니다. server/precompute.py 를 먼저 실행하세요.")
        z = np.load(path)
        if str(z["model"]) != MODEL_NAME:
            raise RuntimeError(f"기준 데이터 모델({z['model']})과 서버 모델({MODEL_NAME})이 다릅니다. precompute 를 다시 실행하세요.")
        for key in ("layout", "near_dup"):
            if key not in z:
                raise RuntimeError(f"기준 데이터에 {key}가 없습니다. server/precompute.py 를 다시 실행하세요.")
        self.index = {str(i): n for n, i in enumerate(z["ids"])}
        self.emb = z["emb"]
        self.layout = z["layout"]
        self.near_dup = z["near_dup"].astype(np.float32)


refs = References(REFS_PATH)
embedder = Embedder()


@app.get("/health")
def health():
    """서버가 깨어 있는지 확인. 시연 전에, 그리고 앱이 장소 찾기 화면에 들어올 때 미리 호출해서 깨운다."""
    return {"ok": True, "missions": len(refs.index), "rule": "layout", "layout_min": LAYOUT_MIN, "layout_full": LAYOUT_FULL}


@app.post("/judge")
async def judge(missionId: str = Form(...), photo: UploadFile = File(...)):
    """찍은 사진 판정 → { score (0~100, 50 이상 = 성공), passed, similarity, layout, hint (실패 이유) }"""
    # 사진을 먼저 끝까지 받는다. 받기 전에 거절하면 앱 쪽에서는 '연결 끊김'으로 보여 이유를 알 수 없다.
    data = await photo.read(MAX_UPLOAD + 1)
    n = refs.index.get(missionId)
    if n is None:
        raise HTTPException(404, f"판정할 수 없는 미션입니다: {missionId}")
    if len(data) > MAX_UPLOAD:
        raise HTTPException(413, f"사진이 너무 큽니다 (최대 {MAX_UPLOAD // 1024 // 1024}MB)")
    try:
        img = load_image(data)
    except (UnidentifiedImageError, OSError):
        raise HTTPException(415, "이미지 파일이 아닙니다")

    # 사진은 메모리에서만 쓰고 디스크·저장소에 쓰지 않는다
    sims = refs.emb @ embedder([img])[0]
    layouts = layout_similarity_many(embedder.layout([img])[0], refs.layout)
    del img, data
    return decide(sims, layouts, n, refs.near_dup[n])
