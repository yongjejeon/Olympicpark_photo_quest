"""
판정 서버 (#7).

  server/.venv/Scripts/python.exe -m uvicorn app:app --app-dir server --port 8000

설정 (환경변수, 없으면 기본값)
  SIM_MIN          장면 유사도 기준 (기본 0.40)
  MATCH_MIN        구도 일치(매칭 수) 기준 (기본 30)
  ALLOWED_ORIGINS  프론트 주소, 쉼표로 구분 (기본 http://localhost:5173)
  MAX_UPLOAD_MB    사진 최대 크기 (기본 10)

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
from judge_core import MODEL_NAME, Embedder, count_matches, keypoints, load_image  # noqa: E402

SIM_MIN = float(os.getenv("SIM_MIN", "0.40"))
MATCH_MIN = int(os.getenv("MATCH_MIN", "30"))
MAX_UPLOAD = int(float(os.getenv("MAX_UPLOAD_MB", "10")) * 1024 * 1024)
ORIGINS = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",") if o.strip()]
REFS_PATH = Path(__file__).parent / "data" / "references.npz"

app = FastAPI(title="올림픽공원 사진 판정 서버")
app.add_middleware(CORSMiddleware, allow_origins=ORIGINS, allow_methods=["GET", "POST"], allow_headers=["*"])


class References:
    def __init__(self, path: Path):
        if not path.exists():
            raise RuntimeError(f"{path} 가 없습니다. server/precompute.py 를 먼저 실행하세요.")
        z = np.load(path)
        if str(z["model"]) != MODEL_NAME:
            raise RuntimeError(f"기준 데이터 모델({z['model']})과 서버 모델({MODEL_NAME})이 다릅니다. precompute 를 다시 실행하세요.")
        self.index = {str(i): n for n, i in enumerate(z["ids"])}
        self.zones = [str(x) for x in z["zones"]]
        self.emb = z["emb"]
        self.pts, self.desc, self.off = z["kp_pts"], z["kp_desc"], z["kp_offset"]

    def features(self, n: int):
        a, b = self.off[n], self.off[n + 1]
        return self.pts[a:b], self.desc[a:b].astype(np.float32)


refs = References(REFS_PATH)
embedder = Embedder()


def to_score(similarity: float, matches: int) -> int:
    """화면 표시용 0~100점. 50점 이상 = 성공. 매칭 수 기준(MATCH_MIN)이 50점, 그 두 배 이상이 100점."""
    score = round(100 * min(matches / MATCH_MIN, 2) / 2)
    if similarity < SIM_MIN:
        score = min(score, 49)
    return int(score)


@app.get("/health")
def health():
    """서버가 깨어 있는지 확인. 시연 전에 미리 호출해서 대기 상태를 깨운다."""
    return {"ok": True, "missions": len(refs.index), "sim_min": SIM_MIN, "match_min": MATCH_MIN}


@app.post("/judge")
async def judge(missionId: str = Form(...), photo: UploadFile = File(...)):
    n = refs.index.get(missionId)
    if n is None:
        raise HTTPException(404, f"판정할 수 없는 미션입니다: {missionId}")
    data = await photo.read(MAX_UPLOAD + 1)
    if len(data) > MAX_UPLOAD:
        raise HTTPException(413, f"사진이 너무 큽니다 (최대 {MAX_UPLOAD // 1024 // 1024}MB)")
    try:
        img = load_image(data)
    except (UnidentifiedImageError, OSError):
        raise HTTPException(415, "이미지 파일이 아닙니다")

    # 사진은 메모리에서만 쓰고 디스크·저장소에 쓰지 않는다
    similarity = float(embedder([img])[0] @ refs.emb[n])
    matches = count_matches(keypoints(img), refs.features(n))
    passed = similarity >= SIM_MIN and matches >= MATCH_MIN
    del img, data

    # TODO(#13): attempts 테이블에 익명 기록 저장 (mission_id, zone=refs.zones[n], score, passed, created_at)
    return {
        "score": to_score(similarity, matches),
        "passed": passed,
        "similarity": round(similarity, 3),
        "matches": matches,
    }
