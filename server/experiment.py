"""
판정 기준 실험 (#7). 원본 사진으로 '같은 장소'와 '다른 장소' 쌍의 점수 분포를 비교한다.

  server/.venv/Scripts/python.exe server/experiment.py

그룹
  reshoot      원본을 자르기·기울이기·회전·밝기/색·흐림·JPEG로 바꾼 '재촬영 흉내' (보통)
  reshoot_hard 위보다 강하게 바꾼 것
  neg_random   구역도, 랜드마크도 다른 사진 쌍 (무작위)
  neg_hardest  사진마다 다른 구역·다른 랜드마크 중 DINOv2로 가장 비슷한 사진 (가장 헷갈리는 오답)
  same_landmark 같은 랜드마크의 다른 원본 (구도가 달라 정답이 섞여 있음, 참고용)

결과: server/experiments/results.csv, 화면에 요약과 기준 후보 출력
"""
from __future__ import annotations

import csv
import json
import random
import sys
import time
from itertools import combinations
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

sys.path.insert(0, str(Path(__file__).parent))
from judge_core import Embedder, count_matches, keypoints, layout_similarity, load_image  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(__file__).parent / "experiments"
SEED = 7
N_RANDOM_NEG = 400
N_SAME_LANDMARK = 300


def reshoot(img: Image.Image, rng: random.Random, hard: bool) -> Image.Image:
    """같은 장소를 비슷한 구도로 다시 찍은 것처럼 바꾼다."""
    w, h = img.size
    crop = rng.uniform(0.65, 0.8) if hard else rng.uniform(0.8, 0.92)
    cw, ch = int(w * crop), int(h * crop)
    x, y = rng.randint(0, w - cw), rng.randint(0, h - ch)
    img = img.crop((x, y, x + cw, y + ch))

    # 원근 기울이기 (휴대폰을 조금 다른 위치에서 든 것처럼)
    t = 0.10 if hard else 0.05
    arr = np.asarray(img)
    H, W = arr.shape[:2]
    src = np.float32([[0, 0], [W, 0], [W, H], [0, H]])
    dst = src + np.float32([[rng.uniform(-t, t) * W, rng.uniform(-t, t) * H] for _ in range(4)])
    M = cv2.getPerspectiveTransform(src, dst)
    img = Image.fromarray(cv2.warpPerspective(arr, M, (W, H), borderMode=cv2.BORDER_REFLECT))

    img = img.rotate(rng.uniform(-8, 8) if hard else rng.uniform(-4, 4), resample=Image.BILINEAR)
    img = ImageEnhance.Brightness(img).enhance(rng.uniform(0.6, 1.4) if hard else rng.uniform(0.8, 1.2))
    img = ImageEnhance.Contrast(img).enhance(rng.uniform(0.7, 1.3) if hard else rng.uniform(0.85, 1.15))
    img = ImageEnhance.Color(img).enhance(rng.uniform(0.5, 1.5) if hard else rng.uniform(0.8, 1.2))
    if hard:
        img = img.filter(ImageFilter.GaussianBlur(rng.uniform(0.5, 1.5)))
    img.thumbnail((1280, 1280))
    buf = __import__("io").BytesIO()
    img.save(buf, "JPEG", quality=60 if hard else 75)
    return load_image(buf.getvalue())


def pct(values, ps=(0, 5, 25, 50, 75, 95, 100)):
    v = np.array(values)
    return " ".join(f"p{p}={np.percentile(v, p):.3f}" if v.dtype.kind == "f" else f"p{p}={int(np.percentile(v, p))}" for p in ps)


