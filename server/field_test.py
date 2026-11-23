"""
휴대폰으로 찍은 실제 사진으로 판정 시험 (#7). 사용법: server/field/README.md

  server/.venv/Scripts/python.exe server/field_test.py

server/field/park/  공원에서 미션 장소를 다시 찍은 사진. 파일 이름 = <미션id>_<아무거나>.jpg (예: m003_1.jpg)
                    → 해당 미션 원본과 비교 (성공해야 함)
                    → 다른 장소 중 가장 비슷한 미션 3개와 비교 (실패해야 함)
server/field/free/  아무 곳에서나 찍은 사진. 파일 이름 = <묶음>_ref.jpg (기준) / <묶음>_<아무거나>.jpg
                    → 같은 묶음의 ref와 비교 (성공해야 함)
                    → 다른 묶음의 ref와 비교 (실패해야 함)

결과: 화면 표 + server/field/results.csv. 기준은 서버와 같다 (judge_core.py SIM_MIN, MATCH_MIN).
"""
from __future__ import annotations

import csv
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from judge_core import (  # noqa: E402
    MATCH_MIN, SIM_MIN, Embedder, count_matches, is_passed, keypoints, load_image, to_score,
)

FIELD = Path(__file__).parent / "field"
REFS = Path(__file__).parent / "data" / "references.npz"
EXTS = {".jpg", ".jpeg", ".png", ".heic", ".heif", ".webp"}


def photos(folder: Path) -> list[Path]:
    folder.mkdir(parents=True, exist_ok=True)
    return sorted(p for p in folder.iterdir() if p.suffix.lower() in EXTS)


def main():
    park, free = photos(FIELD / "park"), photos(FIELD / "free")
    if not park and not free:
        sys.exit(f"사진이 없습니다. {FIELD / 'park'} 또는 {FIELD / 'free'} 에 넣고 다시 실행하세요 (server/field/README.md).")

    embedder = Embedder()
    feat = lambda img: (embedder([img])[0], keypoints(img))  # noqa: E731
    rows = []

    def judge(kind, photo, target, expect, a, b):
        sim = float(a[0] @ b[0])
        m = count_matches(a[1], b[1])
        ok = is_passed(sim, m)
        rows.append({"kind": kind, "photo": photo, "target": target, "expect": expect,
                     "similarity": round(sim, 3), "matches": m, "score": to_score(sim, m),
                     "passed": ok, "correct": ok == (expect == "성공")})

    if park:
        if not REFS.exists():
            sys.exit("server/data/references.npz 가 없습니다. server/precompute.py 를 먼저 실행하세요.")
        z = np.load(REFS)
        ids = [str(i) for i in z["ids"]]
        zones = [str(x) for x in z["zones"]]
        off, pts, desc = z["kp_offset"], z["kp_pts"], z["kp_desc"]
        ref = lambda n: (z["emb"][n], (pts[off[n]:off[n + 1]], desc[off[n]:off[n + 1]].astype(np.float32)))  # noqa: E731
        for p in park:
            mid = p.stem.split("_")[0]
            if mid not in ids:
                print(f"  ⚠ {p.name}: '{mid}'는 사용 중인 미션이 아닙니다 (파일 이름을 <미션id>_... 로)")
                continue
            n = ids.index(mid)
            shot = feat(load_image(p))
            judge("park", p.name, mid, "성공", shot, ref(n))
            sims = z["emb"] @ shot[0]
            others = [k for k in np.argsort(-sims) if zones[k] != zones[n]][:3]
            for k in others:
                judge("park", p.name, ids[k], "실패", shot, ref(k))

    if free:
        groups = {}
        for p in free:
            g, _, tag = p.stem.partition("_")
            groups.setdefault(g, {"ref": None, "shots": []})
            if tag.lower() == "ref":
                groups[g]["ref"] = p
            else:
                groups[g]["shots"].append(p)
        refs = {g: feat(load_image(v["ref"])) for g, v in groups.items() if v["ref"]}
        for g, v in groups.items():
            if not v["ref"]:
                print(f"  ⚠ 묶음 '{g}'에 기준 사진({g}_ref.jpg)이 없어 건너뜁니다")
            for p in v["shots"]:
                shot = feat(load_image(p))
                for rg, r in refs.items():
                    judge("free", p.name, f"{rg}_ref", "성공" if rg == g else "실패", shot, r)

    print(f"\n기준: 유사도 ≥ {SIM_MIN}, 매칭 ≥ {MATCH_MIN}  (50점 이상 = 성공)\n")
    print(f"  {'사진':24} {'비교 대상':12} {'기대':4} {'유사도':>6} {'매칭':>5} {'점수':>4}  결과")
    for r in rows:
        mark = "✅" if r["correct"] else "❌ 틀림"
        print(f"  {r['photo'][:24]:24} {r['target'][:12]:12} {r['expect']:4} {r['similarity']:6.3f} "
              f"{r['matches']:5d} {r['score']:4d}  {'성공' if r['passed'] else '실패'} {mark}")
    pos = [r for r in rows if r["expect"] == "성공"]
    neg = [r for r in rows if r["expect"] == "실패"]
    print(f"\n같은 장소 → 성공: {sum(r['passed'] for r in pos)}/{len(pos)}   "
          f"다른 장소 → 실패: {sum(not r['passed'] for r in neg)}/{len(neg)}")
    if pos:
        print(f"같은 장소 매칭 수: 최소 {min(r['matches'] for r in pos)}, 중간 {int(np.median([r['matches'] for r in pos]))}")
    if neg:
        print(f"다른 장소 매칭 수: 최대 {max(r['matches'] for r in neg)}")

    with open(FIELD / "results.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=rows[0].keys())
        w.writeheader()
        w.writerows(rows)
    print(f"\n저장: {FIELD / 'results.csv'}")


if __name__ == "__main__":
    main()
