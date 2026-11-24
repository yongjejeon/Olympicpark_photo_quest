"""
'비슷하게 생긴 다른 자리' 구분 실험 (#7, docs/judge-decisions.md).
  ① 상대 비교: 미션 원본이 다른 원본들보다 더 닮았나
  ② 촘촘한 배치: 16×16칸 vs 32×32칸
  ③ 원본끼리 헷갈리는 쌍 목록

  server/.venv/Scripts/python.exe server/experiment_relative.py

점수: c = (장면 유사도 + 배치) / 2   (사진 1장 vs 원본 1장)
규칙
  ABS   유사도 ≥ 0.55 그리고 배치(16칸) ≥ 0.52                         (지난번 7장에 맞춘 절대 기준)
  REL   c(미션) ≥ CMIN 그리고 c(미션) ≥ c(다른 원본 중 최고) - MARGIN
        단, 미션 원본과 거의 같은 원본(원본끼리 c ≥ ND)은 경쟁에서 뺌 (같은 자리를 여러 장 찍은 경우)

시험
  street    server/field/park/ 의 거리뷰 샘플 (기대 결과는 아래 SAMPLES)
  synth     원본 187장을 각도만 살짝 바꾼 사진 → 자기 미션은 통과, 다른 미션은 실패해야 함
"""
from __future__ import annotations

import json
import random
import sys
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from experiment import reshoot  # noqa: E402
from judge_core import Embedder, layout_similarity_many, load_image  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
DATA = Path(__file__).parent / "data"
FIELD = Path(__file__).parent / "field" / "park"

# (파일, 미션, 기대) — 사용자가 정한 정답
SAMPLES = [
    ("m185_streetview.png", "m185", True),          # 장미광장, 조형물 오른쪽 (분수대 없음, 낮게 통과)
    ("m185_streetview_반대.png", "m185", False),    # 장미광장, 조형물 왼쪽 (반대 방향)
    ("m181_streetview.png", "m181", True),          # 세계평화의문, 가까이
    ("m181_다른방향.png", "m181", False),            # 세계평화의문 근처, 다른 방향
    ("m191_멀리_다른각도.png", "m191", False),       # 나홀로나무, 멀리서 다른 각도 (능선이 다름)
    ("m205_산책로_다른계절.png", "m205", True),      # 몽촌토성 길, 같은 자리 다른 계절
    ("m205_산책로_다른계절.png", "m157", False),     # 위 사진을 비슷하게 생긴 다른 길(m157) 미션에 냈을 때
]
GRIDS = {"16칸": (224, 1), "32칸": (448, 2)}   # (입력 크기, 같은 위치로 볼 범위 ±칸) — 둘 다 화면의 약 ±6%