def main():
    rng = random.Random(SEED)
    missions = [m for m in json.loads((ROOT / "data/missions.json").read_text(encoding="utf-8"))
                if m["status"] == "confirmed" and m["zone"]]
    ids = [m["id"] for m in missions]
    by_id = {m["id"]: m for m in missions}
    print(f"사용 사진 {len(ids)}장")

    t0 = time.time()
    imgs = {i: load_image(ROOT / "data" / by_id[i]["photo"]) for i in ids}
    embedder = Embedder()
    emb = {}
    for k in range(0, len(ids), 16):
        batch = ids[k:k + 16]
        for i, e in zip(batch, embedder([imgs[i] for i in batch])):
            emb[i] = e
    feats = {i: keypoints(imgs[i]) for i in ids}
    lay = {}
    for k in range(0, len(ids), 16):
        batch = ids[k:k + 16]
        for i, g in zip(batch, embedder.layout([imgs[i] for i in batch])):
            lay[i] = g
    print(f"원본 임베딩·특징점·화면 배치 계산: {time.time() - t0:.1f}초")

    def other_place(a, b):
        A, B = by_id[a], by_id[b]
        return A["zone"] != B["zone"] and (not A["landmark"] or A["landmark"] != B["landmark"])

    pairs = []  # (group, a, b_or_None)
    for i in ids:
        pairs.append(("reshoot", i, None))
        pairs.append(("reshoot_hard", i, None))
    E = np.stack([emb[i] for i in ids])
    sims = E @ E.T
    for x, i in enumerate(ids):
        cand = [(sims[x, y], j) for y, j in enumerate(ids) if other_place(i, j)]
        pairs.append(("neg_hardest", i, max(cand)[1]))
    t1 = time.time()
    for i in ids:  # 화면 배치 기준으로 가장 헷갈리는 다른 장소
        cand = [(layout_similarity(lay[i], lay[j]), j) for j in ids if other_place(i, j)]
        pairs.append(("neg_hardest_layout", i, max(cand)[1]))
    print(f"화면 배치 기준 오답 찾기: {time.time() - t1:.1f}초")
    neg_pool = [(a, b) for a, b in combinations(ids, 2) if other_place(a, b)]
    pairs += [("neg_random", a, b) for a, b in rng.sample(neg_pool, N_RANDOM_NEG)]
    same = [(a, b) for a, b in combinations(ids, 2)
            if by_id[a]["landmark"] and by_id[a]["landmark"] == by_id[b]["landmark"]]
    pairs += [("same_landmark", a, b) for a, b in rng.sample(same, min(N_SAME_LANDMARK, len(same)))]

    rows, t_judge = [], []
    for group, a, b in pairs:
        if b is None:  # 재촬영 흉내: 바꾼 사진을 '찍은 사진'으로 판정 (서버에서와 같은 순서로 계산)
            shot = reshoot(imgs[a], rng, hard=(group == "reshoot_hard"))
            t = time.time()
            e = embedder([shot])[0]
            m = count_matches(keypoints(shot), feats[a])
            sl = embedder.layout([shot])[0]
            t_judge.append(time.time() - t)
            sim = float(e @ emb[a])
        else:
            sim = float(emb[a] @ emb[b])
            m = count_matches(feats[b], feats[a])
            sl = lay[b]
        rows.append({"group": group, "a": a, "b": b or "", "similarity": round(sim, 4), "matches": m,
                     "layout_r1": round(layout_similarity(sl, lay[a], 1), 4),
                     "layout_r2": round(layout_similarity(sl, lay[a], 2), 4),
                     "zone_a": by_id[a]["zone"], "landmark_a": by_id[a]["landmark"] or "",
                     "landmark_b": by_id[b]["landmark"] if b else ""})

    OUT.mkdir(exist_ok=True)
    with open(OUT / "results.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=rows[0].keys())
        w.writeheader()
        w.writerows(rows)

    print(f"\n판정 1회 (임베딩 + 특징점 + 매칭 + 화면 배치, CPU): 평균 {np.mean(t_judge):.2f}초, 최대 {np.max(t_judge):.2f}초")
    groups = ["reshoot", "reshoot_hard", "same_landmark", "neg_random", "neg_hardest"]
    print("\n== 그룹별 분포")
    for g in groups + ["neg_hardest_layout"]:
        r = [x for x in rows if x["group"] == g]
        print(f"  {g:18} n={len(r):3}  similarity {pct([x['similarity'] for x in r])}")
        print(f"  {'':18}        matches    {pct([x['matches'] for x in r])}")
        print(f"  {'':18}        layout_r1  {pct([x['layout_r1'] for x in r])}")
        print(f"  {'':18}        layout_r2  {pct([x['layout_r2'] for x in r])}")

    # '또는' 규칙 후보: (지금 기준) 또는 (화면 배치 ≥ L 그리고 유사도 ≥ S)
    print("\n== '또는' 규칙 후보: (유사도≥0.40 그리고 매칭≥30) 또는 (layout_r≥L 그리고 유사도≥S)")
    print("   오답 세 그룹 통과율이 거의 0이면서, 같은 랜드마크(참고)에서 매칭<30인데 통과하는 쌍이 많을수록 '오래된 자연 사진' 구제에 유리")
    neg_groups = ["neg_random", "neg_hardest", "neg_hardest_layout"]
    print(f"  {'r':>2} {'L':>5} {'S':>5} | {'hard':>5} {'same_lm':>8} {'구제':>4} | {'neg_rand':>8} {'neg_hard':>8} {'neg_lay':>8}")
    for rk in ("layout_r1", "layout_r2"):
        for L in (0.70, 0.75, 0.80, 0.85):
            for S in (0.50, 0.60, 0.70):
                ok = lambda x: (x["similarity"] >= 0.40 and x["matches"] >= 30) or (x[rk] >= L and x["similarity"] >= S)  # noqa: E731
                rate = lambda g: np.mean([ok(x) for x in rows if x["group"] == g])  # noqa: E731
                saved = sum(ok(x) and x["matches"] < 30 for x in rows if x["group"] == "same_landmark")
                n = [rate(g) for g in neg_groups]
                if max(n) <= 0.02:
                    print(f"  {rk[-1]:>2} {L:5.2f} {S:5.2f} | {rate('reshoot_hard'):5.0%} {rate('same_landmark'):8.0%} {saved:4d} | "
                          f"{n[0]:8.1%} {n[1]:8.1%} {n[2]:8.1%}")

    def rate(g, ts, tm):
        r = [x for x in rows if x["group"] == g]
        return sum(x["similarity"] >= ts and x["matches"] >= tm for x in r) / len(r)

    print("\n== 기준 후보 (통과율)  — 오답 두 그룹이 0%에 가까우면서 재촬영 통과율이 높은 것")
    print(f"  {'sim≥':>6} {'match≥':>7} | {'reshoot':>8} {'hard':>6} {'same_lm':>8} | {'neg_rand':>8} {'neg_hard':>8}")
    cands = []
    for ts in np.arange(0.30, 0.86, 0.05):
        for tm in (0, 10, 15, 20, 25, 30, 40, 60):
            c = (ts, tm, *(rate(g, ts, tm) for g in groups))
            cands.append(c)
    best = sorted([c for c in cands if c[6] <= 0.01 and c[5] <= 0.005], key=lambda c: (-c[3], -c[2]))[:8]
    for ts, tm, r1, r2, r3, n1, n2 in best:
        print(f"  {ts:6.2f} {tm:7d} | {r1:8.0%} {r2:6.0%} {r3:8.0%} | {n1:8.1%} {n2:8.1%}")
    print("\n  (참고) 유사도만 쓸 때:")
    for ts, tm, r1, r2, r3, n1, n2 in [c for c in cands if c[1] == 0][::2]:
        print(f"  {ts:6.2f} {tm:7d} | {r1:8.0%} {r2:6.0%} {r3:8.0%} | {n1:8.1%} {n2:8.1%}")


if __name__ == "__main__":
    main()
