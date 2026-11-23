"""
판정 핵심 로직 (#7). 실험 스크립트와 FastAPI 서버가 같이 쓴다.

두 가지 점수:
  ① similarity: DINOv2 임베딩 코사인 유사도 (장면 전체가 비슷한지)
  ② matches:    SIFT 특징점 매칭 + RANSAC 후 맞는 지점 수 (같은 지점을 같은 방향에서 찍었는지)
"""
from __future__ import annotations

import io
import os

import cv2
import numpy as np
import torch
from PIL import Image, ImageOps
from transformers import AutoImageProcessor, AutoModel

MODEL_NAME = "facebook/dinov2-small"
MATCH_LONG_SIDE = 800       # 특징점 계산용으로 줄이는 긴 변 길이(px)
SIFT_FEATURES = 1000        # 사진당 최대 특징점 수
RATIO = 0.75                # Lowe ratio test
RANSAC_REPROJ = 8.0         # RANSAC 허용 오차(px, MATCH_LONG_SIDE 기준)

# 성공 기준 (환경변수로 바꿀 수 있음). 근거: docs/judge-decisions.md 5장
SIM_MIN = float(os.getenv("SIM_MIN", "0.40"))
MATCH_MIN = int(os.getenv("MATCH_MIN", "30"))

torch.set_num_threads(max(1, torch.get_num_threads()))

try:  # 아이폰 HEIC 사진도 열 수 있게 (없으면 JPEG/PNG만)
    from pillow_heif import register_heif_opener
    register_heif_opener()
except ImportError:
    pass


def is_passed(similarity: float, matches: int) -> bool:
    return similarity >= SIM_MIN and matches >= MATCH_MIN


def to_score(similarity: float, matches: int) -> int:
    """화면 표시용 0~100점. 50점 이상 = 성공. 매칭 수 기준(MATCH_MIN)이 50점, 그 두 배 이상이 100점."""
    score = round(100 * min(matches / MATCH_MIN, 2) / 2)
    if similarity < SIM_MIN:
        score = min(score, 49)
    return int(score)


def load_image(src: str | bytes) -> Image.Image:
    """파일 경로나 바이트에서 사진을 읽는다. 휴대폰 사진의 회전(EXIF)을 바로잡는다."""
    img = Image.open(io.BytesIO(src) if isinstance(src, (bytes, bytearray)) else src)
    return ImageOps.exif_transpose(img).convert("RGB")


class Embedder:
    def __init__(self, model_name: str = MODEL_NAME):
        self.processor = AutoImageProcessor.from_pretrained(model_name)
        self.model = AutoModel.from_pretrained(model_name).eval()

    @torch.inference_mode()
    def __call__(self, images: list[Image.Image]) -> np.ndarray:
        """정규화된 임베딩 (N, D). CLS 토큰과 패치 평균을 이어 붙인다."""
        inputs = self.processor(images=images, return_tensors="pt")
        h = self.model(**inputs).last_hidden_state
        emb = torch.cat([h[:, 0], h[:, 1:].mean(dim=1)], dim=1)
        emb = torch.nn.functional.normalize(emb, dim=1)
        return emb.numpy().astype(np.float32)


_sift = cv2.SIFT_create(nfeatures=SIFT_FEATURES)


def to_gray_small(img: Image.Image) -> np.ndarray:
    w, h = img.size
    s = MATCH_LONG_SIDE / max(w, h)
    small = img.resize((max(1, round(w * s)), max(1, round(h * s))), Image.BILINEAR)
    return cv2.cvtColor(np.asarray(small), cv2.COLOR_RGB2GRAY)


def keypoints(img: Image.Image) -> tuple[np.ndarray, np.ndarray]:
    """특징점 좌표 (N, 2) float32 와 디스크립터 (N, 128) float32."""
    kps, desc = _sift.detectAndCompute(to_gray_small(img), None)
    if desc is None or len(kps) == 0:
        return np.zeros((0, 2), np.float32), np.zeros((0, 128), np.float32)
    pts = np.array([k.pt for k in kps], np.float32)
    return pts, desc.astype(np.float32)


_matcher = cv2.BFMatcher(cv2.NORM_L2)


def count_matches(a: tuple[np.ndarray, np.ndarray], b: tuple[np.ndarray, np.ndarray]) -> int:
    """두 사진에서 RANSAC(호모그래피)으로 확인된 같은 지점 수."""
    pa, da = a
    pb, db = b
    if len(da) < 2 or len(db) < 2:
        return 0
    good = [m for m, n in _matcher.knnMatch(da, db, k=2) if m.distance < RATIO * n.distance]
    if len(good) < 8:
        return 0
    src = pa[[m.queryIdx for m in good]]
    dst = pb[[m.trainIdx for m in good]]
    _, mask = cv2.findHomography(src, dst, cv2.USAC_MAGSAC, RANSAC_REPROJ)
    return 0 if mask is None else int(mask.sum())
