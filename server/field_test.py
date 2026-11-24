"""
휴대폰으로 찍은 실제 사진으로 판정 시험 (#7). 사용법: server/field/README.md

  server/.venv/Scripts/python.exe server/field_test.py

판정은 서버와 똑같이 judge_core.decide 를 쓴다 (원본 = 공원 원본 전체 + free 묶음의 ref 사진).

server/field/park/  공원 미션 사진. 파일 이름 = <미션id>_<아무거나>.jpg (예: m003_1.jpg)
                    → 그 미션에 냈을 때 + 다른 구역 중 가장 닮은 미션 2개에 냈을 때
server/field/free/  아무 곳. <묶음>_ref.jpg (기준) / <묶음>_<아무거나>.jpg
                    → 자기 묶음 ref에 냈을 때 + 다른 묶음 ref에 냈을 때

기대 결과: 자기 미션(묶음)은 '통과', 단 파일 이름에 FAIL_WORDS 중 하나가 있으면 '실패'. 다른 미션은 항상 '실패'.
결과: 화면 표 + server/field/results.csv
"""
from __future__ import annotations

import csv
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from judge_core import C_MIN, LAYOUT_MIN, NEAR_DUP, Embedder, decide, layout_similarity_many, load_image  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
FIELD = Path(__file__).parent / "field"
REFS = Path(__file__).parent / "data" / "references.npz"
EXTS = {".jpg", ".jpeg", ".png", ".heic", ".heif", ".webp"}
FAIL_WORDS = ("반대", "멀리", "근처", "다른", "random", "fail")


def photos(folder: Path) -> list[Path]:
    folder.mkdir(parents=True, exist_ok=True)
    return sorted(p for p in folder.iterdir() if p.suffix.lower() in EXTS)


def main():
    park, free = photos(FIELD / "park"), photos(FIELD / "free")
    if not park and not free:
        sys.exit(f"사진이 없습니다. {FIELD / 'park'} 또는 {FIELD / 'free'} 에 넣고 다시 실행하세요 (server/field/README.md).")
    if not REFS.exists():
        sys.exit("server/data/references.npz 가 없습니다. server/precompute.py 를 먼저 실행하세요.")

    z = np.load(REFS)
    ids = [str(i) for i in z["ids"]]
    zones = [str(x) for x in z["zones"]]
    E, L = z["emb"], z["layout"].astype(np.float32)
    emb = Embedder()
    feat = lambda p: (lambda im: (emb([im])[0], emb.layout([im])[0].astype(np.float32)))(load_image(p))  # noqa: E731

    # free 묶음의 ref 사진을 원본 목록에 더한다
    groups = {}
    for p in free:
        g, _, tag = p.stem.partition("_")
        groups.setdefault(g, {"ref": None, "shots": []})
        if tag.lower() == "ref":
            groups[g]["ref"] = p
        else:
            groups[g]["shots"].append(p)
    for g, v in groups.items():
        if v["ref"] is None:
            print(f"  ⚠ 묶음 '{g}'에 기준 사진({g}_ref.jpg)이 없어 건너뜁니다")
    gref = {g: v["ref"] for g, v in groups.items() if v["ref"]}
    names = ids + [f"{g}_ref" for g in gref]
    zones += [f"free:{g}" for g in gref]
    if gref:
        extra = [feat(p) for p in gref.values()]
        E = np.vstack([E] + [e[None] for e, _ in extra])
        L = np.concatenate([L] + [l[None] for _, l in extra])
    near_dup = lambda t: (E @ E[t] + layout_similarity_many(L[t], L)) / 2  # noqa: E731

    rows = []

    def run(photo: Path, shot, t: int, expect_pass: bool):
        sims = E @ shot[0]
        lays = layout_similarity_many(shot[1], L)
        r = decide(sims, lays, t, near_dup(t))
        rows.append({"photo": photo.name, "target": names[t], "expect": "통과" if expect_pass else "실패", **r,
                     "correct": r["passed"] == expect_pass})

    fails = lambda p: any(w in p.stem.lower() for w in FAIL_WORDS)  # noqa: E731
    for p in park:
        mid = p.stem.split("_")[0]
        if mid not in ids:
            print(f"  ⚠ {p.name}: '{mid}'는 사용 중인 미션이 아닙니다 (파일 이름을 <미션id>_... 로)")
            continue
        t = ids.index(mid)
        shot = feat(p)
        run(p, shot, t, not fails(p))
        sims = E[:len(ids)] @ shot[0]
        nd = near_dup(t)
        for k in [k for k in np.argsort(-sims) if k != t and nd[k] < NEAR_DUP][:2]:   # 거의 같은 원본이 아닌, 가장 닮은 다른 미션
            run(p, shot, int(k), False)
    for g, v in groups.items():
        for p in v["shots"]:
            shot = feat(p)
            for rg in gref:
                run(p, shot, names.index(f"{rg}_ref"), rg == g and not fails(p))

    print(f"\n기준: 배치 ≥ {LAYOUT_MIN}, 닮음 c ≥ {C_MIN}, 상대 비교 (50점 이상 = 성공)\n")
    print(f"  {'사진':26} {'낸 미션':14} {'기대':4} {'유사도':>6} {'배치':>6} {'점수':>4}  결과     힌트")
    for r in rows:
        mark = f"{'통과' if r['passed'] else '실패'} {'✅' if r['correct'] else '❌'}"
        print(f"  {r['photo'][:26]:26} {r['target'][:14]:14} {r['expect']:4} {r['similarity']:6.3f} "
              f"{r['layout']:6.3f} {r['score']:4d}  {mark:7}  {r['hint'] or ''}")
    pos = [r for r in rows if r["expect"] == "통과"]
    neg = [r for r in rows if r["expect"] == "실패"]
    print(f"\n통과해야 할 것 → 통과: {sum(r['passed'] for r in pos)}/{len(pos)}   "
          f"실패해야 할 것 → 실패: {sum(not r['passed'] for r in neg)}/{len(neg)}")

    with open(FIELD / "results.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=rows[0].keys())
        w.writeheader()
        w.writerows(rows)
    print(f"저장: {FIELD / 'results.csv'}")


if __name__ == "__main__":
    main()
