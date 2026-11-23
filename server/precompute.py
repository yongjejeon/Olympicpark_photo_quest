"""
판정용 기준 데이터 미리 계산 (#7).
data/missions.json 의 confirmed 사진마다 DINOv2 임베딩과 SIFT 특징점을 계산해 한 파일로 저장한다.

  server/.venv/Scripts/python.exe server/precompute.py

결과: server/data/references.npz (약 25MB, git에 올리지 않음. 사진이 바뀌면 다시 실행)
  ids        (N,)          미션 id
  zones      (N,)          구역
  emb        (N, D) f32    정규화된 임베딩
  kp_pts     (K, 2) f32    모든 사진의 특징점 좌표를 이어 붙인 것
  kp_desc    (K, 128) u8   디스크립터 (OpenCV SIFT 값은 0~255 정수라 손실 없음)
  kp_offset  (N+1,) i64    사진 n의 특징점은 kp_*[kp_offset[n]:kp_offset[n+1]]
  model      ()            임베딩 모델 이름 (서버가 같은 모델인지 확인)
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from judge_core import MODEL_NAME, Embedder, keypoints, load_image  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(__file__).parent / "data" / "references.npz"


def main():
    missions = [m for m in json.loads((ROOT / "data/missions.json").read_text(encoding="utf-8"))
                if m["status"] == "confirmed" and m["zone"]]
    missing = [m["id"] for m in missions if not (ROOT / "data" / m["photo"]).exists()]
    if missing:
        sys.exit(f"원본 사진이 없습니다 ({len(missing)}장): {', '.join(missing[:10])}\n"
                 "python scripts/collect_gallery.py --photos-only 로 받으세요.")

    t0 = time.time()
    embedder = Embedder()
    embs, pts, descs, offset = [], [], [], [0]
    for k in range(0, len(missions), 16):
        batch = missions[k:k + 16]
        imgs = [load_image(ROOT / "data" / m["photo"]) for m in batch]
        embs.append(embedder(imgs))
        for img in imgs:
            p, d = keypoints(img)
            assert d.size == 0 or d.max() <= 255, "SIFT 디스크립터가 0~255 범위를 벗어남"
            pts.append(p)
            descs.append(d.astype(np.uint8))
            offset.append(offset[-1] + len(p))
        print(f"  {min(k + 16, len(missions))}/{len(missions)}")

    OUT.parent.mkdir(exist_ok=True)
    np.savez_compressed(
        OUT,
        ids=np.array([m["id"] for m in missions]),
        zones=np.array([m["zone"] for m in missions]),
        emb=np.concatenate(embs),
        kp_pts=np.concatenate(pts),
        kp_desc=np.concatenate(descs),
        kp_offset=np.array(offset, np.int64),
        model=np.array(MODEL_NAME),
    )
    print(f"저장: {OUT} ({OUT.stat().st_size / 1e6:.1f}MB, {len(missions)}장, {time.time() - t0:.0f}초)")


if __name__ == "__main__":
    main()
