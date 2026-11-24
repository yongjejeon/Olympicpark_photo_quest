"""
'공원 전체에서 미션 장소를 가장 닮았나' 판정 실험 (#7, docs/judge-decisions.md 12장).

  server/.venv/Scripts/python.exe server/experiment_rank.py

후보 규칙: 성공 = (미션 장소가 공원 전체 장소 중 유사도 상위 K위 안) 그리고 (미션 장소 원본과의 최고 유사도 ≥ S)
  - 장소 = 라벨의 landmark (없으면 구역)
  - 장소 점수 = 그 장소 원본들 중 가장 비슷한 사진의 유사도

시험
  1. 정답:   원본 1장을 '찍은 사진'으로 빼고, 나머지 원본으로 같은 장소를 찾음
             all: 같은 장소 다른 원본 전부 / cross_date: 같은 날 찍은 원본은 빼고 (다른 날짜만)
  2. 오답:   같은 사진을 다른 장소 미션의 답으로 냈을 때
  3. 아무 사진: 원본의 아래 35%(땅·잔디)와 위 35%(하늘)만 잘라 낸 사진을 그 장소 미션의 답으로 냈을 때

결과: 화면 표 + server/experiments/rank_results.csv
"""
from __future__ import annotations

import csv
import json
import sys
import time
from collections import defaultdict
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from judge_core import Embedder, load_image  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(__file__).parent / "experiments"
STRUCTURE = {"세계평화의문", "장미광장", "88호수", "몽촌해자음악분수", "올림픽수영장", "올림픽수영경기장", "곰말다리",
             "평화의광장", "조각공원", "조각의숲", "오륜정팔각정", "한얼광장", "백호다리", "KSPO돔", "만남의 광장"}


def place(m):
    return m["landmark"] or f"구역{m['zone']}"


def ranks(qe, cand_idx, E, places, exclude):
    """장소별 최고 유사도와 순위 (exclude에 있는 원본은 후보에서 뺌)."""
    best = defaultdict(lambda: -1.0)
    sims = E @ qe
    for k in cand_idx:
        if k not in exclude:
            p = places[k]
            best[p] = max(best[p], float(sims[k]))
    order = sorted(best, key=lambda p: -best[p])
    return best, {p: r + 1 for r, p in enumerate(order)}


def main():
    ms = [m for m in json.loads((ROOT / "data/missions.json").read_text(encoding="utf-8"))
          if m["status"] == "confirmed" and m["zone"]]
    places = [place(m) for m in ms]
    n_places = len(set(places))
    print(f"사용 사진 {len(ms)}장, 장소 {n_places}곳")

    t0 = time.time()
    emb = Embedder()
    imgs = [load_image(ROOT / "data" / m["photo"]) for m in ms]
    E = np.concatenate([emb(imgs[k:k + 16]) for k in range(0, len(imgs), 16)])

    def crop(img, top):
        w, h = img.size
        return img.crop((0, 0, w, int(h * 0.35))) if top else img.crop((0, int(h * 0.65), w, h))

    junk = {"ground": [crop(i, False) for i in imgs], "sky": [crop(i, True) for i in imgs]}
    J = {k: np.concatenate([emb(v[i:i + 16]) for i in range(0, len(v), 16)]) for k, v in junk.items()}
    print(f"임베딩 계산: {time.time() - t0:.0f}초")

    rows = []
    idx = range(len(ms))
    for q, m in enumerate(ms):
        same_day = {k for k in idx if places[k] == places[q] and ms[k]["takenAt"] == m["takenAt"]}
        for mode, excl in (("all", {q}), ("cross_date", same_day | {q})):
            if not any(places[k] == places[q] for k in idx if k not in excl):
                continue  # 비교할 같은 장소 원본이 없음
            best, rank = ranks(E[q], idx, E, places, excl)
            rows.append({"test": f"correct_{mode}", "q": m["id"], "target": places[q], "kind": kind(places[q]),
                         "sim": round(best[places[q]], 4), "rank": rank[places[q]], "taken": m["takenAt"] or ""})
            if mode == "all":
                for p in best:
                    if p != places[q]:
                        rows.append({"test": "wrong_place", "q": m["id"], "target": p, "kind": kind(p),
                                     "sim": round(best[p], 4), "rank": rank[p], "taken": ""})
        for jk, JE in J.items():
            best, rank = ranks(JE[q], idx, E, places, {q})
            if places[q] in best:
                rows.append({"test": f"junk_{jk}", "q": m["id"], "target": places[q], "kind": kind(places[q]),
                             "sim": round(best[places[q]], 4), "rank": rank[places[q]], "taken": ""})

    OUT.mkdir(exist_ok=True)
    with open(OUT / "rank_results.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=rows[0].keys())
        w.writeheader()
        w.writerows(rows)

    def rate(test, K, S, kind_=None):
        r = [x for x in rows if x["test"] == test and (kind_ is None or x["kind"] == kind_)]
        return (sum(x["rank"] <= K and x["sim"] >= S for x in r) / len(r) if r else float("nan")), len(r)

    print("\n== 정답 사진의 미션 장소 순위 (1위 = 공원 전체에서 그 장소를 가장 닮음)")
    for t in ("correct_all", "correct_cross_date"):
        for kd in ("구조물", "자연"):
            r = [x["rank"] for x in rows if x["test"] == t and x["kind"] == kd]
            if r:
                print(f"  {t:20} {kd:4} n={len(r):3}  1위 {np.mean(np.array(r) <= 1):4.0%}  "
                      f"3위 안 {np.mean(np.array(r) <= 3):4.0%}  5위 안 {np.mean(np.array(r) <= 5):4.0%}")

    print("\n== 후보 규칙 통과율 (K위 안 그리고 유사도 ≥ S)")
    print("   정답은 높을수록, 오답·아무 사진은 낮을수록 좋음. 오답은 '사진 1장을 엉뚱한 미션 1개에 냈을 때' 기준")
    hdr = f"  {'K':>2} {'S':>5} | {'정답 구조물':>9} {'정답 자연':>8} {'(다른날짜)':>10} | {'오답':>6} {'땅만':>6} {'하늘만':>6}"
    print(hdr)
    for K in (1, 2, 3, 5):
        for S in (0.30, 0.40, 0.45, 0.50, 0.55, 0.60):
            cs, _ = rate("correct_all", K, S, "구조물")
            cn, _ = rate("correct_all", K, S, "자연")
            cd, _ = rate("correct_cross_date", K, S)
            wp, _ = rate("wrong_place", K, S)
            jg, _ = rate("junk_ground", K, S)
            js, _ = rate("junk_sky", K, S)
            print(f"  {K:2d} {S:5.2f} | {cs:9.0%} {cn:8.0%} {cd:10.0%} | {wp:6.1%} {jg:6.0%} {js:6.0%}")


def kind(p):
    return "구조물" if p in STRUCTURE else "자연"


if __name__ == "__main__":
    main()
