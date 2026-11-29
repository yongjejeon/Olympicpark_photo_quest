"""
판정 핵심 로직 (#7). 실험 스크립트와 FastAPI 서버가 같이 쓴다. 근거: docs/judge-decisions.md

점수 (사진 1장 vs 원본 1장)
  similarity: DINOv2 임베딩 코사인 유사도 (장면 전체가 비슷한지)
  layout:     DINOv2 칸별 특징을 같은 위치끼리 비교 (화면 배치·방향이 같은지)
  c:          (similarity + layout) / 2  (닮음 점수)
  matches:    SIFT 특징점 매칭 수. 오래된 사진에서는 거의 0이라 판정에 쓰지 않고 실험용으로만 남김

판정 (decide) — 2026-11-26부터 **배치(layout)만** 본다 (docs/judge-decisions.md 13장)
  통과 = 미션 원본과의 layout ≥ LAYOUT_MIN (0.46, 2026-11-29 현장 사진으로 0.50에서 낮춤)
  장면 유사도(similarity)·닮음 점수(c)·상대 비교는 판정에 쓰지 않는다.
  이유: 원본은 계절(눈·꽃·단풍)과 14년 세월이 다른 사진이라 '겉모습이 비슷한지'는 각도가 맞아도 크게 떨어진다.
        같은 각도·다른 계절 원본 11쌍: 예전 판정 5/11 → 배치만 10/11 통과 (잘못 통과는 89건 중 10 → 19).
  similarity는 실패 힌트를 고를 때만 쓴다 (장면은 알아봄 → '방향' 힌트).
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
LAYOUT_SIZE = 224           # 화면 배치 비교용 크기 → 16×16칸 (DINOv2 패치 14px)
LAYOUT_RADIUS = 1           # 같은 위치로 볼 범위 (±칸). 각도가 조금 틀어진 것을 허용

# 판정 기준 (환경변수로 바꿀 수 있음). 근거: docs/judge-decisions.md 13장·15장
# 11/28 현장 사진(TEST 114장)으로 0.50 → 0.46: 정답 각도 통과 67% → 88%, 엉뚱한 곳 통과 1.5% → 4.6%
LAYOUT_MIN = float(os.getenv("LAYOUT_MIN", "0.46"))     # 통과 기준 (점수 50점 = 이 값)
LAYOUT_FULL = float(os.getenv("LAYOUT_FULL", "0.70"))   # 점수 100점이 되는 layout (현장 정답 사진 0.54~0.61 → 60~77점)
PLACE_SIM = 0.60                                        # 힌트용: 유사도가 이 이상이면 '장소는 맞음'으로 보고 방향 힌트
# 예전 판정(닮음 c·상대 비교)의 값. 판정에는 안 쓰고, 시험 스크립트가 '가장 닮은 다른 미션'을 고를 때 쓴다
NEAR_DUP = float(os.getenv("NEAR_DUP", "0.65"))

HINTS = {
    "direction": "장소는 맞는 것 같아요! 원본 사진과 같은 방향을 보고 찍어 보세요.",
    "other_place": "비슷하게 생긴 다른 곳 같아요. 원본 사진을 다시 보고 주변을 둘러보세요.",   # 지금 판정에서는 안 씀 (상대 비교 없음)
    "composition": "원본 사진과 비교해서 서 있는 위치를 조금 옮겨 보세요.",
}


def decide(sims: np.ndarray, layouts: np.ndarray, t: int, near_dup_row: np.ndarray | None = None) -> dict:
    """
    판정 (배치만). sims, layouts: 찍은 사진 vs 모든 원본 (N,). t: 미션 원본 번호.
    near_dup_row: 예전 판정용, 지금은 쓰지 않는다 (호출하는 쪽을 그대로 두려고 받기만 함).
    반환: score(0~100, 50 이상 = 성공), passed, similarity, layout, hint(실패 이유, 성공이면 None)
    """
    layout = float(layouts[t])
    passed = layout >= LAYOUT_MIN
    if passed:
        score = 50 + 50 * min(1.0, (layout - LAYOUT_MIN) / (LAYOUT_FULL - LAYOUT_MIN))
        hint = None
    else:
        score = min(49.0, 49 * max(0.0, layout) / LAYOUT_MIN)    # 실패는 항상 49점 이하
        # 장면은 알아보는데(그 장소에 온 것 같음) 배치가 다르면 방향, 아니면 서 있는 위치
        hint = HINTS["direction"] if sims[t] >= PLACE_SIM else HINTS["composition"]
    return {
        "score": int(round(score)),
        "passed": passed,
        "similarity": round(float(sims[t]), 3),
        "layout": round(float(layouts[t]), 3),
        "hint": hint,
    }

torch.set_num_threads(max(1, torch.get_num_threads()))

try:  # 아이폰 HEIC 사진도 열 수 있게 (없으면 JPEG/PNG만)
    from pillow_heif import register_heif_opener
    register_heif_opener()
except ImportError:
    pass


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

    @torch.inference_mode()
    def layout(self, images: list[Image.Image], size: int = LAYOUT_SIZE) -> np.ndarray:
        """화면 배치: 사진을 자르지 않고 size로 맞춘 뒤 칸별 특징 (N, G, G, D), G = size // 14, 칸마다 정규화, float16."""
        mean = torch.tensor(self.processor.image_mean).view(3, 1, 1)
        std = torch.tensor(self.processor.image_std).view(3, 1, 1)
        x = torch.stack([
            (torch.from_numpy(np.array(im.resize((size, size), Image.BICUBIC))).permute(2, 0, 1).float() / 255 - mean) / std
            for im in images
        ])
        h = self.model(pixel_values=x).last_hidden_state[:, 1:]
        g = size // 14
        h = torch.nn.functional.normalize(h, dim=2).reshape(len(images), g, g, -1)
        return h.numpy().astype(np.float16)