def main():
    z = np.load(DATA / "references.npz")
    ids = [str(i) for i in z["ids"]]
    E = z["emb"]
    M = {m["id"]: m for m in json.loads((ROOT / "data/missions.json").read_text(encoding="utf-8"))}
    emb = Embedder()

    t0 = time.time()
    L = {"16칸": z["layout"]}
    cache = DATA / "layout32.npy"
    if cache.exists():
        L["32칸"] = np.load(cache)
    else:
        imgs = [load_image(ROOT / "data" / M[i]["photo"]) for i in ids]
        L["32칸"] = np.concatenate([emb.layout(imgs[k:k + 8], 448) for k in range(0, len(imgs), 8)])
        np.save(cache, L["32칸"])
    print(f"원본 32칸 배치: {time.time() - t0:.0f}초")

    def scores(img):
        """사진 1장 vs 원본 전체: 유사도와 칸 종류별 배치."""
        q = emb([img])[0]
        sim = E @ q
        lay = {g: layout_similarity_many(emb.layout([img], size)[0], L[g], r) for g, (size, r) in GRIDS.items()}
        return sim, lay

    # 원본끼리 점수 (거의 같은 원본 찾기, 헷갈리는 쌍 목록)
    t0 = time.time()
    OO = {}
    for g, (size, r) in GRIDS.items():
        lay_oo = np.stack([layout_similarity_many(L[g][k], L[g], r) for k in range(len(ids))])
        OO[g] = ((E @ E.T) + lay_oo) / 2
    print(f"원본끼리 비교: {time.time() - t0:.0f}초")

    def rel_pass(sim, lay, t, cmin, margin, nd, g):
        c = (sim + lay) / 2
        rivals = [o for o in range(len(ids)) if o != t and OO[g][t, o] < nd]
        return c[t] >= cmin and c[t] >= max(c[o] for o in rivals) - margin

    # 거리뷰 샘플
    street = []
    for f, mid, want in SAMPLES:
        p = FIELD / f
        if not p.exists() or mid not in ids:
            print(f"  (건너뜀: {f})")
            continue
        sim, lay = scores(load_image(p))
        street.append((f, mid, want, sim, lay))

    # 각도만 살짝 바꾼 원본 (같은 자리 재촬영 흉내)
    t0 = time.time()
    rng = random.Random(11)
    synth = []
    for i in ids:
        sim, lay = scores(reshoot(load_image(ROOT / "data" / M[i]["photo"]), rng, hard=True))
        synth.append((ids.index(i), sim, lay))
    print(f"재촬영 흉내 {len(synth)}장: {time.time() - t0:.0f}초")

    print("\n== 거리뷰 샘플 점수 (c = (유사도 + 배치) / 2, '최고 경쟁' = 미션 원본을 뺀 원본 중 c 최고)")
    for f, mid, want, sim, lay in street:
        t = ids.index(mid)
        for g in GRIDS:
            c = (sim + lay[g]) / 2
            others = [o for o in range(len(ids)) if o != t]
            best_o = max(others, key=lambda o: c[o])
            print(f"  {f[:24]:24} vs {mid} {'통과' if want else '실패':2}기대 {g}: 유사도 {sim[t]:.3f} 배치 {lay[g][t]:.3f} "
                  f"c {c[t]:.3f} | 최고 경쟁 {ids[best_o]}({M[ids[best_o]]['landmark']}) c {c[best_o]:.3f}")

    print("\n== 규칙별 결과")
    print("   거리뷰: 맞힌 수 / 재촬영 흉내: 자기 미션 통과율, 다른 미션에 냈을 때 통과율(사진×미션 쌍 기준)")
    abs_ok = sum((s[t] >= 0.55 and l["16칸"][t] >= 0.52) == w for f, m, w, s, l in street for t in [ids.index(m)])
    abs_self = np.mean([sim[t] >= 0.55 and lay["16칸"][t] >= 0.52 for t, sim, lay in synth])
    abs_other = np.mean([(sim >= 0.55) & (lay["16칸"] >= 0.52) for t, sim, lay in synth]) - abs_self / len(ids)
    print(f"  ABS (유사도≥0.55, 배치16≥0.52)        거리뷰 {abs_ok}/{len(street)}  자기 {abs_self:5.1%}  다른 {abs_other:6.2%}")
    rows = []
    for g in GRIDS:
        for cmin in (0.45, 0.50, 0.55):
            for margin in (0.0, 0.02, 0.05):
                for nd in (0.70, 0.75, 0.80):
                    ok = sum(rel_pass(s, l[g], ids.index(m), cmin, margin, nd, g) == w for f, m, w, s, l in street)
                    self_ = np.mean([rel_pass(sim, lay[g], t, cmin, margin, nd, g) for t, sim, lay in synth])
                    other_n = other_p = 0
                    for t, sim, lay in synth:
                        c = (sim + lay[g]) / 2
                        cand = [u for u in np.argsort(-c)[:6] if u != t]   # 다른 미션 중 통과 가능성이 있는 상위만 검사
                        other_p += sum(rel_pass(sim, lay[g], u, cmin, margin, nd, g) for u in cand)
                        other_n += len(ids) - 1
                    rows.append((g, cmin, margin, nd, ok, self_, other_p / other_n))
    for g, cmin, margin, nd, ok, self_, other in sorted(rows, key=lambda r: (-r[4], -r[5], r[6]))[:15]:
        print(f"  REL {g} CMIN {cmin:.2f} MARGIN {margin:.2f} ND {nd:.2f}  거리뷰 {ok}/{len(street)}  자기 {self_:5.1%}  다른 {other:6.2%}")

    print("\n== ③ 원본끼리 가장 헷갈리는 쌍 (32칸 c 기준, 상위 20)")
    g = "32칸"
    pairs = sorted(((OO[g][a, b], a, b) for a in range(len(ids)) for b in range(a + 1, len(ids))), reverse=True)[:20]
    for c, a, b in pairs:
        A, B = M[ids[a]], M[ids[b]]
        print(f"  {c:.3f}  {ids[a]} {A['landmark']} {A['takenAt']}  ↔  {ids[b]} {B['landmark']} {B['takenAt']}")


if __name__ == "__main__":
    main()