def _neighbor_mask(g: int, radius: int) -> np.ndarray:
    yy, xx = np.divmod(np.arange(g * g), g)
    return (np.abs(yy[:, None] - yy[None]) <= radius) & (np.abs(xx[:, None] - xx[None]) <= radius)


def layout_similarity(a: np.ndarray, b: np.ndarray, radius: int = LAYOUT_RADIUS) -> float:
    """화면 배치 유사도 (-1~1). a의 각 칸이 b의 같은 위치 근처(±radius칸)에서 가장 비슷한 칸과 얼마나 비슷한지의 평균 (양방향)."""
    g = a.shape[0]
    A = a.reshape(g * g, -1).astype(np.float32)
    B = b.reshape(g * g, -1).astype(np.float32)
    s = np.where(_neighbor_mask(g, radius), A @ B.T, -np.inf)
    return float((s.max(axis=1).mean() + s.max(axis=0).mean()) / 2)


def layout_similarity_many(a: np.ndarray, bs: np.ndarray, radius: int = LAYOUT_RADIUS) -> np.ndarray:
    """layout_similarity를 원본 여러 장(bs: (N, G, G, D))에 한 번에. 이웃 칸만 비교해서 칸 수가 많아도 빠르다. 결과 (N,)."""
    g = a.shape[0]
    A = a.astype(np.float32)
    B = bs.astype(np.float32)
    n = B.shape[0]
    fwd = np.full((n, g, g), -np.inf, np.float32)   # a의 칸 p → b의 p+o 중 최대
    bwd = np.full((n, g, g), -np.inf, np.float32)   # b의 칸 p → a의 p+o 중 최대
    for dy in range(-radius, radius + 1):
        for dx in range(-radius, radius + 1):
            ya, yb = slice(max(0, -dy), g - max(0, dy)), slice(max(0, dy), g - max(0, -dy))
            xa, xb = slice(max(0, -dx), g - max(0, dx)), slice(max(0, dx), g - max(0, -dx))
            d = np.einsum("yxc,nyxc->nyx", A[ya, xa], B[:, yb, xb])   # a[p]·b[p+o]
            fwd[:, ya, xa] = np.maximum(fwd[:, ya, xa], d)
            bwd[:, yb, xb] = np.maximum(bwd[:, yb, xb], d)
    return (fwd.mean(axis=(1, 2)) + bwd.mean(axis=(1, 2))) / 2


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
